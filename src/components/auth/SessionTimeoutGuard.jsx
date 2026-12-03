import useSessionTimeout from '../../hooks/useSessionTimeout';
import SessionKeepAliveModal from './SessionKeepAliveModal';

/** Mount once under the app router to enforce idle / JWT session timeout. */
export default function SessionTimeoutGuard() {
  const { keepingAlive, keepAlive, logoutNow } = useSessionTimeout();

  return (
    <SessionKeepAliveModal
      keepingAlive={keepingAlive}
      onKeepAlive={keepAlive}
      onLogout={logoutNow}
    />
  );
}
