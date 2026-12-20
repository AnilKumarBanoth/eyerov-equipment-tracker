import { Anchor, LogIn, LogOut, Radio, ShieldCheck, Users, Wifi, WifiOff } from 'lucide-react';
import type { User, WsConnectionState } from '../types';

interface HeaderProps {
  connectionState: WsConnectionState;
  connectedClients: number;
  user: User | null;
  onSignInClick: () => void;
  onSignOutClick: () => void;
}

export function Header({
  connectionState,
  connectedClients,
  user,
  onSignInClick,
  onSignOutClick,
}: HeaderProps) {
  const statusConfig = {
    connected: {
      label: 'Live Sync Connected',
      pillClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
      dotClass: 'bg-emerald-400',
      icon: Wifi,
      pulse: true,
    },
    connecting: {
      label: 'Connecting...',
      pillClass: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
      dotClass: 'bg-cyan-400',
      icon: Radio,
      pulse: true,
    },
    reconnecting: {
      label: 'Reconnecting...',
      pillClass: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
      dotClass: 'bg-amber-400',
      icon: Radio,
      pulse: true,
    },
    disconnected: {
      label: 'Sync Disconnected',
      pillClass: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
      dotClass: 'bg-rose-400',
      icon: WifiOff,
      pulse: false,
    },
  }[connectionState];

  const StatusIcon = statusConfig.icon;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/20 to-slate-900 shadow-[0_0_24px_-6px_rgba(34,211,238,0.55)]">
            <Anchor className="h-5 w-5 text-cyan-300" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                EyeROV Equipment Tracker
              </h1>
              <span className="hidden rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-cyan-300 sm:inline-block">
                OPS v1.0
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Subsea robotics fleet &amp; field asset console
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Live WS Status Pill */}
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${statusConfig.pillClass}`}
            role="status"
            aria-live="polite"
            title="Real-time WebSocket synchronization status"
          >
            <span className="relative flex h-2 w-2">
              {statusConfig.pulse && (
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${statusConfig.dotClass}`}
                />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${statusConfig.dotClass}`} />
            </span>
            <StatusIcon className="h-3.5 w-3.5" />
            <span>{statusConfig.label}</span>
            {connectionState === 'connected' && connectedClients > 0 && (
              <span className="ml-0.5 inline-flex items-center gap-1 border-l border-emerald-500/30 pl-2 font-mono text-[11px] text-emerald-200/90">
                <Users className="h-3 w-3" />
                {connectedClients}
              </span>
            )}
          </div>

          {/* Auth Control */}
          {user ? (
            <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/90 py-1 pl-3 pr-1.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                <div className="hidden text-left sm:block">
                  <div className="text-xs font-medium leading-tight text-slate-100">
                    {user.name}
                  </div>
                  <div className="font-mono text-[10px] leading-tight text-slate-400">
                    {user.role.toUpperCase()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOutClick}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 hover:text-white cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInClick}
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-medium text-cyan-200 transition hover:border-cyan-400/70 hover:bg-cyan-500/25 hover:text-white cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Operator Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
