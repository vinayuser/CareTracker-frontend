import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  GraduationCap,
  ListOrdered,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import { ROUTES } from '../../../routes/routes';
import CourseReviewsDrawer from '../../../components/lms/CourseReviewsDrawer';

function formatCreatedDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const COVERS = [
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=800&q=70',
  'https://images.unsplash.com/photo-1631815588090-d4bfec5b1ccb?auto=format&fit=crop&w=800&q=70',
];

function courseCoverOf(course, index = 0) {
  const direct = String(course?.coverImageUrl || '').trim();
  if (direct && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(direct)) {
    return direct;
  }
  const lessonCover = (course?.lessons || []).find((lesson) => {
    const url = String(lesson?.coverImageUrl || '').trim();
    return url && !/unsplash\.com|images\.pexels\.com|picsum\.photos/i.test(url);
  })?.coverImageUrl;
  return lessonCover || direct || COVERS[index % COVERS.length];
}

const PAGE_SIZE = 9;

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
    Draft: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    Published: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    Archived: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${styles[status] || styles.Draft}`}>
      {status}
    </span>
  );
}

export default function LmsCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [busyId, setBusyId] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(0);
  const [reviewsCourse, setReviewsCourse] = useState(null);

  const load = async (nextPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(nextPage));
      params.set('limit', String(PAGE_SIZE));
      if (status !== 'All') params.set('status', status);
      if (search.trim()) params.set('search', search.trim());
      const response = await axiosInstance.get(`${API_ROUTES.AGENCY.LMS.COURSES}?${params.toString()}`);
      const data = response.data?.data || {};
      const items = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
      const nextTotal = Number(data.total);
      setCourses(items);
      setTotal(Number.isFinite(nextTotal) ? nextTotal : items.length);
      setTotalPages(Math.max(1, Number(data.totalPages) || 1));
      setFrom(Number(data.from) || (items.length ? 1 : 0));
      setTo(Number(data.to) || items.length);
      const resolvedPage = Math.max(1, Number(data.page) || nextPage);
      if (resolvedPage !== nextPage) setPage(resolvedPage);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load courses');
      setCourses([]);
      setTotal(0);
      setTotalPages(1);
      setFrom(0);
      setTo(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page]);

  const pages = useMemo(() => pageNumbers(page, totalPages), [page, totalPages]);

  const runSearch = () => {
    if (page !== 1) setPage(1);
    else load(1);
  };

  const refreshAfterChange = async () => {
    if (page > 1 && courses.length <= 1) {
      setPage((current) => Math.max(1, current - 1));
      return;
    }
    await load(page);
  };

  const setCourseStatus = async (course, nextStatus) => {
    const courseId = course?.id || course?._id;
    if (!courseId) return;
    setBusyId(String(courseId));
    try {
      await axiosInstance.put(API_ROUTES.AGENCY.LMS.COURSE(courseId), {
        status: nextStatus,
      });
      toast.success(nextStatus === 'Archived' ? 'Course archived' : 'Course restored to draft');
      await refreshAfterChange();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update course');
    } finally {
      setBusyId('');
    }
  };

  const deleteCourse = async (course) => {
    const courseId = course?.id || course?._id;
    if (!courseId) return;
    const ok = window.confirm(
      `Delete “${course.title || 'this course'}”? This permanently removes the course, enrollments, and certificates.`,
    );
    if (!ok) return;
    setBusyId(String(courseId));
    try {
      await axiosInstance.delete(API_ROUTES.AGENCY.LMS.COURSE(courseId));
      toast.success('Course deleted');
      await refreshAfterChange();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete course');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="-m-1 space-y-5 sm:-m-2">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-primary to-primary-hover px-5 py-6 text-white sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <GraduationCap size={22} />
                <h1 className="text-2xl font-bold tracking-tight">My Courses</h1>
              </div>
              <p className="mt-1 max-w-xl text-sm text-white/85">
                Build caregiver training with AI, edit lessons, enroll staff, and issue certificates.
              </p>
            </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`${ROUTES.AGENCY_LMS_BUILDER}?mode=manual`}
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"
            >
              <Plus size={16} /> Create manually
            </Link>
            <Link
              to={ROUTES.AGENCY_LMS_BUILDER}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm hover:bg-slate-50"
            >
              <Sparkles size={16} /> Create with AI
            </Link>
          </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
              placeholder="Search courses, employees, or reports…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="All">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
            <option value="Archived">Archived</option>
          </select>
          <button
            type="button"
            onClick={runSearch}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Search
          </button>
          <Link
            to={`${ROUTES.AGENCY_LMS_BUILDER}?mode=manual`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus size={15} /> Create manually
          </Link>
          <Link
            to={ROUTES.AGENCY_LMS_BUILDER}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
          >
            <Sparkles size={15} /> Create with AI
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading courses…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">
              {total} course{total === 1 ? '' : 's'}
            </p>
            {total > 0 ? (
              <p className="text-sm text-slate-500">
                Showing {from}–{to} of {total}
              </p>
            ) : null}
          </div>
      {courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center shadow-sm">
          <BookOpen className="mx-auto text-slate-300" size={36} />
          <h3 className="mt-3 text-base font-bold text-slate-900">No courses yet</h3>
          <p className="mt-1 text-sm text-slate-500">Create a course manually or generate one with AI, then review and publish.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              to={`${ROUTES.AGENCY_LMS_BUILDER}?mode=manual`}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus size={15} /> Create manually
            </Link>
            <Link
              to={ROUTES.AGENCY_LMS_BUILDER}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
            >
              <Sparkles size={15} /> Create with AI
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course, index) => (
            <article key={course.id} className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="relative h-36 overflow-hidden">
                <img
                  src={courseCoverOf(course, index)}
                  alt=""
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/55 to-transparent" />
                <div className="absolute top-3 right-3">
                  <StatusPill status={course.status} />
                </div>
                <div className="absolute right-3 bottom-3 left-3">
                  <p className="text-[11px] font-semibold text-white/80">{course.category}</p>
                  <h3 className="truncate text-base font-bold text-white">{course.title}</h3>
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="line-clamp-2 text-sm text-slate-600">{course.description || 'No description'}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-slate-500">
                  {formatCreatedDate(course.createdAt) ? (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={12} />
                      Created {formatCreatedDate(course.createdAt)}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1"><Clock3 size={12} />{course.durationLabel || `${course.durationMinutes || 0} min`}</span>
                  <span className="inline-flex items-center gap-1"><ListOrdered size={12} />{course.lessonCount || 0} lessons</span>
                  <span>{course.level}</span>
                  <span className={`font-bold ${course.pricing?.isPaid ? 'text-primary' : 'text-emerald-700'}`}>
                    {course.priceLabel || 'Free'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReviewsCourse(course)}
                    className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                  >
                    <Star size={12} className={course.rating?.count ? 'fill-amber-400 text-amber-400' : ''} />
                    {course.rating?.count
                      ? `${Number(course.rating.average || 0).toFixed(1)} (${course.rating.count}) · View reviews`
                      : 'View reviews'}
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to={ROUTES.AGENCY_LMS_COURSE_LESSONS.replace(':id', course.id)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Edit lessons
                  </Link>
                  <Link
                    to={ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS.replace(':id', course.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary/10 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/15"
                  >
                    <Users size={12} /> Enrollments
                  </Link>
                  <button
                    type="button"
                    onClick={() => setReviewsCourse(course)}
                    className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  >
                    Reviews
                  </button>
                  {course.status === 'Archived' ? (
                    <button
                      type="button"
                      disabled={busyId === String(course.id)}
                      onClick={() => setCourseStatus(course, 'Draft')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {busyId === String(course.id)
                        ? <Loader2 size={12} className="animate-spin" />
                        : <ArchiveRestore size={12} />}
                      Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === String(course.id)}
                      onClick={() => setCourseStatus(course, 'Archived')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {busyId === String(course.id)
                        ? <Loader2 size={12} className="animate-spin" />
                        : <Archive size={12} />}
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === String(course.id)}
                    onClick={() => deleteCourse(course)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {busyId === String(course.id)
                      ? <Loader2 size={12} className="animate-spin" />
                      : <Trash2 size={12} />}
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
          </div>
          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-sm text-slate-500">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                {pages.map((item, idx) => (
                  item === '…' ? (
                    <span key={`ellipsis-${idx}`} className="px-1 text-sm text-slate-400">…</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      className={`min-w-8 rounded-lg px-2 py-1 text-sm font-medium ${
                        item === page ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {item}
                    </button>
                  )
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
        </div>
      )}
      <CourseReviewsDrawer
        open={Boolean(reviewsCourse)}
        course={reviewsCourse}
        reviewsUrl={reviewsCourse ? API_ROUTES.AGENCY.LMS.REVIEWS(reviewsCourse.id) : ''}
        removeUrl={reviewsCourse
          ? (enrollmentId) => API_ROUTES.AGENCY.LMS.REVIEW(reviewsCourse.id, enrollmentId)
          : null}
        onClose={() => setReviewsCourse(null)}
        onChanged={() => load(page)}
      />
    </div>
  );
}
