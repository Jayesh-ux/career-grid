import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Toaster } from "@/components/Toast";
import { queryClient } from "@/lib/react-query";
import { JobProvider } from "./context/JobContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProfileProvider } from "./context/ProfileContext";
import Index from "./pages/Index";
import FindJobs from "./pages/FindJobs";
import JobDetail from "./pages/JobDetail";
import Dashboard from "./pages/Dashboard";
import { CompaniesListPage } from "./pages/companies/index";
import NotFound from "./pages/NotFound";
import AuthPage from "./pages/AuthPage";
import ApplicationTrackingPage from "./pages/ApplicationTrackingPage";
import { JobseekerProfilePage } from "./pages/profile/jobseeker/me";
import { EmployerProfilePage } from "./pages/profile/employer/me";
import { WorkExperiencePage } from "./pages/profile/jobseeker/experience";
import { SkillsPage } from "./pages/profile/jobseeker/skills";
import { EducationPage } from "./pages/profile/jobseeker/education";
import { CompanyDetailPage } from "./pages/companies/[companyId]";
import Pricing from "./pages/Pricing";
import PostJob from "./pages/PostJob";
import { CompanySeatsPage } from "./pages/company/seats";
import { SubmitReviewPage } from "./pages/companies/reviews/new";
import { EmployerJobsPage } from "./pages/employer/EmployerJobsPage";
import { JobApplicantsPage } from "./pages/employer/JobApplicantsPage";
import { EmployerApplicantsPage } from "./pages/employer/EmployerApplicantsPage";
import { DirectoryPage } from "./pages/employer/DirectoryPage";
import { CompanyInsightsPage } from "./pages/company/insights";
import { CompanyAuditPage } from "./pages/company/audit";
import { CompanyTalentPage } from "./pages/company/talent";
import TalentOptOutPage from "./pages/talent/OptOut";
import TalentJoinPage from "./pages/talent/Join";
import JoinCompanyPage from "./pages/company/JoinCompany";
import { AdminConsole } from "./pages/admin/AdminConsole";
import { NotificationsPage } from "./pages/NotificationsPage";
import { MessagesPage } from "./pages/MessagesPage";
import { AlertsPage } from "./pages/AlertsPage";
import Header from "./components/Header";
import Footer from "./components/Footer";

type Role = "JOBSEEKER" | "EMPLOYER" | "SUPER_ADMIN";

/** Sends the user to their dashboard, explaining why, when a page is for the other role. */
function WrongRole({ role }: { role: Role }) {
  useEffect(() => {
    toast.info(
      role === "EMPLOYER" ? "That page is for employers." : role === "SUPER_ADMIN" ? "That page is for platform admins." : "That page is for jobseekers."
    );
  }, [role]);
  return <Navigate to="/dashboard" replace />;
}

/**
 * Gate for authenticated pages. Signed-out visitors go to /auth and come back here
 * after signing in; `role` restricts the page to jobseekers or employers.
 */
function PrivateRoute({ children, role }: { children: JSX.Element; role?: Role }) {
  const { token, user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null; // session is still being restored
  if (!token) return <Navigate to="/auth" replace state={{ from: location }} />;
  if (role && user?.userType && user.userType !== role) return <WrongRole role={role} />;
  return children;
}

/** Site header + footer for pages that don't render their own. */
function WithChrome({ children }: { children: JSX.Element }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

/** Signed-in page wrapped in the site chrome. */
const Page = ({ children, role }: { children: JSX.Element; role?: Role }) => (
  <PrivateRoute role={role}>
    <WithChrome>{children}</WithChrome>
  </PrivateRoute>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      {/* The site is always dark; Sonner's default light theme showed white toasts. */}
      <Toaster theme="light" richColors closeButton />
      <AuthProvider>
        <ProfileProvider autoLoad={false}>
          <JobProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/talent/opt-out/:token" element={<TalentOptOutPage />} />
                <Route path="/talent/join/:token" element={<TalentJoinPage />} />
                <Route path="/company/join/:token" element={<JoinCompanyPage />} />
                <Route path="/find-jobs" element={<FindJobs />} />
                {/* /jobs was a second, broken copy of /find-jobs; keep old links working. */}
                <Route path="/jobs" element={<Navigate to="/find-jobs" replace />} />
                <Route path="/job/:id" element={<JobDetail />} />
                <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
                <Route path="/applications" element={<PrivateRoute role="JOBSEEKER"><ApplicationTrackingPage /></PrivateRoute>} />
                <Route path="/alerts" element={<Page role="JOBSEEKER"><AlertsPage /></Page>} />
                <Route path="/notifications" element={<Page><NotificationsPage /></Page>} />
                <Route path="/messages" element={<Page><MessagesPage /></Page>} />
                
                {/* Profile Routes */}
                <Route path="/profile/jobseeker/me" element={<Page role="JOBSEEKER"><JobseekerProfilePage /></Page>} />
                <Route path="/profile/jobseeker/experience" element={<Page role="JOBSEEKER"><WorkExperiencePage /></Page>} />
                <Route path="/profile/jobseeker/skills" element={<Page role="JOBSEEKER"><SkillsPage /></Page>} />
                <Route path="/profile/jobseeker/education" element={<Page role="JOBSEEKER"><EducationPage /></Page>} />
                <Route path="/profile/employer/me" element={<Page role="EMPLOYER"><EmployerProfilePage /></Page>} />

                {/* Employer hiring pipeline */}
                <Route path="/employer/jobs" element={<Page role="EMPLOYER"><EmployerJobsPage /></Page>} />
                <Route path="/employer/applicants" element={<Page role="EMPLOYER"><EmployerApplicantsPage /></Page>} />
                <Route path="/employer/directory" element={<Page role="EMPLOYER"><DirectoryPage /></Page>} />
                <Route path="/employer/jobs/:jobId" element={<Page role="EMPLOYER"><JobApplicantsPage /></Page>} />
                <Route path="/employer/jobs/:jobId/edit" element={<PrivateRoute role="EMPLOYER"><PostJob /></PrivateRoute>} />
                
                {/* Subscriptions */}
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/post-job" element={<PrivateRoute role="EMPLOYER"><PostJob /></PrivateRoute>} />
                <Route path="/company/seats" element={<PrivateRoute role="EMPLOYER"><CompanySeatsPage /></PrivateRoute>} />
                <Route path="/company/insights" element={<Page role="EMPLOYER"><CompanyInsightsPage /></Page>} />
                <Route path="/company/audit" element={<Page role="EMPLOYER"><CompanyAuditPage /></Page>} />
                <Route path="/company/talent" element={<Page role="EMPLOYER"><CompanyTalentPage /></Page>} />

                {/* Platform super admin console */}
                <Route path="/admin/*" element={<Page role="SUPER_ADMIN"><AdminConsole /></Page>} />

                {/* Company Routes */}
                <Route path="/companies" element={<WithChrome><CompaniesListPage /></WithChrome>} />
                <Route path="/companies/:companyId" element={<WithChrome><CompanyDetailPage /></WithChrome>} />
                <Route path="/companies/:companyId/reviews/new" element={<Page role="JOBSEEKER"><SubmitReviewPage /></Page>} />
                
                {/* 404 */}
                <Route path="*" element={<WithChrome><NotFound /></WithChrome>} />
              </Routes>
            </BrowserRouter>
          </JobProvider>
        </ProfileProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
