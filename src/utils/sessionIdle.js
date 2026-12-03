/** Shared website idle-session helpers (HIPAA auto-logout). */

export const LAST_ACTIVITY_KEY = 'sessionLastActivityAt';

let policy = {
  enabled: false,
  idleTimeoutMinutes: 15,
  graceSeconds: 30,
};

let uiState = {
  phase: 'idle', // idle | warning | ending
  warningEndsAt: null,
};

const policyListeners = new Set();
const uiListeners = new Set();

export function getSessionIdlePolicy() {
  return policy;
}

export function subscribeSessionIdlePolicy(listener) {
  policyListeners.add(listener);
  return () => policyListeners.delete(listener);
}

export function setSessionIdlePolicy(next) {
  policy = {
    enabled: Boolean(next?.enabled),
    idleTimeoutMinutes: Math.max(1, Number(next?.idleTimeoutMinutes) || 15),
    graceSeconds: Math.max(5, Number(next?.graceSeconds) || 30),
  };
  policyListeners.forEach((listener) => listener());
}

export function clearSessionIdlePolicy() {
  setSessionIdlePolicy({ enabled: false, idleTimeoutMinutes: 15, graceSeconds: 30 });
  setSessionIdleUi({ phase: 'idle', warningEndsAt: null });
}

export function getSessionIdleUi() {
  return uiState;
}

export function subscribeSessionIdleUi(listener) {
  uiListeners.add(listener);
  return () => uiListeners.delete(listener);
}

export function setSessionIdleUi(next) {
  uiState = {
    phase: next?.phase || 'idle',
    warningEndsAt: next?.warningEndsAt ?? null,
  };
  uiListeners.forEach((listener) => listener());
}

export function writeLastActivity(ts = Date.now()) {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
  } catch {
    /* ignore */
  }
}

export function readLastActivity() {
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function clearLastActivity() {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    /* ignore */
  }
}

export function idleTimeoutMsFromMinutes(minutes) {
  return Math.max(60_000, Number(minutes || 15) * 60_000);
}

export function remainingIdleMs(now = Date.now()) {
  if (!policy.enabled) return null;
  if (uiState.phase === 'warning' && uiState.warningEndsAt) {
    return 0;
  }
  const last = readLastActivity() || now;
  return Math.max(0, last + idleTimeoutMsFromMinutes(policy.idleTimeoutMinutes) - now);
}

export function remainingGraceMs(now = Date.now()) {
  if (!policy.enabled || uiState.phase !== 'warning' || !uiState.warningEndsAt) return null;
  return Math.max(0, uiState.warningEndsAt - now);
}

export function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(Number(ms) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
