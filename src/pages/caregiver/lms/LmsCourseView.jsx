import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Lock,
  PlayCircle,
  Star,
  Loader2,
  ListOrdered,
  Trophy,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import { htmlToPlainText } from '../../../components/lms/LmsRichTextEditor';

const COVER =
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1200&q=70';

function lessonPreviewUrl(url) {
  const value = String(url || '').trim();
  if (!value || /unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(value)) return '';
  return value;
}

export default function LmsCourseView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const response = await axiosInstance.get(API_ROUTES.CAREGIVER.LMS.OVERVIEW(id));
        setPayload(response.data?.data || null);
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load course');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const course = payload?.course;
  const enrollment = payload?.enrollment;
  const curriculum = Array.isArray(course?.curriculum) ? course.curriculum : [];
  const assessmentCount = Array.isArray(course?.assessments)
    ? course.assessments.length
    : curriculum.filter((row) => row.type === 'assessment').length;
  const lessonCount = curriculum.filter((row) => (row.type || 'lesson') === 'lesson').length
    || Number(course?.lessonCount)
    || 0;
  const freeCount = Number(course?.pricing?.freePreviewLessons || 0);
  const isPaid = Boolean(course?.pricing?.isPaid);
  const needsPayment = Boolean(enrollment?.needsPayment);
  const enrolled = Boolean(payload?.enrolled);
  const descriptionText = htmlToPlainText(course?.description || '');

  const startOrContinue = async ({ buy = false } = {}) => {
    setEnrolling(true);
    try {
      if (!enrolled) {
        const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.ENROLL(id));
        const data = response.data?.data;
        if (data?.needsPayment && buy) {
          toast.info('Complete payment to unlock the full course');
        } else if (data?.needsPayment) {
          toast.success(
            freeCount > 0
              ? `Enrolled — ${freeCount} free preview lesson${freeCount === 1 ? '' : 's'} unlocked`
              : 'Enrolled — payment required to unlock lessons',
          );
        } else {
          toast.success('Enrolled successfully');
        }
      }
      navigate(ROUTES.CAREGIVER_TRAINING_COURSE.replace(':id', id));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to start course');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-gray-500">
        <Loader2 className="animate-spin text-primary" size={18} /> Loading course…
      </div>
    );
  }

  if (!course) {
    return <p className="text-sm text-rose-600">Course not found</p>;
  }

  let primaryLabel = 'Enroll free';
  if (isPaid && !enrolled) primaryLabel = freeCount > 0 ? 'Start free preview' : `Buy ${course.priceLabel}`;
  if (enrolled && needsPayment) primaryLabel = freeCount > 0 ? 'Continue free preview' : 'Pay to unlock';
  if (enrolled && !needsPayment) {
    primaryLabel = enrollment?.status === 'Completed' ? 'Review course' : 'Continue learning';
  }

  return (
    <div className="space-y-5">
      <Link
        to={ROUTES.CAREGIVER_TRAINING}
        className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-primary"
      >
        <ArrowLeft size={13} /> Back to Training
      </Link>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="relative h-48 sm:h-56">
          <img
            src={
              (course.coverImageUrl
                && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(course.coverImageUrl)
                && course.coverImageUrl)
              || (course.lessons || []).find((lesson) => (
                lesson?.coverImageUrl
                && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(lesson.coverImageUrl)
              ))?.coverImageUrl
              || course.coverImageUrl
              || COVER
            }
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/30 to-transparent" />
          <div className="absolute right-5 bottom-5 left-5 text-white">
            <p className="text-[11px] font-semibold tracking-wide text-white/80 uppercase">
              {course.category} · {course.level}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{course.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/90">
              <span className="inline-flex items-center gap-1">
                <Clock3 size={12} /> {course.durationLabel}
              </span>
              <span className="inline-flex items-center gap-1">
                <ListOrdered size={12} /> {lessonCount} lessons
              </span>
              {assessmentCount > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <Trophy size={12} /> {assessmentCount} assessment{assessmentCount === 1 ? '' : 's'}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <Star size={12} className={course.rating?.count ? 'fill-amber-300 text-amber-300' : ''} />
                {course.rating?.count
                  ? `${Number(course.rating.average).toFixed(1)} (${course.rating.count})`
                  : 'New'}
              </span>
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                isPaid ? 'bg-white text-primary' : 'bg-emerald-500 text-white'
              }`}
              >
                {course.priceLabel || 'Free'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-5">
            <div>
              <h2 className="text-sm font-bold text-gray-900">About this course</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {descriptionText || 'No description provided.'}
              </p>
            </div>

            {(course.learningObjectives || []).length ? (
              <div>
                <h2 className="text-sm font-bold text-gray-900">What you’ll learn</h2>
                <ul className="mt-2 space-y-1.5">
                  {course.learningObjectives.map((obj, index) => (
                    <li key={`${index}-${String(obj).slice(0, 24)}`} className="flex items-start gap-2 text-sm text-gray-700">
                      <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" /> {String(obj)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-sm font-bold text-gray-900">Course content</h2>
                {isPaid && freeCount > 0 ? (
                  <p className="text-xs font-semibold text-emerald-700">
                    First {freeCount} lesson{freeCount === 1 ? '' : 's'} free to preview
                  </p>
                ) : null}
              </div>
              <div className="mt-2 divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200">
                {curriculum.length === 0 ? (
                  <p className="px-3.5 py-6 text-center text-sm text-gray-500">No lessons published yet.</p>
                ) : curriculum.map((item, index) => {
                  if (item.type === 'assessment') {
                    return (
                      <div key={`a-${item.id || index}`} className="flex items-start gap-3 bg-amber-50/40 px-3.5 py-3">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                          <Trophy size={12} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-gray-900">
                            {item.title || 'Assessment'}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            Checkpoint · {item.questionCount || 0} question{(item.questionCount || 0) === 1 ? '' : 's'}
                            {item.passScore ? ` · pass ${item.passScore}%` : ''}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                          Required
                        </span>
                      </div>
                    );
                  }

                  const lessonNumber = curriculum
                    .slice(0, index + 1)
                    .filter((row) => (row.type || 'lesson') === 'lesson').length;

                  const previewUrl = lessonPreviewUrl(item.coverImageUrl);

                  return (
                    <div key={item.id || index} className="flex items-start gap-3 px-3.5 py-3">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt=""
                          className="h-14 w-20 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11px] font-bold text-gray-600">
                          {lessonNumber}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900">
                          {previewUrl ? `${lessonNumber}. ` : ''}{item.title}
                        </p>
                        {item.description ? (
                          <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                            {htmlToPlainText(item.description)}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[11px] text-gray-400">{item.durationMinutes || 10} min</span>
                        {item.isFreePreview ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Free preview
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-gray-400">
                            <Lock size={10} /> Locked
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
              <p className="text-2xl font-bold text-gray-900">{course.priceLabel || 'Free'}</p>
              {isPaid && freeCount > 0 ? (
                <p className="mt-1 text-xs text-gray-600">
                  Includes {freeCount} free preview lesson{freeCount === 1 ? '' : 's'} before purchase.
                </p>
              ) : null}
              {assessmentCount > 0 ? (
                <p className="mt-2 text-xs text-gray-600">
                  Includes {assessmentCount} pathway assessment{assessmentCount === 1 ? '' : 's'} you must pass to continue.
                </p>
              ) : null}
              <button
                type="button"
                disabled={enrolling}
                onClick={() => startOrContinue({ buy: isPaid && (!enrolled || needsPayment) && freeCount === 0 })}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {enrolling ? <Loader2 size={15} className="animate-spin" /> : <PlayCircle size={15} />}
                {primaryLabel}
              </button>
              {isPaid && (!enrolled || needsPayment) ? (
                <button
                  type="button"
                  disabled={enrolling}
                  onClick={() => startOrContinue({ buy: true })}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-white px-3.5 py-2.5 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-60"
                >
                  Buy full course · {course.priceLabel}
                </button>
              ) : null}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
