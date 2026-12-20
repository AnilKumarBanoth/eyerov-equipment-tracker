import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Lock, RefreshCw } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { EmptyState } from './components/EmptyState';
import { EquipmentGrid } from './components/EquipmentGrid';
import { EquipmentModal } from './components/EquipmentModal';
import { EquipmentTable } from './components/EquipmentTable';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { StatusSummary } from './components/StatusSummary';
import { ToastContainer } from './components/ToastContainer';
import { useAuth } from './hooks/useAuth';
import { useEquipment } from './hooks/useEquipment';
import { useWebSocket } from './hooks/useWebSocket';
import {
  EQUIPMENT_TYPES,
  type Equipment,
  type EquipmentPayload,
  type EquipmentStatus,
  type ToastItem,
} from './types';

export function App() {
  const { user, token, openAuthModal, logout } = useAuth();

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimers = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimers.current.delete(id);
    }
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
      toastTimers.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const {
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
  } = useEquipment(pushToast);

  const handleReconnect = useCallback(() => {
    void fetchEquipment({ silent: true });
    pushToast({
      kind: 'info',
      title: 'Live sync restored',
      description: 'Fleet inventory reconciled with database.',
    });
  }, [fetchEquipment, pushToast]);

  const { connectionState, connectedClients } = useWebSocket({
    token,
    onEvent: handleWsEvent,
    onReconnect: handleReconnect,
  });

  // UI Filters & View state
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<EquipmentStatus | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Modals & row busy state
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Equipment | null>(null);
  const [deletingItem, setDeletingItem] = useState<Equipment | null>(null);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());

  // Re-render relative timestamps gently every 30s
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const availableTypes = useMemo(() => {
    const set = new Set<string>(EQUIPMENT_TYPES);
    for (const item of items) {
      set.add(item.type);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && item.type.toLowerCase() !== typeFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = [item.name, item.type, item.serial_number ?? '', item.notes ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, typeFilter, statusFilter]);

  const hasActiveFilters =
    search.trim().length > 0 || typeFilter !== 'ALL' || statusFilter !== 'ALL';

  const clearFilters = useCallback(() => {
    setSearch('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
  }, []);

  const requireSignedIn = useCallback(
    (actionLabel: string): boolean => {
      if (user) return true;
      openAuthModal(`Please sign in as an operator to ${actionLabel}.`);
      return false;
    },
    [user, openAuthModal]
  );

  const handleAddClick = () => {
    if (!requireSignedIn('add new equipment')) return;
    setEditingItem(null);
    setIsEquipmentModalOpen(true);
  };

  const handleEditClick = (item: Equipment) => {
    if (!requireSignedIn(`edit "${item.name}"`)) return;
    setEditingItem(item);
    setIsEquipmentModalOpen(true);
  };

  const handleDeleteClick = (item: Equipment) => {
    if (!requireSignedIn(`delete "${item.name}"`)) return;
    setDeletingItem(item);
  };

  const handleStatusChange = async (item: Equipment, nextStatus: EquipmentStatus) => {
    if (item.status === nextStatus) return;
    if (!requireSignedIn(`change status for "${item.name}"`)) return;

    setUpdatingIds((prev) => new Set(prev).add(item.id));
    try {
      await updateStatus(item.id, nextStatus);
      pushToast({
        kind: 'success',
        title: `${item.name} → ${nextStatus}`,
        description: 'Broadcasted live to all connected tabs.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unable to update status.',
      });
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleModalSubmit = async (payload: EquipmentPayload) => {
    if (editingItem) {
      const updated = await updateItem(editingItem.id, payload);
      pushToast({
        kind: 'success',
        title: `Saved ${updated.name}`,
        description: 'Updated and synced across connected tabs.',
      });
    } else {
      const created = await createItem(payload);
      pushToast({
        kind: 'success',
        title: `Created ${created.name}`,
        description: `${created.type} · ${created.status}`,
      });
    }
  };

  const handleConfirmDelete = async (item: Equipment) => {
    await deleteItem(item.id);
    pushToast({
      kind: 'warning',
      title: `Deleted ${item.name}`,
      description: 'Removed from fleet registry across all tabs.',
    });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        connectionState={connectionState}
        connectedClients={connectedClients}
        user={user}
        onSignInClick={() => openAuthModal()}
        onSignOutClick={() => {
          logout();
          pushToast({
            kind: 'info',
            title: 'Signed out',
            description: 'Live dashboard remains visible in read-only mode.',
          });
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {/* Read-only notice when signed out */}
        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-4 py-2.5 text-xs text-cyan-100">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>
                Viewing fleet in <strong className="font-semibold text-white">read-only live mode</strong>.
                Sign in as an operator to add, edit, delete, or switch equipment statuses.
              </span>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25 hover:text-white cursor-pointer"
            >
              Sign in (Demo available)
            </button>
          </div>
        )}

        {/* KPI Status Summary */}
        <StatusSummary
          summary={summary}
          selectedStatus={statusFilter}
          onSelectStatus={setStatusFilter}
        />

        {/* Search / Filter / View / Add */}
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          availableTypes={availableTypes}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onAddClick={handleAddClick}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          resultCount={filteredItems.length}
          totalCount={items.length}
        />

        {/* Error Banner */}
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchEquipment()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Main Inventory View */}
        {isLoading ? (
          <div className="space-y-3 rounded-xl border border-slate-800/80 bg-slate-900/60 p-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 w-full animate-pulse rounded-lg bg-slate-800/60"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyState
            hasFilters={hasActiveFilters}
            onClearFilters={clearFilters}
            onAddClick={handleAddClick}
          />
        ) : viewMode === 'table' ? (
          <EquipmentTable
            items={filteredItems}
            highlightedIds={highlightedIds}
            updatingIds={updatingIds}
            onStatusChange={handleStatusChange}
            onEdit={handleEditClick}
            onDelete={handleDeleteClick}
          />
        ) : (
          <EquipmentGrid
            items={filteredItems}
            highlightedIds={highlightedIds}
            updatingIds={updatingIds}
            onStatusChange={handleStatusChange}
            onEdit={handleEditClick}
            onDelete={handleDeleteClick}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/70 bg-slate-950/60 py-4 text-center text-[11px] text-slate-500">
        EyeROV Equipment Tracker · Real-time WebSocket fleet sync · Open this app in two browser
        tabs to see live multi-tab updates
      </footer>

      {/* Modals */}
      <EquipmentModal
        isOpen={isEquipmentModalOpen}
        editingItem={editingItem}
        onClose={() => {
          setIsEquipmentModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleModalSubmit}
      />

      <DeleteConfirmModal
        item={deletingItem}
        onCancel={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
      />

      <AuthModal />

      {/* Live Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
