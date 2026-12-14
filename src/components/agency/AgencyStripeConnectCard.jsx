import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ExternalLink, Loader2, Unplug } from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import { ROUTES } from '../../routes/routes';

const EMPTY = {
  configured: false,
  connected: false,
  accountId: '',
  detailsSubmitted: false,
  chargesEnabled: false,
  payoutsEnabled: false,
  readyForLmsPayments: false,
};

export default function AgencyStripeConnectCard({ bare = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const loadStatus = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await axiosInstance.get(API_ROUTES.AGENCY.STRIPE_CONNECT.STATUS);
      setStatus(response.data?.data || EMPTY);
    } catch (error) {
      if (!silent) {
        toast.error(error.response?.data?.message || 'Unable to load Stripe Connect status');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const flag = searchParams.get('stripe');
    if (!flag) return undefined;
    const next = new URLSearchParams(searchParams);
    next.delete('stripe');
    setSearchParams(next, { replace: true });
    loadStatus({ silent: true }).then(() => {
      if (flag === 'return') {
        toast.success('Stripe onboarding updated — checking payout readiness…');
      } else if (flag === 'refresh') {
        toast.info('Stripe onboarding was interrupted. Click Connect again to continue.');
      }
    });
    return undefined;
  }, [searchParams, setSearchParams, loadStatus]);

  const startOnboarding = async () => {
    setBusy('onboard');
    try {
      const response = await axiosInstance.post(API_ROUTES.AGENCY.STRIPE_CONNECT.ONBOARD);
      const url = response.data?.data?.url;
      if (!url) throw new Error('Stripe did not return an onboarding link');
      window.location.href = url;
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to start Stripe Connect');
      setBusy('');
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect Stripe? Paid LMS checkout will stop until you reconnect.')) {
      return;
    }
    setBusy('disconnect');
    try {
      const response = await axiosInstance.post(API_ROUTES.AGENCY.STRIPE_CONNECT.DISCONNECT);
      setStatus(response.data?.data || EMPTY);
      toast.success('Stripe disconnected');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to disconnect Stripe');
    } finally {
      setBusy('');
    }
  };

  let statusLabel = 'Not connected';
  let statusTone = 'text-slate-700';
  if (!status.configured) {
    statusLabel = 'Platform Stripe not configured';
    statusTone = 'text-amber-700';
  } else if (status.readyForLmsPayments) {
    statusLabel = 'Connected and ready for LMS payouts';
    statusTone = 'text-emerald-700';
  } else if (status.connected) {
    statusLabel = 'Connected — finish onboarding to enable charges';
    statusTone = 'text-amber-800';
  }

  const body = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <CreditCard size={16} className="text-primary" />
          <h2 className="text-sm font-semibold text-slate-900">Stripe payouts (LMS)</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Caregiver course payments go to your Stripe account. Caretraqer takes $0.
        </p>
        {loading ? (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-slate-500">
            <Loader2 size={14} className="animate-spin" /> Loading status…
          </p>
        ) : (
          <div className="mt-3 space-y-1">
            <p className={`inline-flex items-center gap-1.5 text-sm font-medium ${statusTone}`}>
              {status.readyForLmsPayments ? <CheckCircle2 size={15} /> : null}
              {statusLabel}
            </p>
            {status.configured ? (
              <p className="text-[11px] text-slate-400">
                Charges: {status.chargesEnabled ? 'Yes' : 'No'}
                {' · '}
                Payouts: {status.payoutsEnabled ? 'Yes' : 'No'}
                {status.accountId ? ` · ${status.accountId}` : ''}
              </p>
            ) : null}
          </div>
        )}
      </div>

      {!loading && status.configured ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={startOnboarding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {busy === 'onboard' ? <Loader2 size={14} className="animate-spin" /> : <ExternalLink size={14} />}
            {status.readyForLmsPayments
              ? 'Manage in Stripe'
              : status.connected
                ? 'Continue setup'
                : 'Connect Stripe'}
          </button>
          {status.connected ? (
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={disconnect}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
            >
              {busy === 'disconnect' ? <Loader2 size={14} className="animate-spin" /> : <Unplug size={14} />}
              Disconnect
            </button>
          ) : null}
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => loadStatus()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            Refresh
          </button>
          <Link
            to={ROUTES.AGENCY_LMS_PAYMENTS}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            View payments
          </Link>
        </div>
      ) : null}
    </div>
  );

  if (bare) return body;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {body}
    </section>
  );
}
