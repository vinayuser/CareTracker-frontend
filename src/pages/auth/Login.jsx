import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import CareTrackerLogo from '../../components/brand/CareTrackerLogo';
import LoginHeroPanel from '../../components/auth/LoginHeroPanel';
import LoginHeroBackground from '../../components/auth/LoginHeroBackground';
import OtpCodeInput from '../../components/auth/OtpCodeInput';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import { loginSuccess } from '../../redux/slices/authSlice';
import { getHomeRouteForRole } from '../../utils/auth';
import { ROUTES } from '../../routes/routes';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-11 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10';

export default function Login() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [factorMode, setFactorMode] = useState('app'); // app | backup
  const [code, setCode] = useState('');
  const [backupCode, setBackupCode] = useState('');

  const finishLogin = (payload) => {
    dispatch(loginSuccess(payload));
    navigate(getHomeRouteForRole(payload.user?.role), { replace: true });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      const response = await axiosInstance.post(API_ROUTES.LOGIN, {
        email: email.trim(),
        password,
      }, { skipErrorToast: true });
      const data = response.data?.data;
      if (data?.requiresTwoFactor && data?.twoFactorToken) {
        setTwoFactorToken(data.twoFactorToken);
        setFactorMode('app');
        setCode('');
        setBackupCode('');
        setError('');
      } else if (data?.token) {
        finishLogin(data);
      } else {
        setError('Login failed. Please try again.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email, username, or password.');
    }

    setLoading(false);
  };

  const handleTwoFactorSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const payload = { twoFactorToken };
      if (factorMode === 'backup') {
        payload.backupCode = backupCode.trim();
      } else {
        payload.code = code;
      }
      const response = await axiosInstance.post(API_ROUTES.LOGIN_2FA, payload, { skipErrorToast: true });
      const data = response.data?.data;
      if (data?.token) {
        finishLogin(data);
      } else {
        setError('Could not verify code.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid code.');
    }
    setLoading(false);
  };

  const requestRecoveryEmail = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await axiosInstance.post(
        API_ROUTES.TWO_FACTOR.RECOVERY_REQUEST,
        { twoFactorToken },
        { skipErrorToast: true },
      );
      setInfo('If an account matches, a recovery email has been sent. Check your inbox.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send recovery email.');
    }
    setLoading(false);
  };

  const backToPassword = () => {
    setTwoFactorToken('');
    setFactorMode('app');
    setCode('');
    setBackupCode('');
    setError('');
    setInfo('');
  };

  const canSubmitFactor = factorMode === 'backup'
    ? backupCode.replace(/[^a-zA-Z0-9]/g, '').length >= 8
    : code.length === 6;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <LoginHeroPanel />

      <div className="relative flex min-h-screen flex-1 flex-col overflow-hidden">
        <div className="relative h-44 shrink-0 overflow-hidden lg:hidden">
          <LoginHeroBackground />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-50 via-sidebar/60 to-sidebar/80" />
          <div className="absolute bottom-4 left-6">
            <Link to={ROUTES.HOME} className="inline-flex w-fit">
              <CareTrackerLogo size="md" tagline="Home Care Platform" light />
            </Link>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-100/60 blur-3xl" />
          <div className="absolute -bottom-32 right-0 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />
        </div>

        <div className="relative flex flex-1 items-center justify-center px-6 py-12 sm:py-16 lg:px-12 xl:px-16">
          <div className="login-fade-in w-full max-w-md">
            <div className="mb-8">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                {twoFactorToken ? 'Two-factor verification' : 'Welcome back'}
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                {twoFactorToken
                  ? (factorMode === 'backup'
                    ? 'Enter one of your one-time backup codes.'
                    : 'Enter the 6-digit code from your authenticator app.')
                  : 'Sign in to manage your home care platform'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-8 shadow-xl shadow-slate-200/60">
              {twoFactorToken ? (
                <form onSubmit={handleTwoFactorSubmit} className="space-y-5">
                  {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {error}
                    </div>
                  )}
                  {info && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      {info}
                    </div>
                  )}

                  <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => { setFactorMode('app'); setError(''); }}
                      className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold ${
                        factorMode === 'app' ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      Authenticator app
                    </button>
                    <button
                      type="button"
                      onClick={() => { setFactorMode('backup'); setError(''); }}
                      className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold ${
                        factorMode === 'backup' ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      Backup code
                    </button>
                  </div>

                  {factorMode === 'app' ? (
                    <div>
                      <label htmlFor="code" className="mb-1.5 block text-sm font-semibold text-slate-700">
                        6-digit code
                      </label>
                      <OtpCodeInput
                        id="code"
                        value={code}
                        onChange={setCode}
                        autoFocus
                        aria-label="Authenticator 6-digit code"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="backupCode" className="mb-1.5 block text-sm font-semibold text-slate-700">
                        Backup code
                      </label>
                      <input
                        id="backupCode"
                        type="text"
                        value={backupCode}
                        onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX"
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold tracking-[0.2em] outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                        autoComplete="one-time-code"
                        autoFocus
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !canSubmitFactor}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {loading ? 'Verifying…' : 'Continue'}
                    {!loading ? <ArrowRight size={16} /> : null}
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={requestRecoveryEmail}
                    className="inline-flex w-full items-center justify-center text-sm font-medium text-primary hover:underline disabled:opacity-60"
                  >
                    Lost authenticator? Email me a reset link
                  </button>

                  <button
                    type="button"
                    onClick={backToPassword}
                    className="inline-flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800"
                  >
                    <ArrowLeft size={14} />
                    Back to sign in
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordSubmit} className="space-y-5">
                  {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <div>
                    <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                      Email or Username
                    </label>
                    <div className="relative">
                      <Mail
                        size={18}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="email"
                        type="text"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@example.com or login ID"
                        className={inputClass}
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="password" className="text-sm font-semibold text-slate-700">
                        Password
                      </label>
                      <Link
                        to={ROUTES.FORGOT_PASSWORD}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock
                        size={18}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className={inputClass}
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {loading ? 'Signing in…' : 'Sign in'}
                    {!loading ? <ArrowRight size={16} /> : null}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
