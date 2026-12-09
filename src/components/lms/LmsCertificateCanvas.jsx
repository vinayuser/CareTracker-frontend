import { Printer } from 'lucide-react';
import { printLmsCertificate } from '../../utils/printLmsCertificate';

const THEMES = {
  classic: {
    frame: 'border-[3px]',
    inner: 'border border-dashed',
    titleClass: 'font-serif tracking-[0.12em] uppercase',
    nameClass: 'font-serif italic',
  },
  modern: {
    frame: 'border-2',
    inner: 'border-0',
    titleClass: 'font-sans tracking-[0.18em] uppercase',
    nameClass: 'font-sans font-bold',
  },
  elegant: {
    frame: 'border-[3px]',
    inner: 'border',
    titleClass: 'font-serif tracking-[0.2em] uppercase',
    nameClass: 'font-serif',
  },
  navy: {
    frame: 'border-[4px]',
    inner: 'border border-white/40',
    titleClass: 'font-sans tracking-[0.22em] uppercase text-white',
    nameClass: 'font-serif italic',
  },
};

const BACKGROUNDS = {
  parchment: 'linear-gradient(180deg, #fff8e8 0%, #ffffff 55%, #f7f1e3 100%)',
  white: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
  'soft-blue': 'linear-gradient(180deg, #eef6ff 0%, #ffffff 60%, #f0f7ff 100%)',
};

function formatDate(value) {
  if (!value) return new Date().toLocaleDateString();
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/**
 * Visual certificate used by agency designer, enrollment signing, and caregiver views.
 */
export default function LmsCertificateCanvas({
  template = {},
  courseTitle = '',
  recipientName = 'Jane Doe',
  recipientInitials = 'JD',
  employeeId = 'CG-00123',
  certificateCode = 'CTQ-XXXX',
  issuedAt = null,
  durationLabel = '',
  signatureOverride = '',
  signedByName = '',
  className = '',
  compact = false,
  printable = false,
}) {
  // Printable certificates always use the full on-screen layout.
  const useCompact = Boolean(compact) && !printable;
  const themeKey = THEMES[template.theme] ? template.theme : 'classic';
  const theme = THEMES[themeKey];
  const primary = template.primaryColor || '#0B6E4F';
  const accent = template.accentColor || '#C9A227';
  const bg = BACKGROUNDS[template.backgroundStyle] || BACKGROUNDS.parchment;
  const agencyName = template.agencyDisplayName || 'Caretraqer LMS';
  const title = template.title || 'Certificate of Completion';
  const bodyText = template.bodyText || 'has successfully completed the training requirements for';
  const description = template.description || '';
  const footerText = template.footerText || '';
  const watermarkOpacity = Math.min(1, Math.max(0, Number(template.watermarkOpacity) || 0.12));
  const logoSizePct = Math.min(200, Math.max(50, Number(template.logoSize) || 100));
  const watermarkSizePct = Math.min(200, Math.max(50, Number(template.watermarkSize) || 100));
  const logoHeightPx = Math.round((useCompact ? 40 : 56) * (logoSizePct / 100));
  const watermarkDimPct = Math.round(55 * (watermarkSizePct / 100));
  const signatureSrc = signatureOverride
    || template.signatureDataUrl
    || template.signatureImageUrl
    || '';
  const signerLabel = template.signerLabel || 'Authorized Signature';
  const signerName = signedByName || template.signerName || '';
  const isNavy = themeKey === 'navy';

  const handlePrint = () => {
    printLmsCertificate({
      template,
      courseTitle,
      recipientName,
      recipientInitials,
      employeeId,
      certificateCode,
      issuedAt,
      durationLabel,
      signatureOverride,
      signedByName,
    });
  };

  return (
    <div className="space-y-3">
      {printable ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer size={14} />
            Print certificate
          </button>
        </div>
      ) : null}

      <div
        data-lms-certificate="true"
        className={`relative mx-auto w-full max-w-3xl overflow-hidden rounded-xl text-center shadow-sm ${className}`}
        style={{
          background: isNavy ? `linear-gradient(145deg, ${primary} 0%, #0f172a 100%)` : bg,
          color: isNavy ? '#0f172a' : undefined,
        }}
      >
        <div
          className={`relative m-3 rounded-lg ${theme.frame} ${useCompact ? 'p-4' : 'p-6 sm:p-8'}`}
          style={{
            borderColor: accent,
            background: isNavy ? 'rgba(255,255,255,0.96)' : 'transparent',
          }}
        >
          <div
            className={`pointer-events-none absolute inset-2 rounded-md ${theme.inner}`}
            style={{ borderColor: `${accent}99` }}
          />

          {template.watermarkUrl ? (
            <img
              src={template.watermarkUrl}
              alt=""
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 object-contain"
              style={{
                opacity: watermarkOpacity,
                width: `${watermarkDimPct}%`,
                height: `${watermarkDimPct}%`,
              }}
            />
          ) : null}

          <div className="relative z-10">
            {template.logoUrl ? (
              <img
                src={template.logoUrl}
                alt="Agency logo"
                className={`mx-auto object-contain ${useCompact ? 'mb-2' : 'mb-3'}`}
                style={{ height: `${logoHeightPx}px`, maxWidth: '70%' }}
              />
            ) : (
              <p
                className={`font-bold tracking-[0.22em] uppercase ${useCompact ? 'text-[9px]' : 'text-[11px]'}`}
                style={{ color: accent }}
              >
                {agencyName}
              </p>
            )}

            {template.logoUrl && agencyName ? (
              <p
                className={`mt-1 font-semibold tracking-[0.18em] uppercase ${useCompact ? 'text-[9px]' : 'text-[10px]'}`}
                style={{ color: primary }}
              >
                {agencyName}
              </p>
            ) : null}

            <p
              className={`mt-3 font-bold ${theme.titleClass} ${useCompact ? 'text-sm' : 'text-lg sm:text-xl'}`}
              style={{ color: primary }}
            >
              {title}
            </p>

            {description ? (
              <p className={`mx-auto mt-2 max-w-md text-slate-500 ${useCompact ? 'text-[10px]' : 'text-xs'}`}>
                {description}
              </p>
            ) : null}

            {template.includeFullName !== false ? (
              <p
                className={`mt-5 ${theme.nameClass} ${useCompact ? 'text-xl' : 'text-2xl sm:text-3xl'} text-slate-900`}
              >
                {recipientName}
              </p>
            ) : null}

            <div className={`mt-1 space-y-0.5 text-slate-500 ${useCompact ? 'text-[10px]' : 'text-xs'}`}>
              {template.includeInitials !== false && recipientInitials ? (
                <p>Initials: {recipientInitials}</p>
              ) : null}
              {template.includeEmployeeId !== false && employeeId ? (
                <p>Employee ID: {employeeId}</p>
              ) : null}
            </div>

            <p className={`mx-auto mt-4 max-w-lg text-slate-600 ${useCompact ? 'text-[11px]' : 'text-sm'}`}>
              {bodyText}
            </p>

            {template.includeCourseTitle !== false ? (
              <p
                className={`mt-2 font-bold ${useCompact ? 'text-sm' : 'text-base sm:text-lg'}`}
                style={{ color: primary }}
              >
                {courseTitle || 'Course title'}
              </p>
            ) : null}

            {template.includeCompletionDate !== false ? (
              <p className={`mt-3 text-slate-400 ${useCompact ? 'text-[10px]' : 'text-xs'}`}>
                Completed: {formatDate(issuedAt)}
                {durationLabel ? ` · ${durationLabel}` : ''}
              </p>
            ) : durationLabel ? (
              <p className={`mt-3 text-slate-400 ${useCompact ? 'text-[10px]' : 'text-xs'}`}>{durationLabel}</p>
            ) : null}

            <div className={`mx-auto mt-5 flex max-w-sm flex-col items-center ${useCompact ? 'mt-4' : ''}`}>
              {signatureSrc ? (
                <img
                  src={signatureSrc}
                  alt="Signature"
                  className={`object-contain ${useCompact ? 'h-9' : 'h-12'}`}
                />
              ) : (
                <div
                  className={`w-28 rounded-full ${useCompact ? 'h-8' : 'h-10'}`}
                  style={{ background: `${accent}33` }}
                />
              )}
              <div className="mt-1 h-px w-36" style={{ background: accent }} />
              {signerName ? (
                <p className={`mt-1 font-semibold text-slate-700 ${useCompact ? 'text-[10px]' : 'text-xs'}`}>
                  {signerName}
                </p>
              ) : null}
              <p className={`font-semibold tracking-wide text-slate-400 uppercase ${useCompact ? 'text-[9px]' : 'text-[10px]'}`}>
                {signerLabel}
              </p>
            </div>

            {template.includeCertificateCode !== false && certificateCode ? (
              <p
                className={`mt-4 inline-flex items-center rounded-full px-2.5 py-0.5 font-bold ${useCompact ? 'text-[10px]' : 'text-[11px]'}`}
                style={{ background: `${primary}14`, color: primary }}
              >
                {certificateCode}
              </p>
            ) : null}

            {footerText ? (
              <p className={`mt-3 text-slate-400 ${useCompact ? 'text-[9px]' : 'text-[11px]'}`}>{footerText}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export const CERTIFICATE_THEMES = [
  { key: 'classic', label: 'Classic' },
  { key: 'modern', label: 'Modern' },
  { key: 'elegant', label: 'Elegant' },
  { key: 'navy', label: 'Navy frame' },
];

export const CERTIFICATE_BACKGROUNDS = [
  { key: 'parchment', label: 'Parchment' },
  { key: 'white', label: 'Clean white' },
  { key: 'soft-blue', label: 'Soft blue' },
];
