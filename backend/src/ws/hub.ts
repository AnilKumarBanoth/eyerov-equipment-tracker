import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { JwtService } from '../auth/jwt.js';
import type { WsEvent } from '../types.js';

interface TrackedClient {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
  authenticated: boolean;
  userEmail?: string;
}

export interface WsHubOptions {
  server: Server;
  path?: string;
  jwtService: JwtService;
  requireAuth: boolean;
  heartbeatIntervalMs?: number;
  logger?: {
    info: (obj: Record<string, unknown>, msg: string) => void;
    warn: (obj: Record<string, unknown>, msg: string) => void;
    error: (obj: Record<string, unknown>, msg: string) => void;
  };
}

export class WebSocketHub {
  private readonly wss: WebSocketServer;
  private readonly clients = new Set<TrackedClient>();
  private readonly heartbeatTimer: NodeJS.Timeout;
  private readonly jwtService: JwtService;
  private readonly requireAuth: boolean;
  private readonly logger?: WsHubOptions['logger'];

  constructor(options: WsHubOptions) {
    this.jwtService = options.jwtService;
    this.requireAuth = options.requireAuth;
    this.logger = options.logger;

    this.wss = new WebSocketServer({
      server: options.server,
      path: options.path ?? '/ws',
    });

    this.wss.on('connection', (ws, req) => {
      void this.handleConnection(ws, req);
    });

    const interval = options.heartbeatIntervalMs ?? 25_000;
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.ws.terminate();
          this.clients.delete(client);
          this.broadcastPresence();
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }, interval);
    this.heartbeatTimer.unref?.();
  }

  get clientCount(): number {
    return this.clients.size;
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    let authenticated = false;
    let userEmail: string | undefined;

    try {
      const host = req.headers.host ?? 'localhost';
      const url = new URL(req.url ?? '/ws', `http://${host}`);
      const token = url.searchParams.get('token');

      if (token) {
        try {
          const payload = await this.jwtService.verifyToken(token);
          authenticated = true;
          userEmail = payload.email;
        } catch {
          if (this.requireAuth) {
            ws.close(4401, 'Invalid or expired authentication token');
            return;
          }
        }
      } else if (this.requireAuth) {
        ws.close(4401, 'Authentication token required');
        return;
      }
    } catch {
      if (this.requireAuth) {
        ws.close(4401, 'Unable to verify WebSocket request');
        return;
      }
    }

    const client: TrackedClient = {
      id: crypto.randomUUID(),
      ws,
      isAlive: true,
      authenticated,
      userEmail,
    };

    this.clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (raw) => {
      // Respond to application-level ping heartbeats from browsers
      try {
        const text = raw.toString();
        if (text === 'ping' || JSON.parse(text)?.event === 'system:ping') {
          this.sendTo(client.ws, {
            event: 'system:pong',
            timestamp: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed client messages — equipment events are server-originated only
      }
    });

    ws.on('close', () => {
      this.clients.delete(client);
      this.broadcastPresence();
    });

    ws.on('error', (err) => {
      this.logger?.warn({ err, clientId: client.id }, 'WebSocket client error');
      this.clients.delete(client);
      this.broadcastPresence();
    });

    // Welcome event + presence broadcast
    this.sendTo(client.ws, {
      event: 'system:connected',
      data: {
        clientId: client.id,
        connectedClients: this.clients.size,
        authenticated: client.authenticated,
      },
      timestamp: new Date().toISOString(),
    });
    this.broadcastPresence();

    this.logger?.info(
      { clientId: client.id, authenticated, connectedClients: this.clients.size },
      'WebSocket client connected'
    );
  }

  private sendTo(ws: WebSocket, event: WsEvent): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }

  private broadcastPresence(): void {
    this.broadcast({
      event: 'system:presence',
      data: { connectedClients: this.clients.size },
      timestamp: new Date().toISOString(),
    });
  }

  broadcast(event: WsEvent): void {
    const payload = JSON.stringify(event);
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  }

  async close(): Promise<void> {
    clearInterval(this.heartbeatTimer);
    for (const client of this.clients) {
      client.ws.close(1001, 'Server shutting down');
    }
    this.clients.clear();
    await new Promise<void>((resolve) => {
      this.wss.close(() => resolve());
    });
  }
}
