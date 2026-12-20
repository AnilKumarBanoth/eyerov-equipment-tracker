import type { EquipmentStatus } from '../types';

export interface StatusMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  activeSegmentClass: string;
  cardAccentClass: string;
}

export const STATUS_META: Record<EquipmentStatus, StatusMeta> = {
  AVAILABLE: {
    label: 'Available',
    shortLabel: 'AVAIL',
    description: 'Inspected and ready for mobilization',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
    activeSegmentClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50 shadow-[0_0_12px_-3px_rgba(52,211,153,0.5)]',
    cardAccentClass: 'border-emerald-500/30 hover:border-emerald-400/50',
  },
  DEPLOYED: {
    label: 'Deployed',
    shortLabel: 'DEPL',
    description: 'Active in water or field operations',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    dotClass: 'bg-cyan-400',
    activeSegmentClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50 shadow-[0_0_12px_-3px_rgba(34,211,238,0.55)]',
    cardAccentClass: 'border-cyan-500/30 hover:border-cyan-400/50',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    shortLabel: 'MAINT',
    description: 'Under calibration, repair, or bench check',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
    activeSegmentClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50 shadow-[0_0_12px_-3px_rgba(251,191,36,0.45)]',
    cardAccentClass: 'border-amber-500/30 hover:border-amber-400/50',
  },
  OFFLINE: {
    label: 'Offline',
    shortLabel: 'OFF',
    description: 'Out of service or awaiting spare parts',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-400',
    activeSegmentClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50 shadow-[0_0_12px_-3px_rgba(251,113,133,0.45)]',
    cardAccentClass: 'border-rose-500/30 hover:border-rose-400/50',
  },
};

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatExactTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

// Per-tab unique client ID so WS events can distinguish local vs remote tab edits
export const TAB_CLIENT_ID = (() => {
  const key = 'eyerov_tab_client_id';
  try {
    let existing = sessionStorage.getItem(key);
    if (!existing) {
      existing =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tab-${Math.random().toString(36).slice(2)}-${Date.now()}`;
      sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `tab-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  }
})();

export const DEMO_CREDENTIALS = {
  email: 'operator@eyerov.local',
  password: 'EyeROV@2026',
};
