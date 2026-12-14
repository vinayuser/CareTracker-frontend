import { ROLES, normalizeRole } from '../constants/roles';
import {
  DEFAULT_HR_MODULES,
  HR_ASSIGNABLE_MODULES,
  OWNER_ONLY_MODULES,
} from '../constants/agencyModules';
import { AGENCY_NAV_GROUPS } from '../routes/agencyNav';
import { ROUTES } from '../routes/routes';
import { getAuthUser, getUserRole } from './auth';

/** Nested paths whose module base is not the ROUTES[moduleKey] prefix alone */
const PATH_MODULE_PREFIXES = [
  { prefix: '/agency/hr/staff', key: 'AGENCY_HR_STAFF' },
  { prefix: '/agency/hr/hiring-pipeline', key: 'AGENCY_HIRING_PIPELINE' },
  { prefix: '/agency/hr/jobs', key: 'AGENCY_JOBS' },
  { prefix: '/agency/hr/candidates', key: 'AGENCY_CANDIDATES' },
  { prefix: '/agency/insurance-intake', key: 'AGENCY_INSURANCE_INTAKE' },
  { prefix: '/agency/leads', key: 'AGENCY_LEADS' },
  { prefix: '/agency/assessments', key: 'AGENCY_ASSESSMENTS' },
  { prefix: '/agency/care-plans', key: 'AGENCY_CARE_PLANS' },
  { prefix: '/agency/clients', key: 'AGENCY_CLIENTS' },
  { prefix: '/agency/schedule', key: 'AGENCY_SCHEDULE' },
  { prefix: '/agency/caregivers', key: 'AGENCY_CAREGIVERS' },
  { prefix: '/agency/holidays', key: 'AGENCY_HOLIDAYS' },
  { prefix: '/agency/leave-policy', key: 'AGENCY_LEAVE_POLICY' },
  { prefix: '/agency/leave-requests', key: 'AGENCY_LEAVE_REQUESTS' },
  { prefix: '/agency/evv/enrollments', key: 'AGENCY_EVV_ENROLLMENTS' },
  { prefix: '/agency/evv/logs', key: 'AGENCY_EVV_LOGS' },
  { prefix: '/agency/evv/exceptions', key: 'AGENCY_EVV_EXCEPTIONS' },
  { prefix: '/agency/evv/unverified', key: 'AGENCY_EVV_UNVERIFIED' },
  { prefix: '/agency/evv/settings', key: 'AGENCY_EVV_SETTINGS' },
  { prefix: '/agency/evv', key: 'AGENCY_EVV_DASHBOARD' },
  { prefix: '/agency/marketing/templates', key: 'AGENCY_EMAIL_TEMPLATES' },
  { prefix: '/agency/marketing/lists', key: 'AGENCY_EMAIL_LISTS' },
  { prefix: '/agency/marketing/import', key: 'AGENCY_EMAIL_IMPORT' },
  { prefix: '/agency/marketing/settings', key: 'AGENCY_EMAIL_SETTINGS' },
  { prefix: '/agency/marketing', key: 'AGENCY_EMAIL_CAMPAIGNS' },
  { prefix: '/agency/billing', key: 'AGENCY_BILLING' },
  { prefix: '/agency/download-reports', key: 'AGENCY_REPORTS' },
  { prefix: '/agency/reports', key: 'AGENCY_REPORTS' },
  { prefix: '/agency/time-card', key: 'AGENCY_TIME_CARD' },
  { prefix: '/agency/lms/courses/new', key: 'AGENCY_LMS_BUILDER' },
  { prefix: '/agency/lms/payments', key: 'AGENCY_LMS_PAYMENTS' },
  { prefix: '/agency/lms', key: 'AGENCY_LMS_COURSES' },
  { prefix: '/agency/profile', key: null },
  { prefix: '/agency/settings', key: 'AGENCY_SETTINGS' },
  { prefix: '/agency/dashboard', key: 'AGENCY_DASHBOARD' },
];

const MODULE_ROUTE_KEYS = new Set([...HR_ASSIGNABLE_MODULES, ...OWNER_ONLY_MODULES]);

export function getHrModuleAccess(user = getAuthUser()) {
  if (!user?.moduleAccess?.length) return [...DEFAULT_HR_MODULES];
  const allowed = user.moduleAccess.filter((key) => HR_ASSIGNABLE_MODULES.includes(key));
  return allowed.length ? allowed : [...DEFAULT_HR_MODULES];
}

export function isAgencyOwner(role = getUserRole()) {
  return normalizeRole(role) === ROLES.AGENCY_OWNER;
}

export function getAllowedModuleKeys(role = getUserRole(), user = getAuthUser()) {
  if (isAgencyOwner(role)) {
    // Owners get every assignable module plus owner-only items (e.g. HR Staff).
    return [...new Set([...HR_ASSIGNABLE_MODULES, ...OWNER_ONLY_MODULES])];
  }
  if (normalizeRole(role) === ROLES.HR) {
    return getHrModuleAccess(user);
  }
  return [];
}

/**
 * Map any agency URL (index, create, edit, print) to its assignable module key.
 * Never return route keys like AGENCY_ASSESSMENTS_CREATE — those are not modules.
 */
export function getModuleKeyForPath(pathname) {
  const moduleBases = [...MODULE_ROUTE_KEYS]
    .map((key) => ({ key, path: ROUTES[key] }))
    .filter((entry) => typeof entry.path === 'string' && entry.path.startsWith('/agency'))
    .sort((a, b) => b.path.length - a.path.length);

  const baseMatch = moduleBases.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  );
  if (baseMatch) return baseMatch.key;

  const prefixMatch = PATH_MODULE_PREFIXES.find(({ prefix }) => pathname.startsWith(prefix));
  if (!prefixMatch) return null;
  // Explicit null key = open to any authenticated agency user (e.g. profile)
  if (prefixMatch.key == null) return null;
  return prefixMatch.key;
}

export function canAccessAgencyModule(pathname, role = getUserRole(), user = getAuthUser()) {
  const normalized = normalizeRole(role);
  if (normalized === ROLES.AGENCY_OWNER) return true;
  if (normalized !== ROLES.HR) return false;

  const moduleKey = getModuleKeyForPath(pathname);
  if (!moduleKey) return true;
  if (OWNER_ONLY_MODULES.includes(moduleKey)) return false;

  return getHrModuleAccess(user).includes(moduleKey);
}

function isLmsNavItem(item) {
  const keys = item.moduleKeys || (item.children?.length ? item.children.map((c) => c.key) : [item.key]);
  return keys.some((key) => String(key || '').startsWith('AGENCY_LMS'));
}

export function filterAgencyNavGroups(role = getUserRole(), user = getAuthUser()) {
  const normalized = normalizeRole(role);
  const lmsEnabled = Boolean(user?.lmsEnabled);

  const applyLmsGate = (groups) => groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => (isLmsNavItem(item) ? lmsEnabled : true)),
  })).filter((group) => group.items.length > 0);

  if (normalized === ROLES.AGENCY_OWNER) return applyLmsGate(AGENCY_NAV_GROUPS);

  const allowed = new Set(
    normalized === ROLES.HR ? getHrModuleAccess(user) : [],
  );

  return applyLmsGate(AGENCY_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.children?.length) {
        return (item.moduleKeys || item.children.map((c) => c.key))
          .some((key) => allowed.has(key));
      }
      return allowed.has(item.key);
    }).map((item) => {
      if (!item.children?.length) return item;
      return {
        ...item,
        children: item.children.filter((child) => (
          allowed.has(child.key)
          || (child.key === 'AGENCY_DOWNLOAD_REPORTS' && allowed.has('AGENCY_REPORTS'))
        )),
      };
    }),
  })).filter((group) => group.items.length > 0));
}

export function getHomeRouteForHr(user = getAuthUser()) {
  const allowed = getHrModuleAccess(user);
  if (allowed.includes('AGENCY_DASHBOARD')) return ROUTES.AGENCY_DASHBOARD;

  const firstKey = allowed[0];
  return firstKey ? ROUTES[firstKey] : ROUTES.AGENCY_DASHBOARD;
}
