import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import Drawer from '../ui/Drawer';
import StripeRegistrationCheckout from '../registration/StripeRegistrationCheckout';
import PlanLimitsDisplay from '../ui/PlanLimitsDisplay';
import { formatBillingCycle, formatPrice } from '../../utils/subscriptionStore';

function actionLabel(action) {
  if (action === 'upgrade') return 'Upgrade';
  if (action === 'purchase') return 'Purchase';
  if (action === 'switch') return 'Switch plan';
  return 'Current plan';
}

export default function AgencySubscriptionCard() {
  const user = useSelector((state) => state.auth.user);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.AGENCY.SUBSCRIPTION.GET);
      setData(res.data?.data || null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const plan = data?.plan || null;
  const hasPlan = Boolean(data?.hasPlan && plan);
  const availablePlans = data?.availablePlans || [];

  const upgradeCandidates = useMemo(
    () => availablePlans.filter((item) => item.action === 'upgrade' || item.action === 'purchase' || item.action === 'switch'),
    [availablePlans],
  );

  const openChooser = (preferredPlan = null) => {
    setSelectedPlan(preferredPlan || upgradeCandidates[0] || availablePlans[0] || null);
    setDrawerOpen(true);
  };

  const handlePaid = async () => {
    toast.success(hasPlan ? 'Plan upgraded successfully' : 'Plan purchased successfully');
    setDrawerOpen(false);
    setSelectedPlan(null);
    await load();
  };

  const primaryCta = !hasPlan
    ? { label: 'Purchase plan', onClick: () => openChooser() }
    : upgradeCandidates.some((item) => item.action === 'upgrade')
      ? { label: 'Upgrade to new plan', onClick: () => openChooser(upgradeCandidates.find((p) => p.action === 'upgrade')) }
      : { label: 'Change plan', onClick: () => openChooser() };

  return (
    <>
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <CreditCard size={16} className="text-primary" />
          Subscription Plan
        </div>

        {loading ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <Loader2 size={16} className="animate-spin" />
            Loading subscription…
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-stretch">
            <div className={`flex-1 rounded-xl px-4 py-3 ${hasPlan ? 'bg-primary/5' : 'bg-amber-50'}`}>
              {hasPlan ? (
                <>
                  <p className="text-base font-bold text-gray-900">{plan.name}</p>
                  <p className="mt-1 text-sm text-gray-600">
                    {plan.description || 'Your agency subscription plan.'}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-primary">
                    {formatPrice(plan.price)}
                    <span className="font-normal text-gray-500">
                      /{formatBillingCycle(plan.billingCycle)}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-base font-bold text-amber-900">No plan purchased</p>
                  <p className="mt-1 text-sm text-amber-800">
                    Purchase a subscription plan to keep your agency fully active on Caretraqer.
                  </p>
                </>
              )}
            </div>

            <div className="flex min-w-[160px] flex-col justify-center rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
                <CalendarDays size={13} />
                {hasPlan ? 'Renews / expires' : 'Status'}
              </p>
              <p className="mt-1 text-sm font-semibold text-gray-900">
                {hasPlan
                  ? (data?.subscription?.nextDueLabel || '—')
                  : 'Plan required'}
              </p>
              {hasPlan && data?.subscription?.daysLeft != null ? (
                <p className="mt-0.5 text-xs text-gray-500">
                  {data.subscription.daysLeft} day{data.subscription.daysLeft === 1 ? '' : 's'} left
                </p>
              ) : null}
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={primaryCta.onClick}
                disabled={!availablePlans.length}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 lg:w-auto"
              >
                <Sparkles size={16} />
                {primaryCta.label}
              </button>
            </div>
          </div>
        )}

        {!loading && !availablePlans.length ? (
          <p className="mt-3 text-xs text-gray-500">
            No active subscription plans are available right now. Contact Caretraqer support.
          </p>
        ) : null}
      </section>

      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedPlan(null);
        }}
        title={hasPlan ? 'Upgrade / change plan' : 'Purchase a plan'}
        width="3xl"
      >
        <div className="space-y-5">
          <p className="text-sm text-gray-600">
            {hasPlan
              ? 'Choose another plan for your agency. Payment is processed securely with Stripe.'
              : 'Select a plan and complete payment to activate your agency subscription.'}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {availablePlans.map((item) => {
              const active = String(selectedPlan?.id) === String(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.isCurrent}
                  onClick={() => setSelectedPlan(item)}
                  className={`rounded-xl border p-4 text-left transition ${
                    item.isCurrent
                      ? 'cursor-default border-emerald-200 bg-emerald-50'
                      : active
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-gray-200 bg-white hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">{item.name}</p>
                      <p className="mt-1 text-lg font-bold text-primary">
                        {formatPrice(item.price)}
                        <span className="text-sm font-normal text-gray-500">
                          /{formatBillingCycle(item.billingCycle)}
                        </span>
                      </p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      item.isCurrent
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.action === 'upgrade'
                          ? 'bg-violet-100 text-violet-700'
                          : 'bg-sky-100 text-sky-700'
                    }`}
                    >
                      {actionLabel(item.action)}
                    </span>
                  </div>
                  {item.description ? (
                    <p className="mt-2 text-xs text-gray-500">{item.description}</p>
                  ) : null}
                  <PlanLimitsDisplay limits={item.limits} compact />
                  {Array.isArray(item.features) && item.features.length ? (
                    <ul className="mt-3 space-y-1">
                      {item.features.slice(0, 4).map((feature) => (
                        <li key={feature} className="flex items-center gap-1.5 text-xs text-gray-600">
                          <CheckCircle2 size={12} className="text-success" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedPlan && !selectedPlan.isCurrent ? (
            <StripeRegistrationCheckout
              plan={selectedPlan}
              email={user?.email || ''}
              name={user?.name || ''}
              intentUrl={API_ROUTES.AGENCY.SUBSCRIPTION.PAYMENT_INTENT}
              confirmUrl={API_ROUTES.AGENCY.SUBSCRIPTION.PAYMENT_CONFIRM}
              submitLabel={
                selectedPlan.action === 'upgrade'
                  ? `Pay ${formatPrice(selectedPlan.price)} & upgrade`
                  : `Pay ${formatPrice(selectedPlan.price)} & purchase`
              }
              onPaid={handlePaid}
            />
          ) : (
            <p className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-500">
              Select a plan above to continue to payment.
            </p>
          )}
        </div>
      </Drawer>
    </>
  );
}
