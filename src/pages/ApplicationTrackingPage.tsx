import { useEffect, useMemo, useState } from 'react';
import { MessageApplicationButton } from '@/components/messages/MessageApplicationButton';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle,
  Clock,
  MapPin,
  Star,
  TrendingUp,
  Video,
  XCircle,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatSalaryRange } from '@/lib/jobDisplay';
import { useJobs } from '@/context/JobContext';
import { humanizeEnum } from '@/lib/jobDisplay';
import { withdrawApplication, type ApplicationStatus } from '@/lib/services/jobService';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { AddedByCompanies } from '@/components/talent/AddedByCompanies';

/**
 * Jobseeker view of their applications and upcoming interviews.
 *
 * Statuses are the backend's uppercase enum values. The previous version
 * compared against lowercase strings such as 'shortlisted' and 'offer_received',
 * which never matched, so every counter displayed 0.
 */

const STATUS_CONFIG: Record<
  ApplicationStatus,
  { color: string; icon: JSX.Element; label: string }
> = {
  APPLIED: {
    color: 'bg-transparent text-foreground border-foreground/30',
    icon: <Clock className="h-4 w-4" />,
    label: 'Applied',
  },
  SHORTLISTED: {
    color: 'bg-foreground text-background border-transparent',
    icon: <CheckCircle className="h-4 w-4" />,
    label: 'Shortlisted',
  },
  INTERVIEW_SCHEDULED: {
    color: 'bg-warning/10 text-warning border-transparent',
    icon: <Calendar className="h-4 w-4" />,
    label: 'Interview Scheduled',
  },
  HIRED: {
    color: 'bg-success/10 text-success border-transparent',
    icon: <TrendingUp className="h-4 w-4" />,
    label: 'Hired',
  },
  REJECTED: {
    color: 'bg-destructive/10 text-destructive border-transparent',
    icon: <AlertCircle className="h-4 w-4" />,
    label: 'Not Selected',
  },
  WITHDRAWN: {
    color: 'bg-muted text-muted-foreground border-transparent',
    icon: <XCircle className="h-4 w-4" />,
    label: 'Withdrawn',
  },
};

const formatDate = (value?: string | null, pattern = 'dd MMM yyyy') => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : format(date, pattern);
};

export default function ApplicationTrackingPage() {
  const navigate = useNavigate();
  const {
    appliedJobs,
    isLoadingApplications,
    interviews,
    isLoadingInterviews,
    refreshApplications,
    refreshInterviews,
    savedJobs,
    isLoadingSaved,
    refreshSavedJobs,
    unsaveJob,
  } = useJobs();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = requestedTab === 'saved' || requestedTab === 'companies' ? requestedTab : 'applications';
  const [unsavingId, setUnsavingId] = useState<number | null>(null);

  const handleUnsave = async (jobId: number) => {
    setUnsavingId(jobId);
    try {
      await unsaveJob(jobId);
      showToast.success('Removed from saved jobs');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not remove the job'));
    } finally {
      setUnsavingId(null);
    }
  };

  // Statuses and interviews change on the employer side; fetch fresh on every visit.
  useEffect(() => {
    void refreshApplications();
    void refreshInterviews();
    void refreshSavedJobs();
  }, [refreshApplications, refreshInterviews, refreshSavedJobs]);
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null);

  const handleWithdraw = async (applicationId: number) => {
    if (!window.confirm('Withdraw this application? The employer will no longer consider it.')) return;
    setWithdrawingId(applicationId);
    try {
      await withdrawApplication(applicationId);
      await refreshApplications();
      showToast.success('Application withdrawn');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not withdraw the application'));
    } finally {
      setWithdrawingId(null);
    }
  };

  const [filterStatus, setFilterStatus] = useState<'all' | ApplicationStatus>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'oldest' | 'company'>('recent');

  const filteredApplications = useMemo(() => {
    let filtered = [...appliedJobs];

    if (filterStatus !== 'all') {
      filtered = filtered.filter((app) => app.applicationStatus === filterStatus);
    }

    filtered.sort((a, b) => {
      if (sortBy === 'company') return a.companyName.localeCompare(b.companyName);
      const left = new Date(a.appliedAt).getTime();
      const right = new Date(b.appliedAt).getTime();
      return sortBy === 'oldest' ? left - right : right - left;
    });

    return filtered;
  }, [appliedJobs, filterStatus, sortBy]);

  const stats = useMemo(
    () => ({
      total: appliedJobs.length,
      shortlisted: appliedJobs.filter((a) => a.applicationStatus === 'SHORTLISTED').length,
      interviewing: appliedJobs.filter((a) => a.applicationStatus === 'INTERVIEW_SCHEDULED')
        .length,
      hired: appliedJobs.filter((a) => a.applicationStatus === 'HIRED').length,
      rejected: appliedJobs.filter((a) => a.applicationStatus === 'REJECTED').length,
    }),
    [appliedJobs]
  );

  const upcomingInterviews = useMemo(() => {
    const now = Date.now();
    return interviews
      .filter(
        (interview) =>
          (interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED') &&
          new Date(interview.scheduledDatetime).getTime() > now
      )
      .sort(
        (a, b) =>
          new Date(a.scheduledDatetime).getTime() - new Date(b.scheduledDatetime).getTime()
      )
      .slice(0, 5);
  }, [interviews]);

  // Everything that has happened or been called off, newest first.
  const pastInterviews = useMemo(() => {
    const now = Date.now();
    return interviews
      .filter(
        (interview) =>
          interview.status === 'COMPLETED' ||
          interview.status === 'CANCELLED' ||
          new Date(interview.scheduledDatetime).getTime() <= now
      )
      .sort((a, b) => new Date(b.scheduledDatetime).getTime() - new Date(a.scheduledDatetime).getTime());
  }, [interviews]);
  const [showPast, setShowPast] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <p className="eyebrow mb-2">Your search</p>
          <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1] mb-2">Applications</h1>
          <p className="text-muted-foreground">
            Every application and interview in one place.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-px mb-8 overflow-hidden rounded-lg border border-border bg-border">
          {[
            { label: 'Applications', value: stats.total, tone: 'text-foreground' },
            { label: 'Shortlisted', value: stats.shortlisted, tone: 'text-foreground' },
            { label: 'Interviewing', value: stats.interviewing, tone: 'text-warning' },
            { label: 'Hired', value: stats.hired, tone: 'text-success' },
            { label: 'Not selected', value: stats.rejected, tone: 'text-destructive' },
          ].map((stat) => (
            <div key={stat.label} className="bg-card p-5">
              <p className="eyebrow">{stat.label}</p>
              <p className={`mt-3 font-display text-4xl ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Interviews: always shown, so "none yet" is distinguishable from "not loaded" */}
        <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Upcoming interviews
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoadingInterviews ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                upcomingInterviews.map((interview) => (
                  <div
                    key={interview.interviewId}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg border p-4"
                  >
                    <div>
                      <p className="font-semibold">{interview.jobTitle}</p>
                      <p className="text-sm text-muted-foreground">
                        {humanizeEnum(interview.interviewType)} interview
                      </p>
                      {interview.interviewerDetails && (
                        <p className="text-sm text-muted-foreground">
                          With {interview.interviewerDetails}
                        </p>
                      )}
                    </div>
                    <div className="text-sm md:text-right">
                      <p className="font-medium">
                        {formatDate(interview.scheduledDatetime, "dd MMM yyyy 'at' h:mm a")}
                      </p>
                      {interview.locationOrLink && (
                        <p className="flex items-center gap-1 text-muted-foreground md:justify-end">
                          <Video className="h-3 w-3" />
                          {/^https?:\/\//i.test(interview.locationOrLink) ? (
                            <a
                              href={interview.locationOrLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary underline underline-offset-2 break-all"
                            >
                              {interview.locationOrLink}
                            </a>
                          ) : (
                            interview.locationOrLink
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
              {!isLoadingInterviews && upcomingInterviews.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No upcoming interviews. When an employer schedules one, it appears here.
                </p>
              )}
              {pastInterviews.length > 0 && (
                <div className="pt-2">
                  <button className="text-sm underline text-muted-foreground" onClick={() => setShowPast((v) => !v)}>
                    {showPast ? 'Hide' : 'Show'} past interviews ({pastInterviews.length})
                  </button>
                  {showPast && (
                    <div className="mt-3 space-y-2">
                      {pastInterviews.map((interview) => (
                        <div key={interview.interviewId} className="flex flex-wrap justify-between gap-2 rounded-md border p-3 text-sm">
                          <span>
                            <span className="font-medium">{interview.jobTitle}</span>
                            <span className="text-muted-foreground"> · {humanizeEnum(interview.interviewType)}</span>
                          </span>
                          <span className="text-muted-foreground">
                            {formatDate(interview.scheduledDatetime, "dd MMM yyyy 'at' h:mm a")} · {humanizeEnum(interview.status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

        <Tabs
          value={tab}
          onValueChange={(value) => setSearchParams(value === 'applications' ? {} : { tab: value }, { replace: true })}
        >
          <TabsList className="mb-6">
            <TabsTrigger value="applications">Applications ({appliedJobs.length})</TabsTrigger>
            <TabsTrigger value="saved">Saved jobs ({savedJobs.length})</TabsTrigger>
            <TabsTrigger value="companies">Added by companies</TabsTrigger>
          </TabsList>

          <TabsContent value="companies">
            <AddedByCompanies />
          </TabsContent>

          <TabsContent value="applications">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <Select
            value={filterStatus}
            onValueChange={(value) => setFilterStatus(value as 'all' | ApplicationStatus)}
          >
            <SelectTrigger className="w-full sm:w-56">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {(Object.keys(STATUS_CONFIG) as ApplicationStatus[]).map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_CONFIG[status].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(value) => setSortBy(value as typeof sortBy)}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most recent</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="company">Company name</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Applications */}
        <div className="space-y-4">
          {isLoadingApplications ? (
            Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-32 w-full rounded-lg" />
            ))
          ) : filteredApplications.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Briefcase className="h-10 w-10 mx-auto mb-4 text-muted-foreground/50" />
                <h3 className="text-lg font-semibold mb-2">
                  {appliedJobs.length === 0
                    ? 'You have not applied to any jobs yet'
                    : 'No applications match this filter'}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {appliedJobs.length === 0
                    ? 'Browse open roles and submit your first application.'
                    : 'Try a different status filter.'}
                </p>
                {appliedJobs.length === 0 && (
                  <Button onClick={() => navigate('/find-jobs')}>Browse jobs</Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredApplications.map((application) => {
              const status =
                STATUS_CONFIG[application.applicationStatus] ?? STATUS_CONFIG.APPLIED;

              return (
                <Card
                  key={application.applicationId}
                  className="cursor-pointer transition-colors hover:border-primary/40"
                  onClick={() => navigate(`/job/${application.jobId}`)}
                >
                  <CardContent className="pt-6">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold">{application.jobTitle}</h3>
                        <p className="text-muted-foreground">{application.companyName}</p>

                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          {application.jobLocation && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {application.jobLocation}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Applied {formatDate(application.appliedAt)}
                          </span>
                          {application.ratingByEmployer != null && (
                            <span className="flex items-center gap-1">
                              <Star className="h-3 w-3 fill-foreground text-foreground" />
                              {application.ratingByEmployer}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <Badge className={`${status.color} flex items-center gap-1`}>
                          {status.icon}
                          {status.label}
                        </Badge>
                        <MessageApplicationButton
                          applicationId={application.applicationId}
                          label="Message employer"
                          variant="ghost"
                        />
                        {['APPLIED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED'].includes(
                          application.applicationStatus
                        ) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={withdrawingId === application.applicationId}
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleWithdraw(application.applicationId);
                            }}
                          >
                            {withdrawingId === application.applicationId ? 'Withdrawing…' : 'Withdraw'}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
          </TabsContent>

          <TabsContent value="saved">
            <div className="space-y-4">
              {isLoadingSaved && savedJobs.length === 0 ? (
                <Skeleton className="h-24 w-full rounded-lg" />
              ) : savedJobs.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Briefcase className="h-10 w-10 mx-auto mb-4 text-muted-foreground/50" />
                    <h3 className="text-lg font-semibold mb-2">No saved jobs</h3>
                    <p className="text-muted-foreground mb-4">
                      Tap the heart on any job to keep it here for later.
                    </p>
                    <Button onClick={() => navigate('/find-jobs')}>Browse jobs</Button>
                  </CardContent>
                </Card>
              ) : (
                savedJobs.map((saved) => (
                  <Card
                    key={saved.savedJobId ?? saved.jobId}
                    className="cursor-pointer transition-colors hover:border-primary/40"
                    onClick={() => navigate(`/job/${saved.jobId}`)}
                  >
                    <CardContent className="pt-6">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2">
                          <h3 className="text-lg font-semibold">{saved.jobTitle}</h3>
                          <p className="text-muted-foreground">{saved.companyName}</p>
                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                            {saved.jobLocation && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {saved.jobLocation}
                                {saved.isRemote && ' · Remote'}
                              </span>
                            )}
                            <span>{formatSalaryRange(saved.minSalary, saved.maxSalary)}</span>
                            {saved.applicationDeadline && (
                              <span>Apply by {formatDate(saved.applicationDeadline)}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          {saved.hasApplied ? (
                            <Badge variant="secondary">Applied</Badge>
                          ) : saved.jobStatus && saved.jobStatus !== 'ACTIVE' ? (
                            <Badge variant="secondary">No longer open</Badge>
                          ) : null}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={unsavingId === saved.jobId}
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleUnsave(saved.jobId);
                            }}
                          >
                            {unsavingId === saved.jobId ? 'Removing…' : 'Remove'}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <Footer />
    </div>
  );
}
