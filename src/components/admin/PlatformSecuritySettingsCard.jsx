import { useEffect, useState } from 'react';
import { Clock3, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import useSubmitLock from '../../hooks/useSubmitLock';
import SubmitButton from '../ui/SubmitButton';

const PRESETS = [5, 10, 15, 20, 30, 45, 60];

export default function PlatformSecuritySettingsCard({ bare = false }) {
  const [loading, setLoading] = useState(true);
  const [saving, runLocked] = useSubmitLock();
  const [form, setForm] = useState({
    hipaaAutoLogoutEnabled: false,
    idleTimeoutMinutes: 15,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await axiosInstance.get(API_ROUTES.ADMIN.SECURITY.SESSION_POLICY);
        const data = response.data?.data;
        if (!cancelled && data) {
          setForm({
            hipaaAutoLogoutEnabled: Boolean(data.hipaaAutoLogoutEnabled),
            idleTimeoutMinutes: Number(data.idleTimeoutMinutes) || 15,
          });
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load security settings');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    return runLocked(async () => {
      try {
        const response = await axiosInstance.put(API_ROUTES.ADMIN.SECURITY.SESSION_POLICY, {
          hipaaAutoLogoutEnabled: Boolean(form.hipaaAutoLogoutEnabled),
          idleTimeoutMinutes: Number(form.idleTimeoutMinutes) || 15,
        });
        const data = response.data?.data;
        if (data) {
          setForm({
            hipaaAutoLogoutEnabled: Boolean(data.hipaaAutoLogoutEnabled),
            idleTimeoutMinutes: Number(data.idleTimeoutMinutes) || 15,
          });
        }
        toast.success(response.data?.message || 'Platform security settings saved');
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to save security settings');
      }
    });
  };

  if (loading) {
    return <p className="text-sm text-gray-500">Loading security settings…</p>;
  }

  const body = (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <ShieldCheck size={16} className="text-primary" />
            HIPAA session timeout
          </div>
          <p className="mt-1 text-sm text-gray-500">
            After inactivity, users get a 30-second keep-alive prompt. Confirming issues a new
            backend session token. Mobile app APIs are not affected.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            form.hipaaAutoLogoutEnabled
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {form.hipaaAutoLogoutEnabled ? 'On' : 'Off'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 px-3 py-3">
        <div>
          <p className="text-sm font-medium text-gray-900">Auto logout on inactivity</p>
          <p className="text-xs text-gray-500">
            {form.hipaaAutoLogoutEnabled
              ? `Ends website sessions after ${form.idleTimeoutMinutes} minutes idle.`
              : 'Off — normal JWT expiry only.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.hipaaAutoLogoutEnabled}
          onClick={() => setForm((f) => ({ ...f, hipaaAutoLogoutEnabled: !f.hipaaAutoLogoutEnabled }))}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
            form.hipaaAutoLogoutEnabled ? 'bg-primary' : 'bg-gray-300'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              form.hipaaAutoLogoutEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-900">
          <Clock3 size={15} className="text-gray-500" />
          Idle timeout (minutes)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            max={240}
            disabled={!form.hipaaAutoLogoutEnabled}
            value={form.idleTimeoutMinutes}
            onChange={(e) => setForm((f) => ({
              ...f,
              idleTimeoutMinutes: Math.min(240, Math.max(1, Number(e.target.value) || 1)),
            }))}
            className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400"
          />
          {PRESETS.map((mins) => (
            <button
              key={mins}
              type="button"
              disabled={!form.hipaaAutoLogoutEnabled}
              onClick={() => setForm((f) => ({ ...f, idleTimeoutMinutes: mins }))}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                form.idleTimeoutMinutes === mins
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <SubmitButton
          type="submit"
          loading={saving}
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Save timeout settings
        </SubmitButton>
      </div>
    </form>
  );

  if (bare) return body;

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      {body}
    </section>
  );
}
