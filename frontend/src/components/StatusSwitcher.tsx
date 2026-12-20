import { EQUIPMENT_STATUSES, type EquipmentStatus } from '../types';
import { STATUS_META } from '../lib/constants';

interface StatusSwitcherProps {
  currentStatus: EquipmentStatus;
  onChange: (nextStatus: EquipmentStatus) => void;
  disabled?: boolean;
  compact?: boolean;
}

/**
 * 1-click segmented status switcher tailored for marine/ROV field operations.
 * Makes live multi-tab WebSocket sync effortless to operate and demo.
 */
export function StatusSwitcher({
  currentStatus,
  onChange,
  disabled = false,
  compact = false,
}: StatusSwitcherProps) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950/90 p-0.5"
      role="group"
      aria-label="Quick status switcher"
    >
      {EQUIPMENT_STATUSES.map((status) => {
        const meta = STATUS_META[status];
        const isActive = status === currentStatus;
        return (
          <button
            key={status}
            type="button"
            disabled={disabled || isActive}
            onClick={() => onChange(status)}
            title={`Set status to ${meta.label} — ${meta.description}`}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1 rounded-md border font-mono text-[10px] font-semibold uppercase tracking-wide transition ${
              compact ? 'px-2 py-1' : 'px-2.5 py-1'
            } ${
              isActive
                ? `${meta.activeSegmentClass} cursor-default`
                : 'border-transparent text-slate-500 hover:bg-slate-800/80 hover:text-slate-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActive ? meta.dotClass : 'bg-slate-600'
              }`}
            />
            <span>{meta.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
