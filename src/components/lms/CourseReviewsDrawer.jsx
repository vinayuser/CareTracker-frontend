import { useEffect, useState } from 'react';
import { Loader2, Star, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import Drawer from '../ui/Drawer';

function formatReviewDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function Stars({ value }) {
  const stars = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${stars} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={13}
          className={n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
        />
      ))}
    </span>
  );
}

export default function CourseReviewsDrawer({
  open,
  course,
  reviewsUrl,
  removeUrl,
  onClose,
  onChanged,
}) {
  const [loading, setLoading] = useState(false);
  const [removingId, setRemovingId] = useState('');
  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);

  const load = async () => {
    if (!reviewsUrl) return;
    setLoading(true);
    try {
      const response = await axiosInstance.get(reviewsUrl);
      const data = response.data?.data || {};
      setSummary(data.course || null);
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reviews');
      setSummary(null);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    load();
    return undefined;
    // Reload whenever the drawer opens for a course.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reviewsUrl]);

  const removeReview = async (review) => {
    if (!removeUrl || !review?.enrollmentId) return;
    const ok = window.confirm(
      `Remove the review from ${review.caregiverName || 'this caregiver'}? The course rating will be recalculated, and the caregiver can submit a new review.`,
    );
    if (!ok) return;
    setRemovingId(String(review.enrollmentId));
    try {
      const response = await axiosInstance.delete(removeUrl(review.enrollmentId));
      const data = response.data?.data || {};
      setSummary(data.course || null);
      setItems(Array.isArray(data.items) ? data.items : []);
      toast.success('Review removed');
      onChanged?.(data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove review');
    } finally {
      setRemovingId('');
    }
  };

  const rating = summary?.rating || course?.rating || {};
  const count = Number(rating.count) || items.length;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={course?.title ? `Reviews · ${course.title}` : 'Course reviews'}
      width="lg"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3">
          <p className="text-sm font-semibold text-slate-900">
            {count
              ? `${Number(rating.average || 0).toFixed(1)} / 5 · ${count} review${count === 1 ? '' : 's'}`
              : 'No reviews yet'}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Ratings and comments submitted after caregivers complete the course.
          </p>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 size={14} className="animate-spin" /> Loading reviews…
          </p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            No caregiver reviews for this course yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((review) => (
              <li key={review.id} className="rounded-xl border border-slate-200 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {review.caregiverName || 'Caregiver'}
                    </p>
                    {review.caregiverEmail ? (
                      <p className="truncate text-[11px] text-slate-400">{review.caregiverEmail}</p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <Stars value={review.stars} />
                    <p className="mt-1 text-[11px] text-slate-400">{formatReviewDate(review.ratedAt)}</p>
                  </div>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {review.comment || 'No comment submitted.'}
                </p>
                {removeUrl ? (
                  <button
                    type="button"
                    disabled={removingId === String(review.enrollmentId)}
                    onClick={() => removeReview(review)}
                    className="mt-3 inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {removingId === String(review.enrollmentId)
                      ? <Loader2 size={12} className="animate-spin" />
                      : <Trash2 size={12} />}
                    Remove review
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
