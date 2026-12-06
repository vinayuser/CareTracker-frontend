const PREFIX = 'caretraqer:lms-video-progress:';

export function videoProgressKey(courseId, lessonId) {
  return `${PREFIX}${String(courseId || '')}:${String(lessonId || '')}`;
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
