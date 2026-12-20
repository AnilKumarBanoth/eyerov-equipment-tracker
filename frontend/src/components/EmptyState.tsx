import { PackageSearch, Plus, RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  hasFilters: boolean;
  onClearFilters: () => void;
  onAddClick: () => void;
}

export function EmptyState({
  hasFilters,
  onClearFilters,
  onAddClick,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/50 px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-950/90 text-slate-400">
        <PackageSearch className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-white">
        {hasFilters ? 'No matching equipment found' : 'No equipment registered yet'}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-slate-400">
        {hasFilters
          ? 'Try adjusting your search query or clearing your active type and status filters.'
          : 'Add your first ROV, tether, sonar unit, or battery pack to start tracking live fleet status.'}
      </p>
      <div className="mt-6 flex items-center gap-2.5">
        {hasFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset Filters</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onAddClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add First Asset</span>
          </button>
        )}
      </div>
    </div>
  );
}
