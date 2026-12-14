import { useEffect, useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { CreditCard, Loader2, Lock } from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';

const publishableKey = String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();

function CheckoutForm({ courseId, amount, onPaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setLoading(true);
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
      });
      if (error) throw new Error(error.message || 'Payment failed');
      if (paymentIntent && paymentIntent.status !== 'succeeded') {
        throw new Error(`Payment incomplete (status: ${paymentIntent.status})`);
      }
      const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.PAYMENT_CONFIRM(courseId), {
        paymentIntentId: paymentIntent?.id,
      });
      toast.success('Payment successful — course unlocked');
      onPaid?.(response.data?.data);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Payment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col" noValidate>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <PaymentElement
          options={{
            layout: 'tabs',
            paymentMethodOrder: ['card'],
            fields: {
              billingDetails: {
                address: 'auto',
              },
            },
          }}
        />
      </div>
      <button
        type="submit"
        disabled={loading || !stripe || !elements}
        className="mt-5 inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
        {loading ? 'Processing…' : `Pay $${Number(amount || 0).toFixed(2)} & unlock`}
      </button>
    </form>
  );
}

export default function LmsCourseCheckout({
  courseId,
  onPaid,
  embedded = false,
  courseTitle = '',
  priceLabel = '',
}) {
  const [loading, setLoading] = useState(true);
  const [clientSecret, setClientSecret] = useState('');
  const [stripeAccountId, setStripeAccountId] = useState('');
  const [amount, setAmount] = useState(0);
  const [error, setError] = useState('');

  const stripePromise = useMemo(() => {
    if (!publishableKey || !stripeAccountId) return null;
    return loadStripe(publishableKey, { stripeAccount: stripeAccountId });
  }, [stripeAccountId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        if (!publishableKey) {
          throw new Error('Missing VITE_STRIPE_PUBLISHABLE_KEY in admin/.env');
        }
        const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.PAYMENT_INTENT(courseId));
        const data = response.data?.data;
        if (data?.alreadyPaid) {
          if (!cancelled) onPaid?.(null);
          return;
        }
        if (!data?.stripeAccountId) {
          throw new Error(
            'Agency Stripe payouts are not connected. Ask your agency owner to connect Stripe in Settings.',
          );
        }
        if (!cancelled) {
          setClientSecret(data?.clientSecret || '');
          setStripeAccountId(data.stripeAccountId);
          setAmount(Number(data?.amount) || 0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || err.message || 'Unable to start payment');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
        <Loader2 size={18} className="animate-spin text-primary" /> Preparing checkout…
      </div>
    );
  }

  if (error) {
    return <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p>;
  }

  if (!clientSecret || !stripePromise) {
    return <p className="text-sm text-rose-600">Unable to load payment form.</p>;
  }

  const displayPrice = priceLabel || `$${Number(amount || 0).toFixed(2)}`;

  return (
    <div className={embedded ? '' : 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        <aside className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-slate-700">
            <CreditCard size={16} className="text-primary" />
            <h3 className="text-sm font-bold">Order summary</h3>
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {courseTitle || 'Course unlock'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Unlocks remaining lessons, final assessment, and certificate eligibility.
            Payment goes to your agency via Stripe.
          </p>
          <div className="mt-4 flex items-end justify-between border-t border-slate-200 pt-3">
            <span className="text-xs font-semibold text-slate-500">Total due</span>
            <span className="text-xl font-bold text-primary">{displayPrice}</span>
          </div>
        </aside>

        <div className="min-w-0">
          <p className="mb-3 text-sm font-bold text-slate-900">Payment details</p>
          <Elements
            stripe={stripePromise}
            options={{
              clientSecret,
              appearance: {
                theme: 'stripe',
                variables: {
                  borderRadius: '10px',
                  spacingUnit: '4px',
                  fontSizeBase: '14px',
                },
              },
            }}
          >
            <CheckoutForm courseId={courseId} amount={amount} onPaid={onPaid} />
          </Elements>
        </div>
      </div>
    </div>
  );
}
