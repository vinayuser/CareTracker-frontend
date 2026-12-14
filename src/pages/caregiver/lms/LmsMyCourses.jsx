import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  GraduationCap,
  ListOrdered,
  Loader2,
  PlayCircle,
  Search,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import LmsCertificateCanvas from '../../../components/lms/LmsCertificateCanvas';
import { htmlToPlainText } from '../../../components/lms/LmsRichTextEditor';

const COVERS = [
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1631815588090-d4bfec5b1ccb?auto=format&fit=crop&w=800&q=70',
];

function stableCoverIndex(course, fallbackIndex = 0) {
  const key = String(course?.id || course?._id || '').trim();
  if (!key) return fallbackIndex % COVERS.length;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash + key.charCodeAt(i) * (i + 1)) % COVERS.length;
  }
  return hash;
}

/** Same course must always resolve to the same cover across tabs/lists. */
function courseCoverOf(course, index = 0) {
  const direct = String(course?.coverImageUrl || '').trim();
  if (direct && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(direct)) {
    return direct;
  }
  const lessonCover = (course?.lessons || []).find((lesson) => {
    const url = String(lesson?.coverImageUrl || '').trim();
    return url && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(url);
  })?.coverImageUrl;
  if (lessonCover) return lessonCover;
  if (direct) return direct;
  return COVERS[stableCoverIndex(course, index)];
}

const TABS = [
  { key: 'browse', label: 'Browse' },
  { key: 'learning', label: 'My learning' },
  { key: 'completed', label: 'Completed' },
  { key: 'certificates', label: 'Certificates' },
];

function Stars({ value, count }) {
  const avg = Number(value) || 0;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
      <Star size={12} className={count ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
      {count ? avg.toFixed(1) : 'New'}
      {count ? <span className="font-medium text-slate-400">({count})</span> : null}
    </span>
  );
}

function ProgressBar({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px] font-semibold text-gray-500">
        <span>Progress</span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="rounded-xl border border-dashed border-gray-200 bg-white px-5 py-14 text-center">
      <Icon className="mx-auto text-gray-300" size={30} />
      <p className="mt-3 text-sm font-semibold text-gray-900">{title}</p>
      <p className="mt-1 text-xs text-gray-500">{text}</p>
      {action || null}
    </div>
  );
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function CourseCard({
  course,
  index = 0,
  mode = 'browse',
  enrollment = null,
  enrollingId = '',
  onEnroll,
  onOpenCertificate,
  onViewAssessment,
}) {
  const courseId = course?.id || enrollment?.courseId;
  const freePreview = Number(course?.pricing?.freePreviewLessons || 0);
  const cover = courseCoverOf(course, index);
  const needsPayment = Boolean(enrollment?.needsPayment);
  const progress = Number(enrollment?.progressPercent) || 0;
  const certStatus = enrollment?.certificateStatus || 'InProgress';
  const cert = enrollment?.certificate;
  const passScore = Number(course?.passScore) || 80;
  const assessmentHistory = (
    Array.isArray(enrollment?.assessmentHistory)
      ? enrollment.assessmentHistory
      : Array.isArray(enrollment?.assessmentAttempts)
        ? enrollment.assessmentAttempts
        : []
  ).filter((row) => row.submittedAt);
  const assessmentCheckpoints = Array.isArray(course?.assessments) ? course.assessments : [];
  const passedCheckpoints = assessmentCheckpoints.filter((row) => {
    const key = String(row.id || row._id || '');
    return assessmentHistory.some((attempt) => String(attempt.assessmentId) === key && attempt.passed);
  }).length;

  const certLabels = {
    Issued: 'Certificate issued',
    Signed: 'Certificate signed',
    Pending: 'Certificate approval pending',
    Eligible: 'Ready to apply',
    InProgress: 'In progress',
    NotAvailable: 'Not offered',
  };

  let statusBadge = null;
  if (mode === 'learning') {
    statusBadge = needsPayment
      ? { text: 'Payment due', className: 'bg-amber-500 text-white' }
      : enrollment?.status === 'NotStarted'
        ? { text: 'Not started', className: 'bg-slate-700 text-white' }
        : { text: 'In progress', className: 'bg-sky-500 text-white' };
  }
  if (mode === 'completed') {
    statusBadge = { text: 'Completed', className: 'bg-emerald-500 text-white' };
  }
  if (mode === 'certificates') {
    statusBadge = {
      text: certLabels[certStatus] || certStatus,
      className: certStatus === 'Issued' || certStatus === 'Signed'
        ? 'bg-emerald-500 text-white'
        : certStatus === 'Pending'
          ? 'bg-amber-500 text-white'
          : certStatus === 'Eligible'
            ? 'bg-sky-500 text-white'
            : 'bg-slate-500 text-white',
    };
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-40 overflow-hidden bg-slate-100">
        <img
          src={cover}
          alt=""
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {mode !== 'certificates' ? (
            <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
              course?.pricing?.isPaid ? 'bg-white text-primary' : 'bg-emerald-500 text-white'
            }`}
            >
              {course?.priceLabel || 'Free'}
            </span>
          ) : null}
          {statusBadge ? (
            <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${statusBadge.className}`}>
              {statusBadge.text}
            </span>
          ) : null}
        </div>
        <div className="absolute right-3 bottom-3 left-3">
          <p className="text-[10px] font-semibold tracking-wide text-white/80 uppercase">
            {course?.category || 'Training'}
          </p>
          <h3 className="line-clamp-2 text-base font-bold text-white">{course?.title}</h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {mode === 'certificates' ? (
          <>
            <div className="space-y-1.5 text-sm text-gray-600">
              {certStatus === 'Pending' ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  Certificate approval pending. Your agency is reviewing your application.
                </p>
              ) : null}
              {certStatus === 'Eligible' ? (
                <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800">
                  You are eligible to apply for this certificate from the course player.
                </p>
              ) : null}
              {['Issued', 'Signed'].includes(certStatus) ? (
                <p className="text-xs text-gray-500">
                  Issued {formatDate(cert?.issuedAt)}
                  {cert?.certificateCode ? ` · Code ${cert.certificateCode}` : ''}
                </p>
              ) : null}
              {cert?.recipientName ? (
                <p className="text-xs text-gray-500">
                  Recipient: {cert.recipientName}
                  {cert.recipientInitials ? ` (${cert.recipientInitials})` : ''}
                </p>
              ) : null}
            </div>
            <div className="mt-auto grid grid-cols-1 gap-2 pt-1">
              {['Issued', 'Signed'].includes(certStatus) && cert ? (
                <button
                  type="button"
                  onClick={() => onOpenCertificate?.(enrollment)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
                >
                  <Award size={13} />
                  View certificate
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center gap-1 rounded-lg bg-slate-100 px-2.5 py-2.5 text-xs font-semibold text-slate-400"
                >
                  <Award size={13} />
                  View certificate
                </button>
              )}
            </div>
          </>
        ) : mode === 'completed' ? (
          <>
            <p className="line-clamp-2 text-sm text-gray-600">
              {htmlToPlainText(course?.description || '') || 'Course completed successfully.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                <Clock3 size={12} /> Completed {formatDate(enrollment?.completedAt)}
              </span>
              {assessmentCheckpoints.length > 0 || assessmentHistory.length > 0 ? (
                <span className={`font-semibold ${
                  assessmentCheckpoints.length
                    ? (passedCheckpoints === assessmentCheckpoints.length ? 'text-emerald-700' : 'text-amber-700')
                    : (enrollment.quizPassed ? 'text-emerald-700' : 'text-amber-700')
                }`}
                >
                  {assessmentCheckpoints.length
                    ? `${passedCheckpoints}/${assessmentCheckpoints.length} assessments passed`
                    : `Assessment ${enrollment.quizScore ?? 0}%${enrollment.quizPassed ? ' · Passed' : ` · Below ${passScore}%`}`}
                  {assessmentHistory.length ? ` · ${assessmentHistory.length} attempt${assessmentHistory.length === 1 ? '' : 's'}` : ''}
                </span>
              ) : enrollment?.assessmentSubmitted ? (
                <span className={`font-semibold ${enrollment.quizPassed ? 'text-emerald-700' : 'text-amber-700'}`}>
                  Assessment {enrollment.quizScore ?? 0}%
                  {enrollment.quizPassed ? ' · Passed' : ` · Below ${passScore}%`}
                </span>
              ) : (
                <span className="text-slate-400">No assessment</span>
              )}
            </div>
            <ProgressBar value={100} />
            <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
              <Link
                to={ROUTES.CAREGIVER_TRAINING_COURSE_VIEW.replace(':id', courseId)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <Eye size={13} /> View course
              </Link>
              <button
                type="button"
                disabled={!enrollment?.assessmentSubmitted}
                onClick={() => onViewAssessment?.(enrollment)}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <ClipboardList size={13} />
                View assessment
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="line-clamp-2 text-sm text-gray-600">
              {htmlToPlainText(course?.description || '') || 'Agency training course.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-500">
              <Stars value={course?.rating?.average} count={course?.rating?.count} />
              <span className="inline-flex items-center gap-1">
                <Clock3 size={12} /> {course?.durationLabel || `${course?.durationMinutes || 0} min`}
              </span>
              <span className="inline-flex items-center gap-1">
                <ListOrdered size={12} /> {course?.lessonCount || 0} lessons
              </span>
              {mode === 'browse' && freePreview > 0 && course?.pricing?.isPaid ? (
                <span className="font-semibold text-emerald-700">{freePreview} free preview</span>
              ) : null}
            </div>
            {mode === 'learning' ? <ProgressBar value={progress} /> : null}
            <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
              <Link
                to={ROUTES.CAREGIVER_TRAINING_COURSE_VIEW.replace(':id', courseId)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <Eye size={13} /> View
              </Link>
              {mode === 'browse' ? (
                <button
                  type="button"
                  disabled={enrollingId === courseId}
                  onClick={() => onEnroll?.(course)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {enrollingId === courseId ? <Loader2 size={13} className="animate-spin" /> : <PlayCircle size={13} />}
                  {course?.pricing?.isPaid
                    ? (freePreview > 0 ? 'Start free preview' : `Buy ${course.priceLabel}`)
                    : 'Enroll free'}
                </button>
              ) : (
                <Link
                  to={ROUTES.CAREGIVER_TRAINING_COURSE.replace(':id', courseId)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
                >
                  <PlayCircle size={13} />
                  {needsPayment
                    ? (freePreview > 0 ? 'Continue preview' : 'Pay to unlock')
                    : 'Continue learning'}
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export default function LmsMyCourses() {
  const user = useSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = ['browse', 'learning', 'completed', 'certificates'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'browse';
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState([]);
  const [myCourses, setMyCourses] = useState([]);
  const [filters, setFilters] = useState({ categories: [], levels: [], sortOptions: [] });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [level, setLevel] = useState('All');
  const [price, setPrice] = useState('All');
  const [sort, setSort] = useState('newest');
  const [openCert, setOpenCert] = useState(null);
  const [openAssessment, setOpenAssessment] = useState(null);
  const [enrollingId, setEnrollingId] = useState('');

  const fetchCatalog = useCallback(async (searchTerm = search) => {
    const params = new URLSearchParams();
    if (String(searchTerm || '').trim()) params.set('search', String(searchTerm).trim());
    if (category !== 'All') params.set('category', category);
    if (level !== 'All') params.set('level', level);
    if (price !== 'All') params.set('price', price);
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    const url = qs ? `${API_ROUTES.CAREGIVER.LMS.CATALOG}?${qs}` : API_ROUTES.CAREGIVER.LMS.CATALOG;
    const response = await axiosInstance.get(url);
    const data = response.data?.data || {};
    setCatalog(data.items || []);
    setFilters(data.filters || { categories: [], levels: [], sortOptions: [] });
  }, [search, category, level, price, sort]);

  const loadMyCourses = useCallback(async () => {
    const response = await axiosInstance.get(API_ROUTES.CAREGIVER.LMS.COURSES);
    setMyCourses(response.data?.data || []);
  }, []);

  useEffect(() => {
    if (!user?.lmsEnabled) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await Promise.all([fetchCatalog(''), loadMyCourses()]);
      } catch (error) {
        if (!cancelled) toast.error(error.response?.data?.message || 'Failed to load training');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.lmsEnabled, loadMyCourses]);

  useEffect(() => {
    if (!user?.lmsEnabled || tab !== 'browse') return undefined;
    let cancelled = false;
    (async () => {
      try {
        await fetchCatalog();
      } catch (error) {
        if (!cancelled) toast.error(error.response?.data?.message || 'Failed to filter courses');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, level, price, sort, user?.lmsEnabled, tab]);

  const handleEnroll = async (course) => {
    setEnrollingId(course.id);
    try {
      const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.ENROLL(course.id));
      const data = response.data?.data;
      if (data?.needsPayment) toast.info('Enrolled — unlock free preview or complete payment');
      else toast.success(data?.alreadyEnrolled ? 'Already enrolled' : 'Enrolled successfully');
      await loadMyCourses();
      setTab('learning');
      navigate(ROUTES.CAREGIVER_TRAINING_COURSE.replace(':id', course.id));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to enroll');
    } finally {
      setEnrollingId('');
    }
  };

  const enrolledIds = useMemo(
    () => new Set(myCourses.map((row) => String(row.courseId || row.course?.id))),
    [myCourses],
  );

  const browseCatalog = useMemo(
    () => catalog.filter((c) => !enrolledIds.has(String(c.id))),
    [catalog, enrolledIds],
  );

  const inProgress = useMemo(
    () => myCourses.filter((row) => row.status !== 'Completed'),
    [myCourses],
  );

  const completed = useMemo(
    () => myCourses.filter((row) => row.status === 'Completed'),
    [myCourses],
  );

  const certificateRows = useMemo(
    () => myCourses.filter((row) => (
      ['Eligible', 'Pending', 'Issued', 'Signed'].includes(row.certificateStatus)
    )),
    [myCourses],
  );

  if (!user?.lmsEnabled) {
    return (
      <EmptyState
        icon={GraduationCap}
        title="Training not available"
        text="Your agency has not enabled the learning platform yet."
      />
    );
  }

  const openAssessmentHistory = (
    Array.isArray(openAssessment?.assessmentHistory)
      ? openAssessment.assessmentHistory
      : Array.isArray(openAssessment?.assessmentAttempts)
        ? openAssessment.assessmentAttempts
        : []
  ).filter((row) => row.submittedAt);
  const openAssessmentList = Array.isArray(openAssessment?.course?.assessments)
    && openAssessment.course.assessments.length
    ? openAssessment.course.assessments
    : ((openAssessment?.course?.assessment?.questions || []).length
      ? [{
        id: 'legacy-final',
        title: 'Final assessment',
        questions: openAssessment.course.assessment.questions,
        passScore: openAssessment.course.passScore,
      }]
      : []);
  const passScore = Number(openAssessment?.course?.passScore) || 80;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-5">
          <div className="flex items-center gap-2">
            <GraduationCap className="text-primary" size={22} />
            <h1 className="text-xl font-bold text-gray-900">Training</h1>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Browse courses, track learning, review completed assessments, and manage certificates.
          </p>
        </div>

        <div className="flex gap-1 overflow-x-auto px-3 pt-2 sm:px-4">
          {TABS.map((item) => {
            const count = item.key === 'browse'
              ? browseCatalog.length
              : item.key === 'learning'
                ? inProgress.length
                : item.key === 'completed'
                  ? completed.length
                  : certificateRows.length;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap ${
                  tab === item.key
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {item.label}
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  tab === item.key ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-500'
                }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500">
          <Loader2 className="animate-spin text-primary" size={18} /> Loading…
        </div>
      ) : null}

      {!loading && tab === 'browse' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    fetchCatalog().catch((err) => toast.error(err.response?.data?.message || 'Search failed'));
                  }
                }}
                placeholder="Search courses…"
                className="w-full rounded-lg border border-gray-200 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
              />
            </div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm">
              <option value="All">All categories</option>
              {(filters.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm">
              <option value="All">All levels</option>
              {(filters.levels || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={price} onChange={(e) => setPrice(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm">
              <option value="All">Free & paid</option>
              <option value="Free">Free only</option>
              <option value="Paid">Paid only</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm">
              {(filters.sortOptions || [{ value: 'newest', label: 'Newest' }]).map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => fetchCatalog().catch((err) => toast.error(err.response?.data?.message || 'Search failed'))}
              className="rounded-lg bg-primary px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Search
            </button>
          </div>

          {browseCatalog.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No courses to browse"
              text={catalog.length === 0
                ? 'No published courses yet.'
                : 'You are already enrolled in all matching courses.'}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {browseCatalog.map((course, index) => (
                <CourseCard
                  key={course.id}
                  mode="browse"
                  course={course}
                  index={index}
                  enrollingId={enrollingId}
                  onEnroll={handleEnroll}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === 'learning' ? (
        <div className="space-y-4">
          {inProgress.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No courses in progress"
              text="Browse the catalog and enroll to start learning."
              action={(
                <button
                  type="button"
                  onClick={() => setTab('browse')}
                  className="mt-4 inline-flex rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Browse courses
                </button>
              )}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {inProgress.map((row, index) => (
                <CourseCard
                  key={row.id || row.courseId}
                  mode="learning"
                  course={row.course}
                  enrollment={row}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === 'completed' ? (
        <div className="space-y-4">
          {completed.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No completed courses yet"
              text="Finish a course to review your assessment results here."
              action={(
                <button
                  type="button"
                  onClick={() => setTab('learning')}
                  className="mt-4 inline-flex rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  My learning
                </button>
              )}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {completed.map((row, index) => (
                <CourseCard
                  key={`done-${row.id || row.courseId}`}
                  mode="completed"
                  course={row.course}
                  enrollment={row}
                  index={index}
                  onViewAssessment={setOpenAssessment}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === 'certificates' ? (
        <div className="space-y-4">
          {certificateRows.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No certificates yet"
              text="Complete a course and apply for a certificate to see it here."
              action={(
                <button
                  type="button"
                  onClick={() => setTab('completed')}
                  className="mt-4 inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <CheckCircle2 size={14} /> Completed
                </button>
              )}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {certificateRows.map((row, index) => (
                <CourseCard
                  key={`cert-${row.id || row.courseId}`}
                  mode="certificates"
                  course={row.course}
                  enrollment={row}
                  index={index}
                  onOpenCertificate={setOpenCert}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {openAssessment ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Assessment results</p>
                <p className="text-xs text-slate-500">{openAssessment.course?.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenAssessment(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            {openAssessmentHistory.length ? (
              <div className="mb-4 space-y-2">
                <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">Attempt history</p>
                {openAssessmentHistory
                  .slice()
                  .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))
                  .map((attempt, index) => (
                    <div
                      key={`${attempt.assessmentId}-${attempt.attemptNumber || index}-${attempt.submittedAt}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {attempt.assessmentTitle || 'Assessment'}
                          {attempt.attemptNumber ? ` · attempt ${attempt.attemptNumber}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">{formatDate(attempt.submittedAt)}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        attempt.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                      >
                        {attempt.score ?? 0}%
                        {attempt.passScore != null ? ` / ${attempt.passScore}%` : ''}
                        {' · '}
                        {attempt.passed ? 'Passed' : 'Not passed'}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
                openAssessment.quizPassed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
              >
                <p className="font-semibold">
                  Score: {openAssessment.quizScore ?? 0}%
                  {' · '}
                  {openAssessment.quizPassed ? 'Passed' : `Below pass mark (${passScore}%)`}
                </p>
                <p className="mt-1 text-xs opacity-80">
                  Submitted {formatDate(openAssessment.assessmentSubmittedAt)}
                </p>
              </div>
            )}

            {openAssessmentList.length === 0 ? (
              <p className="text-sm text-slate-500">No assessment questions for this course.</p>
            ) : (
              <div className="space-y-5">
                {openAssessmentList.map((assessment) => {
                  const key = String(assessment.id || assessment._id || 'legacy-final');
                  const latest = [...openAssessmentHistory]
                    .reverse()
                    .find((row) => String(row.assessmentId) === key)
                    || (key === 'legacy-final'
                      ? {
                        answers: openAssessment.assessmentAnswers || [],
                        score: openAssessment.quizScore,
                        passed: openAssessment.quizPassed,
                      }
                      : null);
                  const answers = latest?.answers || [];
                  const questions = assessment.questions || [];
                  const mark = Number(assessment.passScore) > 0
                    ? Number(assessment.passScore)
                    : passScore;
                  return (
                    <div key={key} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <p className="text-sm font-bold text-slate-900">
                          {assessment.title || 'Assessment'}
                        </p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          latest?.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                        >
                          {latest
                            ? `${latest.score ?? 0}% · ${latest.passed ? 'Passed' : `Need ${mark}%`}`
                            : 'Not submitted'}
                        </span>
                      </div>
                      {questions.length === 0 ? (
                        <p className="text-sm text-slate-500">No questions in this assessment.</p>
                      ) : questions.map((q, qi) => {
                        const selected = Number(answers[qi]);
                        const correct = Number(q.correctIndex);
                        const isCorrect = selected === correct;
                        return (
                          <div key={q.id || `${key}-${qi}`} className="rounded-xl border border-slate-200 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900">{qi + 1}. {q.prompt}</p>
                              {latest ? (
                                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                }`}
                                >
                                  {isCorrect ? 'Correct' : 'Incorrect'}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-2 space-y-1">
                              {(q.options || []).map((opt, oi) => {
                                const chosen = selected === oi;
                                const answer = correct === oi;
                                return (
                                  <p
                                    key={oi}
                                    className={`rounded-lg px-2.5 py-1.5 text-xs ${
                                      answer
                                        ? 'bg-emerald-50 font-semibold text-emerald-800'
                                        : chosen
                                          ? 'bg-rose-50 font-semibold text-rose-800'
                                          : 'bg-slate-50 text-slate-600'
                                    }`}
                                  >
                                    {opt}
                                    {answer ? ' · Correct answer' : ''}
                                    {chosen && !answer ? ' · Your answer' : ''}
                                    {chosen && answer ? ' · Your answer' : ''}
                                  </p>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {openCert?.certificate && ['Issued', 'Signed'].includes(openCert.certificateStatus) ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Certificate</p>
                <p className="text-xs text-slate-500">{openCert.course?.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenCert(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>
            <LmsCertificateCanvas
              printable
              template={openCert.course?.certificateTemplate || {}}
              courseTitle={openCert.certificate.courseTitle || openCert.course?.title}
              recipientName={openCert.certificate.recipientName}
              recipientInitials={openCert.certificate.recipientInitials}
              employeeId={openCert.certificate.employeeId}
              certificateCode={openCert.certificate.certificateCode}
              issuedAt={openCert.certificate.issuedAt}
              durationLabel={openCert.course?.durationLabel}
              signatureOverride={openCert.certificate.signatureDataUrl || ''}
              signedByName={openCert.certificate.signedByName || ''}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
