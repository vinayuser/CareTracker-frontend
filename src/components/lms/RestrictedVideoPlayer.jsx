import { useEffect, useRef, useState } from 'react';
import { Loader2, Maximize, Minimize, Pause, Play, RotateCcw, Volume1, Volume2, VolumeX } from 'lucide-react';

const VOLUME_STORAGE_KEY = 'caretraqer:lms-video-volume';

function readStoredVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return { volume: 80, muted: false };
    const parsed = JSON.parse(raw);
    return {
      volume: Math.max(0, Math.min(100, Number(parsed.volume) || 80)),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { volume: 80, muted: false };
  }
}

function storeVolume(volume, muted) {
  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, JSON.stringify({ volume, muted }));
  } catch {
    // ignore
  }
}

/** YouTube-style replay-10 icon */
function Replay10Icon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 12a9.5 9.5 0 1 0 2.8-6.7" />
      <path d="M2.5 5.5v4.2h4.2" />
      <text
        x="12"
        y="15.2"
        textAnchor="middle"
        fill="currentColor"
        stroke="none"
        fontSize="7.5"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        10
      </text>
    </svg>
  );
}
import {
  getYouTubeVideoId,
  toVideoEmbedUrl,
} from '../../utils/videoEmbed';
import {
  clearVideoProgress,
  clearVideoWatched,
  formatVideoTime,
  getSavedVideoProgress,
  markVideoWatched,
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
 * Progress is synced to the server via onProgressSync; localStorage is a cache only.
 */
export default function RestrictedVideoPlayer({
  url,
  title = 'Lesson video',
  courseId = '',
  lessonId = '',
  serverProgress = null,
  onDuration,
  onWatched,
  onProgressSync,
}) {
  const wrapRef = useRef(null);
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const resumeAppliedRef = useRef(false);
  const watchedFiredRef = useRef(false);
  const maxWatchedRef = useRef(0);
  const barRef = useRef(null);
  const lastSyncRef = useRef(0);
  const onDurationRef = useRef(onDuration);
  const onWatchedRef = useRef(onWatched);
  const onProgressSyncRef = useRef(onProgressSync);
  onDurationRef.current = onDuration;
  onWatchedRef.current = onWatched;
  onProgressSyncRef.current = onProgressSync;
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState('');
  const [resumeAt, setResumeAt] = useState(0);
  const [showResumeHint, setShowResumeHint] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [maxWatched, setMaxWatched] = useState(0);
  const [volume, setVolume] = useState(() => readStoredVolume().volume);
  const [muted, setMuted] = useState(() => readStoredVolume().muted);
  const volumeBeforeMuteRef = useRef(readStoredVolume().volume || 80);

  const videoId = getYouTubeVideoId(url);
  const embedUrl = toVideoEmbedUrl(url);
  const canPersist = Boolean(courseId && lessonId);
  const progressPct = duration > 0
    ? Math.max(0, Math.min(100, (currentTime / duration) * 100))
    : 0;
  const watchedPct = duration > 0
    ? Math.max(0, Math.min(100, (maxWatched / duration) * 100))
    : 0;

  const bumpMaxWatched = (seconds) => {
    const next = Math.max(maxWatchedRef.current, Number(seconds) || 0);
    if (next > maxWatchedRef.current + 0.05) {
      maxWatchedRef.current = next;
      setMaxWatched(next);
    }
  };

  const isFullyWatched = (position, total, maxSeconds = maxWatchedRef.current) => {
    if (!(total >= 15)) return false;
    const furthest = Math.max(Number(position) || 0, Number(maxSeconds) || 0);
    return furthest / total >= 0.95 || furthest >= total - 2;
  };

  const emitProgressSync = (overrides = {}, { force = false } = {}) => {
    if (!canPersist || !onProgressSyncRef.current) return;
    const now = Date.now();
    if (!force && now - lastSyncRef.current < 4000) return;
    lastSyncRef.current = now;
    const player = playerRef.current;
    let position = Number(overrides.positionSeconds);
    if (!Number.isFinite(position)) {
      try {
        position = Number(player?.getCurrentTime?.()) || currentTime || 0;
      } catch {
        position = currentTime || 0;
      }
    }
    let total = Number(overrides.durationSeconds);
    if (!Number.isFinite(total) || total <= 0) {
      try {
        total = Number(player?.getDuration?.()) || duration || 0;
      } catch {
        total = duration || 0;
      }
    }
    // Ignore bogus tiny durations from YouTube before metadata is ready.
    if (total > 0 && total < 5) total = duration || 0;

    const maxSeconds = Math.max(
      maxWatchedRef.current,
      Number(overrides.maxWatchedSeconds) || 0,
      position,
    );
    const watched = isFullyWatched(position, total, maxSeconds);

    if (canPersist) {
      saveVideoProgress(courseId, lessonId, position);
      if (watched) markVideoWatched(courseId, lessonId);
      else clearVideoWatched(courseId, lessonId);
    }
    onProgressSyncRef.current({
      positionSeconds: position,
      maxWatchedSeconds: maxSeconds,
      durationSeconds: total,
      watched,
    });
  };

  /** Seek only inside already-played range (never past furthest watched). */
  const seekWithinWatched = (seconds) => {
    const player = playerRef.current;
    if (!player || !ready) return;
    const total = duration || Number(player.getDuration?.()) || 0;
    const ceiling = Math.min(
      maxWatchedRef.current,
      total > 0 ? total : maxWatchedRef.current,
    );
    const target = Math.max(0, Math.min(Number(seconds) || 0, ceiling));
    try {
      player.seekTo(target, true);
      setCurrentTime(target);
      setShowResumeHint(false);
      if (canPersist) saveVideoProgress(courseId, lessonId, target);
      emitProgressSync({ positionSeconds: target }, { force: true });
    } catch {
      // ignore
    }
  };

  const syncTimeFromPlayer = () => {
    const player = playerRef.current;
    if (!player?.getCurrentTime) return;
    try {
      let current = Number(player.getCurrentTime()) || 0;
      const total = Number(player.getDuration?.()) || 0;
      // Block forward skips — snap back if they jump ahead of furthest watched.
      if (current > maxWatchedRef.current + 1.25) {
        player.seekTo(maxWatchedRef.current, true);
        current = maxWatchedRef.current;
      } else {
        bumpMaxWatched(current);
      }
      setCurrentTime(current);
      if (total > 0) {
        setDuration(total);
        onDurationRef.current?.(total);
      }
      // Unlock only when nearly finished (valid duration required).
      if (isFullyWatched(current, total)) {
        notifyWatched();
      }
    } catch {
      // ignore
    }
  };

  const notifyWatched = () => {
    const player = playerRef.current;
    let total = duration;
    let position = currentTime;
    try {
      total = Number(player?.getDuration?.()) || total || 0;
      position = Number(player?.getCurrentTime?.()) || position || 0;
    } catch {
      // ignore
    }
    if (!isFullyWatched(position, total)) return;
    if (watchedFiredRef.current) return;
    watchedFiredRef.current = true;
    if (canPersist) markVideoWatched(courseId, lessonId);
    emitProgressSync({
      watched: true,
      positionSeconds: position,
      maxWatchedSeconds: Math.max(maxWatchedRef.current, position),
      durationSeconds: total,
    }, { force: true });
    onWatchedRef.current?.();
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    resumeAppliedRef.current = false;
    watchedFiredRef.current = Boolean(serverProgress?.watched);
    setDuration(Math.max(0, Number(serverProgress?.durationSeconds) || 0));
    if (!canPersist) {
      maxWatchedRef.current = 0;
      setMaxWatched(0);
      setResumeAt(0);
      setCurrentTime(0);
      setShowResumeHint(false);
      return;
    }
    // Server is source of truth on load — do not inflate with stale local cache.
    const serverPos = Math.max(0, Number(serverProgress?.positionSeconds) || 0);
    const serverMax = Math.max(0, Number(serverProgress?.maxWatchedSeconds) || 0);
    const serverDuration = Math.max(0, Number(serverProgress?.durationSeconds) || 0);
    const maxSeconds = serverDuration > 0
      ? Math.min(Math.max(serverMax, serverPos), serverDuration)
      : Math.max(serverMax, serverPos);
    const resume = serverDuration > 0
      ? Math.min(serverPos || maxSeconds, maxSeconds, serverDuration)
      : Math.min(serverPos || maxSeconds, maxSeconds || serverPos);
    maxWatchedRef.current = maxSeconds;
    setMaxWatched(maxSeconds);
    setResumeAt(resume);
    setCurrentTime(resume);
    setShowResumeHint(resume >= 5 && !serverProgress?.watched);
    if (serverProgress?.watched) markVideoWatched(courseId, lessonId);
    else if (canPersist) {
      // Keep a light local resume cache aligned to server, not ahead of it.
      if (resume >= 5) saveVideoProgress(courseId, lessonId, resume);
      else clearVideoProgress(courseId, lessonId);
      clearVideoWatched(courseId, lessonId);
    }
  }, [canPersist, courseId, lessonId, videoId, serverProgress]);

  // Keep the time bar updating while the video plays.
  useEffect(() => {
    if (!ready || !videoId) return undefined;
    syncTimeFromPlayer();
    const intervalMs = playing ? 250 : 1000;
    const timer = window.setInterval(syncTimeFromPlayer, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, playing, videoId]);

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
        const total = Number(playerRef.current.getDuration?.()) || 0;
        bumpMaxWatched(current);
        setCurrentTime(current);
        if (total > 0) setDuration(total);
        if (isFullyWatched(current, total)) {
          notifyWatched();
        }
        saveVideoProgress(courseId, lessonId, current);
        emitProgressSync({
          positionSeconds: current,
          maxWatchedSeconds: maxWatchedRef.current,
          durationSeconds: total,
          watched: isFullyWatched(current, total),
        });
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

        const serverPos = Math.max(0, Number(serverProgress?.positionSeconds) || 0);
        const serverMax = Math.max(0, Number(serverProgress?.maxWatchedSeconds) || 0);
        const serverDuration = Math.max(0, Number(serverProgress?.durationSeconds) || 0);
        const savedSeconds = serverDuration > 0
          ? Math.min(serverPos || serverMax, serverMax || serverPos, serverDuration)
          : Math.min(serverPos || serverMax, serverMax || serverPos);
        if (savedSeconds > 0) {
          maxWatchedRef.current = Math.max(maxWatchedRef.current, serverMax || savedSeconds);
        }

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
            start: savedSeconds >= 5 ? Math.floor(savedSeconds) : 0,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              setReady(true);
              try {
                const stored = readStoredVolume();
                event.target.setVolume?.(stored.volume);
                if (stored.muted || stored.volume === 0) event.target.mute?.();
                else event.target.unMute?.();
              } catch {
                // ignore
              }
              let attempts = 0;
              const reportDuration = () => {
                if (cancelled) return;
                try {
                  const durationSec = Number(event.target.getDuration?.()) || 0;
                  const currentSec = Number(event.target.getCurrentTime?.()) || 0;
                  if (durationSec > 0) {
                    setDuration(durationSec);
                    setCurrentTime(currentSec);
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
              if (savedSeconds >= 5 && !resumeAppliedRef.current) {
                try {
                  event.target.seekTo(savedSeconds, true);
                  event.target.pauseVideo?.();
                  resumeAppliedRef.current = true;
                  setShowResumeHint(!serverProgress?.watched);
                  setResumeAt(savedSeconds);
                  setCurrentTime(savedSeconds);
                  bumpMaxWatched(Math.max(savedSeconds, serverMax));
                } catch {
                  // ignore
                }
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              setPlaying(event.data === 1);
              syncTimeFromPlayer();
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
                try {
                  const total = Number(playerRef.current?.getDuration?.()) || 0;
                  if (total > 0) {
                    setDuration(total);
                    setCurrentTime(total);
                  }
                } catch {
                  // ignore
                }
                notifyWatched();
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
    // Do not depend on live serverProgress values — that would remount the player on every sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const rewindTenSeconds = () => {
    const player = playerRef.current;
    if (!player || !ready || !player.getCurrentTime) return;
    try {
      const current = Number(player.getCurrentTime()) || 0;
      seekWithinWatched(current - 10);
    } catch {
      // ignore
    }
  };

  const seekFromBarEvent = (clientX) => {
    const bar = barRef.current;
    if (!bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekWithinWatched(ratio * duration);
  };

  const onBarPointerDown = (event) => {
    if (!ready || duration <= 0) return;
    event.preventDefault();
    event.stopPropagation();
    seekFromBarEvent(event.clientX);

    const onMove = (moveEvent) => {
      seekFromBarEvent(moveEvent.clientX);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startFromBeginning = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (canPersist) {
      clearVideoProgress(courseId, lessonId);
      clearVideoWatched(courseId, lessonId);
    }
    // Keep furthest-watched so they can still jump within already played parts.
    watchedFiredRef.current = false;
    setResumeAt(0);
    setCurrentTime(0);
    setShowResumeHint(false);
    try {
      player.seekTo(0, true);
      player.pauseVideo?.();
    } catch {
      // ignore
    }
  };

  const applyPlayerVolume = (nextVolume, nextMuted) => {
    const player = playerRef.current;
    if (!player || !ready) return;
    try {
      const level = Math.max(0, Math.min(100, Number(nextVolume) || 0));
      player.setVolume?.(level);
      if (nextMuted || level === 0) player.mute?.();
      else player.unMute?.();
    } catch {
      // ignore
    }
  };

  const toggleMute = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (muted || volume === 0) {
      const restore = volumeBeforeMuteRef.current || 80;
      setMuted(false);
      setVolume(restore);
      storeVolume(restore, false);
      applyPlayerVolume(restore, false);
      return;
    }
    volumeBeforeMuteRef.current = volume || 80;
    setMuted(true);
    storeVolume(volume, true);
    applyPlayerVolume(volume, true);
  };

  const onVolumeChange = (event) => {
    const next = Math.max(0, Math.min(100, Number(event.target.value) || 0));
    const nextMuted = next === 0;
    if (!nextMuted) volumeBeforeMuteRef.current = next;
    setVolume(next);
    setMuted(nextMuted);
    storeVolume(next, nextMuted);
    applyPlayerVolume(next, nextMuted);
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

  const shellClass = isFullscreen
    ? 'relative h-full w-full overflow-hidden bg-slate-900 select-none'
    : 'relative aspect-video w-full min-h-[220px] overflow-hidden rounded-xl bg-slate-900 select-none sm:min-h-[300px] lg:min-h-0';

  if (!embedUrl) {
    return (
      <div className="flex aspect-video min-h-[220px] items-center justify-center rounded-xl bg-slate-900 text-sm text-white/70 sm:min-h-[300px] lg:min-h-0">
        No video added for this lesson
      </div>
    );
  }

  if (!videoId) {
    return (
      <div ref={wrapRef} className={shellClass}>
        <iframe
          title={title}
          src={embedUrl}
          className="pointer-events-none absolute inset-0 h-full w-full"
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
      className={shellClass}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="absolute inset-0 overflow-hidden [&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:h-full [&_iframe]:w-full">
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

      <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-2.5 pt-8 pb-2.5 sm:px-3 sm:pb-3">
        <div className="mb-2">
          <div
            ref={barRef}
            className="relative h-2.5 cursor-pointer touch-none overflow-hidden rounded-full bg-white/20 sm:h-2"
            role="slider"
            tabIndex={ready ? 0 : -1}
            aria-label="Seek within watched portion"
            aria-valuemin={0}
            aria-valuemax={Math.round(maxWatched) || 0}
            aria-valuenow={Math.round(currentTime) || 0}
            title="Jump only within already watched time"
            onPointerDown={onBarPointerDown}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                seekWithinWatched(currentTime - 5);
              }
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                seekWithinWatched(currentTime + 5);
              }
            }}
          >
            {/* Already-watched range (can scrub here) */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-white/35"
              style={{ width: `${watchedPct}%` }}
            />
            {/* Current playhead progress */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-150 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold tabular-nums text-white/90">
            <span>{formatVideoTime(currentTime)}</span>
            <span>
              {duration > 0 ? formatVideoTime(duration) : '--:--'}
              {maxWatched > 0 && maxWatched < duration - 1 ? (
                <span className="ml-2 font-medium text-white/55">
                  watched to {formatVideoTime(maxWatched)}
                </span>
              ) : null}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={togglePlay}
              disabled={!ready}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50 sm:px-3.5"
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={rewindTenSeconds}
              disabled={!ready || currentTime <= 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-2 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50 sm:px-3"
              title="Back 10 seconds"
              aria-label="Back 10 seconds"
            >
              <Replay10Icon size={18} />
              <span className="hidden sm:inline">-10s</span>
            </button>
            <button
              type="button"
              onClick={startFromBeginning}
              disabled={!ready}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-2 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50 sm:px-3.5"
              title="Start from beginning"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Restart</span>
            </button>
            <div
              className="hidden items-center gap-1.5 rounded-lg bg-white/15 px-2 py-1.5 sm:flex"
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={toggleMute}
                disabled={!ready}
                className="inline-flex items-center justify-center rounded-md p-1 text-white hover:bg-white/15 disabled:opacity-50"
                title={muted || volume === 0 ? 'Unmute' : 'Mute'}
                aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0
                  ? <VolumeX size={16} />
                  : volume < 50
                    ? <Volume1 size={16} />
                    : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={muted ? 0 : volume}
                disabled={!ready}
                onChange={onVolumeChange}
                aria-label="Volume"
                className="h-1.5 w-20 cursor-pointer accent-primary disabled:opacity-50 sm:w-28"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-2 text-xs font-semibold text-white hover:bg-white/25 sm:px-3.5"
          >
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit full screen' : 'Full screen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
