import { Shield, UserRound } from 'lucide-react';
import Profile from '../Profile';
import TwoFactorSetupCard from '../../components/auth/TwoFactorSetupCard';
import PlatformSecuritySettingsCard from '../../components/admin/PlatformSecuritySettingsCard';

/** Super-admin settings: profile + security side by side. */
export default function Settings() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Update your profile and platform security options.
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
            <UserRound size={16} className="text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Profile</h2>
              <p className="text-xs text-gray-500">Account details and password</p>
            </div>
          </div>
          <Profile embedded showTwoFactor={false} />
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
            <Shield size={16} className="text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Security</h2>
              <p className="text-xs text-gray-500">Two-factor authentication and HIPAA session timeout</p>
            </div>
          </div>

          <div className="space-y-6">
            <TwoFactorSetupCard bare />
            <div className="border-t border-gray-100 pt-6">
              <PlatformSecuritySettingsCard bare />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
