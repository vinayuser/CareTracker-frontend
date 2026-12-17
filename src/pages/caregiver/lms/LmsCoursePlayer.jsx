import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  Circle,
  List,
  Loader2,
  Lock,
  Play,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import LmsCourseCheckout from '../../../components/lms/LmsCourseCheckout';
import RestrictedVideoPlayer from '../../../components/lms/RestrictedVideoPlayer';
import LmsReadingContent from '../../../components/lms/LmsReadingContent';
import LmsCertificateCanvas from '../../../components/lms/LmsCertificateCanvas';
import { getYouTubeVideoId } from '../../../utils/videoEmbed';
import { isVideoWatched, markVideoWatched } from '../../../utils/lmsVideoProgress';

function lessonPreviewUrl(url) {
  const value = String(url || '').trim();
  if (!value || /unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(value)) return '';
  return value;
}

export default function LmsCoursePlayer() {
  const { id } = useParams();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [contentTab, setContentTab] = useState('content');
  const [activeAssessmentId, setActiveAssessmentId] = useState('');
  const [answers, setAnswers] = useState([]);
  const [assessmentNotice, setAssessmentNotice] = useState('');
  const [lastAssessmentResult, setLastAssessmentResult] = useState(null);
  const [applyingCert, setApplyingCert] = useState(false);
  const [ratingStars, setRatingStars] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [savingRating, setSavingRating] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [watchedTick, setWatchedTick] = useState(0);
  const [contentReadIds, setContentReadIds] = useState(() => new Set());
  const [outlineOpen, setOutlineOpen] = useState(false);
  const completingLessonRef = useRef('');

  const pickLessonIndex = (courseData, enrollmentData, preferred = 0) => {
    const list = courseData?.lessons || [];
    if (!list.length) return 0;
    const completed = new Set((enrollmentData?.completedLessonIds || []).map(String));
    const unlockedIncomplete = list.findIndex(
      (l) => !l.locked && !completed.has(String(l.id || l._id)),
    );
    if (unlockedIncomplete >= 0) return unlockedIncomplete;
    const preferredLesson = list[preferred];
    if (preferredLesson && !preferredLesson.locked) return preferred;
    const firstUnlocked = list.findIndex((l) => !l.locked);
    return firstUnlocked >= 0 ? firstUnlocked : 0;
  };

  const load = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(API_ROUTES.CAREGIVER.LMS.COURSE(id));
      const data = response.data?.data;
      setPayload(data);
      setLessonIndex(pickLessonIndex(data?.course, data?.enrollment, 0));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load course');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    if (payload?.enrollment?.ratingStars) {
      setRatingStars(Number(payload.enrollment.ratingStars) || 0);
      setRatingComment(payload.enrollment.ratingComment || '');
    }
  }, [payload?.enrollment?.ratingStars, payload?.enrollment?.ratingComment]);

  const course = payload?.course;
  const enrollment = payload?.enrollment;
  const lessons = course?.lessons || [];
  const assessments = useMemo(() => {
    if (Array.isArray(course?.assessments) && course.assessments.length) {
      return course.assessments;
    }
    if ((course?.assessment?.questions || []).length) {
      const lastOrder = lessons.length
        ? Number(lessons[lessons.length - 1].order) || lessons.length - 1
        : 0;
      return [{
        id: 'legacy-final',
        title: 'Final assessment',
        afterLessonOrder: lastOrder,
        questions: course.assessment.questions,
      }];
    }
    return [];
  }, [course, lessons]);
  const lesson = lessons[lessonIndex];
  const activeAssessment = assessments.find(
    (row) => String(row.id || row._id) === String(activeAssessmentId),
  ) || assessments.find(
    (row) => String(row.id || row._id) === String(enrollment?.pendingAssessmentId || ''),
  ) || null;
  const completedSet = useMemo(
    () => new Set((enrollment?.completedLessonIds || []).map(String)),
    [enrollment],
  );
  const passedAssessmentIds = useMemo(() => new Set(
    (enrollment?.assessmentAttempts || [])
      .filter((attempt) => attempt.passed)
      .map((attempt) => String(attempt.assessmentId)),
  ), [enrollment]);

  // Never stay on a locked lesson after payload refresh.
  useEffect(() => {
    if (!lessons.length) return;
    if (lessons[lessonIndex]?.locked) {
      setLessonIndex(pickLessonIndex(course, enrollment, 0));
    }
  }, [lessons, lessonIndex, course, enrollment]);

  // Mirror server watched flags into local cache so refresh/resume stays consistent.
  useEffect(() => {
    (enrollment?.lessonVideoProgress || []).forEach((row) => {
      if (row?.watched && row.lessonId) markVideoWatched(id, row.lessonId);
    });
  }, [enrollment?.lessonVideoProgress, id]);

  // Completed reading lessons stay unlocked after refresh.
  useEffect(() => {
    const doneIds = (enrollment?.completedLessonIds || []).map(String).filter(Boolean);
    if (!doneIds.length) return;
    setContentReadIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      doneIds.forEach((lessonKey) => {
        if (!next.has(lessonKey)) {
          next.add(lessonKey);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [enrollment?.completedLessonIds]);

  // Must stay above early returns — conditional useMemo crashes the player after load.
  const outlineItems = useMemo(() => {
    const items = [];
    lessons.forEach((row, index) => {
      items.push({ type: 'lesson', lesson: row, index });
      const order = Number.isFinite(Number(row.order)) ? Number(row.order) : index;
      assessments
        .filter((assessment) => Number(assessment.afterLessonOrder) === order)
        .forEach((assessment) => {
          items.push({ type: 'assessment', assessment });
        });
    });
    return items;
  }, [lessons, assessments]);

  const gateLessonForAssessment = (assessment) => {
    if (!assessment) return null;
    const gateOrder = Number(assessment.afterLessonOrder);
    const gateIndex = lessons.findIndex((row, idx) => {
      const order = Number.isFinite(Number(row.order)) ? Number(row.order) : idx;
      return order === gateOrder;
    });
    const resolved = gateIndex >= 0 ? gateIndex : gateOrder;
    return lessons[resolved] || null;
  };

  const lessonRequiresVideo = (row) => Boolean(getYouTubeVideoId(row?.videoUrl) || row?.videoUrl);
  const lessonIsReading = (row) => !lessonRequiresVideo(row)
    && (row?.deliveryType === 'reading' || Boolean(String(row?.contentHtml || '').trim()));

  const getServerVideoProgress = (lessonKey) => (
    (enrollment?.lessonVideoProgress || []).find(
      (row) => String(row.lessonId) === String(lessonKey),
    ) || null
  );

  const isLessonVideoDone = (row) => {
    if (!row) return false;
    if (!lessonRequiresVideo(row)) return true;
    // watchedTick re-renders outline after the player reports video finished.
    void watchedTick;
    const lessonKey = String(row.id || row._id || '');
    if (completedSet.has(lessonKey)) return true;
    const serverRow = getServerVideoProgress(lessonKey);
    if (!serverRow) return false;
    const duration = Number(serverRow.durationSeconds) || 0;
    const maxWatched = Number(serverRow.maxWatchedSeconds) || 0;
    if (serverRow.watched && duration >= 15 && maxWatched / duration >= 0.95) return true;
    if (duration >= 15 && maxWatched / duration >= 0.95) return true;
    return false;
  };

  const isLessonMaterialDone = (row) => {
    if (!row) return false;
    const lessonKey = String(row.id || row._id || '');
    if (completedSet.has(lessonKey)) return true;
    if (lessonRequiresVideo(row)) return isLessonVideoDone(row);
    if (lessonIsReading(row)) {
      void watchedTick;
      return contentReadIds.has(lessonKey);
    }
    return true;
  };

  const syncLessonVideoProgress = async (lessonKey, progress) => {
    if (!id || !lessonKey) return null;
    const response = await axiosInstance.post(
      API_ROUTES.CAREGIVER.LMS.VIDEO_PROGRESS(id, lessonKey),
      {
        positionSeconds: progress.positionSeconds,
        maxWatchedSeconds: progress.maxWatchedSeconds,
        durationSeconds: progress.durationSeconds,
        watched: Boolean(progress.watched),
      },
      { skipErrorToast: true },
    );
    const data = response.data?.data;
    if (data) setPayload(data);
    if (progress.watched) markVideoWatched(id, lessonKey);
    return data;
  };

  const sortedAssessments = useMemo(
    () => assessments
      .slice()
      .sort((a, b) => Number(a.afterLessonOrder) - Number(b.afterLessonOrder)),
    [assessments],
  );

  const isAssessmentUnlocked = (assessment) => {
    if (!assessment) return false;
    const key = String(assessment.id || assessment._id || '');
    if (passedAssessmentIds.has(key) || assessment.passed) return true;
    if (assessment.unlocked === true) return true;

    const gate = gateLessonForAssessment(assessment);
    if (!gate) return false;

    // Bound lesson (and every lesson before it) must be completed.
    const gateIndex = lessons.findIndex(
      (row) => String(row.id || row._id) === String(gate.id || gate._id),
    );
    if (gateIndex < 0) return false;
    for (let i = 0; i <= gateIndex; i += 1) {
      if (!completedSet.has(String(lessons[i].id || lessons[i]._id))) return false;
    }

    // Earlier pathway assessments must already be passed.
    for (const prior of sortedAssessments) {
      const priorKey = String(prior.id || prior._id || '');
      if (priorKey === key) break;
      if (!passedAssessmentIds.has(priorKey) && !prior.passed) return false;
    }

    return true;
  };

  const ensureLessonCompleted = async (row, { quiet = false } = {}) => {
    if (!row) return { ok: false, data: null };
    const lessonKey = String(row.id || row._id || '');
    if (completedSet.has(lessonKey)) return { ok: true, data: payload };
    if (!isLessonMaterialDone(row)) return { ok: false, data: null };
    if (completingLessonRef.current === lessonKey) return { ok: false, data: null };
    completingLessonRef.current = lessonKey;
    try {
      if (lessonRequiresVideo(row)) {
        const serverRow = getServerVideoProgress(lessonKey) || {};
        const response = await axiosInstance.post(
          API_ROUTES.CAREGIVER.LMS.VIDEO_PROGRESS(id, lessonKey),
          {
            positionSeconds: Number(serverRow.positionSeconds) || 0,
            maxWatchedSeconds: Number(serverRow.maxWatchedSeconds) || 0,
            durationSeconds: Number(serverRow.durationSeconds) || 0,
          },
        );
        const data = response.data?.data;
        setPayload(data);
        const done = (data?.enrollment?.completedLessonIds || [])
          .some((rowId) => String(rowId) === lessonKey);
        if (done) markVideoWatched(id, lessonKey);
        if (!quiet && done) {
          toast.success('Lesson completed — next step unlocked');
        }
        return { ok: done, data };
      }

      const response = await axiosInstance.post(
        API_ROUTES.CAREGIVER.LMS.COMPLETE_LESSON(id, lessonKey),
      );
      const data = response.data?.data;
      setPayload(data);
      const done = (data?.enrollment?.completedLessonIds || [])
        .some((rowId) => String(rowId) === lessonKey);
      if (!quiet && done) {
        toast.success('Lesson completed — next step unlocked');
      }
      return { ok: done, data };
    } finally {
      if (completingLessonRef.current === lessonKey) {
        completingLessonRef.current = '';
      }
    }
  };

  const handleReadingComplete = useCallback(async (row) => {
    if (!row || !id) return;
    const lessonKey = String(row.id || row._id || '');
    if (!lessonKey) return;
    setContentReadIds((prev) => {
      if (prev.has(lessonKey)) return prev;
      const next = new Set(prev);
      next.add(lessonKey);
      return next;
    });
    setWatchedTick((n) => n + 1);
    if (completingLessonRef.current === lessonKey) return;
    completingLessonRef.current = lessonKey;
    try {
      const response = await axiosInstance.post(
        API_ROUTES.CAREGIVER.LMS.COMPLETE_LESSON(id, lessonKey),
      );
      const data = response.data?.data;
      setPayload(data);
      const alreadyDone = (data?.enrollment?.completedLessonIds || [])
        .some((rowId) => String(rowId) === lessonKey);
      if (alreadyDone) {
        toast.success('Lesson completed — next step unlocked');
      }
    } catch (error) {
      // Keep local scroll progress; user can retry via Next.
      if (error.response?.status !== 403) {
        toast.error(error.response?.data?.message || 'Unable to mark reading complete');
      }
    } finally {
      if (completingLessonRef.current === lessonKey) {
        completingLessonRef.current = '';
      }
    }
  }, [id]);

  /** After the lesson video is fully watched, server progress sync unlocks the pathway. */
  const handleLessonVideoWatched = () => {
    setWatchedTick((n) => n + 1);
  };

  const handleVideoProgressSync = async (progress) => {
    const current = lessons[lessonIndex];
    if (!current || current.locked) return;
    const lessonKey = String(current.id || current._id || '');
    if (!lessonKey) return;
    try {
      const wasComplete = completedSet.has(lessonKey);
      const wasWatched = Boolean(getServerVideoProgress(lessonKey)?.watched);
      if (progress.watched && completingLessonRef.current === lessonKey) return;
      if (progress.watched) completingLessonRef.current = lessonKey;
      const data = await syncLessonVideoProgress(lessonKey, {
        ...progress,
        // Never force watched; server validates against duration.
        watched: false,
      });
      setWatchedTick((n) => n + 1);
      const nowWatched = Boolean(
        (data?.enrollment?.lessonVideoProgress || []).find(
          (row) => String(row.lessonId) === lessonKey,
        )?.watched,
      );
      const nowComplete = (data?.enrollment?.completedLessonIds || [])
        .some((rowId) => String(rowId) === lessonKey);
      if ((nowWatched || nowComplete) && !wasComplete && !wasWatched) {
        toast.success('Lesson completed — next step unlocked');
      }
    } catch {
      // keep local cache; next sync retry happens from player
    } finally {
      if (completingLessonRef.current === lessonKey) {
        completingLessonRef.current = '';
      }
    }
  };

  const openAssessment = async (assessmentId = '') => {
    if (enrollment?.needsPayment) {
      setShowPayModal(true);
      return;
    }
    const targetId = String(assessmentId || enrollment?.pendingAssessmentId || '');
    const assessment = assessments.find(
      (row) => String(row.id || row._id) === targetId,
    ) || assessments.find(
      (row) => String(row.id || row._id) === String(enrollment?.pendingAssessmentId || ''),
    );
    if (assessment && !isAssessmentUnlocked(assessment)) {
      toast.info('Complete the previous lessons and assessments before opening this checkpoint');
      return;
    }
    try {
      if (assessment) {
        const gate = gateLessonForAssessment(assessment);
        if (gate && !completedSet.has(String(gate.id || gate._id))) {
          const result = await ensureLessonCompleted(gate);
          if (!result.ok) {
            toast.info(
              lessonRequiresVideo(gate)
                ? 'Watch the full lesson video, then continue to unlock this assessment'
                : 'Finish reading the lesson content (scroll to the bottom), then continue',
            );
            return;
          }
        }
      }
      setActiveAssessmentId(targetId);
      setAnswers([]);
      setLastAssessmentResult(null);
      setAssessmentNotice('');
      setContentTab('quiz');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to open assessment');
    }
  };

  const openLessonOrPay = (index) => {
    const target = lessons[index];
    if (!target) return;
    if (target.locked) {
      if (enrollment?.needsPayment) {
        setShowPayModal(true);
        return;
      }
      const prev = lessons[index - 1];
      if (prev && !completedSet.has(String(prev.id || prev._id))) {
        toast.info('Complete the previous lesson before continuing');
      } else {
        toast.info('Pass the previous assessment to unlock this lesson');
        const pendingId = enrollment?.pendingAssessmentId;
        if (pendingId) openAssessment(pendingId);
      }
      return;
    }
    setLessonIndex(index);
    setContentTab('content');
  };

  const goPrevLesson = () => {
    if (contentTab === 'quiz') {
      setContentTab('content');
      return;
    }
    if (lessonIndex <= 0) return;
    const prevIndex = lessonIndex - 1;
    if (lessons[prevIndex]?.locked) {
      setShowPayModal(true);
      return;
    }
    setLessonIndex(prevIndex);
    setContentTab('content');
  };

  const goNextLesson = async () => {
    if (!lesson || lesson.locked) {
      if (enrollment?.needsPayment) setShowPayModal(true);
      else toast.info('Pass the previous assessment to continue');
      return;
    }

    if (!isLessonMaterialDone(lesson)) {
      toast.info(
        lessonRequiresVideo(lesson)
          ? 'Watch the full lesson video before continuing'
          : 'Scroll the reading content to the bottom before continuing',
      );
      return;
    }

    const nextIndex = lessonIndex + 1;
    const lessonKey = String(lesson.id || lesson._id || '');

    setNavigating(true);
    try {
      let data = payload;
      // Mark current lesson complete when moving forward / finishing.
      if (lessonKey && !completedSet.has(lessonKey)) {
        const result = await ensureLessonCompleted(lesson, { quiet: true });
        if (result.ok) {
          data = result.data || payload;
        } else {
          // Retry direct complete for reading lessons if ensure raced.
          const response = await axiosInstance.post(
            API_ROUTES.CAREGIVER.LMS.COMPLETE_LESSON(id, lessonKey),
          );
          data = response.data?.data;
          setPayload(data);
          const done = (data?.enrollment?.completedLessonIds || [])
            .some((rowId) => String(rowId) === lessonKey);
          if (!done) {
            toast.error('Unable to finish this lesson yet. Try again.');
            return;
          }
        }
      }

      const enrollmentNow = data?.enrollment || payload?.enrollment || enrollment;
      const courseNow = data?.course || payload?.course || course;
      const pendingId = data?.pendingAssessmentId
        || enrollmentNow?.pendingAssessmentId
        || '';
      if (pendingId) {
        openAssessment(pendingId);
        return;
      }

      const refreshedLessons = courseNow?.lessons || lessons;
      const refreshedNext = refreshedLessons[nextIndex];
      if (refreshedNext?.locked) {
        if (enrollmentNow?.needsPayment || enrollment?.needsPayment) {
          setShowPayModal(true);
        } else {
          toast.info('Pass the assessment to unlock the next lesson');
          if (enrollmentNow?.pendingAssessmentId) {
            openAssessment(enrollmentNow.pendingAssessmentId);
          }
        }
        return;
      }

      if (nextIndex >= refreshedLessons.length) {
        toast.success('Lesson finished');
        return;
      }

      setLessonIndex(nextIndex);
      setContentTab('content');
    } catch (error) {
      if (error.response?.status === 402) {
        setShowPayModal(true);
      } else {
        toast.error(error.response?.data?.message || 'Unable to go to next lesson');
      }
    } finally {
      setNavigating(false);
    }
  };

  const submitQuiz = async () => {
    try {
      const assessmentId = activeAssessment?.id || activeAssessment?._id
        || enrollment?.pendingAssessmentId
        || '';
      const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.ASSESSMENT(id), {
        assessmentId,
        answers,
      });
      const data = response.data?.data;
      setPayload(data);
      const result = data?.assessment || {};
      setLastAssessmentResult(result);
      const notice = result.message || 'Assessment submitted.';
      setAssessmentNotice(notice);
      if (result.passed) {
        toast.success(notice);
        if (result.certificateAutoApplied) {
          // Stay on quiz summary — certificate status is on Certificates tab.
        } else {
          const nextUnlocked = (data?.course?.lessons || []).findIndex(
            (row, index) => index > lessonIndex && !row.locked,
          );
          if (nextUnlocked >= 0) {
            setTimeout(() => {
              setLessonIndex(nextUnlocked);
              setContentTab('content');
            }, 800);
          }
        }
      } else {
        toast.error(notice);
        setAnswers([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit assessment');
    }
  };

  const applyForCertificate = async () => {
    setApplyingCert(true);
    try {
      const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.APPLY_CERTIFICATE(id));
      const cert = response.data?.data;
      setPayload((prev) => ({
        ...(prev || {}),
        certificate: cert,
        enrollment: {
          ...(prev?.enrollment || {}),
          certificateStatus: cert?.status === 'Issued' ? 'Issued' : 'Pending',
        },
      }));
      toast.success(
        cert?.message
        || 'Application submitted. Check the Certificates section for updates.',
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to apply for certificate');
    } finally {
      setApplyingCert(false);
    }
  };

  const submitRating = async () => {
    if (enrollment?.ratingStars) {
      toast.info('You already rated this course');
      return;
    }
    if (!ratingStars) {
      toast.info('Select a star rating');
      return;
    }
    setSavingRating(true);
    try {
      const response = await axiosInstance.post(API_ROUTES.CAREGIVER.LMS.RATE(id), {
        stars: ratingStars,
        comment: ratingComment,
      });
      setPayload(response.data?.data);
      toast.success('Thanks for rating this course');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save rating');
    } finally {
      setSavingRating(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading course…</p>;
  if (!course) return <p className="text-sm text-rose-600">Course not found</p>;

  const progress = enrollment?.progressPercent || 0;
  const questions = activeAssessment?.questions || course.assessment?.questions || [];
  const freeUnlockedCount = (lessons || []).filter((l) => !l.locked).length;
  const showFullPaywall = Boolean(enrollment?.needsPayment) && freeUnlockedCount === 0;

  if (showFullPaywall) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Link to={ROUTES.CAREGIVER_TRAINING} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-primary">
          <ArrowLeft size={13} /> Back to My Courses
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-400">{course.category}</p>
          <h1 className="mt-1 text-xl font-bold text-slate-900">{course.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            This paid course has no free preview lessons. Unlock to start learning.
          </p>
          <p className="mt-3 text-2xl font-bold text-primary">{course.priceLabel}</p>
          <button
            type="button"
            onClick={() => setShowPayModal(true)}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Lock size={14} /> Unlock course · {course.priceLabel}
          </button>
        </div>
        {showPayModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 sm:p-6">
            <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <p className="text-base font-bold text-slate-900">Unlock course</p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Pay {course.priceLabel} to unlock all lessons, assessment, and certificate.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="overflow-y-auto px-5 py-5 sm:px-6">
                <LmsCourseCheckout
                  embedded
                  courseId={id}
                  courseTitle={course.title}
                  priceLabel={course.priceLabel}
                  onPaid={(data) => {
                    setShowPayModal(false);
                    if (data) setPayload(data);
                    else load();
                  }}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-3 overflow-x-hidden sm:space-y-4">
      <Link to={ROUTES.CAREGIVER_TRAINING} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-primary">
        <ArrowLeft size={13} /> Back to My Courses
      </Link>

      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-400">{course.category}</p>
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">{course.title}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {course.durationLabel} · {course.lessonCount} lessons
              {' · '}
              <span className={course.pricing?.isPaid ? 'text-primary' : 'text-emerald-700'}>
                {course.priceLabel || 'Free'}
              </span>
              {course.rating?.count ? (
                <span className="ml-2 inline-flex items-center gap-1 text-amber-600">
                  <Star size={11} className="fill-amber-400 text-amber-400" />
                  {Number(course.rating.average).toFixed(1)}
                </span>
              ) : null}
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            enrollment?.status === 'Completed'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-sky-50 text-sky-700'
          }`}
          >
            {enrollment?.status === 'Completed' ? 'Completed' : 'In Progress'}
          </span>
        </div>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11px] text-slate-500">
            <span>{progress}% Complete</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="mt-3 -mx-0.5 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {lessons.map((l, i) => (
            <button
              key={l.id || l._id || i}
              type="button"
              onClick={() => openLessonOrPay(i)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                i === lessonIndex
                  ? 'bg-primary text-white'
                  : l.locked
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {l.locked ? <Lock size={10} className="mr-1 inline" /> : null}
              Lesson {i + 1}
            </button>
          ))}
        </div>
        {enrollment?.certificateStatus === 'Eligible'
          && course?.certificateTemplate?.enabled !== false ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
            <p className="text-xs text-amber-900">
              Course complete — apply for your certificate. Your agency will review and issue it.
            </p>
            <button
              type="button"
              onClick={applyForCertificate}
              disabled={applyingCert}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {applyingCert ? <Loader2 size={12} className="animate-spin" /> : <Award size={12} />}
              Apply for certificate
            </button>
          </div>
        ) : null}
        {enrollment?.certificateStatus === 'Pending' ? (
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-900">
            Certificate approval pending. Check the <strong>Certificates</strong> tab after your agency reviews and issues it.
          </div>
        ) : null}
        {enrollment?.status === 'Completed' && !enrollment?.ratingStars ? (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-xs font-semibold text-slate-800">Rate this course</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRatingStars(n)} className="p-0.5">
                    <Star size={18} className={n <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={submitRating}
                disabled={savingRating || !ratingStars}
                className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-60"
              >
                {savingRating ? 'Saving…' : 'Submit'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        {/* Outline — below player on mobile, left column on xl */}
        <div className="order-2 min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white xl:order-1">
          <button
            type="button"
            onClick={() => setOutlineOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left xl:pointer-events-none xl:cursor-default"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <List size={14} className="text-slate-400" />
              Course outline
            </span>
            <ChevronDown
              size={16}
              className={`text-slate-400 transition xl:hidden ${outlineOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <div className={`${outlineOpen ? 'block' : 'hidden'} max-h-[50vh] space-y-1 overflow-auto px-2 pb-3 xl:block xl:max-h-none`}>
            {outlineItems.map((item) => {
              if (item.type === 'assessment') {
                const assessment = item.assessment;
                const key = String(assessment.id || assessment._id);
                const passed = passedAssessmentIds.has(key) || Boolean(assessment.passed);
                const unlocked = isAssessmentUnlocked(assessment);
                const pending = unlocked && (
                  String(enrollment?.pendingAssessmentId || '') === key
                  || (!passed && unlocked)
                );
                const locked = !passed && !unlocked;
                const active = contentTab === 'quiz'
                  && String(activeAssessment?.id || activeAssessment?._id || '') === key;
                return (
                  <button
                    key={`a-${key}`}
                    type="button"
                    onClick={() => {
                      openAssessment(key);
                      setOutlineOpen(false);
                    }}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left ${
                      active
                        ? 'bg-primary/10 text-primary'
                        : locked
                          ? 'opacity-60 hover:bg-amber-50'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    {passed
                      ? <CheckCircle2 size={15} className="mt-0.5 text-emerald-600" />
                      : locked
                        ? <Lock size={15} className="mt-0.5 text-slate-400" />
                        : pending
                          ? <Trophy size={15} className="mt-0.5 text-amber-500" />
                          : <Trophy size={15} className="mt-0.5 text-slate-400" />}
                    <span>
                      <span className="block text-sm font-medium">{assessment.title || 'Assessment'}</span>
                      <span className="text-[11px] text-slate-400">
                        {passed
                          ? 'Passed'
                          : locked
                            ? 'Locked · finish previous steps'
                            : pending
                              ? 'Required next'
                              : 'Checkpoint'}
                      </span>
                    </span>
                  </button>
                );
              }

              const l = item.lesson;
              const i = item.index;
              const key = String(l.id || l._id);
              const done = completedSet.has(key);
              const locked = Boolean(l.locked);
              const active = i === lessonIndex && contentTab === 'content';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    openLessonOrPay(i);
                    setOutlineOpen(false);
                  }}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left ${
                    active ? 'bg-primary/10 text-primary' : locked ? 'opacity-60 hover:bg-amber-50' : 'hover:bg-slate-50'
                  }`}
                >
                  {lessonPreviewUrl(l.coverImageUrl) ? (
                    <img
                      src={lessonPreviewUrl(l.coverImageUrl)}
                      alt=""
                      className="h-10 w-14 shrink-0 rounded-md object-cover"
                    />
                  ) : done ? <CheckCircle2 size={15} className="mt-0.5 text-emerald-600" />
                    : locked ? <Lock size={15} className="mt-0.5 text-slate-400" />
                      : active ? <Play size={15} className="mt-0.5" />
                        : <Circle size={15} className="mt-0.5 text-slate-300" />}
                  <span>
                    <span className="block text-sm font-medium">{l.title}</span>
                    <span className="text-[11px] text-slate-400">
                      {l.durationMinutes || 10} min
                      {l.isFreePreview && enrollment?.needsPayment ? ' · Free preview' : ''}
                      {locked ? ' · Locked' : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="order-1 min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 sm:p-4 xl:order-2">
          {contentTab !== 'quiz' && lesson ? (
            <>
              {lessonRequiresVideo(lesson) ? (
                <div className="w-full min-w-0 overflow-hidden rounded-xl">
                  <RestrictedVideoPlayer
                    url={lesson.videoUrl}
                    title={lesson.title}
                    courseId={id}
                    lessonId={lesson.id || lesson._id}
                    serverProgress={getServerVideoProgress(lesson.id || lesson._id)}
                    onWatched={handleLessonVideoWatched}
                    onProgressSync={handleVideoProgressSync}
                  />
                </div>
              ) : null}
              <h2 className={`${lessonRequiresVideo(lesson) ? 'mt-3 sm:mt-4' : ''} break-words text-base font-bold text-slate-900 sm:text-lg`}>
                Lesson {lessonIndex + 1}: {lesson.title}
              </h2>
              {lesson.description ? (
                <div
                  className="prose prose-sm mt-1 max-w-none break-words text-sm text-slate-500 [overflow-wrap:anywhere] [&_a]:break-all [&_a]:text-primary [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(lesson.description, { USE_PROFILES: { html: true } }),
                  }}
                />
              ) : null}

              <div className="mt-4 flex gap-1 border-b border-slate-100">
                {[['content', 'Lesson Content'], ['resources', 'Resources']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setContentTab(key === 'resources' ? 'resources' : 'content')}
                    className={`border-b-2 px-3 py-2 text-xs font-semibold ${
                      (key === 'resources' ? contentTab === 'resources' : contentTab === 'content')
                        ? 'border-primary text-primary'
                        : 'border-transparent text-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {contentTab === 'resources' ? (
                <div className="mt-3 space-y-2">
                  {(lesson.resources || []).length === 0 ? (
                    <p className="text-sm text-slate-500">No resources attached to this lesson.</p>
                  ) : lesson.resources.map((r) => (
                    <a
                      key={r.id || r.url}
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-lg border border-slate-200 px-3 py-2 text-sm text-primary hover:bg-primary/5"
                    >
                      {r.name || r.url}
                    </a>
                  ))}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {(lesson.keyTopics || []).length ? (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Key Topics</p>
                      <ul className="mt-1 space-y-1">
                        {(lesson.keyTopics || []).map((t) => (
                          <li key={t} className="flex items-start gap-2 text-sm text-slate-700">
                            <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {lessonIsReading(lesson) ? (
                    <LmsReadingContent
                      key={String(lesson.id || lesson._id || lessonIndex)}
                      resetKey={String(lesson.id || lesson._id || lessonIndex)}
                      html={lesson.contentHtml || ''}
                      completed={
                        completedSet.has(String(lesson.id || lesson._id))
                        || contentReadIds.has(String(lesson.id || lesson._id))
                      }
                      onComplete={() => handleReadingComplete(lesson)}
                    />
                  ) : lesson.contentHtml ? (
                    <div
                      className="prose prose-sm max-w-none min-w-0 break-words text-slate-700 [overflow-wrap:anywhere] [&_img]:max-w-full"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(lesson.contentHtml, { USE_PROFILES: { html: true } }),
                      }}
                    />
                  ) : null}

                  {(() => {
                    const nextIndex = lessonIndex + 1;
                    const nextLesson = lessons[nextIndex];
                    const lessonOrder = Number.isFinite(Number(lesson?.order))
                      ? Number(lesson.order)
                      : lessonIndex;
                    const assessmentAfterThis = assessments.find(
                      (row) => Number(row.afterLessonOrder) === lessonOrder
                        && !passedAssessmentIds.has(String(row.id || row._id)),
                    );
                    const nextLocked = Boolean(nextLesson?.locked) && Boolean(enrollment?.needsPayment);
                    const needsMaterial = !isLessonMaterialDone(lesson);
                    const lessonDone = completedSet.has(String(lesson?.id || lesson?._id || ''));
                    const atStart = lessonIndex <= 0 && contentTab !== 'quiz';
                    const atEnd = nextIndex >= lessons.length && !assessmentAfterThis;
                    const continueLabel = lessonRequiresVideo(lesson)
                      ? 'Watch full video to continue'
                      : 'Finish reading to continue';
                    // Keep Finish lesson clickable until the lesson is actually completed on the server.
                    const nextDisabled = navigating
                      || (atEnd && !nextLocked && !needsMaterial && lessonDone && !assessmentAfterThis);

                    return (
                      <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={goPrevLesson}
                          disabled={atStart || navigating}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                        >
                          <ArrowLeft size={14} /> Previous
                        </button>
                        <button
                          type="button"
                          onClick={goNextLesson}
                          disabled={nextDisabled}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60 sm:w-auto ${
                            nextLocked || needsMaterial
                              ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              : 'bg-primary text-white hover:bg-primary-hover'
                          }`}
                        >
                          {navigating ? <Loader2 size={14} className="animate-spin" /> : null}
                          {nextLocked || needsMaterial ? <Lock size={14} /> : <ArrowRight size={14} />}
                          {needsMaterial
                            ? continueLabel
                            : nextLocked
                              ? `Unlock next · ${course.priceLabel || 'Pay'}`
                              : assessmentAfterThis
                                ? 'Next: Assessment'
                                : atEnd
                                  ? (lessonDone ? 'Lesson finished' : 'Finish lesson')
                                  : 'Next lesson'}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                {activeAssessment?.title || 'Assessment'}
              </h2>
              {(lastAssessmentResult?.passed
                || (activeAssessment
                  && passedAssessmentIds.has(String(activeAssessment.id || activeAssessment._id)))) ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  {assessmentNotice || 'Assessment passed. Continue to the next lesson.'}
                  {(lastAssessmentResult?.certificateAutoApplied
                    || enrollment?.certificateStatus === 'Pending') ? (
                    <p className="mt-1 text-xs">
                      Certificate request sent — track status under <strong>Certificates</strong>.
                    </p>
                  ) : null}
                </div>
              ) : (
                <>
                  {lastAssessmentResult && !lastAssessmentResult.passed ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      {assessmentNotice || 'You did not reach the pass score. Try again to unlock the next lessons.'}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Pass this assessment to unlock the next lessons.
                      {` Pass mark: ${
                        Number(activeAssessment?.passScore) > 0
                          ? activeAssessment.passScore
                          : (course.passScore || 80)
                      }%.`}
                    </p>
                  )}
                  {questions.map((q, qi) => (
                    <div key={q.id || qi} className="rounded-lg border border-slate-200 p-4">
                      <p className="text-sm font-semibold text-slate-900">{qi + 1}. {q.prompt}</p>
                      <div className="mt-2 space-y-1.5">
                        {(q.options || []).map((opt, oi) => (
                          <label key={oi} className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="radio"
                              name={`q-${qi}`}
                              checked={Number(answers[qi]) === oi}
                              onChange={() => {
                                const next = [...answers];
                                next[qi] = oi;
                                setAnswers(next);
                              }}
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={submitQuiz}
                    className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
                  >
                    {lastAssessmentResult && !lastAssessmentResult.passed
                      ? 'Retake assessment'
                      : 'Submit assessment'}
                  </button>
                </>
              )}
              {course?.certificateTemplate?.enabled !== false ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2">
                    <Award className="text-primary" size={18} />
                    <p className="text-sm font-bold text-slate-900">Certificate</p>
                  </div>
                  {['Issued', 'Signed'].includes(enrollment?.certificateStatus) && payload?.certificate ? (
                    <div className="mt-3">
                      <LmsCertificateCanvas
                        printable
                        template={course.certificateTemplate || {}}
                        courseTitle={payload.certificate.courseTitle || course.title}
                        recipientName={payload.certificate.recipientName}
                        recipientInitials={payload.certificate.recipientInitials}
                        employeeId={payload.certificate.employeeId}
                        certificateCode={payload.certificate.certificateCode}
                        issuedAt={payload.certificate.issuedAt}
                        durationLabel={course.durationLabel}
                        signatureOverride={payload.certificate.signatureDataUrl || ''}
                        signedByName={payload.certificate.signedByName || ''}
                      />
                    </div>
                  ) : enrollment?.certificateStatus === 'Pending' ? (
                    <p className="mt-2 text-xs text-slate-600">
                      Certificate approval pending. Track status under <strong>Certificates</strong>.
                    </p>
                  ) : enrollment?.certificateStatus === 'Eligible' ? (
                    <>
                      <p className="mt-2 text-xs text-slate-600">
                        Apply using your profile details. Your agency will review the assessment and issue the certificate.
                      </p>
                      <button
                        type="button"
                        onClick={applyForCertificate}
                        disabled={applyingCert}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                      >
                        {applyingCert ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                        Apply for certificate
                      </button>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-600">
                      Finish all lessons and submit the assessment, then apply for your certificate.
                    </p>
                  )}
                </div>
              ) : null}

              {enrollment?.status === 'Completed' && !enrollment?.ratingStars ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-sm font-bold text-slate-900">Rate this course</p>
                  <p className="mt-1 text-xs text-slate-500">
                    One rating only — it cannot be changed after you submit.
                  </p>
                  <div className="mt-3 flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRatingStars(n)}
                        className="rounded-lg p-1 hover:bg-amber-50"
                        aria-label={`${n} stars`}
                      >
                        <Star
                          size={22}
                          className={n <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                    rows={2}
                    placeholder="Optional comment…"
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={submitRating}
                    disabled={savingRating || !ratingStars}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {savingRating ? <Loader2 size={14} className="animate-spin" /> : <Star size={14} />}
                    Submit rating
                  </button>
                </div>
              ) : null}
              {enrollment?.status === 'Completed' && enrollment?.ratingStars ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  You rated this course {enrollment.ratingStars}★. Ratings cannot be changed.
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="order-3 min-w-0 space-y-3 sm:space-y-4 xl:order-3">
          {enrollment?.needsPayment ? (
            <button
              type="button"
              onClick={() => setShowPayModal(true)}
              className="flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left hover:bg-amber-100"
            >
              <span className="min-w-0">
                <span className="block text-sm font-bold text-amber-900">Unlock full course</span>
                <span className="mt-0.5 block text-xs text-amber-800">
                  {course.priceLabel} · click to pay
                </span>
              </span>
              <Lock size={16} className="shrink-0 text-amber-700" />
            </button>
          ) : null}

          <div className="hidden min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:block">
            <p className="text-sm font-semibold text-slate-900">Learning resources</p>
            <div className="mt-2 space-y-2">
              {(lesson?.resources || []).length ? lesson.resources.map((r) => (
                <a
                  key={r.id || r.url}
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block break-all rounded-lg border border-slate-100 px-3 py-2 text-xs text-primary hover:bg-primary/5"
                >
                  {r.name || 'Resource'}
                </a>
              )) : (
                <p className="text-xs text-slate-500">Resources will appear here when added by your agency.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {showPayModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 sm:p-6">
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-base font-bold text-slate-900">Unlock remaining lessons</p>
                <p className="mt-0.5 text-sm text-slate-500">
                  Pay {course.priceLabel} to unlock locked lessons, assessment, and certificate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              <LmsCourseCheckout
                embedded
                courseId={id}
                courseTitle={course.title}
                priceLabel={course.priceLabel}
                onPaid={(data) => {
                  setShowPayModal(false);
                  if (data) setPayload(data);
                  else load();
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
