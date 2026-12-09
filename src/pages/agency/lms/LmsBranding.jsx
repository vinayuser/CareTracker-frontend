import { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Loader2,
  Save,
  Upload,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../../api/axiosInstance';
import API_ROUTES from '../../../api/apiRoutes';
import LmsCertificateCanvas from '../../../components/lms/LmsCertificateCanvas';

const EMPTY = {
  agencyName: '',
  logoUrl: '',
  logoName: '',
  logoSize: 100,
  watermarkUrl: '',
  watermarkName: '',
  watermarkOpacity: 0.12,
  watermarkSize: 100,
};

export default function LmsBranding() {
  const [branding, setBranding] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get(API_ROUTES.AGENCY.LMS.BRANDING);
      setBranding({ ...EMPTY, ...(res.data?.data || {}) });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load LMS branding');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const uploadAsset = async (assetType, file) => {
    if (!file) return;
    setUploading(assetType);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('assetType', assetType);
      const res = await axiosInstance.post(
        `${API_ROUTES.AGENCY.LMS.BRANDING_ASSET}?assetType=${encodeURIComponent(assetType)}`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setBranding({ ...EMPTY, ...(res.data?.data || {}) });
      toast.success(assetType === 'logo' ? 'Logo uploaded' : 'Watermark uploaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload');
    } finally {
      setUploading('');
    }
  };

  const saveBranding = async () => {
    setSaving(true);
    try {
      const res = await axiosInstance.put(API_ROUTES.AGENCY.LMS.BRANDING, {
        watermarkOpacity: branding.watermarkOpacity,
        logoSize: branding.logoSize,
        watermarkSize: branding.watermarkSize,
      });
      setBranding({ ...EMPTY, ...(res.data?.data || {}) });
      toast.success('Branding saved');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save branding');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        <Loader2 className="mr-2 animate-spin text-primary" size={18} /> Loading branding…
      </div>
    );
  }

  const logoSize = Math.min(200, Math.max(50, Number(branding.logoSize) || 100));
  const watermarkSize = Math.min(200, Math.max(50, Number(branding.watermarkSize) || 100));

  const previewTemplate = {
    title: 'Certificate of Completion',
    bodyText: 'has successfully completed the training requirements for',
    agencyDisplayName: branding.agencyName,
    logoUrl: branding.logoUrl,
    logoSize,
    watermarkUrl: branding.watermarkUrl,
    watermarkOpacity: branding.watermarkOpacity,
    watermarkSize,
    theme: 'classic',
    primaryColor: '#0B6E4F',
    accentColor: '#C9A227',
    backgroundStyle: 'parchment',
    signerLabel: 'Authorized Signature',
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Certificate branding</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Upload your agency logo and watermark once. They apply to every course certificate.
          Agency name is taken automatically from your agency profile.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Agency name</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{branding.agencyName || '—'}</p>
            <p className="mt-1 text-xs text-slate-500">
              Auto-filled from your agency profile. Update it under Settings if needed.
            </p>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-900">Logo & watermark</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:bg-slate-100">
                {uploading === 'logo' ? (
                  <Loader2 className="animate-spin text-primary" size={22} />
                ) : branding.logoUrl ? (
                  <img src={branding.logoUrl} alt="" className="h-14 object-contain" />
                ) : (
                  <ImageIcon className="text-slate-400" size={22} />
                )}
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {branding.logoName || 'Upload agency logo'}
                </span>
                <span className="mt-1 text-[11px] text-slate-500">Used on all certificates</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={Boolean(uploading)}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) uploadAsset('logo', file);
                  }}
                />
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:bg-slate-100">
                {uploading === 'watermark' ? (
                  <Loader2 className="animate-spin text-primary" size={22} />
                ) : branding.watermarkUrl ? (
                  <img src={branding.watermarkUrl} alt="" className="h-14 object-contain opacity-40" />
                ) : (
                  <Upload className="text-slate-400" size={22} />
                )}
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {branding.watermarkName || 'Upload watermark'}
                </span>
                <span className="mt-1 text-[11px] text-slate-500">Centered behind certificate text</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={Boolean(uploading)}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) uploadAsset('watermark', file);
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Logo size ({logoSize}%)
            </label>
            <input
              type="range"
              min="50"
              max="200"
              step="5"
              value={logoSize}
              onChange={(e) => setBranding((prev) => ({
                ...prev,
                logoSize: Number(e.target.value),
              }))}
              className="w-full accent-primary"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Smaller</span>
              <span>Larger</span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Watermark size ({watermarkSize}%)
            </label>
            <input
              type="range"
              min="50"
              max="200"
              step="5"
              value={watermarkSize}
              onChange={(e) => setBranding((prev) => ({
                ...prev,
                watermarkSize: Number(e.target.value),
              }))}
              className="w-full accent-primary"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Smaller</span>
              <span>Larger</span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Watermark opacity ({Math.round((Number(branding.watermarkOpacity) || 0.12) * 100)}%)
            </label>
            <input
              type="range"
              min="0"
              max="40"
              value={Math.round((Number(branding.watermarkOpacity) || 0.12) * 100)}
              onChange={(e) => setBranding((prev) => ({
                ...prev,
                watermarkOpacity: Number(e.target.value) / 100,
              }))}
              className="w-full accent-primary"
            />
          </div>

          <button
            type="button"
            onClick={saveBranding}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save branding
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-4 xl:self-start">
          <p className="text-sm font-bold text-slate-900">Preview</p>
          <p className="mt-1 text-xs text-slate-500">
            How branding looks on certificates across all courses.
          </p>
          <div className="mt-3">
            <LmsCertificateCanvas
              compact
              template={previewTemplate}
              courseTitle="Sample Course Title"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
