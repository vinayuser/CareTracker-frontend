import { useMemo } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

const TOOLBAR = [
  ['bold', 'italic', 'underline'],
  [{ list: 'ordered' }, { list: 'bullet' }],
  ['link', 'image', 'video'],
  ['code-block'],
  ['clean'],
];

/**
 * Compact rich-text editor for LMS lesson fields (description / content).
 */
export default function LmsRichTextEditor({
  value,
  onChange,
  placeholder = 'Write lesson description…',
  minHeight = 96,
  className = '',
}) {
  const modules = useMemo(() => ({
    toolbar: TOOLBAR,
    clipboard: { matchVisual: false },
  }), []);

  return (
    <div className={`lms-rich-editor overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 ${className}`}>
      <ReactQuill
        theme="snow"
        value={value || ''}
        onChange={(html) => onChange?.(html === '<p><br></p>' ? '' : html)}
        modules={modules}
        placeholder={placeholder}
      />
      <style>{`
        .lms-rich-editor .ql-toolbar.ql-snow {
          border: 0;
          border-bottom: 1px solid #f1f5f9;
          background: #f8fafc;
          padding: 6px 8px;
        }
        .lms-rich-editor .ql-container.ql-snow {
          border: 0;
          font-size: 14px;
        }
        .lms-rich-editor .ql-editor {
          min-height: ${minHeight}px;
          line-height: 1.55;
          color: #0f172a;
          padding: 10px 14px;
        }
        .lms-rich-editor .ql-editor.ql-blank::before {
          color: #94a3b8;
          font-style: normal;
        }
        .lms-rich-editor .ql-snow .ql-stroke {
          stroke: #64748b;
        }
        .lms-rich-editor .ql-snow .ql-fill {
          fill: #64748b;
        }
        .lms-rich-editor .ql-snow.ql-toolbar button:hover .ql-stroke,
        .lms-rich-editor .ql-snow.ql-toolbar button.ql-active .ql-stroke {
          stroke: #2563eb;
        }
        .lms-rich-editor .ql-snow.ql-toolbar button:hover .ql-fill,
        .lms-rich-editor .ql-snow.ql-toolbar button.ql-active .ql-fill {
          fill: #2563eb;
        }
      `}</style>
    </div>
  );
}

/** Strip tags for one-line previews. */
export function htmlToPlainText(html = '') {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Plain-text length of HTML for counters / previews. */
export function htmlPlainLength(html = '') {
  return htmlToPlainText(html).length;
}

/** Word count of HTML plain text (for reading-lesson minimums). */
export function htmlWordCount(html = '') {
  const plain = htmlToPlainText(html);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}
