import { AlertCircle, CheckCircle2, Info, Radio, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const style = {
          live: {
            border: 'border-cyan-500/50 bg-slate-900/95 shadow-[0_10px_30px_-10px_rgba(34,211,238,0.45)]',
            icon: Radio,
            iconClass: 'text-cyan-300',
          },
          success: {
            border: 'border-emerald-500/45 bg-slate-900/95',
            icon: CheckCircle2,
            iconClass: 'text-emerald-300',
          },
          error: {
            border: 'border-rose-500/45 bg-slate-900/95',
            icon: AlertCircle,
            iconClass: 'text-rose-300',
          },
          warning: {
            border: 'border-amber-500/45 bg-slate-900/95',
            icon: AlertCircle,
            iconClass: 'text-amber-300',
          },
          info: {
            border: 'border-slate-700 bg-slate-900/95',
            icon: Info,
            iconClass: 'text-sky-300',
          },
        }[toast.kind];

        const Icon = style.icon;

        return (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 backdrop-blur-md ${style.border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {toast.kind === 'live' && (
                  <span className="rounded bg-cyan-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-cyan-300">
                    LIVE
                  </span>
                )}
                <p className="truncate text-xs font-semibold text-white">{toast.title}</p>
              </div>
              {toast.description && (
                <p className="mt-0.5 text-[11px] text-slate-300">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
