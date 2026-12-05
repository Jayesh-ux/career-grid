/**
 * Employer "My jobs" (/employer/jobs): every job the employer posted, with status
 * controls and a way into each job's applicants.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, MapPin, Pencil, Plus, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getMyJobs, updateJobStatus, type JobResponse } from '@/lib/services/jobService';
import { toArray } from '@/lib/pagination';
import { formatPostedAt, humanizeEnum } from '@/lib/jobDisplay';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { useMyEntitlement } from '@/hooks/useSubscription';

type JobStatus = 'ACTIVE' | 'PAUSED' | 'CLOSED';

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: 'bg-success/10 text-success border-transparent',
  PAUSED: 'bg-warning/10 text-warning border-transparent',
  CLOSED: 'bg-muted text-muted-foreground border-transparent',
};

const TABS = ['ALL', 'ACTIVE', 'PAUSED', 'CLOSED'] as const;

export function EmployerJobsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['my-jobs'],
    queryFn: () => getMyJobs(0, 100),
  });
  const allJobs = toArray<JobResponse>(data);
  const [tab, setTab] = useState<(typeof TABS)[number]>('ALL');
  const jobs = tab === 'ALL' ? allJobs : allJobs.filter((job) => job.jobStatus === tab);

  // Reopening a job uses a posting slot, same as a new posting.
  const { data: entitlement } = useMyEntitlement();
  const atLimit = entitlement?.canPostJob === false;
  const limitHint = atLimit
    ? `You're using all ${entitlement?.jobPostingLimit} active postings on the ${entitlement?.planName} plan. Pause or close a job first.`
    : undefined;

  const statusMutation = useMutation({
    mutationFn: ({ jobId, status }: { jobId: number; status: JobStatus }) => updateJobStatus(jobId, status),
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['my-entitlement'] });
      showToast.success(
        status === 'ACTIVE' ? 'Job reopened' : status === 'PAUSED' ? 'Job paused' : 'Job closed'
      );
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not update the job')),
  });

  const setStatus = (jobId: number, status: JobStatus) => statusMutation.mutate({ jobId, status });

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">My jobs</h1>
          <p className="text-muted-foreground mt-1">Manage your postings and review applicants.</p>
        </div>
        <Button onClick={() => navigate('/post-job')} disabled={atLimit} title={limitHint}>
          <Plus className="mr-2 h-4 w-4" />
          Post a job
        </Button>
      </div>

      {atLimit && (
        <p className="text-sm text-muted-foreground rounded-md border p-3">
          {limitHint}{' '}
          <button className="underline" onClick={() => navigate('/pricing')}>
            View plans
          </button>
        </p>
      )}

      {allJobs.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter jobs by status">
          {TABS.map((value) => {
            const count = value === 'ALL' ? allJobs.length : allJobs.filter((job) => job.jobStatus === value).length;
            return (
              <Button
                key={value}
                size="sm"
                role="tab"
                aria-selected={tab === value}
                variant={tab === value ? 'default' : 'outline'}
                onClick={() => setTab(value)}
              >
                {value === 'ALL' ? 'All' : humanizeEnum(value)} ({count})
              </Button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)
      ) : isError ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-muted-foreground">{getApiErrorMessage(error, 'Could not load your jobs.')}</p>
            <Button variant="outline" onClick={() => navigate('/profile/employer/me')}>
              Check your employer profile
            </Button>
          </CardContent>
        </Card>
      ) : allJobs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Briefcase className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="font-semibold">You haven't posted any jobs yet</p>
            <Button onClick={() => navigate('/post-job')}>Post your first job</Button>
          </CardContent>
        </Card>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">No {tab.toLowerCase()} jobs.</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const busy = statusMutation.isPending && statusMutation.variables?.jobId === job.jobId;
            return (
              <Card key={job.jobId} data-testid={`job-row-${job.jobId}`}>
                <CardContent className="pt-6">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          className="text-lg font-semibold hover:underline text-left"
                          onClick={() => navigate(`/job/${job.jobId}`)}
                        >
                          {job.jobTitle}
                        </button>
                        <Badge className={STATUS_STYLE[job.jobStatus] ?? ''}>{humanizeEnum(job.jobStatus)}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {job.jobLocation}
                          {job.isRemote && ' · Remote'}
                        </span>
                        <span>{humanizeEnum(job.employmentType)}</span>
                        <span>{formatPostedAt(job.postedAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/employer/jobs/${job.jobId}/edit`)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        Edit
                      </Button>
                      <Button size="sm" onClick={() => navigate(`/employer/jobs/${job.jobId}`)}>
                        <Users className="mr-2 h-4 w-4" />
                        Applicants ({job.applicationsCount ?? 0})
                      </Button>
                      {job.jobStatus === 'ACTIVE' && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setStatus(job.jobId, 'PAUSED')}>
                          Pause
                        </Button>
                      )}
                      {job.jobStatus !== 'ACTIVE' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || atLimit}
                          title={limitHint}
                          onClick={() => setStatus(job.jobId, 'ACTIVE')}
                        >
                          Reopen
                        </Button>
                      )}
                      {job.jobStatus !== 'CLOSED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm('Close this job? It stops accepting applications. You can reopen it later if you have a free posting slot.')) {
                              setStatus(job.jobId, 'CLOSED');
                            }
                          }}
                        >
                          Close
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
