import { LayoutGrid, List, Plus, Search, X } from 'lucide-react';
import { EQUIPMENT_STATUSES, type EquipmentStatus } from '../types';
import { STATUS_META } from '../lib/constants';

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  statusFilter: EquipmentStatus | 'ALL';
  onStatusFilterChange: (value: EquipmentStatus | 'ALL') => void;
  availableTypes: string[];
  viewMode: 'table' | 'cards';
  onViewModeChange: (mode: 'table' | 'cards') => void;
  onAddClick: () => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  resultCount: number;
  totalCount: number;
}

export function FilterBar({
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  availableTypes,
  viewMode,
  onViewModeChange,
  onAddClick,
  hasActiveFilters,
  onClearFilters,
  resultCount,
  totalCount,
}: FilterBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between">
      {/* Search & Filters */}
      <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, type, serial, or notes..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 py-2 pl-9 pr-8 text-sm text-slate-100 placeholder-slate-500 transition focus:border-cyan-500/70 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            aria-label="Search equipment"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => onTypeFilterChange(e.target.value)}
          className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-sm text-slate-200 transition focus:border-cyan-500/70 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          aria-label="Filter by equipment type"
        >
          <option value="ALL">All Types</option>
          {availableTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value as EquipmentStatus | 'ALL')}
          className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-sm text-slate-200 transition focus:border-cyan-500/70 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          aria-label="Filter by equipment status"
        >
          <option value="ALL">All Statuses</option>
          {EQUIPMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_META[status].label}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700/70 bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Right actions */}
      <div className="flex items-center justify-between gap-2.5 lg:justify-end">
        <span className="font-mono text-xs text-slate-400">
          Showing <span className="text-slate-200">{resultCount}</span>/{totalCount}
        </span>

        <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-950/80 p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              viewMode === 'table'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            aria-label="Table view"
            title="Table view"
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Table</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('cards')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              viewMode === 'cards'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            aria-label="Card view"
            title="Card view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cards</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onAddClick}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 shadow-[0_0_20px_-6px_rgba(34,211,238,0.8)] transition hover:bg-cyan-400 active:scale-[0.98] cursor-pointer"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Add Equipment</span>
        </button>
      </div>
    </div>
  );
}
