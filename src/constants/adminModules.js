/** Keep in sync with backend/common/adminModules.js */
export const OWNER_ONLY_MODULES = [
  'ADMIN_TEAM',
];

export const MODULE_GROUPS = [
  { title: 'Overview', keys: ['ADMIN_DASHBOARD'] },
  {
    title: 'Agencies & Access',
    keys: ['ADMIN_AGENCIES', 'ADMIN_LMS', 'ADMIN_AGENCY_LIFECYCLE', 'ADMIN_INVITATIONS', 'ADMIN_USERS'],
  },
  {
    title: 'Care Operations',
    keys: [
      'ADMIN_CLIENTS',
      'ADMIN_CAREGIVERS',
      'ADMIN_SCHEDULES',
      'ADMIN_EVV_COMPLIANCE',
    ],
  },
  {
    title: 'Finance',
    keys: [
      'ADMIN_BILLING_CLAIMS',
      'ADMIN_FINANCE',
      'ADMIN_SUBSCRIPTION_PLANS',
      'ADMIN_PAYMENTS',
    ],
  },
  {
    title: 'Growth',
    keys: ['ADMIN_ENQUIRIES', 'ADMIN_MARKETING'],
  },
  {
    title: 'Platform',
    keys: [
      'ADMIN_TIME_CARD',
      'ADMIN_REPORTS',
      'ADMIN_DOWNLOAD_REPORTS',
      'ADMIN_SETTINGS',
    ],
  },
];

export const MODULE_LABELS = {
  ADMIN_DASHBOARD: 'Dashboard',
  ADMIN_AGENCIES: 'Agencies',
  ADMIN_LMS: 'LMS Management',
  ADMIN_AGENCY_LIFECYCLE: 'Agency Lifecycle',
  ADMIN_INVITATIONS: 'Invitations',
  ADMIN_USERS: 'Users',
  ADMIN_CLIENTS: 'Clients',
  ADMIN_CAREGIVERS: 'Caregivers',
  ADMIN_SCHEDULES: 'Schedules',
  ADMIN_EVV_COMPLIANCE: 'EVV & Compliance',
  ADMIN_MEDICAID: 'Medicaid',
  ADMIN_BILLING_CLAIMS: 'Billing & Claims',
  ADMIN_FINANCE: 'Finance',
  ADMIN_SUBSCRIPTION_PLANS: 'Subscriptions & Plans',
  ADMIN_PAYMENTS: 'Payments',
  ADMIN_SOCIAL: 'Social & Community',
  ADMIN_ENQUIRIES: 'Enquiries',
  ADMIN_MARKETING: 'Marketing',
  ADMIN_REFERRALS: 'Referrals',
  ADMIN_CRM: 'CRM',
  ADMIN_TIME_CARD: 'Time Card',
  ADMIN_REPORTS: 'EVV Summary Report',
  ADMIN_DOWNLOAD_REPORTS: 'Download Reports',
  ADMIN_AUDIT_LOGS: 'Audit Logs',
  ADMIN_INTEGRATIONS: 'Integrations',
  ADMIN_SUPPORT: 'Support Tickets',
  ADMIN_CONTENT: 'Content',
  ADMIN_SETTINGS: 'Settings',
};

export const ADMIN_ASSIGNABLE_MODULES = [...new Set(MODULE_GROUPS.flatMap((group) => group.keys))];

export const DEFAULT_ADMIN_MODULES = [
  'ADMIN_DASHBOARD',
  'ADMIN_AGENCIES',
  'ADMIN_INVITATIONS',
];

export function isSuperAdminRole(role) {
  return String(role || '').toUpperCase() === 'SUPER_ADMIN';
}
