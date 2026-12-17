import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Award,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  RefreshCw,
  Search,
  Users,
  DollarSign,
  Star,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  fetchAgencyOptions,
  updateAgency,
} from '../../redux/slices/agencySlice';
import { ROUTES } from '../../routes/routes';
import AgencyStatusBadge from '../../components/ui/AgencyStatusBadge';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import CourseReviewsDrawer from '../../components/lms/CourseReviewsDrawer';

const TABS = [
  { key: 'access', label: 'Agency access' },
  { key: 'courses', label: 'Courses' },
  { key: 'enrollments', label: 'Enrollments' },
  { key: 'certificates', label: 'Certificates' },
];

const PAGE_SIZE = 10;

const EMPTY_STATS = {
  agenciesTotal: 0,
  agenciesEnabled: 0,
  agenciesDisabled: 0,
  coursesTotal: 0,
  coursesPublished: 0,
  coursesDraft: 0,
  paidCourses: 0,
  enrollmentsTotal: 0,
  enrollmentsCompleted: 0,
  enrollmentsInProgress: 0,
  certificatesIssued: 0,
  courseRevenue: 0,
  paidEnrollments: 0,
  pendingPayments: 0,
  avgCourseRating: 0,
  totalRatings: 0,
};

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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

function KpiCard({ label, value, hint, icon: Icon, tone }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-400">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
        {hint ? <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p> : null}
      </div>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon size={18} />
      </span>
    </div>
  );
}

function StatusPill({ value, map }) {
  const style = map[value] || 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style}`}>
      {value || '—'}
    </span>
  );
}

function Pagination({ page, totalPages, total, onPage }) {
  const pages = useMemo(() => pageNumbers(page, totalPages), [page, totalPages]);
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
      <p className="text-xs text-slate-500">{total} total</p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-md border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"
        >
          <ChevronLeft size={14} />
        </button>
        {pages.map((p, idx) => (
          p === '…' ? (
            <span key={`e-${idx}`} className="px-1 text-xs text-slate-400">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              className={`min-w-7 rounded-md px-2 py-1 text-xs font-semibold ${
                p === page ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          )
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="rounded-md border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default function LmsManagement() {
  const dispatch = useDispatch();
  const { options, optionsStatus } = useSelector((state) => state.agencies);
  const [tab, setTab] = useState('access');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [busyId, setBusyId] = useState('');
  const [stats, setStats] = useState(EMPTY_STATS);
  const [agencyMetrics, setAgencyMetrics] = useState({});
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [reviewsCourse, setReviewsCourse] = useState(null);

  const [courseSearch, setCourseSearch] = useState('');
  const [courseStatus, setCourseStatus] = useState('');
  const [coursePrice, setCoursePrice] = useState('');
  const [courseAgencyId, setCourseAgencyId] = useState('');
  const [courses, setCourses] = useState([]);
  const [coursePage, setCoursePage] = useState(1);
  const [courseTotalPages, setCourseTotalPages] = useState(1);
  const [courseTotal, setCourseTotal] = useState(0);
  const [coursesLoading, setCoursesLoading] = useState(false);

  const [enrollStatus, setEnrollStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [enrollAgencyId, setEnrollAgencyId] = useState('');
  const [enrollments, setEnrollments] = useState([]);
  const [enrollPage, setEnrollPage] = useState(1);
  const [enrollTotalPages, setEnrollTotalPages] = useState(1);
  const [enrollTotal, setEnrollTotal] = useState(0);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);

  const [certSearch, setCertSearch] = useState('');
  const [certAgencyId, setCertAgencyId] = useState('');
  const [certificates, setCertificates] = useState([]);
  const [certPage, setCertPage] = useState(1);
  const [certTotalPages, setCertTotalPages] = useState(1);
  const [certTotal, setCertTotal] = useState(0);
  const [certsLoading, setCertsLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.ADMIN.LMS.OVERVIEW);
      const data = res.data?.data || {};
      setStats(data.stats || EMPTY_STATS);
      const map = {};
      (data.agencies || []).forEach((row) => {
        map[row.id] = row;
      });
      setAgencyMetrics(map);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load LMS overview');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadCourses = useCallback(async () => {
    setCoursesLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.ADMIN.LMS.COURSES, {
        params: {
          page: coursePage,
          limit: PAGE_SIZE,
          ...(courseSearch ? { search: courseSearch } : {}),
          ...(courseStatus ? { status: courseStatus } : {}),
          ...(coursePrice ? { price: coursePrice } : {}),
          ...(courseAgencyId ? { agencyId: courseAgencyId } : {}),
        },
      });
      const data = res.data?.data || {};
      setCourses(Array.isArray(data.items) ? data.items : []);
      setCourseTotalPages(data.totalPages || 1);
      setCourseTotal(data.total || 0);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load courses');
      setCourses([]);
    } finally {
      setCoursesLoading(false);
    }
  }, [coursePage, courseSearch, courseStatus, coursePrice, courseAgencyId]);

  const loadEnrollments = useCallback(async () => {
    setEnrollmentsLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.ADMIN.LMS.ENROLLMENTS, {
        params: {
          page: enrollPage,
          limit: PAGE_SIZE,
          ...(enrollStatus ? { status: enrollStatus } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(enrollAgencyId ? { agencyId: enrollAgencyId } : {}),
        },
      });
      const data = res.data?.data || {};
      setEnrollments(Array.isArray(data.items) ? data.items : []);
      setEnrollTotalPages(data.totalPages || 1);
      setEnrollTotal(data.total || 0);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load enrollments');
      setEnrollments([]);
    } finally {
      setEnrollmentsLoading(false);
    }
  }, [enrollPage, enrollStatus, paymentStatus, enrollAgencyId]);

  const loadCertificates = useCallback(async () => {
    setCertsLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.ADMIN.LMS.CERTIFICATES, {
        params: {
          page: certPage,
          limit: PAGE_SIZE,
          ...(certSearch ? { search: certSearch } : {}),
          ...(certAgencyId ? { agencyId: certAgencyId } : {}),
        },
      });
      const data = res.data?.data || {};
      setCertificates(Array.isArray(data.items) ? data.items : []);
      setCertTotalPages(data.totalPages || 1);
      setCertTotal(data.total || 0);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load certificates');
      setCertificates([]);
    } finally {
      setCertsLoading(false);
    }
  }, [certPage, certSearch, certAgencyId]);

  useEffect(() => {
    dispatch(fetchAgencyOptions());
    loadOverview();
  }, [dispatch, loadOverview]);

  useEffect(() => {
    if (tab === 'courses') loadCourses();
  }, [tab, loadCourses]);

  useEffect(() => {
    if (tab === 'enrollments') loadEnrollments();
  }, [tab, loadEnrollments]);

  useEffect(() => {
    if (tab === 'certificates') loadCertificates();
  }, [tab, loadCertificates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((agency) => {
      if (filter === 'Enabled' && !agency.lmsEnabled) return false;
      if (filter === 'Disabled' && agency.lmsEnabled) return false;
      if (!q) return true;
      return String(agency.name || '').toLowerCase().includes(q);
    });
  }, [options, search, filter]);

  const agencyFilterOptions = useMemo(
    () => [...options].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    [options],
  );

  const handleToggle = async (agency, nextEnabled) => {
    setBusyId(agency.id);
    try {
      await dispatch(updateAgency({
        id: agency.id,
        payload: { lmsEnabled: Boolean(nextEnabled) },
      })).unwrap();
      dispatch(fetchAgencyOptions());
      loadOverview();
    } catch (error) {
      toast.error(error?.message || error?.response?.data?.message || 'Failed to update LMS access');
    } finally {
      setBusyId('');
    }
  };

  const loadingAccess = optionsStatus === 'loading' && options.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="text-primary" size={22} />
            <h1 className="text-xl font-bold text-slate-900">LMS Management</h1>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Control agency LMS access and review courses, enrollments, payments, and certificates across the platform.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadOverview();
            if (tab === 'courses') loadCourses();
            if (tab === 'enrollments') loadEnrollments();
            if (tab === 'certificates') loadCertificates();
            dispatch(fetchAgencyOptions());
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={14} className={overviewLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="LMS Enabled"
          value={stats.agenciesEnabled}
          hint={`${stats.agenciesDisabled} disabled · ${stats.agenciesTotal} agencies`}
          icon={Building2}
          tone="bg-sky-50 text-sky-600"
        />
        <KpiCard
          label="Courses"
          value={stats.coursesTotal}
          hint={`${stats.coursesPublished} published · ${stats.paidCourses} paid`}
          icon={BookOpen}
          tone="bg-violet-50 text-violet-600"
        />
        <KpiCard
          label="Enrollments"
          value={stats.enrollmentsTotal}
          hint={`${stats.enrollmentsCompleted} completed · ${stats.enrollmentsInProgress} in progress`}
          icon={Users}
          tone="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          label="Course revenue"
          value={formatMoney(stats.courseRevenue)}
          hint={`${stats.certificatesIssued} certs · ${stats.pendingPayments} pending pay`}
          icon={DollarSign}
          tone="bg-amber-50 text-amber-600"
        />
      </div>

      {(stats.avgCourseRating > 0 || stats.totalRatings > 0) && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600 shadow-sm">
          <Star size={15} className="text-amber-500" />
          Average course rating <span className="font-semibold text-slate-900">{stats.avgCourseRating}</span>
          <span className="text-slate-400">·</span>
          {stats.totalRatings} ratings
        </div>
      )}

      <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              tab === item.key ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'access' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <form className="relative min-w-[220px] flex-1" onSubmit={(e) => e.preventDefault()}>
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agencies…"
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </form>
            <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
              {['All', 'Enabled', 'Disabled'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    filter === key ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Agency</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Courses</th>
                  <th className="px-4 py-3 font-semibold">Enrollments</th>
                  <th className="px-4 py-3 font-semibold">Certs</th>
                  <th className="px-4 py-3 font-semibold">Revenue</th>
                  <th className="px-4 py-3 font-semibold">LMS</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loadingAccess ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                      <Loader2 className="mx-auto mb-2 animate-spin text-primary" size={20} />
                      Loading agencies…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <Building2 className="mx-auto text-slate-300" size={28} />
                      <p className="mt-2 text-sm font-medium text-slate-700">No agencies found</p>
                    </td>
                  </tr>
                ) : filtered.map((agency) => {
                  const saving = busyId === agency.id;
                  const enabled = Boolean(agency.lmsEnabled);
                  const m = agencyMetrics[agency.id] || {};
                  return (
                    <tr key={agency.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-white">
                            {String(agency.name || '?').slice(0, 1).toUpperCase()}
                          </span>
                          <Link
                            to={`${ROUTES.ADMIN_AGENCIES}?id=${encodeURIComponent(agency.id)}`}
                            className="font-semibold text-slate-900 hover:text-primary"
                          >
                            {agency.name}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <AgencyStatusBadge status={agency.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {m.courses ?? '—'}
                        {m.publishedCourses != null ? (
                          <span className="ml-1 text-[11px] text-slate-400">({m.publishedCourses} live)</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {m.enrollments ?? '—'}
                        {m.completed != null ? (
                          <span className="ml-1 text-[11px] text-slate-400">({m.completed} done)</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{m.certificates ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{formatMoney(m.revenue || 0)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                        >
                          {enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            disabled={saving}
                            onClick={() => handleToggle(agency, !enabled)}
                            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                              enabled ? 'bg-primary' : 'bg-gray-300'
                            }`}
                          >
                            {saving ? (
                              <Loader2 size={14} className="absolute inset-0 m-auto animate-spin text-white" />
                            ) : (
                              <span
                                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                                  enabled ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'courses' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <form
              className="relative min-w-[200px] flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                setCoursePage(1);
                loadCourses();
              }}
            >
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Search courses…"
                className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-primary"
              />
            </form>
            <select
              value={courseAgencyId}
              onChange={(e) => { setCourseAgencyId(e.target.value); setCoursePage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All agencies</option>
              {agencyFilterOptions.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <select
              value={courseStatus}
              onChange={(e) => { setCourseStatus(e.target.value); setCoursePage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
            <select
              value={coursePrice}
              onChange={(e) => { setCoursePrice(e.target.value); setCoursePage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Free & paid</option>
              <option value="Free">Free</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Agency</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Pricing</th>
                <th className="px-4 py-3 font-semibold">Lessons</th>
                <th className="px-4 py-3 font-semibold">Rating</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {coursesLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    <Loader2 className="mx-auto mb-2 animate-spin text-primary" size={20} />
                    Loading courses…
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">No courses found</td>
                </tr>
              ) : courses.map((course) => (
                <tr key={course.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{course.title}</p>
                    <p className="text-[11px] text-slate-400">{course.category} · {course.level}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{course.agencyName || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusPill
                      value={course.status}
                      map={{
                        Published: 'bg-emerald-50 text-emerald-700',
                        Draft: 'bg-amber-50 text-amber-700',
                        Archived: 'bg-slate-100 text-slate-600',
                      }}
                    />
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {course.isPaid ? formatMoney(course.amount) : 'Free'}
                    {course.isPaid && course.freePreviewLessons > 0 ? (
                      <span className="ml-1 text-[11px] text-slate-400">
                        ({course.freePreviewLessons} preview)
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{course.lessonCount}</td>
                  <td className="px-4 py-3 text-slate-700">
                    <button
                      type="button"
                      onClick={() => setReviewsCourse(course)}
                      className="font-semibold text-amber-700 hover:underline"
                    >
                      {course.ratingCount > 0
                        ? `${course.ratingAverage.toFixed(1)} (${course.ratingCount}) · View`
                        : 'View reviews'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(course.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={coursePage} totalPages={courseTotalPages} total={courseTotal} onPage={setCoursePage} />
        </div>
      )}

      {tab === 'enrollments' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <select
              value={enrollAgencyId}
              onChange={(e) => { setEnrollAgencyId(e.target.value); setEnrollPage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All agencies</option>
              {agencyFilterOptions.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <select
              value={enrollStatus}
              onChange={(e) => { setEnrollStatus(e.target.value); setEnrollPage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All progress</option>
              <option value="NotStarted">Not started</option>
              <option value="InProgress">In progress</option>
              <option value="Completed">Completed</option>
            </select>
            <select
              value={paymentStatus}
              onChange={(e) => { setPaymentStatus(e.target.value); setEnrollPage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All payments</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Waived">Waived</option>
              <option value="NotRequired">Not required</option>
            </select>
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Caregiver</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Agency</th>
                <th className="px-4 py-3 font-semibold">Progress</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {enrollmentsLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    <Loader2 className="mx-auto mb-2 animate-spin text-primary" size={20} />
                    Loading enrollments…
                  </td>
                </tr>
              ) : enrollments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">No enrollments found</td>
                </tr>
              ) : enrollments.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{row.caregiverName || '—'}</p>
                    <p className="text-[11px] text-slate-400">{row.caregiverEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.courseTitle}</td>
                  <td className="px-4 py-3 text-slate-700">{row.agencyName || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusPill
                      value={row.status}
                      map={{
                        Completed: 'bg-emerald-50 text-emerald-700',
                        InProgress: 'bg-sky-50 text-sky-700',
                        NotStarted: 'bg-slate-100 text-slate-600',
                      }}
                    />
                    <span className="ml-1.5 text-[11px] text-slate-400">{row.progressPercent}%</span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill
                      value={row.paymentStatus}
                      map={{
                        Paid: 'bg-emerald-50 text-emerald-700',
                        Pending: 'bg-amber-50 text-amber-700',
                        Waived: 'bg-violet-50 text-violet-700',
                        NotRequired: 'bg-slate-100 text-slate-600',
                      }}
                    />
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {row.paymentStatus === 'Paid' || row.amountPaid > 0
                      ? formatMoney(row.amountPaid)
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(row.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={enrollPage} totalPages={enrollTotalPages} total={enrollTotal} onPage={setEnrollPage} />
        </div>
      )}

      {tab === 'certificates' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <form
              className="relative min-w-[200px] flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                setCertPage(1);
                loadCertificates();
              }}
            >
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                value={certSearch}
                onChange={(e) => setCertSearch(e.target.value)}
                placeholder="Search name, course, or code…"
                className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-primary"
              />
            </form>
            <select
              value={certAgencyId}
              onChange={(e) => { setCertAgencyId(e.target.value); setCertPage(1); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All agencies</option>
              {agencyFilterOptions.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Recipient</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Agency</th>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Issued</th>
              </tr>
            </thead>
            <tbody>
              {certsLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    <Loader2 className="mx-auto mb-2 animate-spin text-primary" size={20} />
                    Loading certificates…
                  </td>
                </tr>
              ) : certificates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    <Award className="mx-auto mb-2 text-slate-300" size={28} />
                    No certificates found
                  </td>
                </tr>
              ) : certificates.map((cert) => (
                <tr key={cert.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{cert.recipientName}</p>
                    {cert.employeeId ? (
                      <p className="text-[11px] text-slate-400">ID {cert.employeeId}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{cert.courseTitle}</td>
                  <td className="px-4 py-3 text-slate-700">{cert.agencyName || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{cert.certificateCode}</td>
                  <td className="px-4 py-3">
                    <StatusPill
                      value={cert.status}
                      map={{
                        Issued: 'bg-emerald-50 text-emerald-700',
                        Pending: 'bg-amber-50 text-amber-700',
                      }}
                    />
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(cert.issuedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={certPage} totalPages={certTotalPages} total={certTotal} onPage={setCertPage} />
        </div>
      )}
      <CourseReviewsDrawer
        open={Boolean(reviewsCourse)}
        course={reviewsCourse}
        reviewsUrl={reviewsCourse ? API_ROUTES.ADMIN.LMS.COURSE_REVIEWS(reviewsCourse.id) : ''}
        onClose={() => setReviewsCourse(null)}
      />
    </div>
  );
}
