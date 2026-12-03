import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import { fetchCurrentUser } from '../../redux/slices/authSlice';
import OtpCodeInput from './OtpCodeInput';
import BackupCodesPanel from './BackupCodesPanel';

export default function TwoFactorSetupCard({ bare = false }) {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const [enabled, setEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [step, setStep] = useState(user?.twoFactorEnabled ? 'enabled' : 'idle');
  const [setup, setSetup] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [backupRemaining, setBackupRemaining] = useState(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axiosInstance.get(API_ROUTES.TWO_FACTOR.STATUS, { skipErrorToast: true });
        if (cancelled) return;
        const on = Boolean(res.data?.data?.enabled);
        setEnabled(on);
        setBackupRemaining(
          res.data?.data?.backupCodesRemaining != null
            ? Number(res.data.data.backupCodesRemaining)
            : null,
        );
        setStep(on ? 'enabled' : 'idle');
      } catch {
        // keep optimistic user flag
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const refreshUser = () => dispatch(fetchCurrentUser());

  const startSetup = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.post(API_ROUTES.TWO_FACTOR.SETUP);
      setSetup(res.data?.data || null);
      setCode('');
      setBackupCodes([]);
      setStep('setup');
    } catch {
      // toast from axios
    } finally {
      setLoading(false);
    }
  };

  const verifySetup = async (e) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setLoading(true);
    try {
      const res = await axiosInstance.post(API_ROUTES.TWO_FACTOR.VERIFY, { code });
      const codes = res.data?.data?.backupCodes || [];
      toast.success('Two-factor authentication enabled');
      setEnabled(true);
      setSetup(null);
      setCode('');
      setBackupCodes(codes);
      setBackupRemaining(codes.length);
      setStep(codes.length ? 'backup' : 'enabled');
      refreshUser();
    } catch {
      // toast from axios
    } finally {
      setLoading(false);
    }
  };

  const disable = async (e) => {
    e.preventDefault();
    if (!password || code.length !== 6) return;
    setLoading(true);
    try {
      await axiosInstance.post(API_ROUTES.TWO_FACTOR.DISABLE, { password, code });
      toast.success('Two-factor authentication disabled');
      setEnabled(false);
      setPassword('');
      setCode('');
      setBackupCodes([]);
      setBackupRemaining(null);
      setStep('idle');
      refreshUser();
    } catch {
      // toast from axios
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <ShieldCheck size={16} className="text-primary" />
            Two-factor authentication
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Protect your account with an authenticator app (Google Authenticator, Authy, etc.).
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
          enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
        }`}
        >
          {enabled ? 'On' : 'Off'}
        </span>
      </div>

      {step === 'idle' ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            After you enable 2FA, every sign-in will ask for a 6-digit code from your phone.
            You will also receive one-time backup codes.
          </p>
          <button
            type="button"
            onClick={startSetup}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
            Set up authenticator app
          </button>
        </div>
      ) : null}

      {step === 'setup' && setup ? (
        <form onSubmit={verifySetup} className="mt-4 space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <img
              src={setup.qrCodeDataUrl}
              alt="Authenticator QR code"
              className="rounded-lg bg-white p-2"
            />
            <p className="text-center text-xs text-slate-500">Or enter this key manually:</p>
            <code className="break-all rounded bg-white px-3 py-2 text-xs text-slate-800">
              {setup.secret}
            </code>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-gray-700">6-digit code</span>
            <OtpCodeInput
              id="setup-otp"
              value={code}
              onChange={setCode}
              disabled={loading}
              autoFocus
              aria-label="Authenticator 6-digit code"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setStep('idle'); setSetup(null); setCode(''); }}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              Verify and enable
            </button>
          </div>
        </form>
      ) : null}

      {step === 'backup' ? (
        <BackupCodesPanel
          codes={backupCodes}
          onDone={() => {
            setBackupCodes([]);
            setStep('enabled');
          }}
        />
      ) : null}

      {step === 'enabled' ? (
        <form onSubmit={disable} className="mt-4 space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <ShieldCheck size={16} />
            Two-factor authentication is enabled on your account.
          </div>
          {backupRemaining != null ? (
            <p className="text-xs text-slate-500">
              Unused backup codes remaining: <span className="font-semibold text-slate-700">{backupRemaining}</span>
            </p>
          ) : null}
          <p className="text-xs text-slate-500">
            To turn it off, confirm your password and a current authenticator code.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              autoComplete="current-password"
            />
          </label>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Authenticator code</span>
            <OtpCodeInput
              id="disable-otp"
              value={code}
              onChange={setCode}
              disabled={loading}
              aria-label="Authenticator 6-digit code"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !password || code.length !== 6}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldOff size={16} />}
            Disable two-factor authentication
          </button>
        </form>
      ) : null}
    </>
  );

  if (bare) return <div>{content}</div>;

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      {content}
    </section>
  );
}
