function esc(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(value) {
  if (!value) return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

const BACKGROUNDS = {
  parchment: 'linear-gradient(180deg, #fff8e8 0%, #ffffff 55%, #f7f1e3 100%)',
  white: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
  'soft-blue': 'linear-gradient(180deg, #eef6ff 0%, #ffffff 60%, #f0f7ff 100%)',
};

/** Build one fixed landscape certificate HTML — same for agency and caregiver. */
export function buildLmsCertificatePrintHtml(payload = {}) {
  const template = payload.template || {};
  const primary = template.primaryColor || '#0B6E4F';
  const accent = template.accentColor || '#C9A227';
  const theme = template.theme || 'classic';
  const isNavy = theme === 'navy';
  const bg = isNavy
    ? `linear-gradient(145deg, ${primary} 0%, #0f172a 100%)`
    : (BACKGROUNDS[template.backgroundStyle] || BACKGROUNDS.parchment);
  const agencyName = template.agencyDisplayName || 'Caretraqer LMS';
  const title = template.title || 'Certificate of Completion';
  const bodyText = template.bodyText || 'has successfully completed the training requirements for';
  const description = template.description || '';
  const footerText = template.footerText || '';
  const watermarkOpacity = Math.min(1, Math.max(0, Number(template.watermarkOpacity) || 0.12));
  const logoSizePct = Math.min(200, Math.max(50, Number(template.logoSize) || 100));
  const watermarkSizePct = Math.min(200, Math.max(50, Number(template.watermarkSize) || 100));
  const logoHeightPx = Math.round(64 * (logoSizePct / 100));
  const logoMaxWidthPx = Math.round(220 * (logoSizePct / 100));
  const watermarkDimPct = Math.round(48 * (watermarkSizePct / 100));
  const signatureSrc = payload.signatureOverride
    || template.signatureDataUrl
    || template.signatureImageUrl
    || '';
  const signerLabel = template.signerLabel || 'Authorized Signature';
  const signerName = payload.signedByName || template.signerName || '';
  const courseTitle = payload.courseTitle || '';
  const recipientName = payload.recipientName || '';
  const recipientInitials = payload.recipientInitials || '';
  const employeeId = payload.employeeId || '';
  const certificateCode = payload.certificateCode || '';
  const durationLabel = payload.durationLabel || '';
  const completed = formatDate(payload.issuedAt);

  const nameFont = (theme === 'modern')
    ? 'Arial, Helvetica, sans-serif'
    : 'Georgia, "Times New Roman", serif';
  const titleFont = nameFont;

  const logoBlock = template.logoUrl
    ? `<img src="${esc(template.logoUrl)}" alt="" style="height:${logoHeightPx}px;max-width:${logoMaxWidthPx}px;object-fit:contain;display:block;margin:0 auto 8px;" />
       <div style="font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:${esc(primary)};">${esc(agencyName)}</div>`
    : `<div style="font-size:12px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${esc(accent)};">${esc(agencyName)}</div>`;

  const watermark = template.watermarkUrl
    ? `<img src="${esc(template.watermarkUrl)}" alt="" style="position:absolute;top:50%;left:50%;width:${watermarkDimPct}%;height:${watermarkDimPct}%;object-fit:contain;transform:translate(-50%,-50%);opacity:${watermarkOpacity};pointer-events:none;" />`
    : '';

  const metaBits = [];
  if (template.includeInitials !== false && recipientInitials) {
    metaBits.push(`Initials: ${esc(recipientInitials)}`);
  }
  if (template.includeEmployeeId !== false && employeeId) {
    metaBits.push(`Employee ID: ${esc(employeeId)}`);
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Certificate</title>
  <style>
    @page { size: landscape letter; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      width: 11in;
      height: 8.5in;
      background: #fff;
      overflow: hidden;
    }
    .page {
      width: 11in;
      height: 8.5in;
      padding: 0.28in;
      background: ${bg};
      ${isNavy ? '' : ''}
    }
    .frame {
      position: relative;
      width: 100%;
      height: 100%;
      border: 4px solid ${esc(accent)};
      background: ${isNavy ? 'rgba(255,255,255,0.96)' : 'transparent'};
      padding: 0.28in;
      text-align: center;
      overflow: hidden;
    }
    .inner {
      position: absolute;
      inset: 10px;
      border: 1px ${theme === 'modern' ? 'solid' : 'dashed'} ${esc(accent)}99;
      pointer-events: none;
    }
    .content {
      position: relative;
      z-index: 2;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 0.15in 0.4in;
    }
    .title {
      margin: 14px 0 0;
      font-family: ${titleFont};
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: ${esc(primary)};
    }
    .desc {
      margin: 10px auto 0;
      max-width: 7.5in;
      font-size: 13px;
      color: #64748b;
      font-family: Arial, Helvetica, sans-serif;
    }
    .name {
      margin: 22px 0 0;
      font-family: ${nameFont};
      font-size: 42px;
      font-style: ${theme === 'modern' ? 'normal' : 'italic'};
      font-weight: ${theme === 'modern' ? 700 : 500};
      color: #0f172a;
      line-height: 1.1;
    }
    .meta {
      margin-top: 6px;
      font-size: 12px;
      color: #64748b;
      font-family: Arial, Helvetica, sans-serif;
      line-height: 1.45;
    }
    .body {
      margin: 18px auto 0;
      max-width: 8in;
      font-size: 15px;
      color: #475569;
      font-family: Arial, Helvetica, sans-serif;
    }
    .course {
      margin-top: 10px;
      font-size: 20px;
      font-weight: 700;
      color: ${esc(primary)};
      font-family: Arial, Helvetica, sans-serif;
    }
    .date {
      margin-top: 14px;
      font-size: 12px;
      color: #94a3b8;
      font-family: Arial, Helvetica, sans-serif;
    }
    .sign-wrap {
      margin-top: 22px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .sign-img { height: 48px; object-fit: contain; }
    .sign-line {
      width: 180px;
      height: 1px;
      background: ${esc(accent)};
      margin-top: 4px;
    }
    .signer-name {
      margin-top: 4px;
      font-size: 13px;
      font-weight: 600;
      color: #334155;
      font-family: Arial, Helvetica, sans-serif;
    }
    .signer-label {
      margin-top: 2px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #94a3b8;
      font-family: Arial, Helvetica, sans-serif;
    }
    .code {
      margin-top: 16px;
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      font-family: Arial, Helvetica, sans-serif;
      color: ${esc(primary)};
      background: ${esc(primary)}14;
    }
    .footer {
      margin-top: 10px;
      font-size: 11px;
      color: #94a3b8;
      font-family: Arial, Helvetica, sans-serif;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="frame">
      <div class="inner"></div>
      ${watermark}
      <div class="content">
        ${logoBlock}
        <div class="title">${esc(title)}</div>
        ${description ? `<div class="desc">${esc(description)}</div>` : ''}
        ${template.includeFullName !== false ? `<div class="name">${esc(recipientName)}</div>` : ''}
        ${metaBits.length ? `<div class="meta">${metaBits.join('<br/>')}</div>` : ''}
        <div class="body">${esc(bodyText)}</div>
        ${template.includeCourseTitle !== false ? `<div class="course">${esc(courseTitle)}</div>` : ''}
        ${template.includeCompletionDate !== false
          ? `<div class="date">Completed: ${esc(completed)}${durationLabel ? ` · ${esc(durationLabel)}` : ''}</div>`
          : (durationLabel ? `<div class="date">${esc(durationLabel)}</div>` : '')}
        <div class="sign-wrap">
          ${signatureSrc
            ? `<img class="sign-img" src="${esc(signatureSrc)}" alt="Signature" />`
            : `<div style="width:120px;height:40px;border-radius:999px;background:${esc(accent)}33;"></div>`}
          <div class="sign-line"></div>
          ${signerName ? `<div class="signer-name">${esc(signerName)}</div>` : ''}
          <div class="signer-label">${esc(signerLabel)}</div>
        </div>
        ${template.includeCertificateCode !== false && certificateCode
          ? `<div class="code">${esc(certificateCode)}</div>`
          : ''}
        ${footerText ? `<div class="footer">${esc(footerText)}</div>` : ''}
      </div>
    </div>
  </div>
</body>
</html>`;
}

/** Print a fixed full-page landscape certificate (identical for agency & caregiver). */
export function printLmsCertificate(payload = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const existing = document.getElementById('lms-certificate-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'lms-certificate-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(buildLmsCertificatePrintHtml(payload));
  doc.close();

  const win = iframe.contentWindow;
  const cleanup = () => {
    setTimeout(() => {
      try { iframe.remove(); } catch { /* ignore */ }
    }, 1000);
  };

  const trigger = () => {
    try {
      win.focus();
      win.print();
    } catch {
      // ignore
    } finally {
      cleanup();
    }
  };

  const images = [...doc.images];
  if (!images.length) {
    setTimeout(trigger, 120);
    return;
  }

  let left = images.length;
  const done = () => {
    left -= 1;
    if (left <= 0) setTimeout(trigger, 80);
  };
  images.forEach((img) => {
    if (img.complete) done();
    else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });
}
