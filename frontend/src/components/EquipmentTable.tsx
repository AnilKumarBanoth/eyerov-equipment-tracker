import { Pencil, Trash2 } from 'lucide-react';
import type { Equipment, EquipmentStatus } from '../types';
import { formatExactTime, formatRelativeTime, STATUS_META } from '../lib/constants';
import { EquipmentTypeIcon } from './EquipmentTypeIcon';
import { StatusSwitcher } from './StatusSwitcher';

interface EquipmentTableProps {
  items: Equipment[];
  highlightedIds: Record<string, number>;
  updatingIds: Set<string>;
  onStatusChange: (item: Equipment, status: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
}

export function EquipmentTable({
  items,
  highlightedIds,
  updatingIds,
  onStatusChange,
  onEdit,
  onDelete,
}: EquipmentTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3">Equipment</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Quick Switch (1-Click)</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((item) => {
              const meta = STATUS_META[item.status];
              const flashKey = highlightedIds[item.id];
              const isUpdating = updatingIds.has(item.id);

              return (
                <tr
                  key={`${item.id}-${flashKey ?? 'base'}`}
                  className={`group transition-colors hover:bg-slate-800/40 ${
                    flashKey ? 'animate-ws-flash' : ''
                  }`}
                >
                  {/* Name + Serial + Notes */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-950/80">
                        <EquipmentTypeIcon type={item.type} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-100">
                            {item.name}
                          </span>
                          {item.serial_number && (
                            <span className="hidden rounded border border-slate-700/80 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
                              {item.serial_number}
                            </span>
                          )}
                        </div>
                        {item.notes ? (
                          <p className="mt-0.5 max-w-xs truncate text-xs text-slate-400" title={item.notes}>
                            {item.notes}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-600">No operational notes</p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Type */}
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center rounded-md border border-slate-700/70 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200">
                      {item.type}
                    </span>
                  </td>

                  {/* Current Status Badge */}
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${meta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                      {item.status}
                    </span>
                  </td>

                  {/* 1-Click Quick Status Switcher */}
                  <td className="px-4 py-3.5">
                    <StatusSwitcher
                      currentStatus={item.status}
                      disabled={isUpdating}
                      compact
                      onChange={(nextStatus) => onStatusChange(item, nextStatus)}
                    />
                  </td>

                  {/* Updated timestamp */}
                  <td className="px-4 py-3.5">
                    <span
                      className="font-mono text-xs text-slate-400"
                      title={formatExactTime(item.updated_at)}
                    >
                      {formatRelativeTime(item.updated_at)}
                    </span>
                  </td>

                  {/* Edit / Delete */}
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-800/60 text-slate-300 transition hover:border-cyan-500/50 hover:bg-cyan-500/15 hover:text-cyan-200 cursor-pointer"
                        title={`Edit ${item.name}`}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-800/60 text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                        title={`Delete ${item.name}`}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
