import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ROUTES } from './routes/routes';
import { ROLES } from './constants/roles';
import ProtectedRoute from './components/auth/ProtectedRoute';
import RoleRoute from './components/auth/RoleRoute';
import PublicRoute from './components/auth/PublicRoute';
import SessionTimeoutGuard from './components/auth/SessionTimeoutGuard';
import { fetchCurrentUser } from './redux/slices/authSlice';
import AdminLayout from './components/layout/AdminLayout';
import AgencyLayout from './components/layout/agency/AgencyLayout';
import CaregiverLayout from './components/layout/caregiver/CaregiverLayout';
import ClientLayout from './components/layout/client/ClientLayout';
import RegistrationLayout from './components/layout/RegistrationLayout';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import ResetTwoFactor from './pages/auth/ResetTwoFactor';
import Dashboard from './pages/admin/Dashboard';
import Agencies from './pages/admin/Agencies';
import LmsManagement from './pages/admin/LmsManagement';
import AgencyLifecycle from './pages/admin/AgencyLifecycle';
import Invitations from './pages/admin/Invitations';
import SubscriptionPlans from './pages/admin/SubscriptionPlans';
import Users from './pages/admin/Users';
import Team from './pages/admin/Team';
import AdminClients from './pages/admin/Clients';
import AdminCaregivers from './pages/admin/Caregivers';
import AdminSchedules from './pages/admin/Schedules';
import AdminEvvCompliance from './pages/admin/EvvCompliance';
import BillingClaims from './pages/admin/BillingClaims';
import Finance from './pages/admin/Finance';
import Payments from './pages/admin/Payments';
import TimeCard from './pages/admin/TimeCard';
import EmailCampaigns from './pages/admin/email/EmailCampaigns';
import CampaignWizard from './pages/admin/email/CampaignWizard';
import CampaignDetail from './pages/admin/email/CampaignDetail';
import EmailTemplates from './pages/admin/email/EmailTemplates';
import TemplateBuilder from './pages/admin/email/TemplateBuilder';
import ListsSegments from './pages/admin/email/ListsSegments';
import ImportContacts from './pages/admin/email/ImportContacts';
import MarketingSettings from './pages/admin/email/MarketingSettings';
import { AdminMarketingProvider, AgencyMarketingProvider } from './services/marketingScope';
import Unsubscribe from './pages/email/Unsubscribe';
import EmailPreferences from './pages/email/Preferences';
import Reports from './pages/admin/Reports';
import AuditLogs from './pages/admin/AuditLogs';
import Settings from './pages/admin/Settings';
import AdminModulePage from './pages/admin/AdminModulePage';
import Profile from './pages/Profile';
import AgencySettings from './pages/agency/AgencySettings';
import AgencyDashboard from './pages/agency/Dashboard';
import AgencyModulePage from './pages/agency/AgencyModulePage';
import Schedules from './pages/agency/schedule/Schedules';
import HrStaff from './pages/agency/hr/HrStaff';
import HrStaffDetail from './pages/agency/hr/HrStaffDetail';
import HiringPipeline from './pages/agency/hr/HiringPipeline';
import Jobs from './pages/agency/hiring/Jobs';
import CreateJob from './pages/agency/hiring/CreateJob';
import EditJob from './pages/agency/hiring/EditJob';
import Candidates from './pages/agency/hiring/Candidates';
import Caregivers from './pages/agency/caregivers/Caregivers';
import HolidayMaster from './pages/agency/holidays/HolidayMaster';
import LeavePolicy from './pages/agency/holidays/LeavePolicy';
import LeaveRequests from './pages/agency/holidays/LeaveRequests';
import Clients from './pages/agency/clients/Clients';
import ClientIntake from './pages/agency/clients/ClientIntake';
import Leads from './pages/agency/leads/Leads';
import LeadFormPage from './pages/agency/leads/LeadFormPage';
import Assessments from './pages/agency/assessments/Assessments';
import ClientAssessmentForm from './pages/agency/assessments/ClientAssessmentForm';
import AssessmentPrintPage from './pages/agency/assessments/AssessmentPrintPage';
import CarePlans from './pages/agency/care-plans/CarePlans';
import GenerateCarePlan from './pages/agency/care-plans/GenerateCarePlan';
import CarePlanPrintPage from './pages/agency/care-plans/CarePlanPrintPage';
import CarePlanVersions from './pages/agency/care-plans/CarePlanVersions';
import CarePlanVersionPrintPage from './pages/agency/care-plans/CarePlanVersionPrintPage';
import InsuranceIntakes from './pages/agency/insurance-intake/InsuranceIntakes';
import ClientInsuranceIntakeForm from './pages/agency/insurance-intake/ClientInsuranceIntakeForm';
import InsuranceIntakePrintPage from './pages/agency/insurance-intake/InsuranceIntakePrintPage';
import EvvEnrollments from './pages/agency/evv-enrollment/EvvEnrollments';
import EvvEnrollmentReview from './pages/agency/evv-enrollment/EvvEnrollmentReview';
import EvvEnrollmentPrintPage from './pages/agency/evv-enrollment/EvvEnrollmentPrintPage';
import EvvDashboard from './pages/agency/evv/EvvDashboard';
import EvvLogs from './pages/agency/evv/EvvLogs';
import EvvExceptions from './pages/agency/evv/EvvExceptions';
import EvvUnverified from './pages/agency/evv/EvvUnverified';
import EvvSettings from './pages/agency/evv/EvvSettings';
import ClientInvoices from './pages/agency/billing/ClientInvoices';
import AgencyEvvSummaryReport from './pages/agency/reports/EvvSummaryReport';
import AgencyDownloadReports from './pages/agency/reports/DownloadReports';
import AgencyTimeCard from './pages/agency/reports/TimeCard';
import AdminDownloadReports from './pages/admin/DownloadReports';
import CaregiverDashboard from './pages/caregiver/Dashboard';
import CaregiverJobs from './pages/caregiver/Jobs';
import CaregiverVisitLogs from './pages/caregiver/VisitLogs';
import CaregiverClock from './pages/caregiver/Clock';
import CaregiverLeaves from './pages/caregiver/Leaves';
import CaregiverSummary from './pages/caregiver/Summary';
import CaregiverPayments from './pages/caregiver/Payments';
import CaregiverEvvEnrollments from './pages/caregiver/EvvEnrollments';
import CaregiverEvvEnrollmentForm from './pages/caregiver/EvvEnrollmentForm';
import CaregiverModulePage from './pages/caregiver/CaregiverModulePage';
import LmsCourses from './pages/agency/lms/LmsCourses';
import LmsCourseBuilder from './pages/agency/lms/LmsCourseBuilder';
import LmsLessonEditor from './pages/agency/lms/LmsLessonEditor';
import LmsCourseEnrollments from './pages/agency/lms/LmsCourseEnrollments';
import LmsBranding from './pages/agency/lms/LmsBranding';
import LmsPayments from './pages/agency/lms/LmsPayments';
import LmsMyCourses from './pages/caregiver/lms/LmsMyCourses';
import LmsCourseView from './pages/caregiver/lms/LmsCourseView';
import LmsCoursePlayer from './pages/caregiver/lms/LmsCoursePlayer';
import ClientDashboard from './pages/client/Dashboard';
import ClientCarePlans from './pages/client/CarePlans';
import ClientCarePlanDetail from './pages/client/CarePlanDetail';
import ClientSchedule from './pages/client/Schedule';
import ClientCaregivers from './pages/client/Caregivers';
import ClientEvvVisits from './pages/client/EvvVisits';
import ClientEvvEnrollments from './pages/client/EvvEnrollments';
import ClientEvvEnrollmentDetail from './pages/client/EvvEnrollmentDetail';
import ClientModulePage from './pages/client/ModulePage';
import RegisterEntry from './pages/registration/RegisterEntry';
import CandidateFormPortal from './pages/candidate/CandidateFormPortal';
import CandidateDocumentForm from './pages/candidate/CandidateDocumentForm';
import CandidateFormPrintPage from './pages/agency/hiring/CandidateFormPrintPage';
import InterviewFeedbackPrintPage from './pages/agency/hiring/InterviewFeedbackPrintPage';
import AgencyInformation from './pages/registration/AgencyInformation';
import CreateAccount from './pages/registration/CreateAccount';
import RegistrationConfirmation from './pages/registration/RegistrationConfirmation';
import Landing from './pages/marketing/Landing';
import EvvPage from './pages/marketing/EvvPage';
import ProductPage from './pages/marketing/ProductPage';
import CrmPage from './pages/marketing/CrmPage';
import HiringPage from './pages/marketing/HiringPage';
import HrPage from './pages/marketing/HrPage';
import BillingPage from './pages/marketing/BillingPage';
import IntegrationsPage from './pages/marketing/IntegrationsPage';
import PortalsPage from './pages/marketing/PortalsPage';
import AboutPage from './pages/marketing/AboutPage';
import FaqPage from './pages/marketing/FaqPage';
import ClientManagementPage from './pages/marketing/ClientManagementPage';
import LegalDocument from './pages/marketing/LegalDocument';
import MarketingInfoDocument from './pages/marketing/MarketingInfoDocument';
import FooterTopicPage from './pages/marketing/FooterTopicPage';
import { FOOTER_TOPIC_PAGES } from './pages/marketing/footerTopicPages';
import { FOOTER_GUIDE_PAGES } from './pages/marketing/footerGuidePages';
import FooterGuidePage from './pages/marketing/FooterGuidePage';
import MarketingLayout from './components/marketing/MarketingLayout';
import LegalPages from './pages/admin/LegalPages';
import Enquiries from './pages/admin/Enquiries';
import { getHomeRouteForRole } from './utils/auth';

function HomeRedirect() {
  const dispatch = useDispatch();
  const { isAuthenticated, authChecked, user } = useSelector((state) => state.auth);
  const hasToken = Boolean(localStorage.getItem('token'));

  useEffect(() => {
    if (hasToken && !authChecked) {
      dispatch(fetchCurrentUser());
    }
  }, [authChecked, dispatch, hasToken]);

  if (hasToken && !authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f0f4f8] text-sm text-gray-500">
        Checking session…
      </div>
    );
  }

  if (isAuthenticated && user?.role) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <Landing />;
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionTimeoutGuard />
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path={ROUTES.HOME} element={<HomeRedirect />} />
          <Route path={ROUTES.MARKETING_EVV} element={<EvvPage />} />
          <Route path={ROUTES.MARKETING_PRODUCT} element={<ProductPage />} />
          <Route path={ROUTES.MARKETING_CRM} element={<CrmPage />} />
          <Route path={ROUTES.MARKETING_HIRING} element={<HiringPage />} />
          <Route path={ROUTES.MARKETING_HR} element={<HrPage />} />
          <Route path={ROUTES.MARKETING_BILLING} element={<BillingPage />} />
          <Route path={ROUTES.MARKETING_INTEGRATIONS} element={<IntegrationsPage />} />
          <Route path={ROUTES.MARKETING_PORTALS} element={<PortalsPage />} />
          {FOOTER_TOPIC_PAGES.map((page) => (
            <Route key={page.path} path={page.path} element={<FooterTopicPage />} />
          ))}
          {FOOTER_GUIDE_PAGES.map((page) => (
            <Route key={page.path} path={page.path} element={<FooterGuidePage />} />
          ))}
          <Route path={ROUTES.ABOUT} element={<AboutPage />} />
          <Route path={ROUTES.FAQ} element={<FaqPage />} />
          <Route path={ROUTES.MARKETING_CLIENT_MANAGEMENT} element={<ClientManagementPage />} />
          <Route path={ROUTES.PRIVACY} element={<LegalDocument />} />
          <Route path={ROUTES.TERMS} element={<LegalDocument />} />
          <Route path={ROUTES.SECURITY} element={<MarketingInfoDocument />} />
          <Route path={ROUTES.ACCESSIBILITY} element={<MarketingInfoDocument />} />
          <Route path={ROUTES.SITEMAP} element={<MarketingInfoDocument />} />
        </Route>

        <Route
          path={ROUTES.LOGIN}
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path={ROUTES.FORGOT_PASSWORD}
          element={
            <PublicRoute>
              <ForgotPassword />
            </PublicRoute>
          }
        />
        <Route
          path={ROUTES.RESET_PASSWORD}
          element={
            <PublicRoute>
              <ResetPassword />
            </PublicRoute>
          }
        />
        <Route
          path={ROUTES.RESET_2FA}
          element={
            <PublicRoute>
              <ResetTwoFactor />
            </PublicRoute>
          }
        />

        <Route path={ROUTES.REGISTRATION_ENTRY} element={<RegisterEntry />} />

        <Route path={ROUTES.EMAIL_UNSUBSCRIBE} element={<Unsubscribe />} />
        <Route path={ROUTES.EMAIL_PREFERENCES} element={<EmailPreferences />} />

        <Route path={ROUTES.CANDIDATE_FORM_PORTAL} element={<CandidateFormPortal />} />
        <Route path={ROUTES.CANDIDATE_FORM_DOCUMENT} element={<CandidateDocumentForm />} />

        <Route element={<ProtectedRoute />}>
          {/* Super Admin — /admin/* */}
          <Route element={<RoleRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]} />}>
            <Route path={ROUTES.ADMIN_PREFIX} element={<Navigate to={ROUTES.ADMIN_DASHBOARD} replace />} />
            <Route path={ROUTES.ADMIN_EVV_ENROLLMENT_PRINT} element={<EvvEnrollmentPrintPage />} />
            <Route element={<AdminLayout />}>
              <Route path={ROUTES.ADMIN_DASHBOARD} element={<Dashboard />} />
              <Route path={ROUTES.ADMIN_AGENCIES} element={<Agencies />} />
              <Route path={ROUTES.ADMIN_LMS} element={<LmsManagement />} />
              <Route path={ROUTES.ADMIN_AGENCY_LIFECYCLE} element={<AgencyLifecycle />} />
              <Route path={ROUTES.ADMIN_INVITATIONS} element={<Invitations />} />
              <Route
                path={ROUTES.ADMIN_CREATE_INVITATION}
                element={<Navigate to={ROUTES.ADMIN_INVITATIONS} state={{ openSendDrawer: true }} replace />}
              />
              <Route path={ROUTES.ADMIN_SUBSCRIPTION_PLANS} element={<SubscriptionPlans />} />
              <Route path={ROUTES.ADMIN_USERS} element={<Users />} />
              <Route path={ROUTES.ADMIN_TEAM} element={<Team />} />
              <Route path={ROUTES.ADMIN_ROLES} element={<Navigate to={ROUTES.ADMIN_TEAM} replace />} />
              <Route path={ROUTES.ADMIN_CLIENTS} element={<AdminClients />} />
              <Route path={ROUTES.ADMIN_CAREGIVERS} element={<AdminCaregivers />} />
              <Route path={ROUTES.ADMIN_SCHEDULES} element={<AdminSchedules />} />
              <Route path={ROUTES.ADMIN_EVV_COMPLIANCE} element={<AdminEvvCompliance />} />
              <Route path={ROUTES.ADMIN_MEDICAID} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_BILLING_CLAIMS} element={<BillingClaims />} />
              <Route path={ROUTES.ADMIN_FINANCE} element={<Finance />} />
              <Route path={ROUTES.ADMIN_TIME_CARD} element={<TimeCard />} />
              <Route path={ROUTES.ADMIN_PAYMENTS} element={<Payments />} />
              <Route path={ROUTES.ADMIN_SOCIAL} element={<AdminModulePage />} />
              <Route element={<AdminMarketingProvider />}>
                <Route path={ROUTES.ADMIN_MARKETING} element={<Navigate to={ROUTES.ADMIN_EMAIL_CAMPAIGNS} replace />} />
                <Route path={ROUTES.ADMIN_EMAIL_CAMPAIGN_NEW} element={<CampaignWizard />} />
                <Route path={ROUTES.ADMIN_EMAIL_CAMPAIGN_EDIT} element={<CampaignWizard />} />
                <Route path={ROUTES.ADMIN_EMAIL_CAMPAIGNS} element={<EmailCampaigns />} />
                <Route path={ROUTES.ADMIN_EMAIL_CAMPAIGN_DETAIL} element={<CampaignDetail />} />
                <Route path={ROUTES.ADMIN_EMAIL_TEMPLATE_NEW} element={<TemplateBuilder />} />
                <Route path={ROUTES.ADMIN_EMAIL_TEMPLATE_EDIT} element={<TemplateBuilder />} />
                <Route path={ROUTES.ADMIN_EMAIL_TEMPLATES} element={<EmailTemplates />} />
                <Route path={ROUTES.ADMIN_EMAIL_LISTS} element={<ListsSegments />} />
                <Route path={ROUTES.ADMIN_EMAIL_IMPORT} element={<ImportContacts />} />
                <Route path={ROUTES.ADMIN_EMAIL_SETTINGS} element={<MarketingSettings />} />
              </Route>
              <Route path={ROUTES.ADMIN_REFERRALS} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_CRM} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_REPORTS} element={<Reports />} />
              <Route path={ROUTES.ADMIN_DOWNLOAD_REPORTS} element={<AdminDownloadReports />} />
              <Route path={ROUTES.ADMIN_AUDIT_LOGS} element={<AuditLogs />} />
              <Route path={ROUTES.ADMIN_LOG_TRACKING} element={<AuditLogs />} />
              <Route path={ROUTES.ADMIN_INTEGRATIONS} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_SUPPORT} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_CONTENT} element={<AdminModulePage />} />
              <Route path={ROUTES.ADMIN_LEGAL} element={<LegalPages />} />
              <Route path={ROUTES.ADMIN_ENQUIRIES} element={<Enquiries />} />
              <Route path={ROUTES.ADMIN_SETTINGS} element={<Settings />} />
              <Route path={ROUTES.ADMIN_PROFILE} element={<Profile />} />
            </Route>
          </Route>

          {/* Agency Owner & HR — /agency/* */}
          <Route element={<RoleRoute allowedRoles={[ROLES.AGENCY_OWNER, ROLES.HR]} />}>
            <Route path={ROUTES.AGENCY_ASSESSMENTS_PRINT} element={<AssessmentPrintPage />} />
            <Route path={ROUTES.AGENCY_ASSESSMENTS_PRINT_DRAFT} element={<AssessmentPrintPage />} />
            <Route path={ROUTES.AGENCY_CARE_PLANS_PRINT} element={<CarePlanPrintPage />} />
            <Route path={ROUTES.AGENCY_CARE_PLANS_PRINT_DRAFT} element={<CarePlanPrintPage />} />
            <Route path={ROUTES.AGENCY_CARE_PLANS_VERSION_PRINT} element={<CarePlanVersionPrintPage />} />
            <Route path={ROUTES.AGENCY_INSURANCE_INTAKE_PRINT} element={<InsuranceIntakePrintPage />} />
            <Route path={ROUTES.AGENCY_INSURANCE_INTAKE_PRINT_DRAFT} element={<InsuranceIntakePrintPage />} />
            <Route path={ROUTES.AGENCY_EVV_ENROLLMENT_PRINT} element={<EvvEnrollmentPrintPage />} />
            <Route path={ROUTES.AGENCY_CANDIDATE_FORM_PRINT} element={<CandidateFormPrintPage />} />
            <Route path={ROUTES.AGENCY_INTERVIEW_FEEDBACK_PRINT} element={<InterviewFeedbackPrintPage />} />
            <Route path={ROUTES.AGENCY_PREFIX} element={<Navigate to={ROUTES.AGENCY_DASHBOARD} replace />} />
            <Route element={<AgencyLayout />}>
              <Route path={ROUTES.AGENCY_DASHBOARD} element={<AgencyDashboard />} />
              <Route path={ROUTES.AGENCY_CLIENTS} element={<Clients />} />
              <Route path={ROUTES.AGENCY_CLIENTS_INTAKE} element={<ClientIntake />} />
              <Route path={ROUTES.AGENCY_CLIENTS_EDIT} element={<ClientIntake />} />
              <Route path={ROUTES.AGENCY_INSURANCE_INTAKE} element={<InsuranceIntakes />} />
              <Route path={ROUTES.AGENCY_INSURANCE_INTAKE_CREATE} element={<ClientInsuranceIntakeForm />} />
              <Route path={ROUTES.AGENCY_INSURANCE_INTAKE_EDIT} element={<ClientInsuranceIntakeForm />} />
              <Route path={ROUTES.AGENCY_LEADS} element={<Leads />} />
              <Route path={ROUTES.AGENCY_LEADS_CREATE} element={<LeadFormPage />} />
              <Route path={ROUTES.AGENCY_LEADS_EDIT} element={<LeadFormPage />} />
              <Route path={ROUTES.AGENCY_LEADS_DETAIL} element={<LeadFormPage />} />
              <Route path={ROUTES.AGENCY_ASSESSMENTS} element={<Assessments />} />
              <Route path={ROUTES.AGENCY_ASSESSMENTS_CREATE} element={<ClientAssessmentForm />} />
              <Route path={ROUTES.AGENCY_ASSESSMENTS_EDIT} element={<ClientAssessmentForm />} />
              <Route path={ROUTES.AGENCY_CARE_PLANS} element={<CarePlans />} />
              <Route path={ROUTES.AGENCY_CARE_PLANS_CREATE} element={<GenerateCarePlan />} />
              <Route path={ROUTES.AGENCY_CARE_PLANS_EDIT} element={<GenerateCarePlan />} />
              <Route path={ROUTES.AGENCY_CARE_PLANS_VERSIONS} element={<CarePlanVersions />} />
              <Route path={ROUTES.AGENCY_SERVICE_NOTES} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_MEDICATIONS} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_EMAR} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_SCHEDULE} element={<Schedules />} />
              <Route path={ROUTES.AGENCY_VISIT_CALENDAR} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_SHIFT_MANAGEMENT} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_TIME_ATTENDANCE} element={<AgencyModulePage />} />
              <Route path="/agency/evv" element={<Navigate to={ROUTES.AGENCY_EVV_DASHBOARD} replace />} />
              <Route path="/agency/evv-enrollments" element={<Navigate to={ROUTES.AGENCY_EVV_ENROLLMENTS} replace />} />
              <Route path={ROUTES.AGENCY_EVV_DASHBOARD} element={<EvvDashboard />} />
              <Route path={ROUTES.AGENCY_EVV_LOGS} element={<EvvLogs />} />
              <Route path={ROUTES.AGENCY_EVV_EXCEPTIONS} element={<EvvExceptions />} />
              <Route path={ROUTES.AGENCY_EVV_UNVERIFIED} element={<EvvUnverified />} />
              <Route path={ROUTES.AGENCY_EVV_ENROLLMENTS} element={<EvvEnrollments />} />
              <Route path={ROUTES.AGENCY_EVV_ENROLLMENTS_REVIEW} element={<EvvEnrollmentReview />} />
              <Route path={ROUTES.AGENCY_EVV_SETTINGS} element={<EvvSettings />} />
              <Route path={ROUTES.AGENCY_CAREGIVERS} element={<Caregivers />} />
              <Route path={ROUTES.AGENCY_HOLIDAYS} element={<HolidayMaster />} />
              <Route path={ROUTES.AGENCY_LEAVE_POLICY} element={<LeavePolicy />} />
              <Route path={ROUTES.AGENCY_LEAVE_REQUESTS} element={<LeaveRequests />} />
              <Route path={ROUTES.AGENCY_CAREGIVER_MATCHING} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_TASKS} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_INCIDENTS} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_REPORTS} element={<AgencyEvvSummaryReport />} />
              <Route path={ROUTES.AGENCY_DOWNLOAD_REPORTS} element={<AgencyDownloadReports />} />
              <Route path={ROUTES.AGENCY_TIME_CARD} element={<AgencyTimeCard />} />
              <Route path={ROUTES.AGENCY_USERS} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_ROLES} element={<AgencyModulePage />} />
              <Route path={ROUTES.AGENCY_SETTINGS} element={<AgencySettings />} />
              <Route path={ROUTES.AGENCY_PROFILE} element={<Profile />} />
              <Route path={ROUTES.AGENCY_BILLING} element={<ClientInvoices />} />
              <Route path={ROUTES.AGENCY_LMS} element={<Navigate to={ROUTES.AGENCY_LMS_COURSES} replace />} />
              <Route path={ROUTES.AGENCY_LMS_COURSES} element={<LmsCourses />} />
              <Route path={ROUTES.AGENCY_LMS_BUILDER} element={<LmsCourseBuilder />} />
              <Route path={ROUTES.AGENCY_LMS_BRANDING} element={<LmsBranding />} />
              <Route path={ROUTES.AGENCY_LMS_PAYMENTS} element={<LmsPayments />} />
              <Route path={ROUTES.AGENCY_LMS_COURSE_EDIT} element={<LmsLessonEditor />} />
              <Route path={ROUTES.AGENCY_LMS_COURSE_LESSONS} element={<LmsLessonEditor />} />
              <Route path={ROUTES.AGENCY_LMS_COURSE_ENROLLMENTS} element={<LmsCourseEnrollments />} />
              <Route path={ROUTES.AGENCY_HR_STAFF} element={<HrStaff />} />
              <Route path={ROUTES.AGENCY_HR_STAFF_DETAIL} element={<HrStaffDetail />} />
              <Route path={ROUTES.AGENCY_HIRING_PIPELINE} element={<HiringPipeline />} />
              <Route path={ROUTES.AGENCY_JOBS} element={<Jobs />} />
              <Route path={ROUTES.AGENCY_JOBS_CREATE} element={<CreateJob />} />
              <Route path={ROUTES.AGENCY_JOBS_EDIT} element={<EditJob />} />
              <Route path={ROUTES.AGENCY_CANDIDATES} element={<Candidates />} />
              <Route element={<AgencyMarketingProvider />}>
                <Route path={ROUTES.AGENCY_EMAIL_MARKETING} element={<Navigate to={ROUTES.AGENCY_EMAIL_CAMPAIGNS} replace />} />
                <Route path={ROUTES.AGENCY_EMAIL_CAMPAIGN_NEW} element={<CampaignWizard />} />
                <Route path={ROUTES.AGENCY_EMAIL_CAMPAIGN_EDIT} element={<CampaignWizard />} />
                <Route path={ROUTES.AGENCY_EMAIL_CAMPAIGNS} element={<EmailCampaigns />} />
                <Route path={ROUTES.AGENCY_EMAIL_CAMPAIGN_DETAIL} element={<CampaignDetail />} />
                <Route path={ROUTES.AGENCY_EMAIL_TEMPLATE_NEW} element={<TemplateBuilder />} />
                <Route path={ROUTES.AGENCY_EMAIL_TEMPLATE_EDIT} element={<TemplateBuilder />} />
                <Route path={ROUTES.AGENCY_EMAIL_TEMPLATES} element={<EmailTemplates />} />
                <Route path={ROUTES.AGENCY_EMAIL_LISTS} element={<ListsSegments />} />
                <Route path={ROUTES.AGENCY_EMAIL_IMPORT} element={<ImportContacts />} />
                <Route path={ROUTES.AGENCY_EMAIL_SETTINGS} element={<MarketingSettings />} />
              </Route>
            </Route>
          </Route>

          {/* Caregiver portal — /caregiver/* */}
          <Route element={<RoleRoute allowedRoles={[ROLES.CAREGIVER]} />}>
            <Route path={ROUTES.CAREGIVER_EVV_ENROLLMENT_PRINT} element={<EvvEnrollmentPrintPage />} />
            <Route path={ROUTES.CAREGIVER_PREFIX} element={<Navigate to={ROUTES.CAREGIVER_DASHBOARD} replace />} />
            <Route element={<CaregiverLayout />}>
              <Route path={ROUTES.CAREGIVER_DASHBOARD} element={<CaregiverDashboard />} />
              <Route path={ROUTES.CAREGIVER_EVV_ENROLLMENTS} element={<CaregiverEvvEnrollments />} />
              <Route path={ROUTES.CAREGIVER_EVV_ENROLLMENT_FORM} element={<CaregiverEvvEnrollmentForm />} />
              <Route path={ROUTES.CAREGIVER_JOBS} element={<CaregiverJobs />} />
              <Route path="/caregiver/jobs" element={<Navigate to={ROUTES.CAREGIVER_JOBS} replace />} />
              <Route path={ROUTES.CAREGIVER_VISITS} element={<CaregiverVisitLogs />} />
              <Route path={ROUTES.CAREGIVER_CLIENTS} element={<CaregiverModulePage />} />
              <Route path={ROUTES.CAREGIVER_MESSAGES} element={<CaregiverModulePage />} />
              <Route path={ROUTES.CAREGIVER_ALERTS} element={<CaregiverModulePage />} />
              <Route path={ROUTES.CAREGIVER_CLOCK} element={<CaregiverClock />} />
              <Route path={ROUTES.CAREGIVER_LEAVES} element={<CaregiverLeaves />} />
              <Route path={ROUTES.CAREGIVER_DOCUMENTS} element={<CaregiverModulePage />} />
              <Route path={ROUTES.CAREGIVER_SUMMARY} element={<CaregiverSummary />} />
              <Route path={ROUTES.CAREGIVER_PAYMENTS} element={<CaregiverPayments />} />
              <Route path="/caregiver/payments" element={<Navigate to={ROUTES.CAREGIVER_PAYMENTS} replace />} />
              <Route path={ROUTES.CAREGIVER_TRAINING} element={<LmsMyCourses />} />
              <Route path={ROUTES.CAREGIVER_TRAINING_COURSE_VIEW} element={<LmsCourseView />} />
              <Route path={ROUTES.CAREGIVER_TRAINING_COURSE} element={<LmsCoursePlayer />} />
              <Route path={ROUTES.CAREGIVER_SETTINGS} element={<Profile />} />
              <Route path={ROUTES.CAREGIVER_PROFILE} element={<Profile />} />
            </Route>
          </Route>

          {/* Client portal — /client/* */}
          <Route element={<RoleRoute allowedRoles={[ROLES.CLIENT]} />}>
            <Route path={ROUTES.CLIENT_CARE_PLANS_PRINT_DRAFT} element={<CarePlanPrintPage />} />
            <Route path={ROUTES.CLIENT_PREFIX} element={<Navigate to={ROUTES.CLIENT_DASHBOARD} replace />} />
            <Route element={<ClientLayout />}>
              <Route path={ROUTES.CLIENT_DASHBOARD} element={<ClientDashboard />} />
              <Route path={ROUTES.CLIENT_CARE_PLANS} element={<ClientCarePlans />} />
              <Route path={ROUTES.CLIENT_CARE_PLAN_DETAIL} element={<ClientCarePlanDetail />} />
              <Route path={ROUTES.CLIENT_SCHEDULE} element={<ClientSchedule />} />
              <Route path={ROUTES.CLIENT_CAREGIVERS} element={<ClientCaregivers />} />
              <Route path={ROUTES.CLIENT_EVV_ENROLLMENTS} element={<ClientEvvEnrollments />} />
              <Route path={ROUTES.CLIENT_EVV_ENROLLMENT_DETAIL} element={<ClientEvvEnrollmentDetail />} />
              <Route path={ROUTES.CLIENT_EVV_VISITS} element={<ClientEvvVisits />} />
              <Route path={ROUTES.CLIENT_MESSAGES} element={<ClientModulePage />} />
              <Route path={ROUTES.CLIENT_DOCUMENTS} element={<ClientModulePage />} />
              <Route path={ROUTES.CLIENT_MEDICATIONS} element={<ClientModulePage />} />
              <Route path={ROUTES.CLIENT_INVOICES} element={<ClientModulePage />} />
              <Route path={ROUTES.CLIENT_PROFILE} element={<Profile />} />
              <Route path={ROUTES.CLIENT_HELP} element={<ClientModulePage />} />
            </Route>
          </Route>
        </Route>

        <Route element={<RegistrationLayout />}>
          <Route path={ROUTES.REGISTRATION_AGENCY_INFO} element={<AgencyInformation />} />
          <Route path={ROUTES.REGISTRATION_CREATE_ACCOUNT} element={<CreateAccount />} />
          <Route path={ROUTES.REGISTRATION_CONFIRMATION} element={<RegistrationConfirmation />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
