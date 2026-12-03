import { useEffect, useState, useSyncExternalStore } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import {
  formatRemaining,
  getSessionIdleUi,
  remainingGraceMs,
  subscribeSessionIdleUi,
} from '../../utils/sessionIdle';

function useSessionIdleUi() {
  return useSyncExternalStore(subscribeSessionIdleUi, getSessionIdleUi, getSessionIdleUi);
}

export default function SessionKeepAliveModal({ onKeepAlive, onLogout, keepingAlive = false }) {
  const ui = useSessionIdleUi();
  const [graceMs, setGraceMs] = useState(null);

  useEffect(() => {
    if (ui.phase !== 'warning') {
      setGraceMs(null);
      return undefined;
    }
    const tick = () => setGraceMs(remainingGraceMs());
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [ui.phase, ui.warningEndsAt]);

  if (ui.phase !== 'warning') return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-keepalive-title"
        className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h2 id="session-keepalive-title" className="text-lg font-semibold text-gray-900">
              Are you still there?
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Your session is about to end due to inactivity. Choose yes to stay signed in.
              A new secure session token will be issued by the server.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">Auto logout in</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-amber-900">
            {formatRemaining(graceMs ?? 0)}
          </p>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={keepingAlive}
            onClick={onLogout}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Sign out
          </button>
          <button
            type="button"
            disabled={keepingAlive}
            onClick={onKeepAlive}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {keepingAlive ? <Loader2 size={16} className="animate-spin" /> : null}
            Yes, keep session active
          </button>
        </div>
      </div>
    </div>
  );
}
