import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  RefreshCw,
  Search,
  UserRound,
  Wallet,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import { ROLES, normalizeRole } from '../../../constants/roles';
import Drawer from '../../../components/ui/Drawer';

const PAGE_SIZE = 10;

const EMPTY_STATS = {
  paidCount: 0,
  pendingCount: 0,
  waivedCount: 0,
  paidAmount: 0,
  pendingAmount: 0,
  totalCount: 0,
};

function formatMoney(value, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: String(currency || 'USD').toUpperCase(),
    }).format(Number(value || 0));
  } catch {
    return `$${Number(value || 0).toFixed(2)}`;
  }
}

function formatLongDate(value) {
  if (!value) return '—';
  const raw = String(value);
  const d = raw.includes('T') || raw.includes(' ')
    ? new Date(raw)
    : new Date(`${raw.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

function StatusPill({ status }) {
  const styles = {
    Paid: 'bg-emerald-50 text-emerald-700',
    Pending: 'bg-amber-50 text-amber-700',
    Waived: 'bg-slate-100 text-slate-600',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles[status] || styles.Pending}`}>
      {status || '—'}
    </span>
  );
}

function KpiCard({ label, value, subValue, icon: Icon, tone }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        {subValue != null ? (
          <p className="mt-0.5 text-[12px] font-medium text-slate-500">{subValue}</p>
        ) : null}
      </div>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon size={20} />
      </span>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-slate-100 py-2.5 last:border-0 sm:grid-cols-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-all text-sm font-medium text-slate-900 sm:col-span-2">{value || '—'}</dd>
    </div>
  );
}

function PaymentDetailDrawer({ open, onClose, payment }) {
  if (!payment) {
    return <Drawer open={open} onClose={onClose} title="Payment details" width="md" />;
  }

  const amountLabel = payment.status === 'Waived'
    ? 'Waived'
    : formatMoney(payment.total, payment.currency);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Payment details"
      width="md"
      footer={
        payment.courseId ? (
          <Link
            to={ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS.replace(':id', payment.courseId)}
            className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Open course enrollments
          </Link>
        ) : null
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Payment</p>
          <p className="mt-1 text-lg font-bold text-primary">{payment.invoiceCode}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusPill status={payment.status} />
            <span className="text-sm font-semibold text-slate-900">{amountLabel}</span>
          </div>
        </div>

        <dl>
          <DetailRow label="Caregiver" value={payment.caregiverName} />
          <DetailRow label="Email / login" value={payment.caregiverEmail} />
          <DetailRow label="Employee ID" value={payment.employeeId} />
          <DetailRow label="Course" value={payment.courseTitle} />
          <DetailRow label="Access type" value={payment.accessType} />
          <DetailRow label="Paid date" value={formatLongDate(payment.paidAt || payment.invoiceDate)} />
          <DetailRow label="Enrolled" value={formatLongDate(payment.enrolledAt)} />
          <DetailRow label="Currency" value={String(payment.currency || 'usd').toUpperCase()} />
          <DetailRow label="Stripe PaymentIntent" value={payment.paymentIntentId} />
          <DetailRow label="Enrollment ID" value={payment.enrollmentId || payment.id} />
        </dl>
      </div>
    </Drawer>
  );
}

export default function LmsPayments() {
  const authUser = useSelector((state) => state.auth.user);
  const role = normalizeRole(authUser?.role);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [stripeConnect, setStripeConnect] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(API_ROUTES.AGENCY.LMS.PAYMENTS, {
        params: {
          page,
          limit: PAGE_SIZE,
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
        },
      });
      const data = response.data?.data || {};
      setStats(data.stats || EMPTY_STATS);
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
      setStripeConnect(data.stripeConnect || null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load LMS payments');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === ROLES.AGENCY_OWNER) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, page, status, search]);

  const pages = useMemo(() => pageNumbers(page, totalPages), [page, totalPages]);

  if (role !== ROLES.AGENCY_OWNER) {
    return <Navigate to={ROUTES.AGENCY_LMS_COURSES} replace />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payments</h1>
          <p className="mt-1 text-sm text-slate-500">
            LMS course payments from caregivers, settled to your connected Stripe account. Caretraqer takes $0.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={ROUTES.AGENCY_SETTINGS}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Wallet size={15} />
            Stripe Connect
          </Link>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {stripeConnect && !stripeConnect.readyForLmsPayments ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Stripe payouts are not ready yet.
          {' '}
          <Link to={ROUTES.AGENCY_SETTINGS} className="font-semibold underline">
            Connect Stripe in Settings
          </Link>
          {' '}
          so caregivers can pay for courses.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Paid"
          value={formatMoney(stats.paidAmount)}
          subValue={`${stats.paidCount} payments`}
          icon={CheckCircle2}
          tone="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          label="Pending"
          value={String(stats.pendingCount)}
          subValue="Awaiting caregiver checkout"
          icon={Clock}
          tone="bg-amber-50 text-amber-600"
        />
        <KpiCard
          label="Waived"
          value={String(stats.waivedCount)}
          subValue="Agency-comped enrollments"
          icon={FileText}
          tone="bg-slate-100 text-slate-600"
        />
        <KpiCard
          label="All payments"
          value={String(stats.totalCount)}
          subValue="LMS course billing"
          icon={BookOpen}
          tone="bg-indigo-50 text-primary"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setPage(1);
                  setSearch(searchInput.trim());
                }
              }}
              placeholder="Search caregiver, course, payment…"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="">All statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Waived">Waived</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setSearch(searchInput.trim());
            }}
            className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Search
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Payment #</th>
                <th className="px-4 py-3">Caregiver</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Paid Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-sm text-slate-500">
                    Loading payments…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-sm text-slate-500">
                    No LMS payments found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 font-semibold text-primary">{row.invoiceCode}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                        <UserRound size={14} className="text-slate-400" />
                        {row.caregiverName}
                      </span>
                      <div className="text-[11px] text-slate-400">
                        {row.caregiverEmail || row.employeeId || ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{row.courseTitle || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatLongDate(row.invoiceDate)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.status === 'Waived' ? 'Waived' : formatMoney(row.total, row.currency)}
                    </td>
                    <td className="px-4 py-3"><StatusPill status={row.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPayment(row)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
          <p>
            Showing page {page} of {totalPages} · {total} payment{total === 1 ? '' : 's'}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            {pages.map((p) => (
              typeof p === 'number' ? (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`min-w-8 rounded-lg px-2 py-1 text-sm font-medium ${
                    p === page ? 'bg-primary text-white' : 'hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ) : (
                <span key={`e-${p}`} className="px-1">…</span>
              )
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <PaymentDetailDrawer
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        payment={selectedPayment}
      />
    </div>
  );
}
