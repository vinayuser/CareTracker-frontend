import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/** ~30 cursive / handwritten Google Font signature styles */
export const SIGNATURE_STYLES = [
  { id: 'great-vibes', label: 'Great Vibes', fontFamily: '"Great Vibes", cursive', fontSize: 64 },
  { id: 'allura', label: 'Allura', fontFamily: '"Allura", cursive', fontSize: 58 },
  { id: 'alex-brush', label: 'Alex Brush', fontFamily: '"Alex Brush", cursive', fontSize: 58 },
  { id: 'sacramento', label: 'Sacramento', fontFamily: '"Sacramento", cursive', fontSize: 60 },
  { id: 'mrs-saint-delafield', label: 'Mrs Saint Delafield', fontFamily: '"Mrs Saint Delafield", cursive', fontSize: 58 },
  { id: 'parisienne', label: 'Parisienne', fontFamily: '"Parisienne", cursive', fontSize: 52 },
  { id: 'tangerine', label: 'Tangerine', fontFamily: '"Tangerine", cursive', fontSize: 64 },
  { id: 'pinyon-script', label: 'Pinyon Script', fontFamily: '"Pinyon Script", cursive', fontSize: 56 },
  { id: 'dancing-script', label: 'Dancing Script', fontFamily: '"Dancing Script", cursive', fontSize: 54 },
  { id: 'satisfy', label: 'Satisfy', fontFamily: '"Satisfy", cursive', fontSize: 52 },
  { id: 'pacifico', label: 'Pacifico', fontFamily: '"Pacifico", cursive', fontSize: 46 },
  { id: 'yellowtail', label: 'Yellowtail', fontFamily: '"Yellowtail", cursive', fontSize: 52 },
  { id: 'homemade-apple', label: 'Homemade Apple', fontFamily: '"Homemade Apple", cursive', fontSize: 42 },
  { id: 'marck-script', label: 'Marck Script', fontFamily: '"Marck Script", cursive', fontSize: 52 },
  { id: 'cookie', label: 'Cookie', fontFamily: '"Cookie", cursive', fontSize: 56 },
  { id: 'kaushan-script', label: 'Kaushan Script', fontFamily: '"Kaushan Script", cursive', fontSize: 48 },
  { id: 'courgette', label: 'Courgette', fontFamily: '"Courgette", cursive', fontSize: 48 },
  { id: 'petit-formal-script', label: 'Petit Formal Script', fontFamily: '"Petit Formal Script", cursive', fontSize: 48 },
  { id: 'style-script', label: 'Style Script', fontFamily: '"Style Script", cursive', fontSize: 56 },
  { id: 'whisper', label: 'Whisper', fontFamily: '"Whisper", cursive', fontSize: 58 },
  { id: 'ephesis', label: 'Ephesis', fontFamily: '"Ephesis", cursive', fontSize: 56 },
  { id: 'imperial-script', label: 'Imperial Script', fontFamily: '"Imperial Script", cursive', fontSize: 58 },
  { id: 'luxurious-script', label: 'Luxurious Script', fontFamily: '"Luxurious Script", cursive', fontSize: 52 },
  { id: 'birthstone', label: 'Birthstone', fontFamily: '"Birthstone", cursive', fontSize: 58 },
  { id: 'la-belle-aurore', label: 'La Belle Aurore', fontFamily: '"La Belle Aurore", cursive', fontSize: 48 },
  { id: 'caveat', label: 'Caveat', fontFamily: '"Caveat", cursive', fontSize: 56 },
  { id: 'indie-flower', label: 'Indie Flower', fontFamily: '"Indie Flower", cursive', fontSize: 48 },
  { id: 'shadows-into-light', label: 'Shadows Into Light', fontFamily: '"Shadows Into Light", cursive', fontSize: 50 },
  { id: 'covered-by-your-grace', label: 'Covered By Your Grace', fontFamily: '"Covered By Your Grace", cursive', fontSize: 48 },
  { id: 'reenie-beanie', label: 'Reenie Beanie', fontFamily: '"Reenie Beanie", cursive', fontSize: 54 },
  { id: 'nothing-you-could-do', label: 'Nothing You Could Do', fontFamily: '"Nothing You Could Do", cursive', fontSize: 46 },
  { id: 'rock-salt', label: 'Rock Salt', fontFamily: '"Rock Salt", cursive', fontSize: 40 },
];

export async function renderTypedSignature(text, styleId = 'great-vibes') {
  const value = String(text || '').trim();
  if (!value) return '';
  const style = SIGNATURE_STYLES.find((row) => row.id === styleId) || SIGNATURE_STYLES[0];
  try {
    if (document.fonts?.load) {
      await document.fonts.load(`${style.fontSize}px ${style.fontFamily}`);
    }
  } catch {
    // Fall through — canvas still renders with fallback cursive.
  }
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = style.fontSize;
  ctx.font = `${size}px ${style.fontFamily}`;
  while (size > 28 && ctx.measureText(value).width > canvas.width - 48) {
    size -= 2;
    ctx.font = `${size}px ${style.fontFamily}`;
  }
  ctx.fillText(value, canvas.width / 2, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

/**
 * Type a name and pick a cursive signature style from a compact dropdown.
 */
export default function LmsTypedSignaturePicker({
  text = '',
  styleId = 'great-vibes',
  onChange,
  placeholder = 'Type the signer name',
}) {
  const [draft, setDraft] = useState(text || '');
  const [selectedStyle, setSelectedStyle] = useState(styleId || 'great-vibes');
  const [rendering, setRendering] = useState(false);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setDraft(text || '');
  }, [text]);

  useEffect(() => {
    setSelectedStyle(styleId || 'great-vibes');
  }, [styleId]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const previewText = useMemo(
    () => (draft.trim() || placeholder),
    [draft, placeholder],
  );

  const activeStyle = useMemo(
    () => SIGNATURE_STYLES.find((row) => row.id === selectedStyle) || SIGNATURE_STYLES[0],
    [selectedStyle],
  );

  const hydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const trimmed = draft.trim();
      // Skip the first empty mount so we don't wipe a saved signature before hydration.
      if (!hydratedRef.current) {
        hydratedRef.current = true;
        if (!trimmed) return;
      }
      if (!trimmed) {
        onChange?.({
          signatureText: '',
          signatureStyleId: selectedStyle,
          signatureDataUrl: '',
          signatureImagePath: '',
          signatureImageUrl: '',
          signatureImageName: '',
        });
        return;
      }
      setRendering(true);
      const dataUrl = await renderTypedSignature(trimmed, selectedStyle);
      if (cancelled) return;
      setRendering(false);
      onChange?.({
        signatureText: trimmed,
        signatureStyleId: selectedStyle,
        signatureDataUrl: dataUrl,
        signatureImagePath: '',
        signatureImageUrl: '',
        signatureImageName: '',
      });
    };
    const timer = setTimeout(run, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Intentionally omit onChange to avoid loops from parent setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, selectedStyle]);

  return (
    <div className="mt-3 space-y-3">
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
          Signature text
        </label>
        <input
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          maxLength={80}
        />
        <p className="mt-1 text-[11px] text-slate-500">
          Type the name, then pick a style from the dropdown.
          {rendering ? ' Updating preview…' : ''}
        </p>
      </div>

      <div ref={dropdownRef} className="relative">
        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
          Signature style
        </label>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left outline-none hover:border-slate-300 focus:border-primary focus:ring-4 focus:ring-primary/10"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
              {activeStyle.label}
            </p>
            <p
              className="truncate text-slate-900"
              style={{
                fontFamily: activeStyle.fontFamily,
                fontSize: 26,
                lineHeight: 1.25,
              }}
            >
              {previewText}
            </p>
          </div>
          <ChevronDown
            size={16}
            className={`shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open ? (
          <div
            role="listbox"
            className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {SIGNATURE_STYLES.map((style) => {
              const active = selectedStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedStyle(style.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 ${
                    active ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                      {style.label}
                    </p>
                    <p
                      className="truncate text-slate-900"
                      style={{
                        fontFamily: style.fontFamily,
                        fontSize: 22,
                        lineHeight: 1.2,
                      }}
                    >
                      {previewText}
                    </p>
                  </div>
                  {active ? (
                    <span className="shrink-0 text-[10px] font-bold text-primary">Selected</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
