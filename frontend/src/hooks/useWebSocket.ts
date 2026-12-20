import { useEffect, useRef, useState } from 'react';
import { buildWsUrl } from '../lib/api';
import type { WsConnectionState, WsEvent } from '../types';

interface UseWebSocketOptions {
  token: string | null;
  onEvent: (event: WsEvent) => void;
  onReconnect?: () => void;
}

export interface UseWebSocketResult {
  connectionState: WsConnectionState;
  connectedClients: number;
  lastEventAt: string | null;
}

export function useWebSocket({
  token,
  onEvent,
  onReconnect,
}: UseWebSocketOptions): UseWebSocketResult {
  const [connectionState, setConnectionState] = useState<WsConnectionState>('connecting');
  const [connectedClients, setConnectedClients] = useState<number>(0);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  const onEventRef = useRef(onEvent);
  const onReconnectRef = useRef(onReconnect);
  onEventRef.current = onEvent;
  onReconnectRef.current = onReconnect;

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;
    let unmounted = false;

    const clearTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const connect = () => {
      if (unmounted) return;
      setConnectionState(hasConnectedOnce ? 'reconnecting' : 'connecting');

      const wsUrl = buildWsUrl(token);
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (unmounted) {
          socket?.close();
          return;
        }
        const isReconnect = hasConnectedOnce;
        hasConnectedOnce = true;
        attempt = 0;
        setConnectionState('connected');

        if (isReconnect) {
          onReconnectRef.current?.();
        }

        // Application-level heartbeat to keep proxies/NAT connections alive
        pingTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ event: 'system:ping' }));
          }
        }, 25_000);
      };

      socket.onmessage = (msg) => {
        if (unmounted) return;
        try {
          const event = JSON.parse(msg.data) as WsEvent;
          if (event.event === 'system:connected') {
            setConnectedClients(event.data.connectedClients);
            return;
          }
          if (event.event === 'system:presence') {
            setConnectedClients(event.data.connectedClients);
            return;
          }
          if (event.event === 'system:pong') {
            return;
          }
          setLastEventAt(event.timestamp);
          onEventRef.current(event);
        } catch {
          // Ignore unexpected non-JSON frames
        }
      };

      socket.onerror = () => {
        // Close event will handle reconnection
      };

      socket.onclose = (ev) => {
        clearTimers();
        if (unmounted) return;
        if (ev.code === 4401) {
          setConnectionState('disconnected');
          return;
        }
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (unmounted) return;
      setConnectionState('reconnecting');
      const baseDelay = Math.min(1000 * 2 ** attempt, 12_000);
      const jitter = Math.floor(Math.random() * 400);
      attempt += 1;
      reconnectTimer = window.setTimeout(connect, baseDelay + jitter);
    };

    const handleOnline = () => {
      if (!unmounted && (!socket || socket.readyState === WebSocket.CLOSED)) {
        clearTimers();
        attempt = 0;
        connect();
      }
    };

    window.addEventListener('online', handleOnline);
    connect();

    return () => {
      unmounted = true;
      window.removeEventListener('online', handleOnline);
      clearTimers();
      socket?.close(1000, 'Client cleanup');
    };
  }, [token]);

  return { connectionState, connectedClients, lastEventAt };
}
