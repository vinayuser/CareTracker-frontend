export const AGENCY_NAV_GROUPS = [
  {
    items: [{ key: 'AGENCY_DASHBOARD', label: 'Dashboard', icon: 'LayoutDashboard' }],
  },
  {
    title: 'Client Management',
    items: [
      { key: 'AGENCY_LEADS', label: 'Leads', icon: 'UserPlus' },
      { key: 'AGENCY_ASSESSMENTS', label: 'Assessments', icon: 'ClipboardList' },
      { key: 'AGENCY_CLIENTS', label: 'Clients', icon: 'Users' },
      { key: 'AGENCY_CARE_PLANS', label: 'Care Plans', icon: 'HeartHandshake' },
      { key: 'AGENCY_SCHEDULE', label: 'Schedules', icon: 'CalendarClock' },
      { key: 'AGENCY_INSURANCE_INTAKE', label: 'Insurance Intake', icon: 'Shield' },
    ],
  },
  {
    title: 'EVV',
    items: [
      {
        key: 'AGENCY_EVV_GROUP',
        label: 'EVV',
        icon: 'ShieldCheck',
        badge: 'Live',
        moduleKeys: [
          'AGENCY_EVV_DASHBOARD',
          'AGENCY_EVV_LOGS',
          'AGENCY_EVV_EXCEPTIONS',
          'AGENCY_EVV_UNVERIFIED',
          'AGENCY_EVV_ENROLLMENTS',
          'AGENCY_EVV_SETTINGS',
        ],
        children: [
          { key: 'AGENCY_EVV_DASHBOARD', label: 'EVV Dashboard' },
          { key: 'AGENCY_EVV_LOGS', label: 'EVV Logs' },
          { key: 'AGENCY_EVV_EXCEPTIONS', label: 'Exceptions' },
          { key: 'AGENCY_EVV_UNVERIFIED', label: 'Unverified Visits' },
          { key: 'AGENCY_EVV_ENROLLMENTS', label: 'Enrollments' },
          { key: 'AGENCY_EVV_SETTINGS', label: 'Settings' },
        ],
      },
    ],
  },
  {
    title: 'Billing & Reports',
    items: [
      { key: 'AGENCY_BILLING', label: 'Invoices', icon: 'Receipt' },
      {
        key: 'AGENCY_REPORTS_GROUP',
        label: 'Reports',
        icon: 'BarChart3',
        moduleKeys: ['AGENCY_REPORTS', 'AGENCY_DOWNLOAD_REPORTS', 'AGENCY_TIME_CARD'],
        children: [
          { key: 'AGENCY_REPORTS', label: 'EVV Summary' },
          { key: 'AGENCY_DOWNLOAD_REPORTS', label: 'Download Reports' },
          { key: 'AGENCY_TIME_CARD', label: 'Time Card' },
        ],
      },
    ],
  },
  {
    title: 'Caregivers',
    items: [
      { key: 'AGENCY_CAREGIVERS', label: 'Caregivers', icon: 'UserCheck' },
      { key: 'AGENCY_HOLIDAYS', label: 'Holiday Master', icon: 'CalendarDays' },
      { key: 'AGENCY_LEAVE_POLICY', label: 'Leave Policy', icon: 'ClipboardList' },
      { key: 'AGENCY_LEAVE_REQUESTS', label: 'Leave Requests', icon: 'CalendarOff' },
    ],
  },
  {
    title: 'Human Resources',
    items: [
      { key: 'AGENCY_HR_STAFF', label: 'HR Staff', icon: 'Briefcase' },
      { key: 'AGENCY_HIRING_PIPELINE', label: 'Hiring Pipeline', icon: 'GitBranch' },
      { key: 'AGENCY_JOBS', label: 'Jobs', icon: 'ClipboardList' },
      { key: 'AGENCY_CANDIDATES', label: 'Candidates', icon: 'Users' },
    ],
  },
  {
    title: 'Growth',
    items: [
      {
        key: 'AGENCY_EMAIL_CAMPAIGNS',
        label: 'Marketing',
        icon: 'Megaphone',
        moduleKeys: [
          'AGENCY_EMAIL_CAMPAIGNS',
          'AGENCY_EMAIL_TEMPLATES',
          'AGENCY_EMAIL_LISTS',
          'AGENCY_EMAIL_IMPORT',
          'AGENCY_EMAIL_SETTINGS',
        ],
        children: [
          { key: 'AGENCY_EMAIL_CAMPAIGNS', label: 'Email Campaigns' },
          { key: 'AGENCY_EMAIL_TEMPLATES', label: 'Email Templates' },
          { key: 'AGENCY_EMAIL_LISTS', label: 'Lists & Segments' },
          { key: 'AGENCY_EMAIL_IMPORT', label: 'Import Contacts' },
          { key: 'AGENCY_EMAIL_SETTINGS', label: 'Settings' },
        ],
      },
    ],
  },
  {
    title: 'Learning',
    items: [
      {
        key: 'AGENCY_LMS_GROUP',
        label: 'LMS',
        icon: 'GraduationCap',
        moduleKeys: ['AGENCY_LMS_COURSES', 'AGENCY_LMS_BUILDER', 'AGENCY_LMS_BRANDING'],
        children: [
          { key: 'AGENCY_LMS_COURSES', label: 'Courses' },
          { key: 'AGENCY_LMS_BUILDER', label: 'AI Course Builder' },
          { key: 'AGENCY_LMS_BRANDING', label: 'Certificate branding' },
          { key: 'AGENCY_LMS_PAYMENTS', label: 'LMS Payments' },
        ],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      { key: 'AGENCY_SETTINGS', label: 'Settings', icon: 'Settings' },
    ],
  },
];
