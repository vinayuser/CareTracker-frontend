import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Save,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import axiosInstance from '../../api/axiosInstance';
import API_ROUTES from '../../api/apiRoutes';
import AssessorPhotoUpload from '../../components/ui/AssessorPhotoUpload';
import TwoFactorSetupCard from '../../components/auth/TwoFactorSetupCard';
import SubmitButton from '../../components/ui/SubmitButton';
import useSubmitLock from '../../hooks/useSubmitLock';
import { ROUTES } from '../../routes/routes';
import { ROLES, normalizeRole } from '../../constants/roles';
import {
  checkLoginIdAvailability,
  loginSuccess,
  updateProfile,
} from '../../redux/slices/authSlice';
import { normalizeUsername, usernameTakenMessage, validateUsername } from '../../utils/usernameValidation';
import AddressAutocomplete from '../../components/maps/AddressAutocomplete';
import AgencyStripeConnectCard from '../../components/agency/AgencyStripeConnectCard';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

const readOnlyInputClass =
  'w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700';

const labelClass = 'mb-1.5 block text-[13px] font-medium text-slate-600';

const TABS = [
  { id: 'profile', label: 'Agency profile', icon: Building2 },
  { id: 'payouts', label: 'Stripe payouts', icon: CreditCard },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  fax: '',
  website: '',
  address: '',
  city: '',
  state: '',
  logo: '',
  userId: '',
};

export default function AgencySettings() {
  const dispatch = useDispatch();
  const authUser = useSelector((state) => state.auth.user);
  const role = normalizeRole(authUser?.role);

  const [tab, setTab] = useState('profile');
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, runLocked] = useSubmitLock();
  const [usernameError, setUsernameError] = useState('');
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  useEffect(() => {
    if (role !== ROLES.AGENCY_OWNER) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const response = await axiosInstance.get(API_ROUTES.AGENCY.SETTINGS);
        const data = response.data?.data;
        if (!cancelled && data) {
          setForm({
            name: data.name || '',
            email: data.email || '',
            phone: data.phone || '',
            fax: data.fax || '',
            website: data.website || '',
            address: data.address || '',
            city: data.city || '',
            state: data.state || '',
            logo: data.logoUrl || '',
            userId: authUser?.userId || '',
          });
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load agency settings');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [role, authUser?.userId]);

  useEffect(() => {
    if (role !== ROLES.AGENCY_OWNER) return undefined;

    const normalized = normalizeUsername(form.userId);
    const current = normalizeUsername(authUser?.userId || '');
    if (!normalized || normalized === current) {
      setUsernameAvailable(null);
      setCheckingUsername(false);
      setUsernameError('');
      return undefined;
    }

    const validation = validateUsername(normalized);
    if (!validation.valid) {
      setUsernameAvailable(null);
      setCheckingUsername(false);
      setUsernameError(validation.error);
      return undefined;
    }

    setUsernameError('');
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        await dispatch(checkLoginIdAvailability(validation.username)).unwrap();
        setUsernameAvailable(true);
      } catch (err) {
        setUsernameAvailable(false);
        setUsernameError(usernameTakenMessage(err));
      } finally {
        setCheckingUsername(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [form.userId, authUser?.userId, role, dispatch]);

  if (role !== ROLES.AGENCY_OWNER) {
    return <Navigate to={ROUTES.AGENCY_DASHBOARD} replace />;
  }

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (key === 'userId') {
      setUsernameAvailable(null);
      setUsernameError('');
    }
  };

  const validateUsernameField = () => {
    if (!form.userId.trim()) {
      setUsernameError('Username is required');
      return false;
    }
    const validation = validateUsername(form.userId);
    if (!validation.valid) {
      setUsernameError(validation.error);
      return false;
    }
    const current = normalizeUsername(authUser?.userId || '');
    if (validation.username !== current) {
      if (checkingUsername) {
        setUsernameError('Checking username availability…');
        return false;
      }
      if (usernameAvailable === false) {
        setUsernameError(usernameTakenMessage());
        return false;
      }
      if (usernameAvailable !== true) {
        setUsernameError('Confirm username availability before saving');
        return false;
      }
    }
    setUsernameError('');
    return true;
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!validateUsernameField()) return;

    return runLocked(async () => {
      try {
        const nextUsername = normalizeUsername(form.userId);
        const usernameChanged = nextUsername !== normalizeUsername(authUser?.userId || '');

        if (usernameChanged) {
          await dispatch(updateProfile({
            name: authUser?.name || authUser?.fullName || '',
            email: authUser?.email || '',
            userId: nextUsername,
          })).unwrap();
        }

        const response = await axiosInstance.put(API_ROUTES.AGENCY.SETTINGS, {
          logo: form.logo || '',
          phone: form.phone.trim(),
          fax: form.fax.trim(),
          website: form.website.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
        });
        const data = response.data?.data;
        if (data) {
          setForm((prev) => ({
            ...prev,
            email: data.email || '',
            phone: data.phone || '',
            fax: data.fax || '',
            website: data.website || '',
            address: data.address || '',
            city: data.city || '',
            state: data.state || '',
            logo: data.logoUrl || '',
            userId: nextUsername,
          }));
          dispatch(loginSuccess({
            user: {
              ...authUser,
              userId: nextUsername,
              agencyLogo: data.logoUrl || '',
              agencyEmail: data.email || '',
              agencyPhone: data.phone || '',
              agencyFax: data.fax || '',
              agencyWebsite: data.website || '',
              agencyAddress: data.address || '',
              agencyCity: data.city || '',
              agencyState: data.state || '',
            },
            token: localStorage.getItem('token'),
          }));
        }
        if (!usernameChanged) {
          toast.success(response.data?.message || 'Agency settings saved');
        }
      } catch (error) {
        if (typeof error === 'string' || error?.message) {
          if (!error?.response) return;
        }
        toast.error(error.response?.data?.message || 'Failed to save agency settings');
      }
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
        Loading agency settings…
      </div>
    );
  }

  const agencyName = form.name || authUser?.agencyName || 'Your agency';

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Agency branding, contact details, Stripe payouts, and account security.
          </p>
        </div>
        {tab === 'profile' ? (
          <SubmitButton
            type="submit"
            form="agency-settings-form"
            loading={saving || checkingUsername}
            icon={Save}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Save settings
          </SubmitButton>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-px">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' ? (
        <form id="agency-settings-form" onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
            <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Agency</p>
              <p className="mt-1 truncate text-lg font-bold text-slate-900">{agencyName}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Logo appears on assessment headers and PDF footers.
              </p>
              <div className="mt-5">
                <AssessorPhotoUpload
                  label="Logo"
                  shape="square"
                  layout="stack"
                  uploadLabel={form.logo ? 'Change logo' : 'Upload logo'}
                  hint="PNG or JPG works best."
                  value={form.logo}
                  onChange={(logo) => setForm((prev) => ({ ...prev, logo }))}
                />
              </div>
            </aside>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Contact & login</h2>
                <p className="mt-0.5 text-xs text-slate-500">Used on forms and for your owner sign-in.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className={labelClass}>Street address</span>
                  <AddressAutocomplete
                    className={inputClass}
                    value={form.address}
                    hint={false}
                    placeholder="123 Main St, Suite 100"
                    onChange={(value) => setForm((prev) => ({ ...prev, address: value }))}
                    onPlaceSelect={(place) => {
                      setForm((prev) => ({
                        ...prev,
                        address: place.streetAddress || place.formattedAddress || prev.address,
                        city: place.city || prev.city,
                        state: place.state || prev.state,
                      }));
                    }}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>City</span>
                  <input className={inputClass} value={form.city} onChange={setField('city')} />
                </label>
                <label className="block">
                  <span className={labelClass}>State</span>
                  <input className={inputClass} value={form.state} onChange={setField('state')} placeholder="TX" />
                </label>

                <label className="block">
                  <span className={labelClass}>Phone</span>
                  <input className={inputClass} value={form.phone} onChange={setField('phone')} />
                </label>
                <label className="block">
                  <span className={labelClass}>Fax</span>
                  <input className={inputClass} value={form.fax} onChange={setField('fax')} />
                </label>

                <label className="block">
                  <span className={labelClass}>Website</span>
                  <input
                    className={inputClass}
                    value={form.website}
                    onChange={setField('website')}
                    placeholder="www.youragency.com"
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Email</span>
                  <input
                    type="email"
                    className={readOnlyInputClass}
                    value={form.email}
                    readOnly
                    disabled
                    tabIndex={-1}
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelClass}>Username</span>
                  <input
                    className={usernameError ? `${inputClass} border-red-400` : inputClass}
                    value={form.userId}
                    onChange={setField('userId')}
                    autoComplete="username"
                    placeholder="Choose a unique username"
                  />
                  {checkingUsername && (
                    <p className="mt-1 text-xs text-slate-400">Checking availability…</p>
                  )}
                  {!checkingUsername && usernameAvailable === true && !usernameError && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 size={12} />
                      Username is available
                    </p>
                  )}
                  {!checkingUsername && usernameAvailable === false && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                      <XCircle size={12} />
                      {usernameTakenMessage(usernameError)}
                    </p>
                  )}
                  {usernameError && usernameAvailable !== false ? (
                    <p className="mt-1 text-xs text-red-600">{usernameError}</p>
                  ) : null}
                  {!checkingUsername && !usernameError && usernameAvailable !== true && usernameAvailable !== false ? (
                    <p className="mt-1 text-xs text-slate-400">
                      Sign in with email or this username.
                    </p>
                  ) : null}
                </label>
              </div>
            </section>
          </div>
        </form>
      ) : null}

      {tab === 'payouts' ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <AgencyStripeConnectCard bare />
        </section>
      ) : null}

      {tab === 'security' ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <TwoFactorSetupCard bare />
        </section>
      ) : null}
    </div>
  );
}
