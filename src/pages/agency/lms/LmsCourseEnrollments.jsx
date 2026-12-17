import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Download,
  Loader2,
  Search,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import LmsCertificateCanvas from '../../../components/lms/LmsCertificateCanvas';
import CourseReviewsDrawer from '../../../components/lms/CourseReviewsDrawer';

const HERO =
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=400&q=70';

/** Empty / blank pad images should not count as a real signature. */
function hasUsableSignature(url = '') {
  const value = String(url || '').trim();
  if (!value) return false;
  // Cleared signature pads are nearly-empty white PNGs (~1–3KB base64).
  if (value.startsWith('data:image') && value.length < 4000) return false;
  return true;
}

function getCourseSignature(template = {}) {
  return template.signatureDataUrl || template.signatureImageUrl || '';
}

function ProgressBar({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-600">{pct}%</span>
    </div>
  );
}

function RingStat({ label, value, sub, tone = 'primary' }) {
  const tones = {
    primary: 'text-primary',
    green: 'text-emerald-600',
    sky: 'text-sky-600',
    amber: 'text-amber-600',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className={`text-3xl font-bold ${tones[tone]}`}>{value}</p>
        {sub ? <p className="pb-1 text-[11px] font-medium text-slate-500">{sub}</p> : null}
      </div>
    </div>
  );
}

export default function LmsCourseEnrollments() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [caregivers, setCaregivers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [enrolling, setEnrolling] = useState(false);
  const [search, setSearch] = useState('');
  const [activeEnrollment, setActiveEnrollment] = useState(null);
  const [signing, setSigning] = useState(false);
  const [tab, setTab] = useState('enrolled');
  const [waivePayment, setWaivePayment] = useState(false);
  const [historyEnrollment, setHistoryEnrollment] = useState(null);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(API_ROUTES.AGENCY.LMS.ENROLLMENTS(id));
      setData(response.data?.data || null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load enrollments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    (async () => {
      try {
        const response = await axiosInstance.get(API_ROUTES.AGENCY.CAREGIVERS.LIST);
        const list = response.data?.data?.items
          || response.data?.data?.list
          || response.data?.data
          || [];
        setCaregivers(Array.isArray(list) ? list : []);
      } catch {
        setCaregivers([]);
      }
    })();
  }, [id]);

  const items = useMemo(() => {
    const rows = data?.items || [];
    if (tab === 'completed') return rows.filter((r) => r.status === 'Completed');
    return rows;
  }, [data, tab]);

  const enrolledAccountIds = useMemo(() => new Set(
    (data?.items || []).map((row) => String(row.accountId || row.account?.id || '')).filter(Boolean),
  ), [data]);

  const availableCaregivers = useMemo(
    () => caregivers.filter((cg) => !enrolledAccountIds.has(String(cg.id || cg._id || ''))),
    [caregivers, enrolledAccountIds],
  );

  const filtered = items.filter((row) => {
    if (!search.trim()) return true;
    return String(row.candidateName || '').toLowerCase().includes(search.trim().toLowerCase());
  });

  const handleEnroll = async () => {
    if (!selectedIds.length) {
      toast.info('Select caregivers to enroll');
      return;
    }
    setEnrolling(true);
    try {
      const response = await axiosInstance.post(API_ROUTES.AGENCY.LMS.ENROLLMENTS(id), {
        accountIds: selectedIds,
        waivePayment,
      });
      setData(response.data?.data || null);
      setSelectedIds([]);
      const enrolledCourse = response.data?.data?.course;
      toast.success(
        enrolledCourse?.pricing?.isPaid && !waivePayment
          ? 'Enrolled — caregivers must pay before accessing lessons'
          : 'Caregivers enrolled',
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to enroll');
    } finally {
      setEnrolling(false);
    }
  };

  const handleSign = async () => {
    if (!activeEnrollment) return;
    const template = data?.course?.certificateTemplate || {};
    const templateSig = getCourseSignature(template);
    if (!templateSig) {
      toast.error('Save a signature on the course certificate designer first');
      return;
    }
    const isReissue = ['Issued', 'Signed'].includes(activeEnrollment.certificateStatus);
    setSigning(true);
    try {
      await axiosInstance.post(API_ROUTES.AGENCY.LMS.SIGN_CERTIFICATE(id), {
        enrollmentId: activeEnrollment.id,
        signedByName: template.signerName || 'Agency Administrator',
        signatureDataUrl: templateSig,
        reissue: isReissue,
      });
      toast.success('Certificate issued');
      setActiveEnrollment(null);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to issue certificate');
    } finally {
      setSigning(false);
    }
  };

  const issueMissingSignatures = async () => {
    const template = data?.course?.certificateTemplate || {};
    const templateSig = getCourseSignature(template);
    if (!templateSig) {
      toast.error('Save a signature on the course certificate designer first');
      return;
    }
    const rows = (data?.items || []).filter((row) => (
      ['Issued', 'Signed', 'Pending'].includes(row.certificateStatus)
      && !hasUsableSignature(row.certificate?.signatureDataUrl)
    ));
    if (!rows.length) {
      toast.info('No certificates need issuing');
      return;
    }
    setSigning(true);
    try {
      let ok = 0;
      for (const row of rows) {
        await axiosInstance.post(API_ROUTES.AGENCY.LMS.SIGN_CERTIFICATE(id), {
          enrollmentId: row.id,
          signedByName: template.signerName || 'Agency Administrator',
          signatureDataUrl: templateSig,
          reissue: ['Issued', 'Signed'].includes(row.certificateStatus),
        });
        ok += 1;
      }
      toast.success(`Issued ${ok} certificate${ok === 1 ? '' : 's'}`);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to issue certificates');
      await load();
    } finally {
      setSigning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        <Loader2 className="mr-2 animate-spin text-primary" size={18} /> Loading…
      </div>
    );
  }

  const course = data?.course;
  const stats = data?.stats || {};
  const courseSignature = getCourseSignature(course?.certificateTemplate || {});
  const courseSignerName = course?.certificateTemplate?.signerName || '';
  const hasCourseSignature = Boolean(courseSignature);
  const missingSignatureCount = (data?.items || []).filter((row) => (
    ['Issued', 'Signed', 'Pending'].includes(row.certificateStatus)
    && !hasUsableSignature(row.certificate?.signatureDataUrl)
  )).length;
  const activeNeedsIssue = Boolean(
    activeEnrollment
    && ['Pending', 'Issued', 'Signed'].includes(activeEnrollment.certificateStatus)
    && (
      activeEnrollment.certificateStatus === 'Pending'
      || !hasUsableSignature(activeEnrollment.certificate?.signatureDataUrl)
    ),
  );

  return (
    <div className="-m-1 space-y-5 sm:-m-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <Link
          to={ROUTES.AGENCY_LMS_COURSES}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary"
        >
          <ArrowLeft size={13} /> Back to Courses
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <img src={HERO} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-slate-900">{course?.title || 'Course'}</h1>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  course?.status === 'Published'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                }`}
                >
                  {course?.status || 'Draft'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {course?.category} · {course?.durationLabel} · {course?.lessonCount} Lessons
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={ROUTES.AGENCY_LMS_COURSE_LESSONS.replace(':id', id)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Course Details
            </Link>
            <button
              type="button"
              onClick={() => setReviewsOpen(true)}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-100"
            >
              Reviews{course?.rating?.count ? ` (${course.rating.count})` : ''}
            </button>
            {missingSignatureCount > 0 && hasCourseSignature ? (
              <button
                type="button"
                disabled={signing}
                onClick={issueMissingSignatures}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                {signing ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                Issue {missingSignatureCount} certificate{missingSignatureCount === 1 ? '' : 's'}
              </button>
            ) : null}
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
            >
              <Download size={14} /> Export Report
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-100">
          {[
            ['enrolled', 'Enrolled Candidates'],
            ['completed', 'Completed Candidates'],
            ['certificates', 'Certificates'],
          ].map(([key, title]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key === 'certificates' ? 'completed' : key)}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap ${
                (key === 'certificates' ? tab === 'completed' : tab === key)
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <RingStat label="Total Enrolled" value={stats.totalEnrolled || 0} tone="primary" />
        <RingStat
          label="Completed"
          value={stats.completed || 0}
          sub={stats.totalEnrolled ? `${stats.completionRate}%` : null}
          tone="green"
        />
        <RingStat label="In Progress" value={stats.inProgress || 0} tone="sky" />
        <RingStat
          label="Certificates"
          value={stats.certificatesIssued || 0}
          sub={stats.certificatesPending ? `${stats.certificatesPending} pending` : null}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              {tab === 'completed' ? 'Completed Candidates' : 'Enrolled Candidates'}
            </h3>
            <div className="relative ml-auto min-w-[200px]">
              <Search size={13} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidates…"
                className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-8 text-xs outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Candidate Name</th>
                  <th className="px-4 py-3">Access</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assessment</th>
                  <th className="px-4 py-3">Certificate</th>
                  <th className="px-4 py-3">Review</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-14 text-center text-sm text-slate-500">
                      No candidates in this list yet.
                    </td>
                  </tr>
                ) : filtered.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {String(row.candidateName || '?').slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">{row.candidateName}</p>
                          <p className="text-[11px] text-slate-400">{row.candidateEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.paymentStatus === 'Pending'
                          ? 'bg-amber-50 text-amber-700'
                          : row.paymentStatus === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : row.paymentStatus === 'Waived'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-slate-100 text-slate-600'
                      }`}
                      >
                        {row.paymentStatus === 'Pending' ? 'Payment due'
                          : row.paymentStatus === 'Paid' ? 'Paid'
                            : row.paymentStatus === 'Waived' ? 'Comp / free'
                              : 'Free'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                      >
                        {row.status === 'Completed' ? 'Completed' : 'In Progress'}
                      </span>
                      <div className="mt-1"><ProgressBar value={row.progressPercent} /></div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {(() => {
                        const history = (Array.isArray(row.assessmentHistory)
                          ? row.assessmentHistory
                          : Array.isArray(row.assessmentAttempts)
                            ? row.assessmentAttempts
                            : []).filter((a) => a.submittedAt);
                        if (history.length) {
                          const byAssessment = new Map();
                          history.forEach((attempt) => {
                            const key = String(attempt.assessmentId || 'legacy');
                            const prev = byAssessment.get(key) || { passed: false, title: '', lastScore: null };
                            byAssessment.set(key, {
                              passed: prev.passed || Boolean(attempt.passed),
                              title: attempt.assessmentTitle || prev.title,
                              lastScore: attempt.score,
                            });
                          });
                          const checkpoints = [...byAssessment.values()];
                          const passedCount = checkpoints.filter((c) => c.passed).length;
                          const latest = history[history.length - 1];
                          return (
                            <div>
                              <span className={`font-semibold ${
                                passedCount === checkpoints.length ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                              >
                                {passedCount}/{checkpoints.length} assessments passed
                                {latest?.score != null ? ` · last ${latest.score}%` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => setHistoryEnrollment(row)}
                                className="mt-1 block text-[11px] font-bold text-primary hover:underline"
                              >
                                View {history.length} attempt{history.length === 1 ? '' : 's'}
                              </button>
                            </div>
                          );
                        }
                        if (row.assessmentSubmitted) {
                          return (
                            <span className={`font-semibold ${row.quizPassed ? 'text-emerald-700' : 'text-amber-700'}`}>
                              {row.quizScore ?? 0}% {row.quizPassed ? 'pass' : 'below pass'}
                            </span>
                          );
                        }
                        return <span className="text-slate-400">Not submitted</span>;
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.certificateStatus === 'Issued' || row.certificateStatus === 'Signed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : row.certificateStatus === 'Pending'
                            ? 'bg-amber-50 text-amber-700'
                            : row.certificateStatus === 'Eligible'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-slate-100 text-slate-500'
                      }`}
                      >
                        {row.certificateStatus === 'Pending' ? 'Pending approval'
                          : row.certificateStatus === 'Issued' || row.certificateStatus === 'Signed'
                            ? 'Issued'
                            : row.certificateStatus === 'Eligible' ? 'Ready to issue'
                              : row.certificateStatus === 'NotAvailable' ? 'Not offered'
                                : 'Not ready'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {row.ratingStars ? (
                        <button
                          type="button"
                          onClick={() => setReviewsOpen(true)}
                          className="max-w-[180px] text-left"
                        >
                          <span className="block text-xs font-bold text-amber-700">
                            {row.ratingStars} / 5
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                            {String(row.ratingComment || '').trim() || 'No comment'}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Not rated</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.certificateStatus === 'Pending'
                        || row.certificateStatus === 'Issued'
                        || row.certificateStatus === 'Signed' ? (
                        <button
                          type="button"
                          onClick={() => setActiveEnrollment(row)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                        >
                          <Award size={13} />
                          {row.certificateStatus === 'Pending' ? 'Review & issue' : 'View cert'}
                        </button>
                      ) : row.certificateStatus === 'Eligible' ? (
                        <span className="text-xs font-medium text-sky-700">
                          Waiting for certificate request
                        </span>
                      ) : row.certificateStatus === 'NotAvailable' ? (
                        <span className="text-xs text-slate-400">Certificates disabled</span>
                      ) : (
                        <span className="text-xs text-slate-500">
                          Complete course & assessments first
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400">
            Showing {filtered.length} of {items.length} candidates
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">Enroll caregivers</h3>
            <p className="mt-1 text-xs text-slate-500">Publish the course first, then select staff to enroll.</p>
            <div className="mt-3 max-h-44 space-y-1 overflow-auto rounded-xl border border-slate-100 p-2">
              {caregivers.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-slate-500">No caregivers found</p>
              ) : availableCaregivers.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-slate-500">
                  All caregivers are already enrolled
                </p>
              ) : availableCaregivers.map((cg) => {
                const cgId = cg.id || cg._id;
                const checked = selectedIds.includes(cgId);
                return (
                  <label key={cgId} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setSelectedIds((prev) => (
                        checked ? prev.filter((x) => x !== cgId) : [...prev, cgId]
                      ))}
                      className="rounded border-slate-300 text-primary focus:ring-primary"
                    />
                    <span className="truncate">{cg.fullName || cg.name}</span>
                  </label>
                );
              })}
            </div>
            {course?.pricing?.isPaid ? (
              <label className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                <input
                  type="checkbox"
                  checked={waivePayment}
                  onChange={(e) => setWaivePayment(e.target.checked)}
                  className="mt-0.5 rounded border-amber-300 text-primary focus:ring-primary"
                />
                <span>
                  <strong>Grant free access</strong> for selected caregivers (waive {course.priceLabel || 'the fee'}).
                  Unchecked = they must pay before opening lessons.
                </span>
              </label>
            ) : (
              <p className="mt-3 text-[11px] text-emerald-700">This course is free — no payment required.</p>
            )}
            <button
              type="button"
              disabled={enrolling || course?.status !== 'Published'}
              onClick={handleEnroll}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {enrolling ? <Loader2 size={14} className="animate-spin" /> : <Users size={14} />}
              Enroll selected
            </button>
          </div>

          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
            <Award className="mx-auto text-slate-300" size={28} />
            <p className="mt-2 text-sm font-semibold text-slate-700">Certificates</p>
            <p className="mt-1 text-xs text-slate-500">
              Actions appear when a caregiver finishes and a certificate is pending or issued.
              In-progress learners show guidance until then.
            </p>
          </div>
        </div>
      </div>

      {historyEnrollment ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Assessment history</p>
                <p className="text-xs text-slate-500">{historyEnrollment.candidateName}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryEnrollment(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2">
              {(
                Array.isArray(historyEnrollment.assessmentHistory)
                  ? historyEnrollment.assessmentHistory
                  : historyEnrollment.assessmentAttempts || []
              )
                .filter((a) => a.submittedAt)
                .slice()
                .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))
                .map((attempt, index) => (
                  <div
                    key={`${attempt.assessmentId}-${attempt.attemptNumber || index}-${attempt.submittedAt}`}
                    className="rounded-xl border border-slate-200 px-3 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {attempt.assessmentTitle || 'Assessment'}
                          {attempt.attemptNumber ? ` · attempt ${attempt.attemptNumber}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {attempt.submittedAt
                            ? new Date(attempt.submittedAt).toLocaleString()
                            : '—'}
                        </p>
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
                  </div>
                ))}
            </div>
          </div>
        </div>
      ) : null}

      {activeEnrollment ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Certificate</p>
                <p className="text-xs text-slate-500">
                  {activeEnrollment.candidateName}
                  {course?.title ? ` · ${course.title}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEnrollment(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            <LmsCertificateCanvas
              printable={['Issued', 'Signed'].includes(activeEnrollment.certificateStatus)
                && hasUsableSignature(activeEnrollment.certificate?.signatureDataUrl)}
              template={course?.certificateTemplate || {}}
              courseTitle={activeEnrollment.certificate?.courseTitle || course?.title}
              recipientName={activeEnrollment.certificate?.recipientName || activeEnrollment.candidateName}
              recipientInitials={activeEnrollment.certificate?.recipientInitials || ''}
              employeeId={activeEnrollment.certificate?.employeeId || ''}
              certificateCode={activeEnrollment.certificate?.certificateCode || 'CTQ-XXXX'}
              issuedAt={activeEnrollment.certificate?.issuedAt}
              durationLabel={course?.durationLabel}
              signatureOverride={
                courseSignature
                || (hasUsableSignature(activeEnrollment.certificate?.signatureDataUrl)
                  ? activeEnrollment.certificate.signatureDataUrl
                  : '')
              }
              signedByName={
                courseSignerName
                || activeEnrollment.certificate?.signedByName
                || ''
              }
            />

            {activeNeedsIssue ? (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                {activeEnrollment.certificateStatus === 'Pending' ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Application pending. Assessment score:{' '}
                    <strong>
                      {activeEnrollment.assessmentSubmitted
                        ? `${activeEnrollment.quizScore ?? 0}% (${activeEnrollment.quizPassed ? 'pass mark met' : 'below pass mark'})`
                        : 'not submitted'}
                    </strong>
                    . Review and issue if approved.
                  </div>
                ) : null}
                {!hasCourseSignature ? (
                  <p className="text-center text-xs text-amber-800">
                    Save a signature in the course certificate designer, then issue here.
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={signing || !hasCourseSignature}
                  onClick={handleSign}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {signing ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                  Issue certificate
                </button>
              </div>
            ) : ['Issued', 'Signed'].includes(activeEnrollment.certificateStatus) ? (
              <p className="mt-4 text-center text-xs font-semibold text-emerald-700">
                Certificate already issued. Use Print certificate above.
              </p>
            ) : (
              <p className="mt-4 text-center text-xs text-slate-500">
                Waiting for the caregiver to apply for a certificate.
              </p>
            )}
          </div>
        </div>
      ) : null}
      <CourseReviewsDrawer
        open={reviewsOpen}
        course={course}
        reviewsUrl={id ? API_ROUTES.AGENCY.LMS.REVIEWS(id) : ''}
        removeUrl={id ? (enrollmentId) => API_ROUTES.AGENCY.LMS.REVIEW(id, enrollmentId) : null}
        onClose={() => setReviewsOpen(false)}
        onChanged={() => load()}
      />
    </div>
  );
}
