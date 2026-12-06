import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Bold,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Eye,
  FileText,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  PlayCircle,
  Plus,
  Save,
  Trash2,
  Underline,
  Upload,
  Video,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import { toVideoEmbedUrl } from '../../../utils/videoEmbed';
import RestrictedVideoPlayer from '../../../components/lms/RestrictedVideoPlayer';
import LmsCertificateCanvas, {
  CERTIFICATE_BACKGROUNDS,
  CERTIFICATE_THEMES,
} from '../../../components/lms/LmsCertificateCanvas';

const field =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10';
const labelCls = 'mb-1.5 block text-sm font-semibold text-slate-700';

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
  const [uploadingCert, setUploadingCert] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState('');
  const [sigMode, setSigMode] = useState('upload');
  const certPadRef = useRef(null);
  const certDrawing = useRef(false);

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
  const selectedIndex = Math.max(
    0,
    lessons.findIndex((l, i) => lessonKeyOf(l, i) === String(selectedLessonId)),
  );
  const selected = lessons[selectedIndex] || lessons[0];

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

  const getCertPadPos = (event) => {
    const canvas = certPadRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const source = event.touches?.[0] || event;
    return {
      x: ((source.clientX - rect.left) / rect.width) * canvas.width,
      y: ((source.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startCertDraw = (event) => {
    event.preventDefault();
    const canvas = certPadRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    certDrawing.current = true;
    const { x, y } = getCertPadPos(event);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const moveCertDraw = (event) => {
    if (!certDrawing.current) return;
    event.preventDefault();
    const canvas = certPadRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCertPadPos(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endCertDraw = () => {
    if (!certDrawing.current) return;
    certDrawing.current = false;
    const canvas = certPadRef.current;
    if (!canvas) return;
    patchCertificate({
      signatureDataUrl: canvas.toDataURL('image/png'),
      signatureImagePath: '',
      signatureImageUrl: '',
      signatureImageName: '',
    });
  };

  const clearCertPad = () => {
    const canvas = certPadRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
    patchCertificate({
      signatureDataUrl: '',
      signatureImagePath: '',
      signatureImageUrl: '',
      signatureImageName: '',
    });
  };

  const handleSave = async ({ silent = false } = {}) => {
    if (!course) return false;
    setSaving(true);
    try {
      const lessonsPayload = (course.lessons || []).map(({ clientKey, ...lesson }, index) => ({
        ...lesson,
        order: index,
      }));
      const response = await axiosInstance.put(API_ROUTES.AGENCY.LMS.COURSE(id), {
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        targetAudience: course.targetAudience,
        durationMinutes: course.durationMinutes,
        learningFormat: course.learningFormat,
        additionalInstructions: course.additionalInstructions,
        coverImageUrl: course.coverImageUrl,
        learningObjectives: course.learningObjectives,
        lessons: lessonsPayload,
        assessment: course.assessment,
        passScore: course.passScore,
        assessmentRequired: course.assessmentRequired,
        certificateTemplate: course.certificateTemplate || {},
        pricing: course.pricing || { isPaid: false, amount: 0, currency: 'usd' },
        status: course.status,
      });
      const saved = response.data?.data;
      setCourse(saved);
      const stillSelected = (saved?.lessons || [])[selectedIndex];
      if (stillSelected) {
        setSelectedLessonId(String(stillSelected.id || stillSelected._id || ''));
      }
      if (!silent) toast.success('Draft saved');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const saved = await handleSave({ silent: true });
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
      keyTopics: [],
      learningObjectives: [],
      resources: [],
      order: lessons.length,
    };
    setCourse({ ...course, lessons: [...lessons, nextLesson] });
    setSelectedLessonId(clientKey);
    toast.success('Lesson added — save draft to keep it');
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
    setCourse({ ...course, lessons: [...lessons, copy] });
    setSelectedLessonId(clientKey);
    toast.success('Lesson duplicated — save draft to keep it');
  };

  const deleteLesson = () => {
    if (!selected || lessons.length <= 1) {
      toast.info('Keep at least one lesson');
      return;
    }
    const key = lessonKeyOf(selected, selectedIndex);
    const next = lessons.filter((l, i) => lessonKeyOf(l, i) !== key);
    setCourse({ ...course, lessons: next });
    setSelectedLessonId(lessonKeyOf(next[0], 0));
  };

  const descLen = (selected?.description || '').length;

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
              onClick={() => setTab('lessons')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Eye size={14} /> Preview Course
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Draft
            </button>
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              Publish Course
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-100">
          {[
            ['details', 'Course Details'],
            ['lessons', 'Lessons'],
            ['assessment', 'Assessment'],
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
        <div className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                learningObjectives: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
              })}
            />
          </div>
        </div>
      )}

      {tab === 'assessment' && (
        <div className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Final assessment</h3>
              <p className="mt-0.5 text-sm text-slate-500">
                Add multiple-choice questions. Select the radio next to the correct answer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const questions = [...(course.assessment?.questions || [])];
                questions.push({
                  prompt: '',
                  options: ['', '', '', ''],
                  correctIndex: 0,
                });
                setCourse({
                  ...course,
                  assessmentRequired: true,
                  assessment: { ...(course.assessment || {}), questions },
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
            >
              <Plus size={14} /> Add question
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              Pass score %
              <input
                type="number"
                min={50}
                max={100}
                className="w-20 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                value={course.passScore || 80}
                onChange={(e) => setCourse({ ...course, passScore: Number(e.target.value) || 80 })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={course.assessmentRequired !== false}
                onChange={(e) => setCourse({ ...course, assessmentRequired: e.target.checked })}
                className="rounded border-slate-300 text-primary focus:ring-primary"
              />
              Assessment required to complete course
            </label>
            <span className="text-xs font-semibold text-slate-500">
              {(course.assessment?.questions || []).length} question
              {(course.assessment?.questions || []).length === 1 ? '' : 's'}
            </span>
          </div>

          {(course.assessment?.questions || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
              <p className="text-sm font-semibold text-slate-800">No assessment questions yet</p>
              <p className="mt-1 text-xs text-slate-500">Add a question to require caregivers to pass a quiz.</p>
              <button
                type="button"
                onClick={() => {
                  setCourse({
                    ...course,
                    assessmentRequired: true,
                    assessment: {
                      ...(course.assessment || {}),
                      questions: [{
                        prompt: '',
                        options: ['', '', '', ''],
                        correctIndex: 0,
                      }],
                    },
                  });
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                <Plus size={14} /> Add first question
              </button>
            </div>
          ) : null}

          {(course.assessment?.questions || []).map((q, qi) => (
            <div key={q.id || q._id || qi} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">Question {qi + 1}</p>
                <button
                  type="button"
                  onClick={() => {
                    const questions = (course.assessment?.questions || []).filter((_, index) => index !== qi);
                    setCourse({ ...course, assessment: { ...(course.assessment || {}), questions } });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
              <input
                className={`${field} mt-2`}
                value={q.prompt || ''}
                placeholder="Enter the question…"
                onChange={(e) => {
                  const questions = [...(course.assessment?.questions || [])];
                  questions[qi] = { ...questions[qi], prompt: e.target.value };
                  setCourse({ ...course, assessment: { ...course.assessment, questions } });
                }}
              />
              <p className="mt-3 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                Answer options (select correct)
              </p>
              <div className="mt-2 space-y-2">
                {(q.options || []).map((opt, oi) => (
                  <div key={oi} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${qi}`}
                      checked={Number(q.correctIndex) === oi}
                      onChange={() => {
                        const questions = [...(course.assessment?.questions || [])];
                        questions[qi] = { ...questions[qi], correctIndex: oi };
                        setCourse({ ...course, assessment: { ...course.assessment, questions } });
                      }}
                      className="text-primary focus:ring-primary"
                      title="Mark as correct answer"
                    />
                    <input
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                      value={opt}
                      placeholder={`Option ${oi + 1}`}
                      onChange={(e) => {
                        const questions = [...(course.assessment?.questions || [])];
                        const options = [...(questions[qi].options || [])];
                        options[oi] = e.target.value;
                        questions[qi] = { ...questions[qi], options };
                        setCourse({ ...course, assessment: { ...course.assessment, questions } });
                      }}
                    />
                    {(q.options || []).length > 2 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const questions = [...(course.assessment?.questions || [])];
                          const options = (questions[qi].options || []).filter((_, index) => index !== oi);
                          let correctIndex = Number(questions[qi].correctIndex) || 0;
                          if (oi === correctIndex) correctIndex = 0;
                          else if (oi < correctIndex) correctIndex -= 1;
                          questions[qi] = { ...questions[qi], options, correctIndex };
                          setCourse({ ...course, assessment: { ...course.assessment, questions } });
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove option"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const questions = [...(course.assessment?.questions || [])];
                  const options = [...(questions[qi].options || []), ''];
                  questions[qi] = { ...questions[qi], options };
                  setCourse({ ...course, assessment: { ...course.assessment, questions } });
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Plus size={12} /> Add option
              </button>
            </div>
          ))}

          {(course.assessment?.questions || []).length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  const questions = [...(course.assessment?.questions || [])];
                  questions.push({
                    prompt: '',
                    options: ['', '', '', ''],
                    correctIndex: 0,
                  });
                  setCourse({
                    ...course,
                    assessment: { ...(course.assessment || {}), questions },
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus size={14} /> Add another question
              </button>
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save assessment
              </button>
            </div>
          ) : null}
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
                  ['upload', 'Upload signature'],
                  ['draw', 'Draw signature'],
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
                <div className="mt-3">
                  <canvas
                    ref={certPadRef}
                    width={640}
                    height={180}
                    className="h-28 w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white"
                    onMouseDown={startCertDraw}
                    onMouseMove={moveCertDraw}
                    onMouseUp={endCertDraw}
                    onMouseLeave={endCertDraw}
                    onTouchStart={startCertDraw}
                    onTouchMove={moveCertDraw}
                    onTouchEnd={endCertDraw}
                  />
                  <button
                    type="button"
                    onClick={clearCertPad}
                    className="mt-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Clear signature
                  </button>
                </div>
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
              <Link
                to={ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS.replace(':id', id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Issue / sign for enrolled staff
              </Link>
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
                Prefer <strong>Publish Course</strong> in the header to publish and open enrollments.
              </p>
            </div>
          </div>

          <div>
            <label className={labelCls}>Cover image URL</label>
            <input
              className={field}
              value={course.coverImageUrl || ''}
              onChange={(e) => setCourse({ ...course, coverImageUrl: e.target.value })}
              placeholder="https://…"
            />
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Pricing</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Free courses enroll immediately. Paid courses collect Stripe payment before the caregiver can open lessons — unless you waive the fee when enrolling.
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
              Assessment questions: <strong>{(course.assessment?.questions || []).length}</strong>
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
        </div>
      )}

      {tab === 'lessons' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
          {/* Lesson list */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Lesson List</h3>
                <p className="text-[11px] text-slate-400">Select a lesson to edit</p>
              </div>
              <button
                type="button"
                onClick={addLesson}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-primary-hover"
              >
                <Plus size={12} /> Add
              </button>
            </div>
            <div className="max-h-[68vh] space-y-1 overflow-auto p-2">
              {lessons.map((lesson, index) => {
                const key = lessonKeyOf(lesson, index);
                const active = key === lessonKeyOf(selected, selectedIndex);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedLessonId(key)}
                    className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${
                      active ? 'bg-primary/10 ring-1 ring-primary/30' : 'hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={THUMBS[index % THUMBS.length]}
                      alt=""
                      className="h-12 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-semibold ${active ? 'text-primary' : 'text-slate-900'}`}>
                        {lesson.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock3 size={11} /> {lesson.durationMinutes || 10} min
                        <span className="mx-0.5">·</span>
                        {(lesson.keyTopics || []).length || 0} topics
                      </p>
                    </div>
                  </button>
                );
              })}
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
                Total Duration: <span className="font-semibold text-slate-700">{course.durationLabel}</span>
              </p>
              <p className="text-xs text-slate-500">
                Total Lessons: <span className="font-semibold text-slate-700">{lessons.length}</span>
              </p>
            </div>
          </div>

          {/* Editor */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            {!selected ? (
              <p className="text-sm text-slate-500">Select a lesson</p>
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
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex flex-wrap gap-0.5 border-b border-slate-100 bg-slate-50 px-2 py-1.5 text-slate-500">
                      {[Bold, Italic, Underline, List, ListOrdered, Link2, ImageIcon, Video, Code2].map((Icon, i) => (
                        <button key={i} type="button" className="rounded p-1.5 hover:bg-white hover:text-slate-800" tabIndex={-1}>
                          <Icon size={14} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="min-h-[88px] w-full resize-y border-0 px-3.5 py-2.5 text-sm outline-none"
                      value={selected.description || ''}
                      maxLength={500}
                      onChange={(e) => updateLessonField('description', e.target.value.slice(0, 500))}
                    />
                  </div>
                  <p className="mt-1 text-right text-[11px] text-slate-400">{descLen}/500</p>
                </div>

                <div>
                  <div className="mb-2 flex gap-1 border-b border-slate-100">
                    {[
                      ['builder', 'Content Builder', FileText],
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
                        {['introduction', 'topics', 'examples', 'summary'].map((key) => (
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
                      </div>
                      <div className="space-y-3">
                        {builderSection === 'topics' ? (
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Key topics (comma separated)</label>
                            <input
                              className={field}
                              value={(selected.keyTopics || []).join(', ')}
                              onChange={(e) => updateLessonField(
                                'keyTopics',
                                e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                              )}
                            />
                          </div>
                        ) : (
                          <textarea
                            className={`${field} min-h-[180px] font-mono text-xs`}
                            value={selected.contentHtml || ''}
                            onChange={(e) => updateLessonField('contentHtml', e.target.value)}
                            placeholder="Write lesson HTML / content…"
                          />
                        )}
                        {selected.videoUrl ? (
                          <div className="overflow-hidden rounded-xl bg-slate-900">
                            <div className="flex aspect-video items-center justify-center text-sm text-white/70">
                              <PlayCircle size={36} />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {contentTab === 'video' && (
                    <div className="space-y-3">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">Video URL</label>
                        <input
                          className={field}
                          value={selected.videoUrl || ''}
                          onChange={(e) => updateLessonField('videoUrl', e.target.value)}
                          onBlur={(e) => updateLessonField('videoUrl', toVideoEmbedUrl(e.target.value))}
                          placeholder="Paste YouTube link (watch, youtu.be, or embed)"
                        />
                        <p className="mt-1.5 text-xs text-slate-500">
                          YouTube watch / share links are converted to embed format automatically.
                        </p>
                      </div>
                      {toVideoEmbedUrl(selected.videoUrl) ? (
                        <RestrictedVideoPlayer url={selected.videoUrl} title="Lesson video preview" />
                      ) : null}
                    </div>
                  )}

                  {contentTab === 'documents' || contentTab === 'resources' ? (
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-slate-700">Resource links (one URL per line: Name | URL)</label>
                      <textarea
                        className={field}
                        rows={4}
                        value={(selected.resources || []).map((r) => `${r.name || 'Resource'} | ${r.url || ''}`).join('\n')}
                        onChange={(e) => {
                          const resources = e.target.value.split('\n').map((line) => {
                            const [name, url] = line.split('|').map((s) => s.trim());
                            return { name: name || 'Resource', url: url || name || '', type: 'link' };
                          }).filter((r) => r.url);
                          updateLessonField('resources', resources);
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Learning Objectives</label>
                  <textarea
                    className={field}
                    rows={3}
                    value={(selected.learningObjectives || []).join('\n')}
                    onChange={(e) => updateLessonField(
                      'learningObjectives',
                      e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    )}
                    placeholder="One objective per line"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-sm font-semibold text-slate-700">Duration (min)</label>
                  <input
                    type="number"
                    min={1}
                    className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    value={selected.durationMinutes || 10}
                    onChange={(e) => updateLessonField('durationMinutes', Number(e.target.value) || 10)}
                  />
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
                  >
                    Save Changes
                  </button>
                  {selectedIndex < lessons.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = lessons[selectedIndex + 1];
                        setSelectedLessonId(lessonKeyOf(next, selectedIndex + 1));
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Next Lesson →
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </div>

          {/* Preview */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Lesson Preview</h3>
              <p className="text-[11px] text-slate-400">Learner view</p>
            </div>
            {selected ? (
              <div className="space-y-3 p-4">
                <div className="relative overflow-hidden rounded-xl">
                  <img src={HERO} alt="" className="aspect-video w-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-900/25">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-primary shadow">
                      <PlayCircle size={28} />
                    </span>
                  </div>
                </div>
                <div className="flex gap-1 border-b border-slate-100 text-xs font-semibold">
                  {['Lesson', 'Resources', 'Quiz'].map((t, i) => (
                    <span key={t} className={`px-2.5 py-1.5 ${i === 0 ? 'border-b-2 border-primary text-primary' : 'text-slate-400'}`}>
                      {t}
                    </span>
                  ))}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">About This Lesson</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{selected.description}</p>
                </div>
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">Key Topics</p>
                  <ul className="mt-1.5 space-y-1">
                    {(selected.keyTopics || []).map((t) => (
                      <li key={t} className="flex items-start gap-1.5 text-xs text-slate-700">
                        <CheckCircle2 size={12} className="mt-0.5 text-emerald-600" /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
                {(selected.learningObjectives || []).length ? (
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                    <p className="text-xs font-bold text-amber-800">Learning Goal</p>
                    <p className="mt-1 text-xs text-amber-900">{selected.learningObjectives[0]}</p>
                  </div>
                ) : null}
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Review all lesson content for accuracy and compliance before publishing.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
