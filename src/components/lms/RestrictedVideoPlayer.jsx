import { useEffect, useRef, useState } from 'react';
import { Loader2, Maximize, Minimize, Pause, Play, RotateCcw } from 'lucide-react';
import {
  getYouTubeVideoId,
  toVideoEmbedUrl,
} from '../../utils/videoEmbed';
import {
  clearVideoProgress,
  formatVideoTime,
  getSavedVideoProgress,
  saveVideoProgress,
} from '../../utils/lmsVideoProgress';

let youtubeApiPromise = null;

function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === 'function') previous();
      resolve(window.YT);
    };
    if (!document.getElementById('youtube-iframe-api')) {
      const tag = document.createElement('script');
      tag.id = 'youtube-iframe-api';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    } else if (window.YT?.Player) {
      resolve(window.YT);
    }
  });

  return youtubeApiPromise;
}

/**
 * Lesson video player: play / pause + fullscreen only.
 * Resumes from last position when courseId/lessonId are provided.
 */
export default function RestrictedVideoPlayer({
  url,
  title = 'Lesson video',
  courseId = '',
  lessonId = '',
  onDuration,
}) {
  const wrapRef = useRef(null);
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const resumeAppliedRef = useRef(false);
  const onDurationRef = useRef(onDuration);
  onDurationRef.current = onDuration;
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState('');
  const [resumeAt, setResumeAt] = useState(0);
  const [showResumeHint, setShowResumeHint] = useState(false);

  const videoId = getYouTubeVideoId(url);
  const embedUrl = toVideoEmbedUrl(url);
  const canPersist = Boolean(courseId && lessonId);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    resumeAppliedRef.current = false;
    if (!canPersist) {
      setResumeAt(0);
      setShowResumeHint(false);
      return;
    }
    const saved = getSavedVideoProgress(courseId, lessonId);
    setResumeAt(saved);
    setShowResumeHint(saved >= 5);
  }, [canPersist, courseId, lessonId, videoId]);

  useEffect(() => {
    let cancelled = false;
    let player = null;
    let saveTimer = null;
    setReady(false);
    setPlaying(false);
    setError('');

    if (!videoId) {
      setReady(Boolean(embedUrl));
      return undefined;
    }

    const persistNow = () => {
      if (!canPersist || !playerRef.current?.getCurrentTime) return;
      try {
        const current = Number(playerRef.current.getCurrentTime()) || 0;
        const duration = Number(playerRef.current.getDuration?.()) || 0;
        // Near the end, clear so next open starts fresh.
        if (duration > 0 && current >= duration - 3) {
          clearVideoProgress(courseId, lessonId);
          return;
        }
        saveVideoProgress(courseId, lessonId, current);
      } catch {
        // ignore
      }
    };

    (async () => {
      try {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (cancelled || !hostRef.current) return;

        const YT = await loadYouTubeApi();
        if (cancelled || !hostRef.current) return;

        const savedSeconds = canPersist ? getSavedVideoProgress(courseId, lessonId) : 0;

        player = new YT.Player(hostRef.current, {
          videoId,
          width: '100%',
          height: '100%',
          host: 'https://www.youtube.com',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            cc_load_policy: 0,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            start: savedSeconds >= 5 ? savedSeconds : 0,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              setReady(true);
              if (typeof onDurationRef.current === 'function') {
                let attempts = 0;
                const reportDuration = () => {
                  if (cancelled) return;
                  try {
                    const durationSec = Number(event.target.getDuration?.()) || 0;
                    if (durationSec > 0) {
                      onDurationRef.current?.(durationSec);
                      return;
                    }
                  } catch {
                    // ignore
                  }
                  attempts += 1;
                  if (attempts < 10) window.setTimeout(reportDuration, 400);
                };
                reportDuration();
              }
              if (savedSeconds >= 5 && !resumeAppliedRef.current) {
                try {
                  event.target.seekTo(savedSeconds, true);
                  event.target.pauseVideo?.();
                  resumeAppliedRef.current = true;
                  setShowResumeHint(true);
                  setResumeAt(savedSeconds);
                } catch {
                  // ignore
                }
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              setPlaying(event.data === 1);
              // playing
              if (event.data === 1) {
                setShowResumeHint(false);
              }
              // paused or ended → save
              if (event.data === 2 || event.data === 0) {
                persistNow();
              }
              if (event.data === 0) {
                clearVideoProgress(courseId, lessonId);
                setResumeAt(0);
              }
            },
            onError: () => {
              if (!cancelled) setError('Unable to play this video');
            },
          },
        });
        playerRef.current = player;

        if (canPersist) {
          saveTimer = window.setInterval(persistNow, 5000);
        }
      } catch {
        if (!cancelled) setError('Unable to load video player');
      }
    })();

    const onHide = () => {
      if (!canPersist || !playerRef.current?.getCurrentTime) return;
      try {
        saveVideoProgress(courseId, lessonId, playerRef.current.getCurrentTime());
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', onHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onHide);
      if (saveTimer) window.clearInterval(saveTimer);
      try {
        if (canPersist && player?.getCurrentTime) {
          saveVideoProgress(courseId, lessonId, player.getCurrentTime());
        }
      } catch {
        // ignore
      }
      try {
        player?.destroy?.();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [videoId, embedUrl, canPersist, courseId, lessonId]);

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    const state = player.getPlayerState?.();
    if (state === 1) {
      player.pauseVideo?.();
      if (canPersist) {
        try {
          saveVideoProgress(courseId, lessonId, player.getCurrentTime?.() || 0);
        } catch {
          // ignore
        }
      }
    } else {
      player.playVideo?.();
      setShowResumeHint(false);
    }
  };

  const startFromBeginning = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (canPersist) clearVideoProgress(courseId, lessonId);
    setResumeAt(0);
    setShowResumeHint(false);
    try {
      player.seekTo(0, true);
      player.pauseVideo?.();
    } catch {
      // ignore
    }
  };

  const toggleFullscreen = async () => {
    const node = wrapRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
    } catch {
      // ignore
    }
  };

  if (!embedUrl) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-sm text-white/70">
        No video added for this lesson
      </div>
    );
  }

  if (!videoId) {
    return (
      <div ref={wrapRef} className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
        <iframe
          title={title}
          src={embedUrl}
          className="pointer-events-none h-full w-full"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
        />
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-2 bg-gradient-to-t from-black/80 to-transparent px-3 py-3">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            Full screen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="relative aspect-video overflow-hidden rounded-xl bg-slate-900 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div ref={hostRef} className="h-full w-full" />
      </div>

      <div className="pointer-events-auto absolute inset-x-0 top-0 z-10 h-16" />
      <div className="pointer-events-auto absolute inset-y-0 right-0 z-10 w-14" />
      <div className="absolute inset-0 z-10 cursor-pointer" onClick={togglePlay} aria-hidden />

      {!ready && !error ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/70">
          <Loader2 className="animate-spin text-white" size={22} />
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/80 px-4 text-center text-sm text-white">
          {error}
        </div>
      ) : null}

      {showResumeHint && resumeAt >= 5 && ready ? (
        <div className="absolute top-3 left-3 z-30 rounded-lg bg-black/70 px-3 py-2 text-xs text-white shadow">
          Resuming from {formatVideoTime(resumeAt)}
        </div>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!ready}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={startFromBeginning}
            disabled={!ready}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50"
            title="Start from beginning"
          >
            <RotateCcw size={14} /> Start from beginning
          </button>
        </div>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25"
        >
          {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          {isFullscreen ? 'Exit full screen' : 'Full screen'}
        </button>
      </div>
    </div>
  );
}
