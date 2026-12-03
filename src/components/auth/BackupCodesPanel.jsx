import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { toast } from 'react-toastify';

export default function BackupCodesPanel({ codes = [], onDone }) {
  const [copied, setCopied] = useState(false);
  const list = Array.isArray(codes) ? codes.filter(Boolean) : [];

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(list.join('\n'));
      setCopied(true);
      toast.success('Backup codes copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy codes');
    }
  };

  const download = () => {
    const blob = new Blob(
      [
        'Caretraqer two-factor backup codes\n',
        'Each code can be used once if you lose your authenticator.\n\n',
        `${list.join('\n')}\n`,
      ],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caretraqer-2fa-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!list.length) return null;

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <div>
        <h3 className="text-sm font-semibold text-amber-950">Save your backup codes</h3>
        <p className="mt-1 text-xs text-amber-900/80">
          These one-time codes let you sign in if you lose your authenticator. Store them somewhere safe —
          they will not be shown again.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-2">
        {list.map((code) => (
          <code
            key={code}
            className="rounded-lg border border-amber-100 bg-white px-3 py-2 text-center text-sm font-semibold tracking-wide text-slate-800"
          >
            {code}
          </code>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copyAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy codes'}
        </button>
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
        >
          <Download size={14} />
          Download
        </button>
        {onDone ? (
          <button
            type="button"
            onClick={onDone}
            className="ml-auto inline-flex items-center rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            I saved my codes
          </button>
        ) : null}
      </div>
    </div>
  );
}
