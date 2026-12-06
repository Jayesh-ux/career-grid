import React, { useMemo, useState } from 'react';
import type { AuthUser } from '@/context/AuthContext';
import { contactHref } from '@/lib/contact';
import { Link } from 'react-router-dom';
import { useProfile } from '@/context/ProfileContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Home, RefreshCw, Edit, Briefcase, GraduationCap, Award, MapPin, Shield,
  Calendar, IndianRupee, Clock, Building2, Users, FileText, CreditCard,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useMyCompanies, useMyEntitlement } from '@/hooks/useSubscription';
import { useMyEmployerProfile } from '@/hooks/useEmployerProfile';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getEmployerApplicationStats, getUpcomingInterviews } from '@/lib/services/jobService';
import OtpModal from '@/components/auth/OtpModal';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { getCurrentUser } from '@/lib/services/userService';
import { formatExperienceMonths, formatMonthYear, formatScore, label } from '@/lib/labels';

// Role constants matching backend API
const ROLES = {
  JOBSEEKER: 'JOBSEEKER',
  EMPLOYER: 'EMPLOYER',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

export default function Dashboard() {
  const { user, updateMe, requestEmailVerification, verifyUpdatedEmail, changePassword, deactivate, logout } = useAuth();
  const { jobseekerProfile, workExperience = [], education = [], skills = [], completionPercentage, refreshProfile } = useProfile();
  const profile = jobseekerProfile;
  const isVerified = !!(user?.isVerified ?? (user as (AuthUser & { is_verified?: boolean }) | null)?.is_verified ?? false);

  // Determine user role
  const userRole = user?.userType || '';
  const isJobseeker = userRole === ROLES.JOBSEEKER;
  const isEmployer = userRole === ROLES.EMPLOYER;
  const isAdmin = [ROLES.COMPANY_ADMIN, ROLES.SUPER_ADMIN].includes(userRole);

  const [showPhoneOtp, setShowPhoneOtp] = useState(false);
  const [requestingOtp, setRequestingOtp] = useState(false);

  const onRequestPhoneOtp = async () => {
    if (requestingOtp) return;
    setRequestingOtp(true);
    try {
      // AuthContext shows the success/error toast.
      await requestEmailVerification();
      setShowPhoneOtp(true);
    } catch {
      // already reported
    } finally {
      setRequestingOtp(false);
    }
  };

  React.useEffect(() => {
    // ProfileProvider does not auto-load, so fetch the jobseeker's data on every visit.
    if (isJobseeker) {
      void refreshProfile();
    }
  }, [isJobseeker, refreshProfile]);


  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1] text-foreground">Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              {isJobseeker && `Welcome back, ${profile?.firstName || user?.name || 'User'}!`}
              {isEmployer && `Welcome, ${user?.name || 'Employer'}! Manage your company and job postings.`}
              {isAdmin && `Admin Console - ${user?.name || 'Administrator'}`}
              {!isJobseeker && !isEmployer && !isAdmin && `Welcome, ${user?.name || 'User'}!`}
            </p>
          </div>
          <Link to="/" className="inline-block">
            <Button variant="outline" className="flex items-center gap-2">
              <Home className="w-4 h-4" />
              Home
            </Button>
          </Link>
        </div>

        {/* Role-specific content */}
        {isJobseeker ? (
          <JobseekerDashboard
            profile={profile}
            workExperience={workExperience}
            education={education}
            skills={skills}
            completionPercentage={completionPercentage ?? 0}
            isVerified={isVerified}
            refreshProfile={refreshProfile}
            onRequestPhoneOtp={onRequestPhoneOtp}
            requestingOtp={requestingOtp}
            userRole={userRole}
          />
        ) : isEmployer ? (
          <EmployerDashboard user={user} />
        ) : isAdmin ? (
          <AdminDashboard user={user} />
        ) : (
          <GenericDashboard user={user} />
        )}

        {/* Common Settings Section - visible to all roles */}
        <div className="mt-8 space-y-6">
          {/* Account Settings */}
          <AccountSettingsCard
            user={user}
            onUpdateUser={updateMe}
            onChangePassword={changePassword}
            onDeactivate={deactivate}
            onLogout={logout}
          />
        </div>
      </main>
      <Footer />

      {/* The code sent by "Verify email" is entered here. */}
      <OtpModal
        open={showPhoneOtp}
        onClose={() => setShowPhoneOtp(false)}
        onSubmit={async (otp) => {
          await verifyUpdatedEmail(otp);
          setShowPhoneOtp(false);
        }}
        onResend={() => requestEmailVerification()}
        email={user?.email}
        title="Verify your email"
      />
    </div>
  );
}

/**
 * JOBSEEKER DASHBOARD
 * Displays profile, work experience, education, and skills
 */
type ProfileState = ReturnType<typeof useProfile>;

function JobseekerDashboard({
  profile,
  workExperience,
  education,
  skills,
  completionPercentage,
  isVerified,
  refreshProfile,
  onRequestPhoneOtp,
  requestingOtp,
  userRole,
}: {
  profile: ProfileState['jobseekerProfile'];
  workExperience: NonNullable<ProfileState['workExperience']>;
  education: NonNullable<ProfileState['education']>;
  skills: NonNullable<ProfileState['skills']>;
  completionPercentage: number;
  isVerified: boolean;
  refreshProfile: () => void;
  onRequestPhoneOtp: () => void;
  requestingOtp: boolean;
  userRole: string;
}) {
  const navigate = useNavigate();
  const profileCompletion = completionPercentage;

  const formatSalary = (amount: number | undefined) => {
    if (!amount) return 'Not specified';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
  };

  const formatDate = (dateString: string | undefined) => formatMonthYear(dateString) || '—';

  if (!profile) {
    return (
      <Card className="bg-card">
        <CardContent className="p-8 text-center space-y-4">
          <h2 className="font-display text-3xl text-foreground">Create your jobseeker profile</h2>
          <p className="text-muted-foreground">
            You need a profile before you can add experience, education and skills or apply for jobs.
          </p>
          <Button onClick={() => navigate('/profile/jobseeker/me')}>
            Create profile
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Sidebar - Profile Card */}
      <aside className="lg:col-span-4">
        <Card className="bg-card overflow-hidden sticky top-4">
          <div className="h-20 bg-foreground" aria-hidden="true"></div>
          <CardContent className="flex flex-col items-center text-center gap-4 -mt-12 relative px-6 pb-6">
            <div className="relative">
              <Avatar className="h-28 w-28 border-4 border-card ring-1 ring-foreground/20">
                {profile?.profilePicture ? (
                  <AvatarImage src={profile.profilePicture} alt={profile.firstName || 'Profile'} />
                ) : (
                  <AvatarFallback className="font-display text-3xl bg-paper-deep text-foreground">
                    {(profile?.firstName || 'U').charAt(0).toUpperCase()}
                  </AvatarFallback>
                )}
              </Avatar>
              {isVerified && (
                <div className="absolute -bottom-1 -right-1 bg-success rounded-full p-1.5 border-2 border-card">
                  <Shield className="w-4 h-4 text-success-foreground" />
                </div>
              )}
            </div>

            <div className="w-full">
              <h3 className="font-display text-2xl text-foreground">
                {profile?.firstName} {profile?.lastName}
              </h3>
              <div className="flex items-center justify-center gap-1 mt-1 text-sm text-muted-foreground">
                <MapPin className="w-3.5 h-3.5" />
                <span>{profile?.currentLocation || 'Location not set'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2">
              {isVerified ? (
                <Badge className="bg-success/10 text-success border-0">
                  ✓ Verified
                </Badge>
              ) : (
                <>
                  <Badge variant="outline" className="border-border">Not verified</Badge>
                  <Button 
                    onClick={onRequestPhoneOtp} 
                    disabled={requestingOtp} 
                    size="sm" 
                   
                  >
                    {requestingOtp ? 'Sending…' : 'Verify email'}
                  </Button>
                </>
              )}
            </div>

            <div className="w-full mt-4 p-4 bg-popover rounded-xl border border-border">
              <p className="text-xs font-semibold text-muted-foreground mb-2">Profile completion</p>
              <div className="w-full bg-input rounded-full h-3 overflow-hidden">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${profileCompletion}%` }}
                />
              </div>
              <p className="text-right text-sm font-bold text-foreground mt-2">{profileCompletion}%</p>
            </div>

            {/* Quick Stats */}
            <div className="w-full grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-border">
              <div className="text-center">
                <Briefcase className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">Experience</p>
                <p className="text-sm font-bold text-foreground">{workExperience?.length || 0}</p>
              </div>
              <div className="text-center">
                <GraduationCap className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">Education</p>
                <p className="text-sm font-bold text-foreground">{education?.length || 0}</p>
              </div>
              <div className="text-center">
                <Award className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">Skills</p>
                <p className="text-sm font-bold text-foreground">{skills?.length || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </aside>

      {/* Right Content Area */}
      <div className="lg:col-span-8 space-y-6">
        {/* Profile Summary */}
        <Card className="bg-card">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-3xl text-foreground mb-2">
                  {profile?.firstName} {profile?.lastName}
                </h2>
                <p className="text-muted-foreground leading-relaxed">
                  {profile?.bio || 'Add a professional summary to your profile to stand out to employers'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button 
                  onClick={refreshProfile} 
                  variant="outline" 
                  className="hover:border-foreground/60 transition-colors group"
                >
                  <RefreshCw className="w-4 h-4 mr-2 group-hover:rotate-180 transition-transform duration-500" />
                  Refresh
                </Button>
                <Button 
                 
                  onClick={() => navigate('/profile/jobseeker/me')}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </Button>
              </div>
            </div>

            {/* Profile Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
              <div className="flex items-center gap-3">
                <IndianRupee className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Current Salary</p>
                  <p className="text-sm font-semibold text-foreground">
                    {formatSalary(profile?.currentSalary)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <IndianRupee className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Expected Salary</p>
                  <p className="text-sm font-semibold text-foreground">
                    {formatSalary(profile?.expectedSalary)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Notice Period</p>
                  <p className="text-sm font-semibold text-foreground">
                    {label(profile?.noticePeriod) || 'Not specified'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Briefcase className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Total Experience</p>
                  <p className="text-sm font-semibold text-foreground">
                    {formatExperienceMonths(profile?.totalExperienceMonths) || 'Not specified'}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Work Experience */}
        <Card className="bg-card">
          <CardHeader className="border-b border-border">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-muted-foreground" />
                Work Experience
              </CardTitle>
              <Button size="sm" onClick={() => navigate('/profile/jobseeker/experience')}>
                Add Experience
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {workExperience?.length > 0 ? (
              <div className="space-y-4">
                {workExperience.map((exp, idx) => (
                  <div key={idx} className="flex gap-4 p-4 rounded-md border border-border bg-background/60 hover:bg-muted transition-colors">
                    <div className="flex-shrink-0">
                      <div className="w-12 h-12 rounded-md border border-foreground/15 bg-paper-deep flex items-center justify-center font-display text-lg text-foreground">
                        {exp.companyName?.charAt(0).toUpperCase() || 'C'}
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-foreground">{exp.jobTitle}</h4>
                      <p className="text-sm text-muted-foreground">{exp.companyName}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(exp.startDate)} - {exp.isCurrent ? 'Present' : formatDate(exp.endDate)}
                        </span>
                        {exp.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {exp.location}
                          </span>
                        )}
                      </div>
                      {exp.jobDescription && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{exp.jobDescription}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Briefcase className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                <p>No work experience added yet</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate('/profile/jobseeker/experience')}>
                  Add your first experience
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Education */}
        <Card className="bg-card">
          <CardHeader className="border-b border-border">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-muted-foreground" />
                Education
              </CardTitle>
              <Button size="sm" onClick={() => navigate('/profile/jobseeker/education')}>
                Add Education
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {education?.length > 0 ? (
              <div className="space-y-4">
                {education.map((edu, idx) => (
                  <div key={idx} className="flex gap-4 p-4 rounded-md border border-border bg-background/60 hover:bg-muted transition-colors">
                    <div className="flex-shrink-0">
                      <div className="w-12 h-12 rounded-md border border-foreground/15 bg-paper-deep flex items-center justify-center text-foreground">
                        <GraduationCap className="w-6 h-6" />
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-foreground">{edu.degree}</h4>
                      <p className="text-sm text-muted-foreground">{edu.institutionName}</p>
                      {edu.fieldOfStudy && (
                        <p className="text-sm text-muted-foreground">{edu.fieldOfStudy}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(edu.startDate)} - {edu.isCurrent ? 'Present' : formatDate(edu.endDate)}
                        </span>
                        {edu.percentageOrCgpa != null && (
                          <span className="font-semibold text-foreground">
                            {formatScore(edu.percentageOrCgpa)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <GraduationCap className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                <p>No education added yet</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate('/profile/jobseeker/education')}>
                  Add your education
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Skills */}
        <Card className="bg-card">
          <CardHeader className="border-b border-border">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Award className="w-5 h-5 text-muted-foreground" />
                Skills
              </CardTitle>
              <Button size="sm" onClick={() => navigate('/profile/jobseeker/skills')}>
                Add Skill
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {skills?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, idx) => (
                  <Badge 
                    key={idx} 
                    variant="secondary" 
                    className="px-3 py-1.5 text-sm bg-secondary text-foreground hover:bg-paper-deep"
                  >
                    {skill.skillName}
                    {skill.proficiencyLevel && (
                      <span className="ml-2 text-xs opacity-70">
                        • {label(skill.proficiencyLevel)}
                      </span>
                    )}
                  </Badge>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Award className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                <p>No skills added yet</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate('/profile/jobseeker/skills')}>
                  Add your skills
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/**
 * EMPLOYER DASHBOARD
 * Displays company profile and job posting management
 */
/**
 * EMPLOYER DASHBOARD
 *
 * Shows the company-wide subscription the employer's seat entitles them to, along
 * with real posting usage. These tiles used to be hardcoded zeros.
 */
function EmployerDashboard({ user }: { user: AuthUser | null }) {
  const navigate = useNavigate();
  const { data: entitlement, isLoading } = useMyEntitlement();
  const { data: myCompanies = [] } = useMyCompanies();
  const { data: employerProfile, isLoading: profileLoading, isError: noProfile } = useMyEmployerProfile();
  const isCompanyAdmin = myCompanies.length > 0;
  // A recruiter in a company someone else administers.
  const isMember = !!employerProfile?.companyId && !isCompanyAdmin;
  const isIndependent = !!employerProfile && !employerProfile.companyId;
  const canPost = entitlement?.canPostJob !== false;

  const hasProfile = !!employerProfile;
  const { data: appStats } = useQuery({
    queryKey: ['employer-application-stats'],
    queryFn: getEmployerApplicationStats,
    enabled: hasProfile,
  });
  const { data: upcoming = [] } = useQuery({
    queryKey: ['employer-upcoming-interviews'],
    queryFn: getUpcomingInterviews,
    enabled: hasProfile,
  });
  const tiles = [
    { label: 'Active postings', value: entitlement?.jobsUsed ?? 0, to: '/employer/jobs' },
    { label: 'Total applicants', value: appStats?.totalApplications ?? 0, to: '/employer/applicants' },
    { label: 'New to review', value: appStats?.appliedCount ?? 0, to: '/employer/applicants?status=APPLIED' },
    { label: 'Upcoming interviews', value: upcoming.length, to: '/employer/applicants?status=INTERVIEW_SCHEDULED' },
  ];

  const limitLabel =
    entitlement?.jobPostingLimit == null ? 'Unlimited' : String(entitlement.jobPostingLimit);

  if (!profileLoading && (noProfile || !employerProfile)) {
    return (
      <Card className="bg-card">
        <CardContent className="p-8 text-center space-y-4">
          <h2 className="font-display text-3xl text-foreground">Set up your employer profile</h2>
          <p className="text-muted-foreground">
            Join your company's team, or post as an independent recruiter. Is your company new to CareerGrid? Contact us to get it set up.
          </p>
          <Button onClick={() => navigate('/profile/employer/me')}>
            Set up profile
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-4">
        {tiles.map((tile) => (
          <button
            key={tile.label}
            onClick={() => navigate(tile.to)}
            className="rounded-lg border border-border bg-card p-5 text-left transition-colors hover:border-foreground/60"
          >
            <p className="eyebrow">{tile.label}</p>
            <p className="mt-3 font-display text-4xl text-foreground">{tile.value}</p>
          </button>
        ))}
      </div>

      <Card className="lg:col-span-8 bg-card">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-muted-foreground" />
            Company Management
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-4">
            <p className="text-muted-foreground">
              Manage your company profile, job postings, and candidate applications.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate('/profile/employer/me')}>
                Employer Profile
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/post-job')}
                disabled={!canPost}
                title={canPost ? undefined : 'Your posting allowance is used up'}
              >
                Post a Job
              </Button>
              <Button variant="outline" onClick={() => navigate('/employer/jobs')}>
                My Jobs
              </Button>
              <Button variant="outline" onClick={() => navigate('/employer/applicants')}>
                All Applicants
              </Button>
              {isCompanyAdmin && (
                <>
                  <Button variant="outline" onClick={() => navigate('/company/insights')}>
                    Team insights
                  </Button>
                  <Button variant="outline" onClick={() => navigate('/company/seats')}>
                    Team &amp; seats
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-4 bg-card">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-muted-foreground" />
            Subscription
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {isLoading ? (
            <Skeleton className="h-28 w-full" />
          ) : !entitlement ? (
            <p className="text-sm text-muted-foreground text-center">
              Create an employer profile to see your plan.
            </p>
          ) : (
            <>
              <div className="text-center">
                <p className="font-display text-3xl capitalize text-foreground">{entitlement.planName?.toLowerCase()}</p>
                <p className="text-xs text-muted-foreground">
                  {entitlement.source === 'COMPANY'
                    ? 'Shared from your company'
                    : 'Default free plan'}
                </p>
              </div>

              {/*
                Explains *why* they are on the free plan when they belong to a company —
                usually because the admin has not accepted them yet.
              */}
              {entitlement.source === 'FREE' && isMember && (
                <p className="text-xs text-muted-foreground text-center">
                  {employerProfile?.isVerified
                    ? `Ask your ${employerProfile.companyName} administrator for a seat on the company plan.`
                    : 'Waiting for your company administrator to accept you and assign a seat.'}
                </p>
              )}

              <div className="text-center">
                <p className="font-display text-3xl text-foreground">
                  {entitlement.jobsUsed} / {limitLabel}
                </p>
                <p className="text-xs text-muted-foreground">Active job postings</p>
              </div>

              {entitlement.endDate && (
                <p className="text-xs text-muted-foreground text-center">
                  Renews {new Date(entitlement.endDate).toLocaleDateString('en-IN')}
                </p>
              )}

              {!entitlement.canPostJob && (
                <p className="text-xs text-destructive text-center">
                  You have used your full posting allowance.
                </p>
              )}

              {entitlement.source === 'FREE' && isCompanyAdmin && (
                <p className="text-xs text-muted-foreground text-center">
                  Your company has no active plan. The CareerGrid team can set one up for your team.
                </p>
              )}

              {/* Plans are bought per company, by its administrator. */}
              {entitlement.source === 'FREE' && isCompanyAdmin && (
                <Button className="w-full" size="sm" asChild>
                  <a href={contactHref({ topic: 'plan' })}>Contact us about a plan</a>
                </Button>
              )}
              {isIndependent && (
                <p className="text-xs text-muted-foreground text-center">
                  Plans are for companies. Independent recruiters post on the FREE plan.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * ADMIN DASHBOARD
 * Displays system administration controls
 */
function AdminDashboard({ user }: { user: AuthUser | null }) {
  const navigate = useNavigate();
  return (
    <Card className="bg-card">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-muted-foreground" />
          Platform administration
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <p className="text-muted-foreground">
          Signed in as {user?.name || user?.email}. Oversee companies, subscriptions, users, jobs and reviews from the admin console.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate('/admin')}>Open admin console</Button>
          <Button variant="outline" onClick={() => navigate('/admin/reviews')}>Moderation queue</Button>
          <Button variant="outline" onClick={() => navigate('/admin/companies')}>Companies</Button>
        </div>
        <p className="text-xs text-muted-foreground">
          If this account was created from ADMIN_BOOTSTRAP_* settings, change its password below.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * GENERIC DASHBOARD
 * Fallback for unrecognized roles
 */
function GenericDashboard({ user }: { user: AuthUser | null }) {
  return (
    <Card className="bg-card">
      <CardContent className="p-6">
        <p className="text-muted-foreground">
          Welcome, {user?.name}! Your role is {user?.userType}. Dashboard features are being customized for your role.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * ACCOUNT SETTINGS CARD
 * Common to all roles: account details, password change, deactivation.
 * AuthContext already shows success/error toasts for these calls, so none here.
 */
function AccountSettingsCard({
  user,
  onUpdateUser,
  onChangePassword,
  onDeactivate,
  onLogout,
}: {
  user: AuthUser | null;
  onUpdateUser: (data: { name?: string; phone?: string }) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onDeactivate: (password: string, reason?: string) => Promise<void>;
  onLogout: () => void;
}) {
  // The stored session has no phone number, so read the account from the server.
  const queryClient = useQueryClient();
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });
  // The server stores numbers as +91XXXXXXXXXX; the form edits the 10 local digits.
  const localPhone = (me?.phone ?? '').replace(/^\+?91(?=\d{10}$)/, '');
  const [details, setDetails] = useState({ name: '', phone: '' });
  const [savingDetails, setSavingDetails] = useState(false);
  React.useEffect(() => {
    setDetails({ name: me?.name ?? user?.name ?? '', phone: localPhone });
  }, [me, user?.name, localPhone]);

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivatePwd, setDeactivatePwd] = useState('');
  const [deactivating, setDeactivating] = useState(false);

  const phoneValid = !details.phone || /^[6-9]\d{9}$/.test(details.phone);
  const detailsChanged =
    details.name.trim() !== (me?.name ?? user?.name ?? '') || details.phone !== localPhone;

  const saveDetails = async () => {
    if (!details.name.trim() || !phoneValid || savingDetails) return;
    setSavingDetails(true);
    try {
      await onUpdateUser({ name: details.name.trim(), phone: details.phone || undefined });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    } catch {
      // toast shown by AuthContext
    } finally {
      setSavingDetails(false);
    }
  };

  const pwdMismatch = !!pwd.confirm && pwd.confirm !== pwd.newPassword;
  const pwdTooShort = !!pwd.newPassword && pwd.newPassword.length < 8;
  const canChangePwd =
    !!pwd.currentPassword && !!pwd.newPassword && !pwdMismatch && !pwdTooShort && pwd.confirm === pwd.newPassword;

  const changePwd = async () => {
    if (!canChangePwd || changingPwd) return;
    setChangingPwd(true);
    try {
      await onChangePassword(pwd.currentPassword, pwd.newPassword);
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
    } catch {
      // toast shown by AuthContext
    } finally {
      setChangingPwd(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!deactivatePwd || deactivating) return;
    setDeactivating(true);
    try {
      await onDeactivate(deactivatePwd, 'User requested');
      setDeactivateOpen(false);
    } catch {
      // toast shown by AuthContext
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <>
      {/* Account details */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Account details</CardTitle>
        </CardHeader>
        <CardContent className="p-6 pt-0">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="account-name">Name</Label>
              <Input id="account-name" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-phone">Mobile number</Label>
              <Input
                id="account-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={details.phone}
                onChange={(e) => setDetails({ ...details, phone: e.target.value.replace(/\D/g, '') })}
              />
              {!phoneValid && <p className="text-xs text-destructive">Enter a 10-digit Indian mobile number.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-email">Email</Label>
              <Input id="account-email" value={me?.email ?? user?.email ?? ''} disabled />
            </div>
          </div>
          <Button
            className="mt-4"
            onClick={saveDetails}
            disabled={!detailsChanged || !details.name.trim() || !phoneValid || savingDetails}
          >
            {savingDetails ? 'Saving…' : 'Save details'}
          </Button>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Change password</CardTitle>
        </CardHeader>
        <CardContent className="p-6 pt-0">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                value={pwd.currentPassword}
                onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={pwd.newPassword}
                onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              />
              {pwdTooShort && <p className="text-xs text-destructive">At least 8 characters.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={pwd.confirm}
                onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
              />
              {pwdMismatch && <p className="text-xs text-destructive">Passwords don't match.</p>}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Button onClick={changePwd} disabled={!canChangePwd || changingPwd}>
              {changingPwd ? 'Changing…' : 'Change Password'}
            </Button>
            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={showPwd} onChange={(e) => setShowPwd(e.target.checked)} />
              Show passwords
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Security Actions */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Security</CardTitle>
        </CardHeader>
        <CardContent className="p-6 pt-0">
          <div className="flex gap-3">
            <Button variant="destructive" onClick={() => { setDeactivatePwd(''); setDeactivateOpen(true); }}>
              Deactivate Account
            </Button>
            <Button variant="secondary" onClick={onLogout}>
              Logout
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={deactivateOpen} onOpenChange={(open) => !deactivating && setDeactivateOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate your account?</AlertDialogTitle>
            <AlertDialogDescription>
              You'll be signed out and won't be able to sign in again with this account. Your profile and
              applications stop being visible to others. Enter your password to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="deactivate-password">Password</Label>
            <Input
              id="deactivate-password"
              type="password"
              autoComplete="current-password"
              value={deactivatePwd}
              onChange={(e) => setDeactivatePwd(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void confirmDeactivate()}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivating}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={confirmDeactivate} disabled={!deactivatePwd || deactivating}>
              {deactivating ? 'Deactivating…' : 'Deactivate'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
