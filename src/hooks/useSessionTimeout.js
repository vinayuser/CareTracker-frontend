import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { endSession } from '../api/axiosInstance';

/** Idle timeout before automatic logout (default 30 minutes). */
const IDLE_TIMEOUT_MS = Math.max(
  60_000,
  Number(import.meta.env.VITE_SESSION_IDLE_MINUTES || 30) * 60_000,
);

const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];

function readJwtExpiryMs(token) {
  if (!token) return null;
  try {
    const parts = String(token).split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!payload?.exp) return null;
    return Number(payload.exp) * 1000;
  } catch {
    return null;
  }
}

/**
 * Logs out agency / admin / caregiver / client users when:
 * - they are idle past the configured timeout, or
 * - their JWT absolute expiry is reached.
 */
export default function useSessionTimeout() {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const authChecked = useSelector((state) => state.auth.authChecked);
  const idleTimerRef = useRef(null);
  const absoluteTimerRef = useRef(null);
  const endingRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !authChecked) return undefined;

    endingRef.current = false;

    const expireSession = (message) => {
      if (endingRef.current) return;
      endingRef.current = true;
      toast.info(message);
      endSession();
    };

    const clearTimers = () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      if (absoluteTimerRef.current) {
        clearTimeout(absoluteTimerRef.current);
        absoluteTimerRef.current = null;
      }
    };

    const armIdleTimer = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        expireSession('Your session timed out due to inactivity. Please sign in again.');
      }, IDLE_TIMEOUT_MS);
    };

    const armAbsoluteTimer = () => {
      const token = localStorage.getItem('token');
      const expMs = readJwtExpiryMs(token);
      if (!expMs) return;
      const delay = expMs - Date.now();
      if (delay <= 0) {
        expireSession('Your session has expired. Please sign in again.');
        return;
      }
      absoluteTimerRef.current = setTimeout(() => {
        expireSession('Your session has expired. Please sign in again.');
      }, delay);
    };

    const onActivity = () => {
      if (endingRef.current) return;
      armIdleTimer();
    };

    armIdleTimer();
    armAbsoluteTimer();
    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, onActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', onActivity);

    return () => {
      clearTimers();
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
      document.removeEventListener('visibilitychange', onActivity);
    };
  }, [isAuthenticated, authChecked]);
}
