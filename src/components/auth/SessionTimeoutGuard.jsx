import useSessionTimeout from '../../hooks/useSessionTimeout';

/** Mount once under the app router to enforce idle / JWT session timeout. */
export default function SessionTimeoutGuard() {
  useSessionTimeout();
  return null;
}
