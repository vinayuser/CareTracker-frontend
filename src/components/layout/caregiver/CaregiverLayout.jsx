import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import CaregiverSidebar from './CaregiverSidebar';
import CaregiverHeader from './CaregiverHeader';
import { scrollAppToTop } from '../../../utils/scrollAppToTop';

const TITLES = {
  dashboard: 'Dashboard',
  schedule: 'My Schedule',
  visits: 'Visit Logs',
  clients: 'Clients',
  messages: 'Messages',
  alerts: 'Alerts',
  'evv-enrollments': 'EVV',
  clock: 'Time Clock',
  leaves: 'Time Off',
  documents: 'Documents',
  summary: 'Work Summary',
  payroll: 'Payroll',
  training: 'Training',
  settings: 'Settings',
  profile: 'My Profile',
};

export default function CaregiverLayout() {
  const { pathname } = useLocation();
  const [mobileNav, setMobileNav] = useState(false);
  const title = TITLES[pathname.split('/').pop()] ?? 'Caregiver';

  useEffect(() => {
    scrollAppToTop('auto');
    setMobileNav(false);
  }, [pathname]);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f0f4f8]">
      <div className={`fixed inset-y-0 left-0 z-40 lg:static lg:block ${mobileNav ? 'block' : 'hidden'}`}>
        <CaregiverSidebar />
      </div>
      {mobileNav && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setMobileNav(false)}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <CaregiverHeader title={title} onMenuClick={() => setMobileNav(true)} />
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
