export const ADMIN_NAV_GROUPS = [
  {
    items: [{ key: 'ADMIN_DASHBOARD', label: 'Dashboard', icon: 'LayoutDashboard' }],
  },
  {
    title: 'Agencies & Access',
    items: [
      { key: 'ADMIN_AGENCIES', label: 'Agencies', icon: 'Building2' },
      { key: 'ADMIN_LMS', label: 'LMS Management', icon: 'GraduationCap' },
      { key: 'ADMIN_AGENCY_LIFECYCLE', label: 'Agency Lifecycle', icon: 'Archive' },
      { key: 'ADMIN_INVITATIONS', label: 'Invitations', icon: 'Mail' },
      { key: 'ADMIN_USERS', label: 'Users', icon: 'Users' },
      { key: 'ADMIN_TEAM', label: 'Team', icon: 'UserCog' },
    ],
  },
  {
    title: 'Care Operations',
    items: [
      { key: 'ADMIN_CLIENTS', label: 'Clients', icon: 'HeartHandshake' },
      { key: 'ADMIN_CAREGIVERS', label: 'Caregivers', icon: 'UserCheck' },
      { key: 'ADMIN_SCHEDULES', label: 'Schedules', icon: 'CalendarClock' },
      { key: 'ADMIN_EVV_COMPLIANCE', label: 'EVV', icon: 'ShieldCheck' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { key: 'ADMIN_BILLING_CLAIMS', label: 'Billing & Claims', icon: 'Receipt' },
      { key: 'ADMIN_FINANCE', label: 'Finance', icon: 'Wallet' },
      { key: 'ADMIN_SUBSCRIPTION_PLANS', label: 'Subscriptions & Plans', icon: 'CreditCard' },
      { key: 'ADMIN_PAYMENTS', label: 'Payments', icon: 'Banknote' },
    ],
  },
  {
    title: 'Growth',
    items: [
      { key: 'ADMIN_ENQUIRIES', label: 'Enquiries', icon: 'Inbox' },
      {
        key: 'ADMIN_MARKETING',
        label: 'Marketing',
        icon: 'Megaphone',
        children: [
          { key: 'ADMIN_EMAIL_CAMPAIGNS', label: 'Email Campaigns' },
          { key: 'ADMIN_EMAIL_TEMPLATES', label: 'Email Templates' },
          { key: 'ADMIN_EMAIL_LISTS', label: 'Lists & Segments' },
          { key: 'ADMIN_EMAIL_IMPORT', label: 'Import Contacts' },
        ],
      },
    ],
  },
  {
    title: 'Platform',
    items: [
      { key: 'ADMIN_TIME_CARD', label: 'Time Card', icon: 'Clock' },
      {
        key: 'ADMIN_REPORTS_GROUP',
        label: 'Reports',
        icon: 'BarChart3',
        moduleKeys: ['ADMIN_REPORTS', 'ADMIN_DOWNLOAD_REPORTS'],
        children: [
          { key: 'ADMIN_REPORTS', label: 'EVV Summary' },
          { key: 'ADMIN_DOWNLOAD_REPORTS', label: 'Download Reports' },
        ],
      },
      { key: 'ADMIN_AUDIT_LOGS', label: 'Audit Logs', icon: 'FileText' },
      { key: 'ADMIN_LEGAL', label: 'Legal Pages', icon: 'FileText' },
      { key: 'ADMIN_SETTINGS', label: 'Settings', icon: 'Settings' },
    ],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => (
  group.items.flatMap((item) => [item, ...(item.children || [])])
));

export const ADMIN_MODULE_META = {
  'roles': {
    title: 'Roles & Permissions',
    description: 'Define platform roles and control what Super Admin, agency, caregiver, and client users can access.',
  },
  'clients': {
    title: 'Clients',
    description: 'View clients across all agencies, enrollment status, and care assignments.',
  },
  'caregivers': {
    title: 'Caregivers',
    description: 'Monitor caregiver accounts, credentials, and activity across the platform.',
  },
  'schedules': {
    title: 'Schedules',
    description: 'Platform-wide visit schedule overview and agency scheduling health.',
  },
  'evv-compliance': {
    title: 'EVV & Compliance',
    description: 'Track EVV enrollment, visit verification, exceptions, and compliance alerts across agencies.',
  },
  'medicaid': {
    title: 'Medicaid',
    description: 'Medicaid program connections, claim readiness, and payer configuration.',
  },
  'billing-claims': {
    title: 'Billing & Claims',
    description: 'View and manage agency invoices, billing status, and payment information.',
  },
  'finance': {
    title: 'Finance',
    description: 'Review and manage all invoices, payments and financial records.',
  },
  'payments': {
    title: 'Payments',
    description: 'Subscription payments, failed charges, and payout history.',
  },
  'social': {
    title: 'Social & Community',
    description: 'Moderate community posts, reviews, and social engagement.',
  },
  'marketing': {
    title: 'Marketing',
    description: 'Campaigns, announcements, and platform marketing tools.',
  },
  'referrals': {
    title: 'Referrals',
    description: 'Referral partners, conversion tracking, and incentive programs.',
  },
  'crm': {
    title: 'CRM',
    description: 'Leads, agency prospects, and relationship management.',
  },
  'time-card': {
    title: 'Time Card',
    description: 'View and manage caregiver time logs and pay rates by agency.',
  },
  'integrations': {
    title: 'Integrations',
    description: 'Connect EVV aggregators, billing systems, and third-party services.',
  },
  'support': {
    title: 'Support Tickets',
    description: 'Agency support requests, SLAs, and ticket assignment.',
  },
  'content': {
    title: 'Content',
    description: 'Help articles, announcements, and platform content.',
  },
  'legal': {
    title: 'Legal Pages',
    description: 'Edit public Privacy Policy and Terms & Conditions.',
  },
};
