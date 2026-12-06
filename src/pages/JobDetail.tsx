import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle,
  Clock,
  IndianRupee,
  Heart,
  MapPin,
  Users,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ApplicationModal from '@/components/job/ApplicationModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { useJobs } from '@/context/JobContext';
import { getJobById, hasAppliedToJob } from '@/lib/services/jobService';
import { formatExperience, formatPostedAt, formatSalaryRange, humanizeEnum } from '@/lib/jobDisplay';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { useMyJobseekerProfile } from '@/hooks/useProfile';

/**
 * Public job detail page.
 *
 * Fetches the job by id from the API. The previous JavaScript version looked the
 * job up inside the currently loaded search page and compared a string route
 * param against a numeric id, so it always rendered "Job Not Found"; it also
 * hardcoded `isAuthenticated = false`.
 */
export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const isEmployer = user?.userType === 'EMPLOYER';
  const { savedJobs, saveJob, unsaveJob, isSaving } = useJobs();

  const jobId = Number(id);
  const [showApplicationModal, setShowApplicationModal] = useState(false);

  const {
    data: job,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJobById(jobId),
    enabled: Number.isFinite(jobId) && jobId > 0,
  });

  const { data: applied, refetch: refetchApplied } = useQuery({
    queryKey: ['job-has-applied', jobId],
    queryFn: () => hasAppliedToJob(jobId),
    // Only jobseekers can apply; the endpoint rejects employers.
    enabled: isAuthenticated && !isEmployer && Number.isFinite(jobId) && jobId > 0,
  });

  // Applying needs a jobseeker profile; check up front instead of failing in the dialog.
  const isJobseeker = isAuthenticated && !isEmployer;
  const { data: myProfile, isLoading: profileLoading, isError: noProfile } = useMyJobseekerProfile({
    enabled: isJobseeker,
  });
  const needsProfile = isJobseeker && !profileLoading && (noProfile || !myProfile);

  const isSaved = savedJobs.some((entry) => entry.jobId === jobId);
  const hasApplied = Boolean(applied);

  // Job cards link here with ?apply=true from their "Apply Now" button.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (
      searchParams.get('apply') === 'true' &&
      isAuthenticated &&
      job?.jobStatus === 'ACTIVE' &&
      applied === false &&
      !needsProfile
    ) {
      setShowApplicationModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, isAuthenticated, job, applied, needsProfile]);

  const handleToggleSave = async () => {
    if (!isAuthenticated) {
      showToast.error('Please sign in to save jobs.');
      navigate('/auth', { state: { from: location } });
      return;
    }

    try {
      if (isSaved) {
        await unsaveJob(jobId);
        showToast.success('Removed from saved jobs.');
      } else {
        await saveJob(jobId);
        showToast.success('Saved to your list.');
      }
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not update your saved jobs'));
    }
  };

  const handleApplyClick = () => {
    if (!isAuthenticated) {
      showToast.error('Please sign in to apply.');
      navigate('/auth', { state: { from: { pathname: location.pathname, search: '?apply=true' } } });
      return;
    }
    setShowApplicationModal(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-10 space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Footer />
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-3xl sm:text-4xl leading-tight mb-4">Job not found</h1>
          <p className="text-muted-foreground mb-8">
            This role may have been closed or removed.
          </p>
          <Button onClick={() => navigate('/find-jobs')}>Browse All Jobs</Button>
        </div>
        <Footer />
      </div>
    );
  }

  const skills = (job.skills ?? []).filter((skill) => !!skill.skillName);

  const deadlinePassed =
    !!job.applicationDeadline && new Date(`${job.applicationDeadline}T23:59:59`) < new Date();
  const closedReason =
    job.jobStatus && job.jobStatus !== 'ACTIVE'
      ? 'This job is no longer accepting applications'
      : deadlinePassed
        ? 'Applications closed'
        : null;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8">
        <Button variant="ghost" className="mb-6" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <h1 className="text-4xl sm:text-5xl leading-[1.08]">{job.jobTitle}</h1>
                    <div className="text-muted-foreground mt-1 flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      {job.companyName || 'Confidential'}
                      {job.employerVerified && (
                        <Badge
                          variant="secondary"
                          className="gap-1 text-success"
                          title={`This recruiter was confirmed by ${job.companyName}`}
                        >
                          <BadgeCheck className="h-3 w-3" />
                          Verified recruiter
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {!isEmployer && (
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={handleToggleSave}
                      disabled={isSaving}
                      aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
                    >
                      <Heart className={`h-4 w-4 ${isSaved ? 'fill-primary text-primary' : ''}`} />
                    </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground pt-4">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {job.jobLocation}
                    {job.isRemote && ' · Remote'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-4 w-4" />
                    {humanizeEnum(job.employmentType)}
                  </span>
                  <span className="flex items-center gap-1">
                    <IndianRupee className="h-4 w-4" />
                    {formatSalaryRange(job.minSalary, job.maxSalary)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {formatPostedAt(job.postedAt)}
                  </span>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                <section>
                  <h2 className="eyebrow mb-3 border-b border-border pb-2">About the role</h2>
                  <p className="text-muted-foreground whitespace-pre-line">
                    {job.jobDescription}
                  </p>
                </section>

                {job.jobRequirements && (
                  <section>
                    <h2 className="eyebrow mb-3 border-b border-border pb-2">Requirements</h2>
                    <p className="text-muted-foreground whitespace-pre-line">
                      {job.jobRequirements}
                    </p>
                  </section>
                )}

                {skills.length > 0 && (
                  <section>
                    <h2 className="eyebrow mb-3 border-b border-border pb-2">Skills</h2>
                    <div className="flex flex-wrap gap-2">
                      {skills.map((skill) => (
                        <Badge key={skill.skillId} variant="secondary">
                          {skill.skillName}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6 space-y-4">
                {isEmployer ? (
                  <Button className="w-full" variant="outline" onClick={() => navigate('/employer/jobs')}>
                    Manage in My Jobs
                  </Button>
                ) : hasApplied ? (
                  <div className="space-y-2">
                    <Button className="w-full" disabled>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Application submitted
                    </Button>
                    <Button className="w-full" variant="outline" onClick={() => navigate('/applications')}>
                      Track in My Applications
                    </Button>
                  </div>
                ) : closedReason ? (
                  <Button className="w-full" disabled>
                    {closedReason}
                  </Button>
                ) : needsProfile ? (
                  <div className="space-y-2">
                    <Button className="w-full" onClick={() => navigate('/profile/jobseeker/me')}>
                      Create your profile to apply
                    </Button>
                    <p className="text-xs text-muted-foreground text-center">
                      Employers see your profile with your application.
                    </p>
                  </div>
                ) : (
                  <Button className="w-full" onClick={handleApplyClick}>
                    Apply now
                  </Button>
                )}

                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Openings
                    </dt>
                    <dd className="font-medium">{job.numberOfOpenings}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground flex items-center gap-2">
                      <Briefcase className="h-4 w-4" />
                      Experience
                    </dt>
                    <dd className="font-medium">
                      {formatExperience(job.minExperienceYears, job.maxExperienceYears) || '—'}
                    </dd>
                  </div>
                  {job.applicationDeadline && (
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground flex items-center gap-2">
                        <CalendarClock className="h-4 w-4" />
                        Apply by
                      </dt>
                      <dd className="font-medium">
                        {new Date(job.applicationDeadline).toLocaleDateString('en-IN')}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Applicants</dt>
                    <dd className="font-medium">{job.applicationsCount}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Footer />

      <ApplicationModal
        isOpen={showApplicationModal}
        onClose={() => setShowApplicationModal(false)}
        job={{ jobId, title: job.jobTitle }}
        onApplied={() => void refetchApplied()}
      />
    </div>
  );
}
