import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import CareTrackerLogo from '../../components/brand/CareTrackerLogo';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import { ROUTES } from '../../routes/routes';

export default function ResetTwoFactor() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => String(params.get('token') || '').trim(), [params]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const confirm = async () => {
    if (!token) {
      setError('This recovery link is missing a token.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await axiosInstance.post(
        API_ROUTES.TWO_FACTOR.RECOVERY_CONFIRM,
        { token },
        { skipErrorToast: true },
      );
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'This recovery link is invalid or has expired.');
    }
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link to={ROUTES.HOME} className="inline-flex">
          <CareTrackerLogo size="md" tagline="Home Care Platform" />
        </Link>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Reset two-factor authentication</h1>
              <p className="text-sm text-slate-500">Disable 2FA so you can sign in again.</p>
            </div>
          </div>

          {done ? (
            <div className="space-y-4">
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                Two-factor authentication has been disabled. Sign in with your password, then set up a new authenticator if you want.
              </p>
              <button
                type="button"
                onClick={() => navigate(ROUTES.LOGIN)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Go to sign in
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Confirm to turn off 2FA on this account. You will need your password to sign in afterward.
                </p>
              )}
              <button
                type="button"
                disabled={loading || !token}
                onClick={confirm}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {loading ? 'Resetting…' : 'Disable 2FA and continue'}
              </button>
              <Link to={ROUTES.LOGIN} className="block text-center text-sm font-medium text-slate-500 hover:text-slate-800">
                Back to sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
