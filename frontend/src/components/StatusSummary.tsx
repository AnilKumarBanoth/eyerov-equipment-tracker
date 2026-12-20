import { Activity, CheckCircle2, Layers, PowerOff, Wrench } from 'lucide-react';
import type { EquipmentStatus, EquipmentSummary } from '../types';

interface StatusSummaryProps {
  summary: EquipmentSummary;
  selectedStatus: EquipmentStatus | 'ALL';
  onSelectStatus: (status: EquipmentStatus | 'ALL') => void;
}

export function StatusSummary({
  summary,
  selectedStatus,
  onSelectStatus,
}: StatusSummaryProps) {
  const cards: Array<{
    key: EquipmentStatus | 'ALL';
    label: string;
    value: number;
    icon: typeof Layers;
    activeClass: string;
    iconClass: string;
    subtext: string;
  }> = [
    {
      key: 'ALL',
      label: 'Total Assets',
      value: summary.total,
      icon: Layers,
      activeClass: 'border-slate-500/70 bg-slate-800/80 ring-1 ring-slate-400/40',
      iconClass: 'text-slate-300 bg-slate-800 border-slate-700',
      subtext: 'All tracked inventory',
    },
    {
      key: 'AVAILABLE',
      label: 'Available',
      value: summary.AVAILABLE,
      icon: CheckCircle2,
      activeClass: 'border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/35',
      iconClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
      subtext: 'Ready for dispatch',
    },
    {
      key: 'DEPLOYED',
      label: 'Deployed',
      value: summary.DEPLOYED,
      icon: Activity,
      activeClass: 'border-cyan-500/60 bg-cyan-500/10 ring-1 ring-cyan-500/35',
      iconClass: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
      subtext: 'Active in water',
    },
    {
      key: 'MAINTENANCE',
      label: 'Maintenance',
      value: summary.MAINTENANCE,
      icon: Wrench,
      activeClass: 'border-amber-500/60 bg-amber-500/10 ring-1 ring-amber-500/35',
      iconClass: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
      subtext: 'Service / calibration',
    },
    {
      key: 'OFFLINE',
      label: 'Offline',
      value: summary.OFFLINE,
      icon: PowerOff,
      activeClass: 'border-rose-500/60 bg-rose-500/10 ring-1 ring-rose-500/35',
      iconClass: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
      subtext: 'Out of service',
    },
  ];

  return (
    <section
      aria-label="Equipment status summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = selectedStatus === card.key;
        const pct =
          card.key !== 'ALL' && summary.total > 0
            ? Math.round((card.value / summary.total) * 100)
            : null;

        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectStatus(isActive && card.key !== 'ALL' ? 'ALL' : card.key)}
            className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all cursor-pointer ${
              isActive
                ? card.activeClass
                : 'border-slate-800/80 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400 group-hover:text-slate-300">
                {card.label}
              </span>
              <span className={`rounded-lg border p-1.5 ${card.iconClass}`}>
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {card.value}
              </span>
              {pct !== null ? (
                <span className="font-mono text-[11px] text-slate-400">{pct}%</span>
              ) : (
                <span className="text-[11px] text-slate-500">Fleet</span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{card.subtext}</p>
          </button>
        );
      })}
    </section>
  );
}
