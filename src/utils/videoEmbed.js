/**
 * Extract a YouTube video id from common URL shapes.
 */
export function getYouTubeVideoId(raw = '') {
  const value = String(raw || '').trim();
  if (!value) return '';

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      return url.pathname.replace(/^\//, '').split('/')[0] || '';
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const shortMatch = url.pathname.match(/^\/shorts\/([^/?#]+)/);
      if (shortMatch?.[1]) return shortMatch[1];
      const embedMatch = url.pathname.match(/^\/embed\/([^/?#]+)/);
      if (embedMatch?.[1]) return embedMatch[1];
      return url.searchParams.get('v') || '';
    }
  } catch {
    // bare id
    if (/^[\w-]{6,}$/.test(value)) return value;
  }

  return '';
}

export function isYouTubeUrl(raw = '') {
  return Boolean(getYouTubeVideoId(raw)) || String(raw || '').toLowerCase().includes('youtube');
}

/**
 * Restricted YouTube embed URL:
 * no native controls / keyboard / related / annotations.
 * Play/pause + fullscreen are handled by our player UI.
 */
export function toRestrictedYouTubeEmbedUrl(raw = '') {
  const id = getYouTubeVideoId(raw);
  if (!id) return '';

  const params = new URLSearchParams({
    controls: '0',
    disablekb: '1',
    fs: '0',
    modestbranding: '1',
    rel: '0',
    iv_load_policy: '3',
    cc_load_policy: '0',
    playsinline: '1',
    enablejsapi: '1',
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  });

  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

/**
 * Convert common YouTube / Vimeo share links into iframe-ready embed URLs.
 */
export function toVideoEmbedUrl(raw = '') {
  const value = String(raw || '').trim();
  if (!value) return '';

  const yt = toRestrictedYouTubeEmbedUrl(value);
  if (yt) return yt;

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'vimeo.com') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}?controls=0&title=0&byline=0&portrait=0`;
      }
    }
    if (host === 'player.vimeo.com') return value;
  } catch {
    return value;
  }

  return value;
}
