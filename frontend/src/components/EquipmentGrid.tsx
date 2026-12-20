import { Clock, Hash, Pencil, Trash2 } from 'lucide-react';
import type { Equipment, EquipmentStatus } from '../types';
import { formatExactTime, formatRelativeTime, STATUS_META } from '../lib/constants';
import { EquipmentTypeIcon } from './EquipmentTypeIcon';
import { StatusSwitcher } from './StatusSwitcher';

interface EquipmentGridProps {
  items: Equipment[];
  highlightedIds: Record<string, number>;
  updatingIds: Set<string>;
  onStatusChange: (item: Equipment, status: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
}

export function EquipmentGrid({
  items,
  highlightedIds,
  updatingIds,
  onStatusChange,
  onEdit,
  onDelete,
}: EquipmentGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const meta = STATUS_META[item.status];
        const flashKey = highlightedIds[item.id];
        const isUpdating = updatingIds.has(item.id);

        return (
          <article
            key={`${item.id}-${flashKey ?? 'base'}`}
            className={`flex flex-col justify-between rounded-xl border bg-slate-900/75 p-4 backdrop-blur-sm transition-all ${
              meta.cardAccentClass
            } ${flashKey ? 'animate-ws-flash' : ''}`}
          >
            <div>
              {/* Top Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-950/90">
                    <EquipmentTypeIcon type={item.type} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-white">
                      {item.name}
                    </h3>
                    <span className="mt-0.5 inline-block text-xs font-medium text-slate-400">
                      {item.type}
                    </span>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider ${meta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {item.status}
                </span>
              </div>

              {/* Serial & Notes */}
              <div className="mt-3 space-y-2">
                {item.serial_number && (
                  <div className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    <Hash className="h-3 w-3 text-slate-500" />
                    {item.serial_number}
                  </div>
                )}
                <p className="line-clamp-2 min-h-[2rem] text-xs leading-relaxed text-slate-400">
                  {item.notes || 'No operational notes recorded.'}
                </p>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between gap-2">
                <StatusSwitcher
                  currentStatus={item.status}
                  disabled={isUpdating}
                  compact
                  onChange={(nextStatus) => onStatusChange(item, nextStatus)}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span
                  className="inline-flex items-center gap-1 font-mono text-[11px]"
                  title={formatExactTime(item.updated_at)}
                >
                  <Clock className="h-3 w-3" />
                  {formatRelativeTime(item.updated_at)}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-800/60 px-2 py-1 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:bg-cyan-500/15 hover:text-cyan-200 cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-800/60 px-2 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
