import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Copy,
  Eye,
  FileText,
  GripVertical,
  Link2,
  Loader2,
  PlayCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import { toVideoEmbedUrl } from '../../../utils/videoEmbed';
import RestrictedVideoPlayer from '../../../components/lms/RestrictedVideoPlayer';
import LmsRichTextEditor, { htmlPlainLength, htmlWordCount } from '../../../components/lms/LmsRichTextEditor';

const MIN_READING_WORDS = 500;
import LmsCertificateCanvas, {
  CERTIFICATE_BACKGROUNDS,
  CERTIFICATE_THEMES,
} from '../../../components/lms/LmsCertificateCanvas';
import LmsTypedSignaturePicker from '../../../components/lms/LmsTypedSignaturePicker';
import CourseReviewsDrawer from '../../../components/lms/CourseReviewsDrawer';

const field =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';

const plainTextFromHtml = (html) => {
  const raw = String(html || '').trim();
  if (!raw) return '';
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  return String(parsed.body.textContent || '').replace(/\s+/g, ' ').trim();
};

const CATEGORIES = ['Caregiver Training', 'Compliance', 'Clinical Skills', 'Soft Skills', 'Safety'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const AUDIENCES = ['Caregiver', 'HHA', 'LPN', 'RN', 'All Staff'];
const DURATIONS = [
  { label: '30 Minutes', value: 30 },
  { label: '1 Hour', value: 60 },
  { label: '90 Minutes', value: 90 },
  { label: '2 Hours', value: 120 },
  { label: '3 Hours', value: 180 },
  { label: '4 Hours', value: 240 },
];
const FORMATS = ['Mixed Learning', 'Video-led', 'Reading + Quiz', 'Hands-on Focus'];

const HERO =
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=900&q=80';
const THUMBS = [
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=200&q=60',
  'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=200&q=60',
  'https://images.unsplash.com/photo-1631815588090-d4bfec5b1ccb?auto=format&fit=crop&w=200&q=60',
  'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=200&q=60',
  'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=200&q=60',
];

export default function LmsLessonEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [tab, setTab] = useState('lessons');
  const [contentTab, setContentTab] = useState('builder');
  const [builderSection, setBuilderSection] = useState('introduction');
  const [previewTab, setPreviewTab] = useState('lesson');
  const [selectedAssessmentIndex, setSelectedAssessmentIndex] = useState(null);
  const [assessmentModal, setAssessmentModal] = useState(null);
  const [assessmentTitleDraft, setAssessmentTitleDraft] = useState('');
  const [assessmentQuestionCount, setAssessmentQuestionCount] = useState(5);
  const [generatingAssessment, setGeneratingAssessment] = useState(false);
  const [generatingLessonContent, setGeneratingLessonContent] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState('');
  const [uploadingLessonCover, setUploadingLessonCover] = useState(false);
  const [uploadingCourseCover, setUploadingCourseCover] = useState(false);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [courseActionBusy, setCourseActionBusy] = useState(false);
  const [sigMode, setSigMode] = useState('type');
  const [coursePreviewOpen, setCoursePreviewOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [coursePreviewIndex, setCoursePreviewIndex] = useState(0);
  const [dragLessonIndex, setDragLessonIndex] = useState(null);
  /** Insert-before index in the original list (0..length). Stable — list does not reshuffle while dragging. */
  const [dragInsertBefore, setDragInsertBefore] = useState(null);
  const [dragGhost, setDragGhost] = useState(null);
  const [dropFlashKey, setDropFlashKey] = useState('');
  const dragLessonIndexRef = useRef(null);
  const dragInsertBeforeRef = useRef(null);
  const dragMovedRef = useRef(false);
  const suppressLessonClickRef = useRef(false);
  const dragOffsetRef = useRef({ x: 16, y: 16 });
  const dragGhostSizeRef = useRef({ w: 240, h: 56 });
  const dragGhostElRef = useRef(null);
  const dragListenersRef = useRef(null);
  const lessonListRef = useRef(null);
  const lessonsRef = useRef([]);
  const [resourceLinkName, setResourceLinkName] = useState('');
  const [resourceLinkUrl, setResourceLinkUrl] = useState('');
  /** Draft string so spaces/commas work while typing (array parse only on blur/save). */
  const [keyTopicsDraft, setKeyTopicsDraft] = useState('');
  const lessonCoverInputRef = useRef(null);
  const courseCoverInputRef = useRef(null);
  const lessonDocInputRef = useRef(null);
  const MAX_DOC_BYTES = 2 * 1024 * 1024;

  const isLinkResource = (resource) => String(resource?.type || '').toLowerCase() === 'link';
  const isDocumentResource = (resource) => !isLinkResource(resource);

  const load = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(API_ROUTES.AGENCY.LMS.COURSE(id));
      const data = response.data?.data;
      setCourse(data);
      const first = data?.lessons?.[0];
      setSelectedLessonId(String(first?.id || first?._id || ''));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load course');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const lessonKeyOf = (lesson, index = 0) => String(
    lesson?.id || lesson?._id || lesson?.clientKey || `idx-${index}`,
  );

  const lessons = course?.lessons || [];
  lessonsRef.current = lessons;
  const selectedIndex = Math.max(
    0,
    lessons.findIndex((l, i) => lessonKeyOf(l, i) === String(selectedLessonId)),
  );
  const selected = lessons[selectedIndex] || lessons[0];

  const parseKeyTopicsDraft = (raw) => String(raw || '')
    .split(',')
    .map((topic) => topic.trim())
    .filter(Boolean);

  /** Live preview of key topics while typing (draft), without breaking spaces/commas. */
  const liveKeyTopics = useMemo(
    () => parseKeyTopicsDraft(keyTopicsDraft),
    [keyTopicsDraft],
  );

  const updateLessonField = (fieldName, value) => {
    if (!course || !selected) return;
    const lessonKey = lessonKeyOf(selected, selectedIndex);
    setCourse((prev) => ({
      ...prev,
      lessons: (prev.lessons || []).map((lesson, index) => (
        lessonKeyOf(lesson, index) === lessonKey
          ? { ...lesson, [fieldName]: value }
          : lesson
      )),
    }));
  };

  const commitKeyTopicsDraft = () => {
    if (!selected) return;
    updateLessonField('keyTopics', parseKeyTopicsDraft(keyTopicsDraft));
  };

  useEffect(() => {
    setKeyTopicsDraft((selected?.keyTopics || []).join(', '));
    // Reset draft when switching lessons only — not on every keyTopics array rewrite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLessonId]);

  const lessonCoverOf = (lesson, index = 0) => (
    lesson?.coverImageUrl || THUMBS[index % THUMBS.length] || HERO
  );

  const courseAssessments = useMemo(() => {
    if (Array.isArray(course?.assessments) && course.assessments.length) {
      return course.assessments;
    }
    if ((course?.assessment?.questions || []).length) {
      const last = (course.lessons || [])[(course.lessons || []).length - 1];
      return [{
        title: 'Final assessment',
        afterLessonOrder: Number.isFinite(Number(last?.order))
          ? Number(last.order)
          : Math.max(0, (course.lessons || []).length - 1),
        questions: course.assessment.questions,
      }];
    }
    return [];
  }, [course]);

  const setCourseAssessments = (next) => {
    const list = Array.isArray(next) ? next : [];
    const last = list[list.length - 1];
    setCourse((prev) => ({
      ...prev,
      assessments: list,
      assessmentRequired: list.length > 0,
      assessment: { questions: last?.questions || [] },
    }));
  };

  const selectedAssessment = selectedAssessmentIndex !== null
    ? courseAssessments[selectedAssessmentIndex]
    : null;

  const updateSelectedAssessment = (patch) => {
    if (selectedAssessmentIndex === null) return;
    const next = courseAssessments.map((row, index) => (
      index === selectedAssessmentIndex ? { ...row, ...patch } : row
    ));
    setCourseAssessments(next);
  };

  const updateSelectedAssessmentQuestion = (qi, patch) => {
    if (!selectedAssessment) return;
    const questions = [...(selectedAssessment.questions || [])];
    questions[qi] = { ...questions[qi], ...patch };
    updateSelectedAssessment({ questions });
  };

  const removeSelectedAssessment = () => {
    if (selectedAssessmentIndex === null) return;
    const next = courseAssessments.filter((_, index) => index !== selectedAssessmentIndex);
    setCourseAssessments(next);
    setSelectedAssessmentIndex(null);
  };

  const openAssessmentModal = (lesson, index) => {
    const order = Number.isFinite(Number(lesson?.order)) ? Number(lesson.order) : index;
    setAssessmentModal({ afterLessonOrder: order, lessonTitle: lesson?.title || `Lesson ${index + 1}` });
    setAssessmentTitleDraft(`Quiz after ${lesson?.title || `Lesson ${index + 1}`}`);
    setAssessmentQuestionCount(5);
  };

  const addBlankAssessment = () => {
    if (!assessmentModal) return;
    const next = [
      ...courseAssessments,
      {
        title: assessmentTitleDraft.trim() || 'Assessment',
        afterLessonOrder: assessmentModal.afterLessonOrder,
        passScore: Number(course?.passScore) || 80,
        questions: [{ prompt: '', options: ['', '', '', ''], correctIndex: 0 }],
      },
    ];
    setCourseAssessments(next);
    setSelectedAssessmentIndex(next.length - 1);
    setAssessmentModal(null);
    setTab('lessons');
    toast.success('Assessment added — edit questions, then save');
  };

  const generateLessonReadingWithAi = async () => {
    if (!selected || !id) return;
    const existingWords = htmlWordCount(selected.contentHtml || '');
    if (existingWords >= MIN_READING_WORDS) {
      const ok = window.confirm(
        `This lesson already has ${existingWords} words. Replace reading content with AI-generated text (min ${MIN_READING_WORDS} words)?`,
      );
      if (!ok) return;
    }
    setGeneratingLessonContent(true);
    try {
      commitKeyTopicsDraft();
      const response = await axiosInstance.post(API_ROUTES.AGENCY.LMS.GENERATE_LESSON_CONTENT(id), {
        lessonIndex: selectedIndex,
        lessonOrder: Number.isFinite(Number(selected.order)) ? Number(selected.order) : selectedIndex,
        title: selected.title,
        description: selected.description,
        keyTopics: selected.keyTopics || [],
        learningObjectives: selected.learningObjectives || [],
        minWords: MIN_READING_WORDS,
      });
      const data = response.data?.data || {};
      const html = String(data.contentHtml || '').trim();
      if (!html) throw new Error('No content returned');
      updateLessonField('contentHtml', html);
      setContentTab('builder');
      setBuilderSection('introduction');
      toast.success(
        data.generatedWithAi
          ? `Generated ${data.wordCount || htmlWordCount(html)} words — review and save draft`
          : `Added ${data.wordCount || htmlWordCount(html)} words of starter reading — review and save draft`,
      );
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Failed to generate lesson content');
    } finally {
      setGeneratingLessonContent(false);
    }
  };

  const generateAssessmentWithAi = async () => {
    if (!assessmentModal || !id) return;
    const count = Math.min(10, Math.max(1, Number(assessmentQuestionCount) || 5));
    setGeneratingAssessment(true);
    try {
      const response = await axiosInstance.post(API_ROUTES.AGENCY.LMS.GENERATE_ASSESSMENT(id), {
        afterLessonOrder: assessmentModal.afterLessonOrder,
        questionCount: count,
        title: assessmentTitleDraft.trim() || undefined,
      });
      const data = response.data?.data || {};
      const questions = Array.isArray(data.questions) && data.questions.length
        ? data.questions
        : [{ prompt: '', options: ['', '', '', ''], correctIndex: 0 }];
      const next = [
        ...courseAssessments,
        {
          title: data.title || assessmentTitleDraft.trim() || 'Assessment',
          afterLessonOrder: Number.isFinite(Number(data.afterLessonOrder))
            ? Number(data.afterLessonOrder)
            : assessmentModal.afterLessonOrder,
          passScore: Number(course?.passScore) || 80,
          questions,
        },
      ];
      setCourseAssessments(next);
      setSelectedAssessmentIndex(next.length - 1);
      setAssessmentModal(null);
      setTab('lessons');
      toast.success(
        data.generatedWithAi
          ? `Generated ${questions.length} AI questions — review and save`
          : `Added ${questions.length} starter questions — review and save`,
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate assessment');
    } finally {
      setGeneratingAssessment(false);
    }
  };

  const applyLessonDurationFromVideo = (seconds) => {
    if (!course || !selected) return;
    const mins = Math.max(1, Math.ceil(Number(seconds) / 60));
    const lessonKey = lessonKeyOf(selected, selectedIndex);
    setCourse((prev) => {
      const lessonsNext = (prev.lessons || []).map((lesson, index) => (
        lessonKeyOf(lesson, index) === lessonKey
          ? { ...lesson, durationMinutes: mins }
          : lesson
      ));
      const total = lessonsNext.reduce((sum, lesson) => sum + (Number(lesson.durationMinutes) || 0), 0);
      return {
        ...prev,
        lessons: lessonsNext,
        durationMinutes: total || prev.durationMinutes,
      };
    });
  };

  const lessonHasVideo = (lesson) => Boolean(String(lesson?.videoUrl || '').trim());
  const lessonHasReading = (lesson) => htmlWordCount(lesson?.contentHtml) >= MIN_READING_WORDS;
  const lessonHasMaterial = (lesson) => lessonHasVideo(lesson) || lessonHasReading(lesson);

  const validateCurrentLessonVideo = () => {
    if (lessonHasMaterial(selected)) return true;
    const words = htmlWordCount(selected?.contentHtml);
    if (words > 0 && words < MIN_READING_WORDS) {
      setContentTab('builder');
      toast.error(`Reading content needs at least ${MIN_READING_WORDS} words (currently ${words})`);
      return false;
    }
    setContentTab('video');
    toast.error(`Add a video URL or at least ${MIN_READING_WORDS} words of reading content before saving`);
    return false;
  };

  const validateAllLessonsHaveVideo = (list = lessons) => {
    const missing = (list || [])
      .map((lesson, index) => ({ lesson, index }))
      .filter(({ lesson }) => !lessonHasMaterial(lesson));
    if (!missing.length) return true;
    const first = missing[0];
    setSelectedLessonId(lessonKeyOf(first.lesson, first.index));
    setTab('lessons');
    setContentTab(htmlWordCount(first.lesson?.contentHtml) > 0 ? 'builder' : 'video');
    toast.error(
      missing.length === 1
        ? `Add a video or ${MIN_READING_WORDS}+ words of reading content for "${first.lesson.title || `Lesson ${first.index + 1}`}"`
        : `Every lesson needs a video or ${MIN_READING_WORDS}+ words of reading content. Missing: ${missing
          .slice(0, 3)
          .map(({ lesson, index }) => lesson.title || `Lesson ${index + 1}`)
          .join(', ')}`,
    );
    return false;
  };

  const uploadLessonDocument = async (file) => {
    if (!file || !id || !selected) return;
    if (file.size > MAX_DOC_BYTES) {
      toast.error('Document must be 2 MB or smaller');
      return;
    }
    const lessonId = selected.id || selected._id || '';
    if (!lessonId) {
      toast.info('Save the lesson first, then upload documents');
      return;
    }
    setUploadingDocument(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const qs = new URLSearchParams({ lessonId: String(lessonId) });
      const response = await axiosInstance.post(
        `${API_ROUTES.AGENCY.LMS.LESSON_DOCUMENT(id)}?${qs.toString()}`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      const data = response.data?.data;
      if (data?.lessons) {
        setCourse(data);
        const stillSelected = (data.lessons || [])[selectedIndex];
        if (stillSelected) {
          setSelectedLessonId(String(stillSelected.id || stillSelected._id || ''));
        }
      } else if (data?.resource) {
        updateLessonField('resources', [...(selected.resources || []), data.resource]);
      }
      toast.success('Document uploaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload document');
    } finally {
      setUploadingDocument(false);
    }
  };

  const removeLessonResource = (resourceIndex) => {
    const next = (selected?.resources || []).filter((_, i) => i !== resourceIndex);
    updateLessonField('resources', next);
  };

  const addLessonResourceLink = () => {
    if (!selected) return;
    const name = resourceLinkName.trim();
    let url = resourceLinkUrl.trim();
    if (!url) {
      toast.error('Enter a resource URL');
      return;
    }
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      toast.error('Enter a valid URL');
      return;
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      toast.error('URL must start with http:// or https://');
      return;
    }
    updateLessonField('resources', [
      ...(selected.resources || []),
      { name: name || url, url: parsed.toString(), type: 'link' },
    ]);
    setResourceLinkName('');
    setResourceLinkUrl('');
    toast.success('Resource link added');
  };

  const uploadLessonCover = async (file) => {
    if (!file || !id || !selected) return;
    setUploadingLessonCover(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('assetType', 'image');
      const lessonId = selected.id || selected._id || '';
      const qs = new URLSearchParams({ assetType: 'image' });
      if (lessonId) qs.set('lessonId', String(lessonId));
      const response = await axiosInstance.post(
        `${API_ROUTES.AGENCY.LMS.LESSON_COVER(id)}?${qs.toString()}`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      const data = response.data?.data;
      if (data?.lessons) {
        setCourse(data);
        const stillSelected = (data.lessons || [])[selectedIndex];
        if (stillSelected) {
          setSelectedLessonId(String(stillSelected.id || stillSelected._id || ''));
        }
      } else if (data?.coverImageUrl || data?.coverImagePath) {
        updateLessonField('coverImageUrl', data.coverImageUrl || data.coverImagePath);
      }
      toast.success('Lesson image uploaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploadingLessonCover(false);
    }
  };

  const uploadCourseCover = async (file) => {
    if (!file || !id) return;
    setUploadingCourseCover(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('assetType', 'image');
      const response = await axiosInstance.post(
        `${API_ROUTES.AGENCY.LMS.LESSON_COVER(id)}?assetType=image`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      const data = response.data?.data;
      if (data?.id || data?.lessons || data?.title) {
        setCourse(data);
      } else if (data?.coverImageUrl) {
        setCourse((prev) => ({ ...prev, coverImageUrl: data.coverImageUrl }));
      }
      toast.success('Course cover updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload cover image');
    } finally {
      setUploadingCourseCover(false);
    }
  };

  const courseCoverPreview = (() => {
    const direct = String(course?.coverImageUrl || '').trim();
    if (direct && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(direct)) {
      return direct;
    }
    const lessonCover = (course?.lessons || []).find((lesson) => {
      const url = String(lesson?.coverImageUrl || '').trim();
      return url && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(url);
    })?.coverImageUrl;
    return lessonCover || direct || HERO;
  })();

  const patchCertificate = (patch) => {
    setCourse((prev) => ({
      ...prev,
      certificateTemplate: {
        ...(prev?.certificateTemplate || {}),
        ...patch,
      },
    }));
  };

  const uploadCertificateAsset = async (assetType, file) => {
    if (!file || !id) return;
    setUploadingAsset(assetType);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('assetType', assetType);
      const response = await axiosInstance.post(
        `${API_ROUTES.AGENCY.LMS.CERTIFICATE_ASSET(id)}?assetType=${encodeURIComponent(assetType)}`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setCourse(response.data?.data);
      toast.success(
        assetType === 'logo'
          ? 'Logo uploaded'
          : assetType === 'watermark'
            ? 'Watermark uploaded'
            : 'Signature image uploaded',
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploadingAsset('');
    }
  };

  const handleSave = async ({
    silent = false,
    requireCurrentVideo = true,
    statusOverride,
  } = {}) => {
    if (!course) return false;
    const nextStatus = statusOverride || course.status || 'Draft';
    const savingAsPublished = nextStatus === 'Published';
    // Only require complete lesson material when saving as Published.
    if (
      requireCurrentVideo
      && savingAsPublished
      && tab === 'lessons'
      && selectedAssessmentIndex === null
      && selected
      && !validateCurrentLessonVideo()
    ) {
      return false;
    }
    if (savingAsPublished && !validateAllLessonsHaveVideo(course.lessons || [])) {
      return false;
    }

    // Commit in-progress key topics draft onto the selected lesson before building payload.
    const draftTopics = parseKeyTopicsDraft(keyTopicsDraft);
    const selectedKey = selected ? lessonKeyOf(selected, selectedIndex) : '';
    const lessonsWithDraft = (course.lessons || []).map((lesson, index) => (
      selectedKey && lessonKeyOf(lesson, index) === selectedKey
        ? { ...lesson, keyTopics: draftTopics }
        : lesson
    ));
    if (selectedKey) {
      setCourse((prev) => ({ ...prev, lessons: lessonsWithDraft }));
      setKeyTopicsDraft(draftTopics.join(', '));
    }

    setSaving(true);
    try {
      const lessonsPayload = lessonsWithDraft.map(({ clientKey, isFreePreview, ...lesson }, index) => ({
        ...lesson,
        coverImageUrl: lesson.coverImageUrl || '',
        learningObjectives: Array.isArray(lesson.learningObjectives)
          ? lesson.learningObjectives.map((o) => String(o || '').trim()).filter(Boolean)
          : [],
        keyTopics: Array.isArray(lesson.keyTopics)
          ? lesson.keyTopics.map((t) => String(t || '').trim()).filter(Boolean)
          : [],
        durationMinutes: Math.max(1, Number(lesson.durationMinutes) || 10),
        order: index,
      }));
      const durationMinutes = lessonsPayload.reduce(
        (sum, lesson) => sum + (Number(lesson.durationMinutes) || 0),
        0,
      ) || Number(course.durationMinutes) || 60;
      const response = await axiosInstance.put(API_ROUTES.AGENCY.LMS.COURSE(id), {
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        targetAudience: course.targetAudience,
        durationMinutes,
        learningFormat: course.learningFormat,
        additionalInstructions: course.additionalInstructions,
        coverImageUrl: course.coverImageUrl,
        learningObjectives: Array.isArray(course.learningObjectives)
          ? course.learningObjectives.map((item) => String(item || '').trim()).filter(Boolean)
          : [],
        lessons: lessonsPayload,
        assessments: Array.isArray(course.assessments) && course.assessments.length
          ? course.assessments
          : (course.assessment?.questions || []).length
            ? [{
              title: 'Final assessment',
              afterLessonOrder: lessonsPayload.length
                ? Number(lessonsPayload[lessonsPayload.length - 1].order) || lessonsPayload.length - 1
                : 0,
              questions: course.assessment.questions,
            }]
            : [],
        assessment: course.assessment,
        passScore: course.passScore,
        assessmentRequired: course.assessmentRequired,
        certificateTemplate: course.certificateTemplate || {},
        pricing: course.pricing || { isPaid: false, amount: 0, currency: 'usd' },
        status: nextStatus,
      });
      const saved = response.data?.data;
      setCourse(saved);
      const stillSelected = (saved?.lessons || [])[selectedIndex];
      if (stillSelected) {
        setSelectedLessonId(String(stillSelected.id || stillSelected._id || ''));
      }
      if (!silent) {
        toast.success(
          nextStatus === 'Draft' && course.status === 'Published'
            ? 'Course moved back to draft'
            : nextStatus === 'Draft'
              ? 'Draft saved'
              : 'Course saved',
        );
      }
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!validateAllLessonsHaveVideo(course?.lessons || [])) return;
    setPublishing(true);
    try {
      const saved = await handleSave({ silent: true, requireCurrentVideo: false });
      if (!saved) return;
      const response = await axiosInstance.post(API_ROUTES.AGENCY.LMS.PUBLISH(id));
      setCourse(response.data?.data);
      toast.success('Course published');
      navigate(ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS.replace(':id', id));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to publish');
    } finally {
      setPublishing(false);
    }
  };

  const handleArchiveCourse = async () => {
    if (!id) return;
    setCourseActionBusy(true);
    try {
      const ok = await handleSave({
        silent: true,
        requireCurrentVideo: false,
        statusOverride: 'Archived',
      });
      if (ok) toast.success('Course archived — hidden from caregiver catalog');
    } finally {
      setCourseActionBusy(false);
    }
  };

  const handleRestoreCourse = async () => {
    if (!id) return;
    setCourseActionBusy(true);
    try {
      const ok = await handleSave({
        silent: true,
        requireCurrentVideo: false,
        statusOverride: 'Draft',
      });
      if (ok) toast.success('Course moved back to draft');
    } finally {
      setCourseActionBusy(false);
    }
  };

  const handleUnpublishCourse = async () => {
    if (!id) return;
    setCourseActionBusy(true);
    try {
      const ok = await handleSave({
        silent: true,
        requireCurrentVideo: false,
        statusOverride: 'Draft',
      });
      if (ok) toast.success('Course unpublished — now a draft');
    } finally {
      setCourseActionBusy(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!id) return;
    const ok = window.confirm(
      `Delete “${course?.title || 'this course'}”? This permanently removes the course, enrollments, and certificates.`,
    );
    if (!ok) return;
    setCourseActionBusy(true);
    try {
      await axiosInstance.delete(API_ROUTES.AGENCY.LMS.COURSE(id));
      toast.success('Course deleted');
      navigate(ROUTES.AGENCY_LMS_COURSES);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete course');
      setCourseActionBusy(false);
    }
  };

  const remapAssessmentsToLessons = (prevLessons, nextLessons, assessments = []) => {
    const keyByOldOrder = new Map();
    (prevLessons || []).forEach((lesson, index) => {
      const order = Number.isFinite(Number(lesson.order)) ? Number(lesson.order) : index;
      keyByOldOrder.set(order, lessonKeyOf(lesson, index));
    });
    const orderByKey = new Map();
    (nextLessons || []).forEach((lesson, index) => {
      orderByKey.set(lessonKeyOf(lesson, index), index);
    });
    return (assessments || []).map((assessment) => {
      const attachedKey = keyByOldOrder.get(Number(assessment.afterLessonOrder));
      if (!attachedKey || !orderByKey.has(attachedKey)) return assessment;
      return {
        ...assessment,
        afterLessonOrder: orderByKey.get(attachedKey),
      };
    });
  };

  const applyLessonOrder = (nextLessons, { selectKey } = {}) => {
    if (!course) return;
    const ordered = (nextLessons || []).map((lesson, index) => ({ ...lesson, order: index }));
    const nextAssessments = remapAssessmentsToLessons(lessons, ordered, course.assessments || []);
    setCourse({
      ...course,
      lessons: ordered,
      assessments: nextAssessments,
    });
    if (selectKey) setSelectedLessonId(selectKey);
  };

  const addLesson = () => {
    if (!course) return;
    const clientKey = `temp-${Date.now()}`;
    const nextLesson = {
      clientKey,
      title: `Lesson ${lessons.length + 1}`,
      description: '',
      durationMinutes: 10,
      contentHtml: '<p>Add lesson content here.</p>',
      videoUrl: '',
      coverImageUrl: '',
      keyTopics: [],
      learningObjectives: [],
      resources: [],
      order: lessons.length,
    };
    // Insert after the currently selected lesson so it doesn't land after a final assessment.
    const insertAt = selectedIndex >= 0 ? selectedIndex + 1 : lessons.length;
    const nextLessons = [...lessons];
    nextLessons.splice(insertAt, 0, nextLesson);
    applyLessonOrder(nextLessons, { selectKey: clientKey });
    setSelectedAssessmentIndex(null);
    toast.success('Lesson added — drag to reorder, then save draft');
  };

  const duplicateLesson = () => {
    if (!selected || !course) return;
    const clientKey = `temp-${Date.now()}`;
    const copy = {
      ...selected,
      id: undefined,
      _id: undefined,
      clientKey,
      title: `${selected.title} (Copy)`,
      order: lessons.length,
    };
    const insertAt = selectedIndex >= 0 ? selectedIndex + 1 : lessons.length;
    const nextLessons = [...lessons];
    nextLessons.splice(insertAt, 0, copy);
    applyLessonOrder(nextLessons, { selectKey: clientKey });
    setSelectedAssessmentIndex(null);
    toast.success('Lesson duplicated — drag to reorder, then save draft');
  };

  const deleteLesson = () => {
    if (!selected || lessons.length <= 1) {
      toast.info('Keep at least one lesson');
      return;
    }
    const key = lessonKeyOf(selected, selectedIndex);
    const next = lessons.filter((l, i) => lessonKeyOf(l, i) !== key);
    applyLessonOrder(next, { selectKey: lessonKeyOf(next[0], 0) });
    setSelectedAssessmentIndex(null);
  };

  const reorderLesson = (fromIndex, toIndex) => {
    if (
      fromIndex == null
      || toIndex == null
      || fromIndex === toIndex
      || fromIndex < 0
      || toIndex < 0
      || fromIndex >= lessons.length
      || toIndex >= lessons.length
    ) {
      return;
    }
    const nextLessons = [...lessons];
    const [moved] = nextLessons.splice(fromIndex, 1);
    nextLessons.splice(toIndex, 0, moved);
    const movedKey = lessonKeyOf(moved, toIndex);
    applyLessonOrder(nextLessons, { selectKey: movedKey });
    setSelectedAssessmentIndex(null);
  };

  const detachLessonDragListeners = () => {
    const listeners = dragListenersRef.current;
    if (!listeners) return;
    window.removeEventListener('pointermove', listeners.move);
    window.removeEventListener('pointerup', listeners.up);
    window.removeEventListener('pointercancel', listeners.up);
    window.removeEventListener('blur', listeners.up);
    window.removeEventListener('keydown', listeners.key);
    dragListenersRef.current = null;
  };

  const clearLessonDragState = () => {
    detachLessonDragListeners();
    dragLessonIndexRef.current = null;
    dragInsertBeforeRef.current = null;
    dragMovedRef.current = false;
    setDragLessonIndex(null);
    setDragInsertBefore(null);
    setDragGhost(null);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  };

  const resolveInsertBefore = (clientY) => {
    const root = lessonListRef.current;
    if (!root) return 0;
    const nodes = [...root.querySelectorAll('[data-lesson-row]')];
    if (!nodes.length) return 0;
    for (let i = 0; i < nodes.length; i += 1) {
      const rect = nodes[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        return Number(nodes[i].getAttribute('data-lesson-index')) || i;
      }
    }
    return nodes.length;
  };

  const endLessonDrag = () => {
    if (dragLessonIndexRef.current == null) return;
    const from = dragLessonIndexRef.current;
    let insertBefore = dragInsertBeforeRef.current;
    const moved = dragMovedRef.current;
    const currentLessons = lessonsRef.current || [];
    clearLessonDragState();
    if (!moved || from == null || insertBefore == null) return;
    // Convert "insert before" in the original list into the final index after removal.
    if (from < insertBefore) insertBefore -= 1;
    if (insertBefore === from) return;
    if (insertBefore < 0 || insertBefore >= currentLessons.length) {
      if (insertBefore >= currentLessons.length) insertBefore = currentLessons.length - 1;
      else return;
    }
    suppressLessonClickRef.current = true;
    const nextLessons = [...currentLessons];
    const [movedLesson] = nextLessons.splice(from, 1);
    nextLessons.splice(insertBefore, 0, movedLesson);
    const movedKey = lessonKeyOf(movedLesson, insertBefore);
    applyLessonOrder(nextLessons, { selectKey: movedKey });
    setSelectedAssessmentIndex(null);
    setDropFlashKey(movedKey);
    window.setTimeout(() => {
      setDropFlashKey((prev) => (prev === movedKey ? '' : prev));
    }, 450);
  };

  const updateGhostPosition = (clientX, clientY) => {
    const node = dragGhostElRef.current;
    if (!node) return;
    const left = Math.max(8, clientX - dragOffsetRef.current.x);
    const top = Math.max(8, clientY - dragOffsetRef.current.y);
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
  };

  const onLessonDragHandlePointerDown = (event, index) => {
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    // Clear any previous stuck drag before starting a new one.
    if (dragLessonIndexRef.current != null) clearLessonDragState();

    const row = event.currentTarget.closest('[data-lesson-row]');
    const rect = row?.getBoundingClientRect?.();
    const lesson = (lessonsRef.current || [])[index];
    dragOffsetRef.current = {
      x: rect ? Math.min(Math.max(12, event.clientX - rect.left), (rect.width || 40) - 12) : 20,
      y: rect ? Math.min(Math.max(12, event.clientY - rect.top), (rect.height || 40) - 12) : 20,
    };
    dragGhostSizeRef.current = {
      w: rect?.width || 240,
      h: Math.min(rect?.height || 56, 72),
    };
    dragLessonIndexRef.current = index;
    dragInsertBeforeRef.current = index;
    dragMovedRef.current = false;
    setDragLessonIndex(index);
    setDragInsertBefore(index);
    setDragGhost({
      title: lesson?.title || `Lesson ${index + 1}`,
      cover: lessonCoverOf(lesson, index),
      duration: lesson?.durationMinutes || 10,
      topics: (lesson?.keyTopics || []).length || 0,
    });
    document.body.style.cursor = 'grabbing';
    document.body.style.userSelect = 'none';

    // Position ghost on next paint once the element exists.
    window.requestAnimationFrame(() => {
      updateGhostPosition(event.clientX, event.clientY);
    });

    const onMove = (moveEvent) => {
      if (dragLessonIndexRef.current == null) return;
      dragMovedRef.current = true;
      updateGhostPosition(moveEvent.clientX, moveEvent.clientY);

      // Use stable row midpoints — do NOT reshuffle the DOM while dragging.
      const insertBefore = resolveInsertBefore(moveEvent.clientY);
      if (insertBefore !== dragInsertBeforeRef.current) {
        dragInsertBeforeRef.current = insertBefore;
        setDragInsertBefore(insertBefore);
      }
    };

    const onUp = () => {
      endLessonDrag();
    };

    const onKey = (keyEvent) => {
      if (keyEvent.key === 'Escape') {
        keyEvent.preventDefault();
        clearLessonDragState();
      }
    };

    detachLessonDragListeners();
    dragListenersRef.current = { move: onMove, up: onUp, key: onKey };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
    window.addEventListener('keydown', onKey);
  };

  // Safety: never leave a stuck ghost if the component unmounts mid-drag.
  useEffect(() => () => {
    detachLessonDragListeners();
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  const descLen = htmlPlainLength(selected?.description || '');
  const contentWords = htmlWordCount(selected?.contentHtml || '');
  const selectedHasVideo = lessonHasVideo(selected);
  const selectedHasReading = lessonHasReading(selected);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        <Loader2 className="mr-2 animate-spin text-primary" size={18} /> Loading course…
      </div>
    );
  }
  if (!course) return <p className="text-sm text-rose-600">Course not found</p>;

  return (
    <div className="-m-1 space-y-4 sm:-m-2">
      {dragGhost ? (
        <div
          ref={dragGhostElRef}
          className="pointer-events-none fixed z-[200] overflow-hidden rounded-xl border border-primary/30 bg-white shadow-2xl ring-2 ring-primary/20 will-change-transform"
          style={{
            width: dragGhostSizeRef.current.w,
            left: 0,
            top: 0,
            transform: 'scale(1.03) rotate(1.5deg)',
            opacity: 0.96,
          }}
        >
          <div className="flex items-center gap-2 p-2">
            <span className="inline-flex text-primary">
              <GripVertical size={16} />
            </span>
            <img
              src={dragGhost.cover}
              alt=""
              className="h-11 w-12 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{dragGhost.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {dragGhost.duration} min · {dragGhost.topics} topics
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <Link
          to={ROUTES.AGENCY_LMS_COURSES}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary"
        >
          <ArrowLeft size={13} /> Back to Course
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{course.title}</h1>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                course.status === 'Published'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : course.status === 'Archived'
                    ? 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                    : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
              }`}
              >
                {course.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {course.category} · {course.durationLabel} · {course.lessonCount} Lessons
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const start = selectedIndex >= 0 ? selectedIndex : 0;
                setCoursePreviewIndex(start);
                setCoursePreviewOpen(true);
              }}
              disabled={!lessons.length}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Eye size={14} /> Preview Course
            </button>
            {course.status === 'Published' ? (
              <button
                type="button"
                onClick={handleUnpublishCourse}
                disabled={courseActionBusy || saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {courseActionBusy || saving
                  ? <Loader2 size={14} className="animate-spin" />
                  : <ArchiveRestore size={14} />}
                Unpublish to draft
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSave({
                  requireCurrentVideo: false,
                  statusOverride: 'Draft',
                })}
                disabled={saving || courseActionBusy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save Draft
              </button>
            )}
            {course.status === 'Published' ? null : (
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {publishing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Publish Course
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-100">
          {[
            ['details', 'Course Details'],
            ['lessons', 'Lessons'],
            ['certificates', 'Certificates'],
            ['settings', 'Settings'],
          ].map(([key, title]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap ${
                tab === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {title}
            </button>
          ))}
        </div>
      </div>

      {tab === 'details' && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">Course Title</label>
              <input className={field} value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">Description</label>
              <textarea className={field} rows={4} value={course.description || ''} onChange={(e) => setCourse({ ...course, description: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">Learning objectives (one per line)</label>
              <textarea
                className={field}
                rows={5}
                value={(course.learningObjectives || []).join('\n')}
                onChange={(e) => setCourse({
                  ...course,
                  learningObjectives: e.target.value.split('\n'),
                })}
              />
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-4">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Course Preview</h3>
              <p className="text-xs text-slate-500">Updates as you edit the course details and lessons.</p>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{course.category}</p>
                <h4 className="mt-1 text-lg font-bold text-slate-900">{course.title || 'Untitled course'}</h4>
                <p className="mt-1 text-xs text-slate-500">
                  {course.durationLabel || `${course.durationMinutes || 0} min`} · {(course.lessons || []).length} lesson{(course.lessons || []).length === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Course Description</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {String(course.description || '').trim() || 'Add a course description to see it here.'}
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Learning Objectives</p>
                {(course.learningObjectives || []).map((item) => String(item || '').trim()).filter(Boolean).length ? (
                  <ol className="mt-2 space-y-2">
                    {(course.learningObjectives || []).map((item) => String(item || '').trim()).filter(Boolean).map((objective, index) => (
                      <li key={`${index}-${objective}`} className="flex gap-2.5 text-sm text-slate-700">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                          {index + 1}
                        </span>
                        <span>{objective}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-1 text-sm text-slate-400">No learning objectives yet.</p>
                )}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Lessons</p>
                <ul className="mt-2 space-y-2">
                  {(course.lessons || []).map((lesson, index) => (
                    <li key={lesson.id || lesson._id || lesson.clientKey || index} className="rounded-xl border border-slate-100 px-3 py-2">
                      <p className="text-sm font-semibold text-slate-900">{index + 1}. {lesson.title || `Lesson ${index + 1}`}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {plainTextFromHtml(lesson.description) || 'No lesson description yet.'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'certificates' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Award className="text-primary" size={18} />
                  <h3 className="text-base font-bold text-slate-900">Certificate designer</h3>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Course-specific certificate settings — theme, wording, fields, and signature.
                  Logo and watermark are managed once under LMS branding.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={course.certificateTemplate?.enabled !== false}
                onClick={() => patchCertificate({
                  enabled: course.certificateTemplate?.enabled === false,
                })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  course.certificateTemplate?.enabled !== false ? 'bg-primary' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    course.certificateTemplate?.enabled !== false ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-900">Theme</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CERTIFICATE_THEMES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => patchCertificate({ theme: item.key })}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                      (course.certificateTemplate?.theme || 'classic') === item.key
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Background</label>
                <select
                  className={field}
                  value={course.certificateTemplate?.backgroundStyle || 'parchment'}
                  onChange={(e) => patchCertificate({ backgroundStyle: e.target.value })}
                >
                  {CERTIFICATE_BACKGROUNDS.map((item) => (
                    <option key={item.key} value={item.key}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Primary color</label>
                <input
                  type="color"
                  className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                  value={course.certificateTemplate?.primaryColor || '#0B6E4F'}
                  onChange={(e) => patchCertificate({ primaryColor: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Accent / border</label>
                <input
                  type="color"
                  className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                  value={course.certificateTemplate?.accentColor || '#C9A227'}
                  onChange={(e) => patchCertificate({ accentColor: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <p>
                <span className="font-semibold text-slate-900">Agency name, logo, and watermark</span>
                {' '}are shared across all courses.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Agency: <span className="font-semibold text-slate-700">{course.certificateTemplate?.agencyDisplayName || '—'}</span>
                {course.certificateTemplate?.logoUrl ? ' · Logo set' : ' · No logo yet'}
                {course.certificateTemplate?.watermarkUrl ? ' · Watermark set' : ''}
              </p>
              <Link
                to={ROUTES.AGENCY_LMS_BRANDING}
                className="mt-2 inline-flex text-xs font-semibold text-primary hover:underline"
              >
                Manage in LMS → Certificate branding
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Certificate title</label>
                <input
                  className={field}
                  value={course.certificateTemplate?.title || 'Certificate of Completion'}
                  onChange={(e) => patchCertificate({ title: e.target.value })}
                  placeholder="Certificate of Completion"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Intro / description</label>
                <textarea
                  className={field}
                  rows={2}
                  value={course.certificateTemplate?.description || ''}
                  onChange={(e) => patchCertificate({ description: e.target.value })}
                  placeholder="Presented with distinction for outstanding completion of training."
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Body text (under the name)</label>
                <input
                  className={field}
                  value={course.certificateTemplate?.bodyText || 'has successfully completed the training requirements for'}
                  onChange={(e) => patchCertificate({ bodyText: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Footer text</label>
                <input
                  className={field}
                  value={course.certificateTemplate?.footerText || ''}
                  onChange={(e) => patchCertificate({ footerText: e.target.value })}
                  placeholder="Optional fine print or verification note"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-900">Signature on certificate</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Signer name</label>
                  <input
                    className={field}
                    value={course.certificateTemplate?.signerName || ''}
                    onChange={(e) => patchCertificate({ signerName: e.target.value })}
                    placeholder="Director of Training"
                  />
                </div>
                <div>
                  <label className={labelCls}>Signer label</label>
                  <input
                    className={field}
                    value={course.certificateTemplate?.signerLabel || 'Authorized Signature'}
                    onChange={(e) => patchCertificate({ signerLabel: e.target.value })}
                  />
                </div>
              </div>
              <div className="mt-3 flex gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  ['type', 'Type signature'],
                  ['upload', 'Upload signature'],
                ].map(([key, title]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSigMode(key)}
                    className={`flex-1 rounded-md px-2 py-1.5 text-xs font-semibold ${
                      sigMode === key ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {title}
                  </button>
                ))}
              </div>
              {sigMode === 'upload' ? (
                <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:bg-slate-100">
                  {uploadingAsset === 'signature' ? (
                    <Loader2 className="animate-spin text-primary" size={20} />
                  ) : (course.certificateTemplate?.signatureImageUrl || course.certificateTemplate?.signatureDataUrl) ? (
                    <img
                      src={course.certificateTemplate.signatureImageUrl || course.certificateTemplate.signatureDataUrl}
                      alt="Signature"
                      className="h-12 object-contain"
                    />
                  ) : (
                    <Upload className="text-slate-400" size={20} />
                  )}
                  <span className="mt-2 text-sm font-semibold text-slate-800">
                    {course.certificateTemplate?.signatureImageName || 'Upload signature image'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={Boolean(uploadingAsset)}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) uploadCertificateAsset('signature', file);
                    }}
                  />
                </label>
              ) : (
                <LmsTypedSignaturePicker
                  text={course.certificateTemplate?.signatureText || ''}
                  styleId={course.certificateTemplate?.signatureStyleId || 'great-vibes'}
                  placeholder="e.g. Jane Smith"
                  onChange={(next) => patchCertificate(next)}
                />
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-900">Include caregiver details</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ['includeFullName', 'Full name'],
                  ['includeInitials', 'Initials'],
                  ['includeEmployeeId', 'Employee / user ID'],
                  ['includeCompletionDate', 'Completion date'],
                  ['includeCourseTitle', 'Course title'],
                  ['includeCertificateCode', 'Certificate code'],
                ].map(([key, labelText]) => (
                  <label key={key} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={course.certificateTemplate?.[key] !== false}
                      onChange={(e) => patchCertificate({ [key]: e.target.checked })}
                      className="rounded border-slate-300 text-primary focus:ring-primary"
                    />
                    {labelText}
                  </label>
                ))}
              </div>
            </div>

            <details className="rounded-xl border border-slate-200 px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                Optional PDF background template
              </summary>
              <p className="mt-2 text-xs text-slate-500">
                Optional downloadable PDF kept alongside the designed certificate (not required for the visual design).
              </p>
              <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-6 text-center hover:bg-primary/10">
                {uploadingCert ? (
                  <Loader2 className="animate-spin text-primary" size={20} />
                ) : (
                  <Upload className="text-primary" size={20} />
                )}
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {course.certificateTemplate?.templatePdfName || 'Upload certificate PDF'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  disabled={uploadingCert}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingCert(true);
                    try {
                      const body = new FormData();
                      body.append('file', file);
                      const response = await axiosInstance.post(
                        API_ROUTES.AGENCY.LMS.CERTIFICATE_TEMPLATE(id),
                        body,
                        { headers: { 'Content-Type': 'multipart/form-data' } },
                      );
                      setCourse(response.data?.data);
                      toast.success('Certificate PDF uploaded');
                    } catch (error) {
                      toast.error(error.response?.data?.message || 'Failed to upload PDF');
                    } finally {
                      setUploadingCert(false);
                    }
                  }}
                />
              </label>
              {course.certificateTemplate?.templatePdfUrl ? (
                <a
                  href={course.certificateTemplate.templatePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <FileText size={12} /> View uploaded template
                </a>
              ) : null}
            </details>

            <label className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={course.certificateTemplate?.requireApplication !== false}
                onChange={(e) => patchCertificate({ requireApplication: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <span>
                Caregiver must click <strong>Apply for certificate</strong> after completing the course
                (recommended). Their name, initials, and ID are filled from their profile.
              </span>
            </label>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save certificate design
              </button>
            </div>
          </div>

          <div className="space-y-3 xl:sticky xl:top-4 xl:self-start">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm font-bold text-slate-900">Live preview</p>
              <p className="mt-1 text-xs text-slate-500">
                Sample caregiver — updates as you edit the design.
              </p>
              <div className="mt-3">
                <LmsCertificateCanvas
                  template={course.certificateTemplate || {}}
                  courseTitle={course.title}
                  durationLabel={course.durationLabel}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h3 className="text-base font-bold text-slate-900">Course settings</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Metadata used on course cards, enrollment lists, and certificates.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Category</label>
              <select
                className={field}
                value={course.category || 'Caregiver Training'}
                onChange={(e) => setCourse({ ...course, category: e.target.value })}
              >
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                {course.category && !CATEGORIES.includes(course.category) ? (
                  <option value={course.category}>{course.category}</option>
                ) : null}
              </select>
            </div>
            <div>
              <label className={labelCls}>Training level</label>
              <select
                className={field}
                value={course.level || 'Beginner'}
                onChange={(e) => setCourse({ ...course, level: e.target.value })}
              >
                {LEVELS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Target audience</label>
              <select
                className={field}
                value={course.targetAudience || 'Caregiver'}
                onChange={(e) => setCourse({ ...course, targetAudience: e.target.value })}
              >
                {AUDIENCES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Learning format</label>
              <select
                className={field}
                value={course.learningFormat || 'Mixed Learning'}
                onChange={(e) => setCourse({ ...course, learningFormat: e.target.value })}
              >
                {FORMATS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Estimated duration</label>
              <select
                className={field}
                value={Number(course.durationMinutes) || 60}
                onChange={(e) => setCourse({ ...course, durationMinutes: Number(e.target.value) })}
              >
                {DURATIONS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
                {course.durationMinutes
                  && !DURATIONS.some((d) => d.value === Number(course.durationMinutes)) ? (
                  <option value={course.durationMinutes}>{course.durationMinutes} minutes</option>
                ) : null}
              </select>
            </div>
            <div>
              <label className={labelCls}>Course status</label>
              <select
                className={field}
                value={course.status || 'Draft'}
                onChange={(e) => setCourse({ ...course, status: e.target.value })}
              >
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Archived">Archived</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Draft hides the course from caregivers. Save settings after changing status, or use <strong>Unpublish to draft</strong> in the header.
              </p>
            </div>
          </div>

          <div>
            <label className={labelCls}>Course cover image</label>
            <p className="mb-2 text-xs text-slate-500">
              Shown on agency and caregiver course cards. Upload a JPG, PNG, or WebP.
            </p>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <div className="relative aspect-[16/7] bg-slate-100">
                <img
                  src={courseCoverPreview}
                  alt="Course cover"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 to-transparent" />
                <button
                  type="button"
                  disabled={uploadingCourseCover}
                  onClick={() => courseCoverInputRef.current?.click()}
                  className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-bold text-slate-800 shadow hover:bg-white disabled:opacity-60"
                >
                  {uploadingCourseCover ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Upload size={13} />
                  )}
                  {uploadingCourseCover ? 'Uploading…' : 'Change cover'}
                </button>
                <input
                  ref={courseCoverInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) uploadCourseCover(file);
                  }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Pricing</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Free courses enroll immediately. Paid courses collect Stripe payment into the agency owner’s connected Stripe account (Caretraqer takes $0) before caregivers can open remaining lessons — unless you waive the fee when enrolling. Connect Stripe under Agency Settings.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(course.pricing?.isPaid)}
                onClick={() => setCourse({
                  ...course,
                  pricing: {
                    ...(course.pricing || {}),
                    isPaid: !course.pricing?.isPaid,
                    amount: !course.pricing?.isPaid
                      ? (Number(course.pricing?.amount) || 29)
                      : 0,
                    freePreviewLessons: !course.pricing?.isPaid
                      ? (Number(course.pricing?.freePreviewLessons) || 1)
                      : 0,
                    currency: course.pricing?.currency || 'usd',
                  },
                })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  course.pricing?.isPaid ? 'bg-primary' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    course.pricing?.isPaid ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            {course.pricing?.isPaid ? (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Price (USD)</label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      className={field}
                      value={course.pricing?.amount ?? ''}
                      onChange={(e) => setCourse({
                        ...course,
                        pricing: {
                          ...(course.pricing || {}),
                          isPaid: true,
                          amount: Number(e.target.value),
                          currency: 'usd',
                        },
                      })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Free preview lessons</label>
                    <input
                      type="number"
                      min={0}
                      max={(course.lessons || []).length || 99}
                      className={field}
                      value={course.pricing?.freePreviewLessons ?? 1}
                      onChange={(e) => setCourse({
                        ...course,
                        pricing: {
                          ...(course.pricing || {}),
                          isPaid: true,
                          freePreviewLessons: Math.max(0, Number(e.target.value) || 0),
                        },
                      })}
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      First N lessons caregivers can open without paying (0 = buy required to start).
                    </p>
                  </div>
                </div>
                <p className="rounded-xl bg-primary/5 px-3 py-2.5 text-sm font-semibold text-primary">
                  Caregivers pay {course.priceLabel || `$${Number(course.pricing?.amount || 0).toFixed(2)}`} for full access
                  {Number(course.pricing?.freePreviewLessons) > 0
                    ? ` · ${course.pricing.freePreviewLessons} free preview lesson${Number(course.pricing.freePreviewLessons) === 1 ? '' : 's'}`
                    : ''}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm font-semibold text-emerald-700">This course is free for enrolled caregivers.</p>
            )}
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Caregiver ratings</p>
            <p className="mt-1 text-xs text-slate-600">
              After completing the course, caregivers can rate it 1–5 stars. Listings show the average.
            </p>
            <p className="mt-2 text-sm">
              Current rating:{' '}
              <strong>
                {course.rating?.count
                  ? `${Number(course.rating.average || 0).toFixed(1)} / 5 (${course.rating.count})`
                  : 'No ratings yet'}
              </strong>
            </p>
            <button
              type="button"
              onClick={() => setReviewsOpen(true)}
              className="mt-3 inline-flex items-center rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50"
            >
              View review comments
            </button>
          </div>

          <div>
            <label className={labelCls}>Additional instructions</label>
            <textarea
              className={field}
              rows={3}
              value={course.additionalInstructions || ''}
              onChange={(e) => setCourse({ ...course, additionalInstructions: e.target.value })}
              placeholder="Notes for instructors or future AI regeneration…"
            />
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <p>
              Lessons: <strong>{(course.lessons || []).length}</strong>
              {' · '}
              Assessments:{' '}
              <strong>
                {Array.isArray(course.assessments) && course.assessments.length
                  ? course.assessments.length
                  : (course.assessment?.questions || []).length ? 1 : 0}
              </strong>
              {' · '}
              Certificates: <strong>{course.certificateTemplate?.enabled === false ? 'Off' : 'On'}</strong>
            </p>
            {course.publishedAt ? (
              <p className="mt-1 text-xs text-slate-500">
                Last published: {new Date(course.publishedAt).toLocaleString()}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Not published yet.</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save settings
          </button>

          <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
            <p className="text-sm font-bold text-slate-900">Course status</p>
            <p className="mt-1 text-xs text-slate-600">
              Archive hides the course from the caregiver catalog. Delete permanently removes it and related enrollments/certificates.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {course.status === 'Published' ? (
                <button
                  type="button"
                  disabled={courseActionBusy || saving}
                  onClick={handleUnpublishCourse}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {courseActionBusy ? <Loader2 size={14} className="animate-spin" /> : <ArchiveRestore size={14} />}
                  Unpublish to draft
                </button>
              ) : null}
              {course.status === 'Archived' ? (
                <button
                  type="button"
                  disabled={courseActionBusy}
                  onClick={handleRestoreCourse}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {courseActionBusy ? <Loader2 size={14} className="animate-spin" /> : <ArchiveRestore size={14} />}
                  Restore to draft
                </button>
              ) : (
                <button
                  type="button"
                  disabled={courseActionBusy}
                  onClick={handleArchiveCourse}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {courseActionBusy ? <Loader2 size={14} className="animate-spin" /> : <Archive size={14} />}
                  Archive course
                </button>
              )}
              <button
                type="button"
                disabled={courseActionBusy}
                onClick={handleDeleteCourse}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
              >
                {courseActionBusy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Delete course
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'lessons' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
          {/* Lesson list */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Course outline</h3>
                <p className="text-[11px] text-slate-400">Drag the grip or use ↑↓ · assessments stay with their lesson</p>
              </div>
              <button
                type="button"
                onClick={addLesson}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-primary-hover"
              >
                <Plus size={12} /> Add
              </button>
            </div>
            <div
              ref={lessonListRef}
              className={`max-h-[68vh] space-y-2 overflow-auto p-2 ${dragGhost ? 'cursor-grabbing select-none' : ''}`}
            >
              {lessons.map((lesson, index) => {
                const key = lessonKeyOf(lesson, index);
                const active = key === lessonKeyOf(selected, selectedIndex);
                const lessonOrder = Number.isFinite(Number(lesson.order)) ? Number(lesson.order) : index;
                const quizzesHere = courseAssessments
                  .map((row, ai) => ({ row, ai }))
                  .filter(({ row }) => Number(row.afterLessonOrder) === lessonOrder);
                const isDragging = dragLessonIndex === index;
                const showLineBefore = dragLessonIndex != null
                  && dragInsertBefore === index
                  && dragInsertBefore !== dragLessonIndex
                  && dragInsertBefore !== dragLessonIndex + 1;
                const justDropped = dropFlashKey && dropFlashKey === key;
                return (
                  <div key={key} className="relative">
                    {showLineBefore ? (
                      <div className="pointer-events-none absolute -top-1.5 right-1 left-1 z-10 h-1 rounded-full bg-primary shadow-[0_0_0_3px_rgba(37,99,235,0.15)]" />
                    ) : null}
                    <div
                      data-lesson-row
                      data-lesson-index={index}
                      className={`space-y-1 rounded-xl transition-opacity duration-150 ${
                        isDragging
                          ? 'border-2 border-dashed border-primary/35 bg-primary/5 opacity-35'
                          : justDropped
                            ? 'ring-2 ring-emerald-400/60 bg-emerald-50/60'
                            : ''
                      }`}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (suppressLessonClickRef.current) {
                            suppressLessonClickRef.current = false;
                            return;
                          }
                          commitKeyTopicsDraft();
                          setSelectedAssessmentIndex(null);
                          setSelectedLessonId(key);
                          setPreviewTab('lesson');
                          setBuilderSection('introduction');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.currentTarget.click();
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-1.5 rounded-xl p-2 text-left transition ${
                          active && selectedAssessmentIndex === null && !isDragging
                            ? 'bg-primary/10 ring-1 ring-primary/30'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <span
                          data-lesson-drag-handle
                          className="inline-flex shrink-0 cursor-grab touch-none select-none rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
                          title="Drag to reorder"
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => onLessonDragHandlePointerDown(e, index)}
                        >
                          <GripVertical size={16} />
                        </span>
                        <img
                          src={lessonCoverOf(lesson, index)}
                          alt=""
                          className="h-12 w-14 shrink-0 rounded-lg object-cover"
                          draggable={false}
                        />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-semibold ${active ? 'text-primary' : 'text-slate-900'}`}>
                            {index + 1}. {lesson.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                            <Clock3 size={11} /> {lesson.durationMinutes || 10} min
                            <span className="mx-0.5">·</span>
                            {(lesson.keyTopics || []).length || 0} topics
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col gap-0.5">
                          <button
                            type="button"
                            title="Move up"
                            disabled={index === 0 || Boolean(dragGhost)}
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderLesson(index, index - 1);
                            }}
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={index >= lessons.length - 1 || Boolean(dragGhost)}
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderLesson(index, index + 1);
                            }}
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          >
                            <ArrowDown size={14} />
                          </button>
                        </div>
                      </div>

                      {quizzesHere.map(({ row, ai }) => (
                        <button
                          key={`quiz-${ai}`}
                          type="button"
                          onClick={() => setSelectedAssessmentIndex(ai)}
                          className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left ${
                            selectedAssessmentIndex === ai
                              ? 'border-amber-400 bg-amber-100 ring-1 ring-amber-300'
                              : 'border-amber-200 bg-amber-50 hover:bg-amber-100/80'
                          }`}
                        >
                          <ClipboardList size={13} className="shrink-0 text-amber-700" />
                          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-amber-950">
                            {row.title || `Assessment ${ai + 1}`}
                          </span>
                          <span className="text-[10px] font-bold text-amber-800">
                            {(row.questions || []).length} Q ·{' '}
                            {Number(row.passScore) > 0 ? row.passScore : (course.passScore || 80)}%
                          </span>
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => openAssessmentModal(lesson, index)}
                        className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-amber-300/80 bg-white px-2 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50"
                      >
                        <Plus size={11} /> Add assessment
                      </button>
                    </div>
                  </div>
                );
              })}
              {dragLessonIndex != null
                && dragInsertBefore === lessons.length
                && dragInsertBefore !== dragLessonIndex
                && dragInsertBefore !== dragLessonIndex + 1 ? (
                  <div className="mx-1 h-1 rounded-full bg-primary shadow-[0_0_0_3px_rgba(37,99,235,0.15)]" />
                ) : null}
            </div>
            <div className="space-y-2 border-t border-slate-100 px-4 py-3">
              <button
                type="button"
                onClick={addLesson}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2.5 text-xs font-bold text-primary hover:bg-primary/10"
              >
                <Plus size={14} /> Add lesson manually
              </button>
              <p className="text-xs text-slate-500">
                Total Duration:{' '}
                <span className="font-semibold text-slate-700">
                  {(() => {
                    const total = lessons.reduce((sum, lesson) => sum + (Number(lesson.durationMinutes) || 0), 0);
                    if (!total) return course.durationLabel || '—';
                    if (total < 60) return `${total} min`;
                    const hours = Math.floor(total / 60);
                    const rem = total % 60;
                    if (!rem) return hours === 1 ? '1 Hour' : `${hours} Hours`;
                    return `${hours}h ${rem}m`;
                  })()}
                </span>
              </p>
              <p className="text-xs text-slate-500">
                Total Lessons: <span className="font-semibold text-slate-700">{lessons.length}</span>
                {' · '}
                Assessments: <span className="font-semibold text-slate-700">{courseAssessments.length}</span>
              </p>
            </div>
          </div>

          {/* Editor */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            {selectedAssessment ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                      <ClipboardList size={12} /> Assessment editor
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {selectedAssessment.title || 'Assessment'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={removeSelectedAssessment}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">Assessment title</label>
                    <input
                      className={field}
                      value={selectedAssessment.title || ''}
                      onChange={(e) => updateSelectedAssessment({ title: e.target.value })}
                      placeholder="e.g. Mid-course safety check"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">Pass score %</label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      className={field}
                      value={
                        selectedAssessment.passScore === null
                        || selectedAssessment.passScore === undefined
                        || selectedAssessment.passScore === ''
                          ? (course.passScore || 80)
                          : selectedAssessment.passScore
                      }
                      onChange={(e) => updateSelectedAssessment({
                        passScore: Math.min(100, Math.max(50, Number(e.target.value) || 80)),
                      })}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-bold text-amber-950">Place after which lesson?</p>
                  <p className="mt-1 text-xs text-amber-800">
                    Later lessons stay locked until caregivers pass this quiz.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {lessons.map((lesson, index) => {
                      const order = Number.isFinite(Number(lesson.order)) ? Number(lesson.order) : index;
                      const selectedPlace = Number(selectedAssessment.afterLessonOrder) === order;
                      return (
                        <button
                          key={lessonKeyOf(lesson, index)}
                          type="button"
                          onClick={() => updateSelectedAssessment({ afterLessonOrder: order })}
                          className={`rounded-xl border px-3 py-2.5 text-left ${
                            selectedPlace
                              ? 'border-primary bg-white ring-2 ring-primary/20'
                              : 'border-amber-200/80 bg-white/70 hover:border-primary/40'
                          }`}
                        >
                          <p className="text-xs font-bold text-slate-500">After lesson {index + 1}</p>
                          <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-slate-900">
                            {lesson.title || `Lesson ${index + 1}`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">Questions</p>
                    <button
                      type="button"
                      onClick={() => updateSelectedAssessment({
                        questions: [
                          ...(selectedAssessment.questions || []),
                          { prompt: '', options: ['', '', '', ''], correctIndex: 0 },
                        ],
                      })}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <Plus size={12} /> Add question
                    </button>
                  </div>

                  {(selectedAssessment.questions || []).map((q, qi) => (
                    <div key={q.id || q._id || qi} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">
                          Question {qi + 1}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const questions = (selectedAssessment.questions || [])
                              .filter((_, index) => index !== qi);
                            updateSelectedAssessment({ questions });
                          }}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                      <input
                        className={`${field} mt-2`}
                        value={q.prompt || ''}
                        placeholder="Enter the question…"
                        onChange={(e) => updateSelectedAssessmentQuestion(qi, { prompt: e.target.value })}
                      />
                      <p className="mt-2 text-[11px] font-semibold text-slate-500">
                        Options — select the correct answer
                      </p>
                      <div className="mt-2 space-y-2">
                        {(q.options || []).map((opt, oi) => (
                          <div key={oi} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`editor-correct-${selectedAssessmentIndex}-${qi}`}
                              checked={Number(q.correctIndex) === oi}
                              onChange={() => updateSelectedAssessmentQuestion(qi, { correctIndex: oi })}
                              className="text-primary focus:ring-primary"
                            />
                            <input
                              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                              value={opt}
                              placeholder={`Option ${oi + 1}`}
                              onChange={(e) => {
                                const options = [...(q.options || [])];
                                options[oi] = e.target.value;
                                updateSelectedAssessmentQuestion(qi, { options });
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSelectedAssessmentQuestion(qi, {
                          options: [...(q.options || []), ''],
                        })}
                        className="mt-2 text-xs font-semibold text-primary hover:underline"
                      >
                        + Add option
                      </button>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => handleSave({ requireCurrentVideo: false })}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    Save assessment
                  </button>
                </div>
              </>
            ) : !selected ? (
              <p className="text-sm text-slate-500">Select a lesson or assessment</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">Lesson Editor</h3>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={duplicateLesson} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                      <Copy size={12} /> Duplicate
                    </button>
                    <button type="button" onClick={deleteLesson} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Lesson Title</label>
                  <input className={field} value={selected.title || ''} onChange={(e) => updateLessonField('title', e.target.value)} />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Lesson Description</label>
                  <LmsRichTextEditor
                    value={selected.description || ''}
                    onChange={(html) => updateLessonField('description', html)}
                    placeholder="Describe what caregivers will learn in this lesson…"
                    minHeight={96}
                  />
                  <p className={`mt-1 text-right text-[11px] ${descLen > 500 ? 'font-semibold text-rose-500' : 'text-slate-400'}`}>
                    {descLen}/500
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Learning Objectives</label>
                  <textarea
                    className={field}
                    rows={3}
                    value={(selected.learningObjectives || []).join('\n')}
                    onChange={(e) => updateLessonField(
                      'learningObjectives',
                      e.target.value.split('\n'),
                    )}
                    placeholder="One objective per line"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">Saved with the draft — one objective per line.</p>
                </div>

                <div>
                  <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                    Each lesson needs <strong>either</strong> a video <strong>or</strong> reading content with at least{' '}
                    <strong>{MIN_READING_WORDS} words</strong>
                    {selectedHasVideo
                      ? ' · Video ready'
                      : selectedHasReading
                        ? ' · Reading content ready'
                        : ` · Needs video or ${MIN_READING_WORDS}+ words`}.
                  </div>
                  <div className="mb-2 flex gap-1 border-b border-slate-100">
                    {[
                      ['builder', 'Reading content', FileText],
                      ['video', 'Video', PlayCircle],
                      ['documents', 'Documents', FileText],
                      ['resources', 'Resources', Link2],
                    ].map(([key, title, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setContentTab(key)}
                        className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${
                          contentTab === key ? 'border-primary text-primary' : 'border-transparent text-slate-500'
                        }`}
                      >
                        <Icon size={13} /> {title}
                      </button>
                    ))}
                  </div>

                  {contentTab === 'builder' && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_minmax(0,1fr)]">
                      <div className="space-y-1">
                        {['introduction', 'topics', 'summary'].map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setBuilderSection(key)}
                            className={`w-full rounded-lg px-2.5 py-2 text-left text-xs font-semibold capitalize ${
                              builderSection === key ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {key === 'topics' ? 'Key Topics' : key}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={generateLessonReadingWithAi}
                          disabled={generatingLessonContent || !selected}
                          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-2 text-[11px] font-bold text-primary hover:bg-primary/10 disabled:opacity-60"
                          title={`Generate at least ${MIN_READING_WORDS} words of reading content for this lesson`}
                        >
                          {generatingLessonContent
                            ? <Loader2 size={12} className="animate-spin" />
                            : <Sparkles size={12} />}
                          {generatingLessonContent ? 'Generating…' : 'Generate content'}
                        </button>
                      </div>
                      <div className="space-y-3">
                        {builderSection === 'topics' ? (
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Key topics (comma separated)</label>
                            <input
                              className={field}
                              value={keyTopicsDraft}
                              onChange={(e) => setKeyTopicsDraft(e.target.value)}
                              onBlur={commitKeyTopicsDraft}
                              placeholder="e.g. Hand washing technique, Use of gloves and PPE, Recognizing infection signs"
                            />
                            <p className="mt-1 text-[11px] text-slate-400">
                              Separate topics with commas. Spaces are allowed inside each topic.
                            </p>
                          </div>
                        ) : (
                          <div>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                              <label className="text-xs font-semibold text-slate-600">
                                {builderSection === 'introduction' ? 'Lesson introduction' : 'Reading content'}
                                {!selectedHasVideo ? <span className="text-rose-500"> *</span> : (
                                  <span className="font-normal text-slate-400"> (optional if video is set)</span>
                                )}
                              </label>
                              <button
                                type="button"
                                onClick={generateLessonReadingWithAi}
                                disabled={generatingLessonContent || !selected}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-primary-hover disabled:opacity-60"
                              >
                                {generatingLessonContent
                                  ? <Loader2 size={12} className="animate-spin" />
                                  : <Sparkles size={12} />}
                                {generatingLessonContent
                                  ? 'Generating…'
                                  : `Generate ${MIN_READING_WORDS}+ words`}
                              </button>
                            </div>
                            <LmsRichTextEditor
                              value={selected.contentHtml || ''}
                              onChange={(html) => updateLessonField('contentHtml', html)}
                              placeholder={`Write the lesson reading content (minimum ${MIN_READING_WORDS} words if there is no video)…`}
                              minHeight={220}
                            />
                            <p className={`mt-1 text-right text-[11px] ${
                              selectedHasVideo || contentWords >= MIN_READING_WORDS
                                ? 'text-emerald-600'
                                : contentWords > 0
                                  ? 'font-semibold text-amber-600'
                                  : 'text-slate-400'
                            }`}
                            >
                              {contentWords}/{MIN_READING_WORDS} words
                              {selectedHasVideo ? ' · video covers this lesson' : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {contentTab === 'video' && (
                    <div className="space-y-3">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                          Video URL {!selectedHasReading ? <span className="text-rose-500">*</span> : '(optional if reading content is set)'}
                        </label>
                        <input
                          className={field}
                          value={selected.videoUrl || ''}
                          onChange={(e) => updateLessonField('videoUrl', e.target.value)}
                          onBlur={(e) => updateLessonField('videoUrl', toVideoEmbedUrl(e.target.value))}
                          placeholder="Paste YouTube link (watch, youtu.be, or embed)"
                        />
                        <p className="mt-1.5 text-xs text-slate-500">
                          Optional when reading content has {MIN_READING_WORDS}+ words. YouTube links convert to embed format automatically.
                        </p>
                        {!selectedHasVideo && !selectedHasReading ? (
                          <p className="mt-1 text-xs font-semibold text-rose-600">
                            Add a video URL, or switch to Reading content and write at least {MIN_READING_WORDS} words.
                          </p>
                        ) : null}
                      </div>
                      {toVideoEmbedUrl(selected.videoUrl) ? (
                        <RestrictedVideoPlayer
                          url={selected.videoUrl}
                          title="Lesson video preview"
                          onDuration={applyLessonDurationFromVideo}
                        />
                      ) : null}
                      {selected.videoUrl ? (
                        <p className="text-xs text-slate-500">
                          Duration is set automatically from the video length
                          {selected.durationMinutes ? ` (${selected.durationMinutes} min)` : ''}.
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Add a video to auto-calculate lesson duration. Reading lessons default to {selected.durationMinutes || 10} min.
                        </p>
                      )}
                    </div>
                  )}

                  {contentTab === 'documents' ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">Upload documents</label>
                        <input
                          ref={lessonDocInputRef}
                          type="file"
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg,.webp,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) uploadLessonDocument(file);
                          }}
                        />
                        <button
                          type="button"
                          disabled={uploadingDocument}
                          onClick={() => lessonDocInputRef.current?.click()}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-3 text-xs font-bold text-primary hover:bg-primary/10 disabled:opacity-60"
                        >
                          {uploadingDocument ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Upload size={14} />
                          )}
                          {uploadingDocument ? 'Uploading…' : 'Upload document'}
                        </button>
                        <p className="mt-1.5 text-xs text-slate-500">
                          PDF, Word, PowerPoint, Excel, or image · Max 2 MB
                        </p>
                      </div>
                      {(selected.resources || []).filter(isDocumentResource).length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
                          No documents uploaded yet.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {(selected.resources || []).map((resource, ri) => (
                            isDocumentResource(resource) ? (
                              <li
                                key={`${resource.url}-${ri}`}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                              >
                                <FileText size={14} className="shrink-0 text-slate-500" />
                                <a
                                  href={resource.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="min-w-0 flex-1 truncate text-xs font-semibold text-primary hover:underline"
                                >
                                  {resource.name || 'Document'}
                                </a>
                                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">
                                  {resource.type || 'file'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeLessonResource(ri)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="Remove"
                                >
                                  <X size={14} />
                                </button>
                              </li>
                            ) : null
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  {contentTab === 'resources' ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-500">
                        Add external links caregivers can open from this lesson (policies, websites, reference pages).
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
                        <input
                          className={field}
                          value={resourceLinkName}
                          onChange={(e) => setResourceLinkName(e.target.value)}
                          placeholder="Link name"
                        />
                        <input
                          className={field}
                          value={resourceLinkUrl}
                          onChange={(e) => setResourceLinkUrl(e.target.value)}
                          placeholder="https://example.com/resource"
                        />
                        <button
                          type="button"
                          onClick={addLessonResourceLink}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-bold text-white hover:bg-primary-hover"
                        >
                          <Link2 size={13} /> Add link
                        </button>
                      </div>
                      {(selected.resources || []).filter(isLinkResource).length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
                          No resource links yet.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {(selected.resources || []).map((resource, ri) => (
                            isLinkResource(resource) ? (
                              <li
                                key={`${resource.url}-res-${ri}`}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                              >
                                <Link2 size={14} className="shrink-0 text-slate-500" />
                                <a
                                  href={resource.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="min-w-0 flex-1 truncate text-xs font-semibold text-primary hover:underline"
                                >
                                  {resource.name || resource.url}
                                </a>
                                <button
                                  type="button"
                                  onClick={() => removeLessonResource(ri)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="Remove"
                                >
                                  <X size={14} />
                                </button>
                              </li>
                            ) : null
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const hasNext = selectedIndex < lessons.length - 1;
                      const saved = await handleSave({ silent: hasNext });
                      if (!saved) return;
                      if (!hasNext) return;
                      const next = (course?.lessons || lessons)[selectedIndex + 1]
                        || lessons[selectedIndex + 1];
                      if (!next) return;
                      setSelectedLessonId(lessonKeyOf(next, selectedIndex + 1));
                      setContentTab('builder');
                      setBuilderSection('introduction');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                    {selectedIndex < lessons.length - 1
                      ? 'Save & move to next lesson'
                      : 'Save lesson'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Preview */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                {selectedAssessment ? 'Assessment Preview' : 'Lesson Preview'}
              </h3>
              <p className="text-[11px] text-slate-400">Learner view</p>
            </div>
            {selectedAssessment ? (
              <div className="space-y-3 p-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-bold text-amber-950">
                    {selectedAssessment.title || 'Assessment'}
                  </p>
                  <p className="mt-1 text-xs text-amber-800">
                    {(selectedAssessment.questions || []).length} question
                    {(selectedAssessment.questions || []).length === 1 ? '' : 's'}
                    {' · '}Pass mark{' '}
                    {Number(selectedAssessment.passScore) > 0
                      ? selectedAssessment.passScore
                      : (course.passScore || 80)}
                    %
                  </p>
                </div>
                <div className="space-y-2">
                  {(selectedAssessment.questions || []).slice(0, 4).map((q, qi) => (
                    <div key={qi} className="rounded-lg border border-slate-200 p-2.5">
                      <p className="text-xs font-semibold text-slate-800">
                        {qi + 1}. {q.prompt || 'Untitled question'}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {(q.options || []).filter(Boolean).length} options
                      </p>
                    </div>
                  ))}
                  {(selectedAssessment.questions || []).length > 4 ? (
                    <p className="text-[11px] text-slate-400">
                      +{(selectedAssessment.questions || []).length - 4} more questions
                    </p>
                  ) : null}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Caregivers must pass this quiz before later lessons unlock.
                </p>
              </div>
            ) : selected ? (
              <div className="space-y-3 p-4">
                <div className="relative overflow-hidden rounded-xl">
                  <img
                    src={lessonCoverOf(selected, selectedIndex)}
                    alt=""
                    className="aspect-video w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-900/25">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-primary shadow">
                      <PlayCircle size={28} />
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingLessonCover}
                    onClick={() => lessonCoverInputRef.current?.click()}
                    className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 shadow hover:bg-white disabled:opacity-60"
                  >
                    {uploadingLessonCover ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Upload size={12} />
                    )}
                    {uploadingLessonCover ? 'Uploading…' : 'Upload image'}
                  </button>
                  <input
                    ref={lessonCoverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) uploadLessonCover(file);
                    }}
                  />
                </div>

                <div className="flex gap-1 border-b border-slate-100 text-xs font-semibold">
                  {[
                    ['lesson', 'Lesson'],
                    ['resources', 'Resources'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreviewTab(key)}
                      className={`px-2.5 py-1.5 ${
                        previewTab === key
                          ? 'border-b-2 border-primary text-primary'
                          : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {previewTab === 'resources' ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-slate-900">Resources</p>
                    {(selected.resources || []).length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No resources yet. Add them under the Resources tab in the lesson editor.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {(selected.resources || []).map((resource, ri) => (
                          <li key={`${resource.url}-${ri}`}>
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                            >
                              <Link2 size={12} />
                              {resource.name || resource.url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-bold text-slate-900">About This Lesson</p>
                      {selected.description ? (
                        <div
                          className="prose prose-sm mt-1 max-w-none text-xs leading-relaxed text-slate-600 [&_a]:text-primary [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(selected.description, {
                              USE_PROFILES: { html: true },
                            }),
                          }}
                        />
                      ) : (
                        <p className="mt-1 text-xs text-slate-400">No description yet.</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">Key Topics</p>
                      {liveKeyTopics.length ? (
                        <ul className="mt-1.5 space-y-1">
                          {liveKeyTopics.map((t) => (
                            <li key={t} className="flex items-start gap-1.5 text-xs text-slate-700">
                              <CheckCircle2 size={12} className="mt-0.5 text-emerald-600" /> {t}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-400">No key topics yet.</p>
                      )}
                    </div>
                    {(selected.learningObjectives || []).filter((o) => String(o || '').trim()).length ? (
                      <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                        <p className="text-xs font-bold text-amber-800">Learning Goals</p>
                        <ul className="mt-1.5 space-y-1">
                          {(selected.learningObjectives || [])
                            .map((o) => String(o || '').trim())
                            .filter(Boolean)
                            .map((objective) => (
                              <li key={objective} className="text-xs text-amber-900">
                                {objective}
                              </li>
                            ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                )}
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Review all lesson content for accuracy and compliance before publishing.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {assessmentModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Add assessment</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Placed after <strong>{assessmentModal.lessonTitle}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => !generatingAssessment && setAssessmentModal(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className={labelCls}>Assessment title</label>
                <input
                  className={field}
                  value={assessmentTitleDraft}
                  onChange={(e) => setAssessmentTitleDraft(e.target.value)}
                  placeholder="e.g. Safety checkpoint"
                />
              </div>
              <div>
                <label className={labelCls}>Number of questions (max 10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  className={field}
                  value={assessmentQuestionCount}
                  onChange={(e) => setAssessmentQuestionCount(
                    Math.min(10, Math.max(1, Number(e.target.value) || 1)),
                  )}
                />
              </div>
            </div>

            <div className="mt-5 grid gap-2">
              <button
                type="button"
                disabled={generatingAssessment}
                onClick={generateAssessmentWithAi}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {generatingAssessment ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                {generatingAssessment
                  ? 'Generating…'
                  : `Generate with AI (${assessmentQuestionCount})`}
              </button>
              <button
                type="button"
                disabled={generatingAssessment}
                onClick={addBlankAssessment}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <Plus size={14} /> Add blank assessment
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {coursePreviewOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-sm font-bold text-slate-900">Course preview</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {course.title}
                  {' · '}
                  How caregivers will see lessons (no unlock gates in this preview)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoursePreviewOpen(false)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[240px_minmax(0,1fr)]">
              <div className="max-h-[40vh] overflow-y-auto border-b border-slate-100 p-3 lg:max-h-none lg:border-r lg:border-b-0">
                <p className="mb-2 px-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                  Lessons
                </p>
                <div className="space-y-1">
                  {lessons.map((lesson, index) => {
                    const active = index === coursePreviewIndex;
                    const hasVideo = lessonHasVideo(lesson);
                    return (
                      <button
                        key={lessonKeyOf(lesson, index)}
                        type="button"
                        onClick={() => setCoursePreviewIndex(index)}
                        className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left ${
                          active ? 'bg-primary/10 text-primary' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          active ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                        >
                          {index + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{lesson.title || `Lesson ${index + 1}`}</span>
                          <span className="text-[11px] text-slate-400">
                            {hasVideo ? 'Video' : lessonHasReading(lesson) ? 'Reading' : 'Incomplete'}
                            {' · '}
                            {lesson.durationMinutes || 10} min
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="min-h-0 overflow-y-auto p-4 sm:p-5">
                {(() => {
                  const previewLesson = lessons[coursePreviewIndex];
                  if (!previewLesson) {
                    return <p className="text-sm text-slate-500">No lessons to preview yet.</p>;
                  }
                  const hasVideo = lessonHasVideo(previewLesson);
                  const previewTopics = (
                    selected
                    && lessonKeyOf(previewLesson, coursePreviewIndex) === lessonKeyOf(selected, selectedIndex)
                  )
                    ? liveKeyTopics
                    : (previewLesson.keyTopics || []);
                  return (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">
                          Lesson {coursePreviewIndex + 1}: {previewLesson.title}
                        </h3>
                        {previewLesson.description ? (
                          <div
                            className="prose prose-sm mt-1 max-w-none text-sm text-slate-500 [&_a]:text-primary"
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(previewLesson.description, {
                                USE_PROFILES: { html: true },
                              }),
                            }}
                          />
                        ) : null}
                      </div>

                      {hasVideo ? (
                        <RestrictedVideoPlayer
                          url={previewLesson.videoUrl}
                          title={previewLesson.title}
                        />
                      ) : null}

                      {previewLesson.contentHtml ? (
                        <div className="max-h-[360px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                          <div
                            className="prose prose-sm max-w-none text-slate-700 [&_a]:text-primary [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(previewLesson.contentHtml, {
                                USE_PROFILES: { html: true },
                              }),
                            }}
                          />
                        </div>
                      ) : !hasVideo ? (
                        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                          This lesson has no video or reading content yet.
                        </p>
                      ) : null}

                      {previewTopics.length ? (
                        <div>
                          <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Key topics</p>
                          <ul className="mt-1.5 space-y-1">
                            {previewTopics.map((topic) => (
                              <li key={topic} className="flex items-start gap-1.5 text-sm text-slate-700">
                                <CheckCircle2 size={14} className="mt-0.5 text-emerald-600" />
                                {topic}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                        <button
                          type="button"
                          disabled={coursePreviewIndex <= 0}
                          onClick={() => setCoursePreviewIndex((i) => Math.max(0, i - 1))}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowLeft size={14} /> Previous
                        </button>
                        <p className="text-xs font-medium text-slate-400">
                          {coursePreviewIndex + 1} / {lessons.length}
                        </p>
                        <button
                          type="button"
                          disabled={coursePreviewIndex >= lessons.length - 1}
                          onClick={() => setCoursePreviewIndex((i) => Math.min(lessons.length - 1, i + 1))}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-40"
                        >
                          Next <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <CourseReviewsDrawer
        open={reviewsOpen}
        course={course}
        reviewsUrl={id ? API_ROUTES.AGENCY.LMS.REVIEWS(id) : ''}
        removeUrl={id ? (enrollmentId) => API_ROUTES.AGENCY.LMS.REVIEW(id, enrollmentId) : null}
        onClose={() => setReviewsOpen(false)}
        onChanged={(data) => {
          if (data?.course?.rating) {
            setCourse((prev) => (prev ? { ...prev, rating: data.course.rating } : prev));
          }
        }}
      />
    </div>
  );
}
