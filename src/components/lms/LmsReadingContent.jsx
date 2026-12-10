import { useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { CheckCircle2 } from 'lucide-react';

/**
 * Scrollable reading box. Fires onComplete once the caregiver reaches the bottom.
 */
export default function LmsReadingContent({
  html = '',
  completed = false,
  onComplete,
  className = '',
  resetKey = '',
}) {
  const scrollerRef = useRef(null);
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

  useEffect(() => {
    // Always start each lesson at the top of the reading box.
    if (!completed) {
      setReachedEnd(false);
      completedRef.current = false;
    } else {
      setReachedEnd(true);
      completedRef.current = true;
    }

    const node = scrollerRef.current;
    if (!node) return undefined;
    node.scrollTop = 0;

    let ready = false;
    const check = () => {
      // Ignore leftover bottom position until we've reset and painted new content.
      if (!ready && !completed) return;
      const remaining = node.scrollHeight - node.scrollTop - node.clientHeight;
      // Short content that fits without scrolling counts as read.
      const atBottom = remaining <= 24 || node.scrollHeight <= node.clientHeight + 4;
      if (!atBottom) return;
      setReachedEnd(true);
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
    };

    const readyTimer = window.setTimeout(() => {
      // Re-assert top after content paints.
      node.scrollTop = 0;
      ready = true;
      check();
    }, 50);

    node.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.clearTimeout(readyTimer);
      node.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [html, completed, resetKey]);

  const safeHtml = DOMPurify.sanitize(html || '<p>No reading content yet.</p>', {
    USE_PROFILES: { html: true },
  });

  return (
    <div className={className}>
      <div
        ref={scrollerRef}
        className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
      >
        <div
          className="prose prose-sm max-w-none text-slate-700 [&_a]:text-primary [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${
        reachedEnd || completed ? 'text-emerald-700' : 'text-amber-700'
      }`}
      >
        {reachedEnd || completed ? (
          <>
            <CheckCircle2 size={13} />
            Reading complete — next step is unlocked
          </>
        ) : (
          'Scroll to the bottom to unlock the next lesson or quiz'
        )}
      </p>
    </div>
  );
}
