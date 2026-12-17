import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  Edit3,
  FileText,
  ListOrdered,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';

const CATEGORIES = ['Caregiver Training', 'Compliance', 'Clinical Skills', 'Soft Skills', 'Safety'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const AUDIENCES = ['Caregiver', 'HHA', 'LPN', 'RN', 'All Staff'];
const DURATIONS = [
  { label: '30 Minutes', value: 30 },
  { label: '1 Hour', value: 60 },
  { label: '90 Minutes', value: 90 },
  { label: '2 Hours', value: 120 },
];
const LESSON_COUNTS = [1, 2, 3, 4, 5, 6, 8];
const FORMATS = ['Mixed Learning', 'Video-led', 'Reading + Quiz', 'Hands-on Focus'];

const field =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10';
const label = 'mb-1.5 block text-[13px] font-semibold text-slate-700';

const HERO =
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1200&q=80';

const plainTextFromHtml = (html) => {
  const raw = String(html || '').trim();
  if (!raw) return '';
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  return String(parsed.body.textContent || '').replace(/\s+/g, ' ').trim();
};

export default function LmsCourseBuilder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'manual' ? 'manual' : 'ai';
  const [createMode, setCreateMode] = useState(initialMode);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState({
    category: 'Caregiver Training',
    level: 'Beginner',
    title: '',
    description: '',
    learningObjectivesText: '',
    targetAudience: 'Caregiver',
    durationMinutes: 60,
    lessonCount: 3,
    learningFormat: 'Mixed Learning',
    assessmentRequired: true,
    additionalInstructions: '',
    generate: {
      description: true,
      objectives: true,
      lessons: true,
      quiz: true,
      roleMaterials: true,
    },
  });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const isManual = createMode === 'manual';
  const formObjectives = useMemo(
    () => String(form.learningObjectivesText || '').split('\n').map((line) => line.trim()).filter(Boolean),
    [form.learningObjectivesText],
  );
  const durationLabel = DURATIONS.find((item) => item.value === Number(form.durationMinutes))?.label
    || `${Number(form.durationMinutes) || 60} Minutes`;
  const manualPreview = useMemo(() => {
    const savedLessons = Array.isArray(preview?.lessons) ? preview.lessons : [];
    const placeholderCount = Math.max(1, Number(form.lessonCount) || 1);
    const lessons = savedLessons.length
      ? savedLessons
      : Array.from({ length: placeholderCount }, (_, index) => ({
        title: `Lesson ${index + 1}`,
        description: 'Lesson content is added in the editor.',
        durationMinutes: Math.max(5, Math.round((Number(form.durationMinutes) || 60) / placeholderCount)),
      }));
    return {
      ...(preview || {}),
      title: String(form.title || '').trim() || 'Untitled course',
      description: String(form.description || '').trim() || 'Add a course description to see it here.',
      category: form.category,
      durationLabel,
      lessonCount: lessons.length,
      learningObjectives: formObjectives,
      lessons,
    };
  }, [durationLabel, form.category, form.description, form.durationMinutes, form.lessonCount, form.title, formObjectives, preview]);
  const displayPreview = isManual ? manualPreview : preview;
  const previewLessons = useMemo(() => displayPreview?.lessons || [], [displayPreview]);
  const step = preview?.id ? 2 : 1;

  const coursePayload = (useAi) => {
    const title = String(form.title || '').trim();
    return {
      ...form,
      title,
      useAi: Boolean(useAi),
      assessmentRequired: Boolean(form.assessmentRequired),
      durationMinutes: Number(form.durationMinutes),
      lessonCount: Number(form.lessonCount),
      learningObjectives: formObjectives,
    };
  };

  const createCourseDraft = async ({ useAi }) => {
    const title = String(form.title || '').trim();
    if (!title) {
      toast.error('Enter a course title');
      return null;
    }
    if (!useAi && preview?.id) {
      const response = await axiosInstance.put(API_ROUTES.AGENCY.LMS.COURSE(preview.id), {
        title,
        description: form.description,
        category: form.category,
        level: form.level,
        targetAudience: form.targetAudience,
        durationMinutes: Number(form.durationMinutes),
        learningFormat: form.learningFormat,
        assessmentRequired: Boolean(form.assessmentRequired),
        learningObjectives: formObjectives,
      });
      return response.data?.data || null;
    }
    const response = await axiosInstance.post(API_ROUTES.AGENCY.LMS.COURSES, coursePayload(useAi));
    return response.data?.data || null;
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await createCourseDraft({ useAi: true });
      if (!data) return;
      setPreview(data);
      toast.success('Course draft generated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate course');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateManual = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updating = Boolean(preview?.id);
      const data = await createCourseDraft({ useAi: false });
      if (!data?.id) return;
      setPreview(data);
      toast.success(updating
        ? 'Course details saved — preview updated'
        : 'Course draft created — preview is ready. Add lessons in the editor when you are ready.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create course');
    } finally {
      setSaving(false);
    }
  };

  const openEditor = () => {
    if (!preview?.id) return;
    navigate(ROUTES.AGENCY_LMS_COURSE_LESSONS.replace(':id', preview.id));
  };

  const publishNow = async () => {
    if (!preview?.id) return;
    try {
      await axiosInstance.post(API_ROUTES.AGENCY.LMS.PUBLISH(preview.id));
      toast.success('Course published');
      navigate(ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS.replace(':id', preview.id));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Publish failed — open editor to review first');
      openEditor();
    }
  };

  return (
    <div className="-m-1 space-y-5 sm:-m-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            <Link to={ROUTES.AGENCY_LMS_COURSES} className="hover:text-primary">My Courses</Link>
            <span className="mx-1.5 text-slate-300">/</span>
            AI Course Builder
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {isManual ? 'Create course manually' : 'AI Course Generator'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isManual
              ? 'Fill in the course details and watch the preview update, then add lessons in the editor.'
              : 'Create professional healthcare training courses in minutes with AI.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            [1, 'Course Info'],
            [2, 'Review & Edit'],
            [3, 'Publish'],
          ].map(([n, title]) => (
            <div key={n} className="flex items-center gap-2">
              <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                step === n
                  ? 'bg-primary text-white shadow-sm'
                  : step > n
                    ? 'bg-primary/10 text-primary'
                    : 'bg-slate-100 text-slate-500'
              }`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                  step === n ? 'bg-white/20' : step > n ? 'bg-primary text-white' : 'bg-white text-slate-500'
                }`}
                >
                  {step > n ? <CheckCircle2 size={12} /> : n}
                </span>
                <span className="hidden sm:inline">{title}</span>
              </div>
              {n < 3 ? <span className="hidden h-px w-4 bg-slate-200 sm:block" /> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        {/* LEFT — Generator / manual form */}
        <form
          onSubmit={isManual ? handleCreateManual : handleGenerate}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {isManual ? <FileText size={16} /> : <Wand2 size={16} />}
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Course setup</h2>
                <p className="text-xs text-slate-500">
                  {isManual ? 'Create a blank draft you edit yourself' : 'Tell AI what to build for your caregivers'}
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => { setCreateMode('manual'); setPreview(null); }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${
                  isManual ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
                }`}
              >
                Create manually
              </button>
              <button
                type="button"
                onClick={() => { setCreateMode('ai'); setPreview(null); }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${
                  !isManual ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
                }`}
              >
                Create with AI
              </button>
            </div>
          </div>

          <div className="space-y-6 px-5 py-5">
            <section className="space-y-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">1</span>
                <h3 className="text-sm font-bold text-slate-900">Course Information</h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={label}>Course Category</label>
                  <select className={field} value={form.category} onChange={set('category')}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Training Level</label>
                  <select className={field} value={form.level} onChange={set('level')}>
                    {LEVELS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={label}>Course Title</label>
                <input
                  className={field}
                  value={form.title}
                  onChange={set('title')}
                  placeholder={isManual ? 'e.g. Infection Control Basics' : 'Course title'}
                  required
                />
              </div>
              <div>
                <label className={label}>Course Description</label>
                <textarea
                  className={field}
                  rows={3}
                  value={form.description}
                  onChange={set('description')}
                  placeholder={isManual ? 'Shown in the live preview' : 'Course description'}
                />
              </div>
              {isManual ? (
                <div>
                  <label className={label}>Learning objectives <span className="font-normal text-slate-400">(one per line)</span></label>
                  <textarea
                    className={field}
                    rows={4}
                    value={form.learningObjectivesText}
                    onChange={set('learningObjectivesText')}
                    placeholder={'Identify infection risks\nApply hand hygiene\nReport incidents correctly'}
                  />
                </div>
              ) : null}
              <div>
                <label className={label}>Target Audience / Job Role</label>
                <select className={field} value={form.targetAudience} onChange={set('targetAudience')}>
                  {AUDIENCES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </section>

            <section className="space-y-3.5 border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">2</span>
                <h3 className="text-sm font-bold text-slate-900">Course Configuration</h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={label}>Course Duration</label>
                  <select
                    className={field}
                    value={form.durationMinutes}
                    onChange={(e) => setForm((f) => ({ ...f, durationMinutes: Number(e.target.value) }))}
                  >
                    {DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Number of Lessons</label>
                  <select
                    className={field}
                    value={form.lessonCount}
                    disabled={Boolean(isManual && preview?.id)}
                    onChange={(e) => setForm((f) => ({ ...f, lessonCount: Number(e.target.value) }))}
                  >
                    {LESSON_COUNTS.map((n) => <option key={n} value={n}>{n} Lesson{n === 1 ? '' : 's'}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Learning Format</label>
                  <select className={field} value={form.learningFormat} onChange={set('learningFormat')}>
                    {FORMATS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Assessment Required</label>
                  <select
                    className={field}
                    value={form.assessmentRequired ? 'Yes' : 'No'}
                    onChange={(e) => setForm((f) => ({ ...f, assessmentRequired: e.target.value === 'Yes' }))}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
              </div>
              {!isManual ? (
                <div>
                  <label className={label}>Additional Instructions for AI <span className="font-normal text-slate-400">(optional)</span></label>
                  <textarea
                    className={field}
                    rows={2}
                    value={form.additionalInstructions}
                    onChange={set('additionalInstructions')}
                    placeholder="Focus on infection control and home-visit hygiene…"
                  />
                </div>
              ) : null}
            </section>

            {isManual ? (
              <section className="space-y-3.5 border-t border-slate-100 pt-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                  The preview updates as you type. Save the draft, then add video or reading content in the lesson editor.
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-primary-hover disabled:opacity-60"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                  {preview?.id ? 'Save course details' : 'Create course draft'}
                </button>
                {preview?.id ? (
                  <button
                    type="button"
                    onClick={openEditor}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 size={16} /> Add or edit lessons
                  </button>
                ) : null}
              </section>
            ) : (
              <section className="space-y-3.5 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">3</span>
                  <h3 className="text-sm font-bold text-slate-900">AI Content Generation</h3>
                </div>
                <div className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  {[
                    ['description', 'Generate Course Description'],
                    ['objectives', 'Generate Learning Objectives'],
                    ['lessons', 'Generate Lesson Plans & Topics'],
                    ['quiz', 'Generate Quiz & Assessment Questions'],
                    ['roleMaterials', 'Generate Role-Specific Training Materials'],
                  ].map(([key, text]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(form.generate[key])}
                        onChange={(e) => setForm((f) => ({
                          ...f,
                          generate: { ...f.generate, [key]: e.target.checked },
                        }))}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                      {text}
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-primary-hover disabled:opacity-60"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  Generate Course with AI
                </button>
                <p className="text-center text-[11px] leading-relaxed text-slate-400">
                  AI-generated content should be reviewed by an authorized training administrator.
                </p>
              </section>
            )}
          </div>
        </form>

        {/* RIGHT — Live preview */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:sticky xl:top-4">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Course Preview</h2>
              <p className="text-xs text-slate-500">
                {isManual ? 'Updates as you add or edit course details' : 'Live draft after generation'}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
              displayPreview && (isManual || preview) ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-slate-100 text-slate-500'
            }`}
            >
              {preview?.id ? 'Draft' : isManual ? 'Live' : 'Waiting'}
            </span>
          </div>

          {!displayPreview ? (
            <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                {isManual ? <FileText size={28} /> : <Sparkles size={28} />}
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-800">
                Your course preview will appear here
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Fill in course details and click Generate Course with AI to see the draft.
              </p>
            </div>
          ) : (
            <div className="space-y-5 p-5">
              <div className="overflow-hidden rounded-xl">
                <div className="relative h-44 bg-slate-200">
                  <img src={HERO} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
                  <div className="absolute right-0 bottom-0 left-0 p-4 text-white">
                    <p className="text-[11px] font-semibold tracking-wide text-white/80 uppercase">{displayPreview.category}</p>
                    <h3 className="mt-0.5 text-lg font-bold leading-snug">{displayPreview.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-white/90">
                      <span className="inline-flex items-center gap-1"><Clock3 size={12} />{displayPreview.durationLabel}</span>
                      <span className="inline-flex items-center gap-1"><ListOrdered size={12} />{displayPreview.lessonCount} lessons</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">Course Description</h4>
                  {preview?.id ? (
                    <button type="button" onClick={openEditor} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                      <Edit3 size={12} /> Edit Description
                    </button>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{displayPreview.description}</p>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-bold text-slate-900">Learning Objectives</h4>
                <ol className="space-y-2">
                  {(displayPreview.learningObjectives || []).length ? (displayPreview.learningObjectives || []).map((obj, i) => (
                    <li key={`${i}-${obj}`} className="flex gap-2.5 text-sm text-slate-700">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                        {i + 1}
                      </span>
                      <span className="leading-snug">{obj}</span>
                    </li>
                  )) : (
                    <p className="text-sm text-slate-400">No learning objectives yet.</p>
                  )}
                </ol>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-bold text-slate-900">{isManual ? 'Lesson plans' : 'Generated Lesson Plans'}</h4>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-[1fr_auto] gap-2 bg-slate-50 px-3 py-2 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                    <span>Lesson</span>
                    <span>Time</span>
                  </div>
                  {previewLessons.map((lesson, index) => (
                    <div key={lesson.id || index} className="grid grid-cols-[1fr_auto] items-start gap-2 border-t border-slate-100 px-3 py-2.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {index + 1}. {lesson.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {plainTextFromHtml(lesson.description) || (lesson.keyTopics || []).slice(0, 3).join(', ')}
                        </p>
                      </div>
                      <span className="pt-0.5 text-xs font-semibold whitespace-nowrap text-slate-400">
                        {lesson.durationMinutes || 10} min
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={openEditor}
                  disabled={!preview?.id}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Edit3 size={14} /> Edit Course
                </button>
                <button
                  type="button"
                  onClick={publishNow}
                  disabled={!preview?.id}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                >
                  Publish Course
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
