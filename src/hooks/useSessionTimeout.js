import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import axiosInstance, { endSession } from '../api/axiosInstance';
import API_ROUTES from '../api/apiRoutes';
import { loginSuccess } from '../redux/slices/authSlice';
import {
  clearLastActivity,
  clearSessionIdlePolicy,
  idleTimeoutMsFromMinutes,
  readLastActivity,
  setSessionIdlePolicy,
  setSessionIdleUi,
  writeLastActivity,
} from '../utils/sessionIdle';

const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
const POLICY_POLL_MS = 60_000;
const TOUCH_THROTTLE_MS = 20_000;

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
 * Website-only HIPAA idle session guard.
 * Idle + 30s keep-alive grace are enforced by the backend web session store;
 * "Yes, keep session active" requests a fresh JWT from /auth/session/keepalive.
 */
export default function useSessionTimeout() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const authChecked = useSelector((state) => state.auth.authChecked);
  const user = useSelector((state) => state.auth.user);

  const idleTimerRef = useRef(null);
  const graceTimerRef = useRef(null);
  const absoluteTimerRef = useRef(null);
  const policyPollRef = useRef(null);
  const endingRef = useRef(false);
  const warningRef = useRef(false);
  const lastTouchRef = useRef(0);
  const policyRef = useRef({
    hipaaAutoLogoutEnabled: false,
    idleTimeoutMinutes: 15,
    graceSeconds: 30,
  });

  const [keepingAlive, setKeepingAlive] = useState(false);

  const expireSession = useCallback((message) => {
    if (endingRef.current) return;
    endingRef.current = true;
    warningRef.current = false;
    clearLastActivity();
    clearSessionIdlePolicy();
    if (message) toast.info(message);
    endSession();
  }, []);

  const clearIdleTimer = () => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  };

  const clearGraceTimer = () => {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
  };

  const clearAbsoluteTimer = () => {
    if (absoluteTimerRef.current) {
      clearTimeout(absoluteTimerRef.current);
      absoluteTimerRef.current = null;
    }
  };

  const publishPolicy = useCallback(() => {
    if (!policyRef.current.hipaaAutoLogoutEnabled) {
      clearSessionIdlePolicy();
      return;
    }
    setSessionIdlePolicy({
      enabled: true,
      idleTimeoutMinutes: policyRef.current.idleTimeoutMinutes,
      graceSeconds: policyRef.current.graceSeconds,
    });
  }, []);

  const enterWarning = useCallback(() => {
    if (endingRef.current || warningRef.current) return;
    warningRef.current = true;
    clearIdleTimer();
    const graceMs = Math.max(5, Number(policyRef.current.graceSeconds || 30)) * 1000;
    const warningEndsAt = Date.now() + graceMs;
    setSessionIdleUi({ phase: 'warning', warningEndsAt });
    clearGraceTimer();
    graceTimerRef.current = setTimeout(() => {
      expireSession('Your session timed out due to inactivity. Please sign in again.');
    }, graceMs);
  }, [expireSession]);

  const armIdleTimer = useCallback(() => {
    clearIdleTimer();
    if (!policyRef.current.hipaaAutoLogoutEnabled || warningRef.current || endingRef.current) return;

    const timeoutMs = idleTimeoutMsFromMinutes(policyRef.current.idleTimeoutMinutes);
    const last = readLastActivity() || Date.now();
    const elapsed = Date.now() - last;
    if (elapsed >= timeoutMs) {
      enterWarning();
      return;
    }

    writeLastActivity(last);
    publishPolicy();
    idleTimerRef.current = setTimeout(() => {
      enterWarning();
    }, timeoutMs - elapsed);
  }, [enterWarning, publishPolicy]);

  const touchServerActivity = useCallback(async () => {
    if (!policyRef.current.hipaaAutoLogoutEnabled || warningRef.current || endingRef.current) return;
    const now = Date.now();
    if (now - lastTouchRef.current < TOUCH_THROTTLE_MS) return;
    lastTouchRef.current = now;
    try {
      await axiosInstance.post(API_ROUTES.SESSION.TOUCH, {}, { skipErrorToast: true });
    } catch {
      /* ignore — idle enforcement still happens on later requests */
    }
  }, []);

  const keepAlive = useCallback(async () => {
    if (keepingAlive || endingRef.current) return;
    setKeepingAlive(true);
    try {
      const response = await axiosInstance.post(API_ROUTES.SESSION.KEEPALIVE, {}, { skipErrorToast: true });
      const data = response.data?.data || {};
      const token = data.token;
      if (!token) throw new Error('No token returned');

      // Merge onto the existing user so keep-alive never drops flags the UI
      // depends on (e.g. lmsEnabled for LMS / Training sidebar) if the payload is partial.
      const nextUser = data.user
        ? {
          ...user,
          ...data.user,
          lmsEnabled: data.user.lmsEnabled ?? user?.lmsEnabled,
          moduleAccess: data.user.moduleAccess ?? user?.moduleAccess,
        }
        : user;
      if (nextUser) {
        dispatch(loginSuccess({ user: nextUser, token }));
      } else {
        localStorage.setItem('token', token);
      }

      warningRef.current = false;
      clearGraceTimer();
      writeLastActivity(Date.now());
      setSessionIdleUi({ phase: 'idle', warningEndsAt: null });
      publishPolicy();
      armIdleTimer();
      toast.success(response.data?.message || 'Session extended');
    } catch (error) {
      expireSession(error.response?.data?.message || 'Unable to extend session. Please sign in again.');
    } finally {
      setKeepingAlive(false);
    }
  }, [armIdleTimer, dispatch, expireSession, keepingAlive, publishPolicy, user]);

  const logoutNow = useCallback(() => {
    expireSession('You have been signed out.');
  }, [expireSession]);

  useEffect(() => {
    if (!isAuthenticated || !authChecked) {
      clearSessionIdlePolicy();
      return undefined;
    }

    endingRef.current = false;
    warningRef.current = false;
    setSessionIdleUi({ phase: 'idle', warningEndsAt: null });
    // Authenticated mount / re-login must not reuse a stale idle timestamp.
    writeLastActivity(Date.now());

    const armAbsoluteTimer = () => {
      clearAbsoluteTimer();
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

    const applyPolicy = (policy) => {
      policyRef.current = {
        hipaaAutoLogoutEnabled: Boolean(policy?.hipaaAutoLogoutEnabled),
        idleTimeoutMinutes: Number(policy?.idleTimeoutMinutes) || 15,
        graceSeconds: Number(policy?.graceSeconds) || 30,
      };
      if (!policyRef.current.hipaaAutoLogoutEnabled) {
        clearIdleTimer();
        clearGraceTimer();
        warningRef.current = false;
        clearLastActivity();
        clearSessionIdlePolicy();
        return;
      }
      // Keep existing activity stamp if this is mid-session; otherwise start fresh.
      if (!readLastActivity()) writeLastActivity(Date.now());
      publishPolicy();
      if (!warningRef.current) armIdleTimer();
    };

    const loadPolicy = async () => {
      try {
        const response = await axiosInstance.get(API_ROUTES.SECURITY.SESSION_POLICY, {
          skipErrorToast: true,
        });
        if (endingRef.current) return;
        applyPolicy(response.data?.data || {});
      } catch {
        /* keep last known policy */
      }
    };

    const onActivity = () => {
      if (endingRef.current || warningRef.current) return;
      if (!policyRef.current.hipaaAutoLogoutEnabled) return;
      writeLastActivity();
      armIdleTimer();
      touchServerActivity();
    };

    const onPageHide = () => {
      if (!policyRef.current.hipaaAutoLogoutEnabled || warningRef.current) return;
      writeLastActivity();
    };

    armAbsoluteTimer();
    loadPolicy();
    policyPollRef.current = setInterval(loadPolicy, POLICY_POLL_MS);

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, onActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', onActivity);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    return () => {
      clearIdleTimer();
      clearGraceTimer();
      clearAbsoluteTimer();
      clearSessionIdlePolicy();
      if (policyPollRef.current) {
        clearInterval(policyPollRef.current);
        policyPollRef.current = null;
      }
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
      document.removeEventListener('visibilitychange', onActivity);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, [armIdleTimer, authChecked, expireSession, isAuthenticated, publishPolicy, touchServerActivity]);

  return {
    keepingAlive,
    keepAlive,
    logoutNow,
  };
}
