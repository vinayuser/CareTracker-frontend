const PREFIX = 'caretraqer:lms-video-progress:';
const WATCHED_PREFIX = 'caretraqer:lms-video-watched:';

export function videoProgressKey(courseId, lessonId) {
  return `${PREFIX}${String(courseId || '')}:${String(lessonId || '')}`;
}

export function videoWatchedKey(courseId, lessonId) {
  return `${WATCHED_PREFIX}${String(courseId || '')}:${String(lessonId || '')}`;
}

/** Mark lesson video as fully watched (or ≥90%). */
export function markVideoWatched(courseId, lessonId) {
  try {
    if (!courseId || !lessonId) return;
    localStorage.setItem(videoWatchedKey(courseId, lessonId), '1');
  } catch {
    // ignore
  }
}

export function isVideoWatched(courseId, lessonId) {
  try {
    if (!courseId || !lessonId) return false;
    return localStorage.getItem(videoWatchedKey(courseId, lessonId)) === '1';
  } catch {
    return false;
  }
}

export function clearVideoWatched(courseId, lessonId) {
  try {
    localStorage.removeItem(videoWatchedKey(courseId, lessonId));
  } catch {
    // ignore
  }
}

export function getSavedVideoProgress(courseId, lessonId) {
  try {
    const raw = localStorage.getItem(videoProgressKey(courseId, lessonId));
    const seconds = Number(raw);
    if (!Number.isFinite(seconds) || seconds < 5) return 0;
    return Math.floor(seconds);
  } catch {
    return 0;
  }
}

export function saveVideoProgress(courseId, lessonId, seconds) {
  try {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    if (value < 5) {
      localStorage.removeItem(videoProgressKey(courseId, lessonId));
      return;
    }
    localStorage.setItem(videoProgressKey(courseId, lessonId), String(value));
  } catch {
    // ignore quota / private mode
  }
}

export function clearVideoProgress(courseId, lessonId) {
  try {
    localStorage.removeItem(videoProgressKey(courseId, lessonId));
  } catch {
    // ignore
  }
}

export function formatVideoTime(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
