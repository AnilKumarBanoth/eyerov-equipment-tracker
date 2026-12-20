import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { STATUS_META, TAB_CLIENT_ID } from '../lib/constants';
import type {
  Equipment,
  EquipmentPayload,
  EquipmentStatus,
  EquipmentSummary,
  ToastItem,
  WsEvent,
} from '../types';

function computeSummary(items: Equipment[]): EquipmentSummary {
  const summary: EquipmentSummary = {
    total: items.length,
    AVAILABLE: 0,
    DEPLOYED: 0,
    MAINTENANCE: 0,
    OFFLINE: 0,
  };
  for (const item of items) {
    summary[item.status] += 1;
  }
  return summary;
}

function sortByUpdatedDesc(items: Equipment[]): Equipment[] {
  return [...items].sort((a, b) => {
    const diff = new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function useEquipment(pushToast: (toast: Omit<ToastItem, 'id'>) => void) {
  const [items, setItems] = useState<Equipment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<Record<string, number>>({});
  const highlightTimers = useRef<Map<string, number>>(new Map());

  const flashItem = useCallback((id: string) => {
    setHighlightedIds((prev) => ({ ...prev, [id]: Date.now() }));
    const prevTimer = highlightTimers.current.get(id);
    if (prevTimer) window.clearTimeout(prevTimer);
    const timer = window.setTimeout(() => {
      setHighlightedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      highlightTimers.current.delete(id);
    }, 2000);
    highlightTimers.current.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = highlightTimers.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const fetchEquipment = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true);
    setError(null);
    try {
      const res = await api.listEquipment();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load equipment inventory.');
    } finally {
      if (!opts?.silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEquipment();
  }, [fetchEquipment]);

  const handleWsEvent = useCallback(
    (event: WsEvent) => {
      if (event.event === 'equipment:created') {
        const created = event.data;
        const isRemote = event.originClientId !== TAB_CLIENT_ID;
        setItems((prev) => {
          if (prev.some((item) => item.id === created.id)) return prev;
          return sortByUpdatedDesc([created, ...prev]);
        });
        flashItem(created.id);
        if (isRemote) {
          const actorLabel = event.actor?.name ? ` by ${event.actor.name}` : '';
          pushToast({
            kind: 'live',
            title: `Added: ${created.name}`,
            description: `${created.type} · ${STATUS_META[created.status].label}${actorLabel}`,
          });
        }
        return;
      }

      if (event.event === 'equipment:updated') {
        const updated = event.data;
        const isRemote = event.originClientId !== TAB_CLIENT_ID;
        setItems((prev) => {
          const exists = prev.some((item) => item.id === updated.id);
          const next = exists
            ? prev.map((item) => (item.id === updated.id ? updated : item))
            : [updated, ...prev];
          return sortByUpdatedDesc(next);
        });
        flashItem(updated.id);
        if (isRemote) {
          const actorLabel = event.actor?.name ? ` (${event.actor.name})` : '';
          const statusChanged =
            event.previousStatus && event.previousStatus !== updated.status;
          pushToast({
            kind: 'live',
            title: statusChanged
              ? `${updated.name} → ${updated.status}`
              : `Updated: ${updated.name}`,
            description: statusChanged
              ? `Live status change from ${event.previousStatus}${actorLabel}`
              : `${updated.type} details synced${actorLabel}`,
          });
        }
        return;
      }

      if (event.event === 'equipment:deleted') {
        const deleted = event.data;
        const isRemote = event.originClientId !== TAB_CLIENT_ID;
        setItems((prev) => prev.filter((item) => item.id !== deleted.id));
        if (isRemote) {
          const actorLabel = event.actor?.name ? ` by ${event.actor.name}` : '';
          pushToast({
            kind: 'live',
            title: `Removed: ${deleted.name}`,
            description: `Deleted remotely${actorLabel}`,
          });
        }
      }
    },
    [flashItem, pushToast]
  );

  const createItem = useCallback(
    async (payload: EquipmentPayload) => {
      const created = await api.createEquipment(payload);
      setItems((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return sortByUpdatedDesc([created, ...prev]);
      });
      flashItem(created.id);
      return created;
    },
    [flashItem]
  );

  const updateItem = useCallback(
    async (id: string, payload: Partial<EquipmentPayload>) => {
      const updated = await api.updateEquipment(id, payload);
      setItems((prev) => sortByUpdatedDesc(prev.map((item) => (item.id === id ? updated : item))));
      flashItem(id);
      return updated;
    },
    [flashItem]
  );

  const updateStatus = useCallback(
    async (id: string, status: EquipmentStatus) => {
      return updateItem(id, { status });
    },
    [updateItem]
  );

  const deleteItem = useCallback(async (id: string) => {
    const res = await api.deleteEquipment(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    return res;
  }, []);

  const summary = useMemo(() => computeSummary(items), [items]);

  return {
    items,
    summary,
    isLoading,
    error,
    highlightedIds,
    fetchEquipment,
    handleWsEvent,
    createItem,
    updateItem,
    updateStatus,
    deleteItem,
  };
}
