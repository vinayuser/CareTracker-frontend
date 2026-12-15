import { useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { CheckCircle2, ChevronDown } from 'lucide-react';

/**
 * Scrollable reading box. Fires onComplete once the caregiver reaches the bottom.
 * Uses a bottom sentinel (IntersectionObserver) so mobile/touch scrolling is reliable.
 */
export default function LmsReadingContent({
  html = '',
  completed = false,
  onComplete,
  className = '',
  resetKey = '',
}) {
  const scrollerRef = useRef(null);
  const endRef = useRef(null);
  const [reachedEnd, setReachedEnd] = useState(Boolean(completed));
  const completedRef = useRef(Boolean(completed));
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    completedRef.current = Boolean(completed);
    if (completed) setReachedEnd(true);
  }, [completed]);

  const markComplete = () => {
    setReachedEnd(true);
    if (!completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current?.();
    }
  };

  useEffect(() => {
    if (!completed) {
      setReachedEnd(false);
      completedRef.current = false;
    } else {
      setReachedEnd(true);
      completedRef.current = true;
    }

    const node = scrollerRef.current;
    const endNode = endRef.current;
    if (!node) return undefined;
    node.scrollTop = 0;

    let ready = false;

    const checkScrollFallback = () => {
      if (!ready && !completed) return;
      const remaining = node.scrollHeight - node.scrollTop - node.clientHeight;
      const fitsWithoutScroll = node.scrollHeight <= node.clientHeight + 8;
      const atBottom = fitsWithoutScroll || remaining <= 32;
      if (atBottom) markComplete();
    };

    const readyTimer = window.setTimeout(() => {
      node.scrollTop = 0;
      ready = true;
      checkScrollFallback();
    }, 80);

    let observer;
    if (typeof IntersectionObserver !== 'undefined' && endNode) {
      observer = new IntersectionObserver(
        (entries) => {
          if (!ready && !completed) return;
          if (entries.some((entry) => entry.isIntersecting)) {
            markComplete();
          }
        },
        {
          root: node,
          rootMargin: '0px 0px 48px 0px',
          threshold: 0.01,
        },
      );
      observer.observe(endNode);
    }

    node.addEventListener('scroll', checkScrollFallback, { passive: true });
    window.addEventListener('resize', checkScrollFallback);

    return () => {
      window.clearTimeout(readyTimer);
      observer?.disconnect();
      node.removeEventListener('scroll', checkScrollFallback);
      window.removeEventListener('resize', checkScrollFallback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, completed, resetKey]);

  const safeHtml = DOMPurify.sanitize(html || '<p>No reading content yet.</p>', {
    USE_PROFILES: { html: true },
  });

  const done = reachedEnd || completed;

  return (
    <div className={`min-w-0 w-full ${className}`}>
      <div
        ref={scrollerRef}
        className="max-h-[min(60vh,480px)] min-h-[220px] w-full min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 [-webkit-overflow-scrolling:touch] sm:max-h-[420px] sm:px-4"
      >
        <div
          className="prose prose-sm max-w-none break-words text-slate-700 [overflow-wrap:anywhere] [&_a]:break-all [&_a]:text-primary [&_h1]:text-base [&_h2]:text-base [&_h3]:text-sm [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-4 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-4"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
        {/* Sentinel used by IntersectionObserver to detect bottom on mobile */}
        <div ref={endRef} className="h-3 w-full" aria-hidden />
      </div>

      <div className="mt-2 space-y-2">
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${
          done ? 'text-emerald-700' : 'text-amber-700'
        }`}
        >
          {done ? (
            <>
              <CheckCircle2 size={13} />
              Reading complete — next step is unlocked
            </>
          ) : (
            <>
              <ChevronDown size={13} className="shrink-0 animate-bounce" />
              Scroll inside the box to the bottom to unlock the next step
            </>
          )}
        </p>

        {!done ? (
          <button
            type="button"
            onClick={markComplete}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 sm:w-auto"
          >
            Mark reading complete
          </button>
        ) : null}
      </div>
    </div>
  );
}
