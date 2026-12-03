import { useEffect, useState, useSyncExternalStore } from 'react';
import { Clock3 } from 'lucide-react';
import {
  formatRemaining,
  getSessionIdlePolicy,
  getSessionIdleUi,
  remainingGraceMs,
  remainingIdleMs,
  subscribeSessionIdlePolicy,
  subscribeSessionIdleUi,
} from '../../utils/sessionIdle';

function useSessionIdlePolicy() {
  return useSyncExternalStore(subscribeSessionIdlePolicy, getSessionIdlePolicy, getSessionIdlePolicy);
}

function useSessionIdleUi() {
  return useSyncExternalStore(subscribeSessionIdleUi, getSessionIdleUi, getSessionIdleUi);
}

/** Header countdown shown only when HIPAA website idle logout is enabled. */
export default function SessionIdleTimer() {
  const policy = useSessionIdlePolicy();
  const ui = useSessionIdleUi();
  const [remainingMs, setRemainingMs] = useState(null);

  useEffect(() => {
    if (!policy.enabled) {
      setRemainingMs(null);
      return undefined;
    }

    const tick = () => {
      if (ui.phase === 'warning') {
        setRemainingMs(remainingGraceMs());
        return;
      }
      setRemainingMs(remainingIdleMs());
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [policy.enabled, policy.idleTimeoutMinutes, policy.graceSeconds, ui.phase, ui.warningEndsAt]);

  if (!policy.enabled || remainingMs == null) return null;

  const inWarning = ui.phase === 'warning';
  const urgent = inWarning || remainingMs <= 60_000;
  const warning = !urgent && remainingMs <= 2 * 60_000;

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums ${
        urgent
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : warning
            ? 'border-amber-200 bg-amber-50 text-amber-800'
            : 'border-slate-200 bg-slate-50 text-slate-700'
      }`}
      title={inWarning
        ? 'Confirm keep-alive to stay signed in'
        : `Session ends after ${policy.idleTimeoutMinutes} minutes of inactivity`}
      aria-label={`${inWarning ? 'Grace timer' : 'Session idle timer'} ${formatRemaining(remainingMs)}`}
    >
      <Clock3 size={14} className="shrink-0" />
      <span className="hidden sm:inline">{inWarning ? 'Confirm' : 'Session'}</span>
      <span>{formatRemaining(remainingMs)}</span>
    </div>
  );
}
