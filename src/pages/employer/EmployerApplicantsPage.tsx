/**
 * Everyone in the pipelines of the employer's jobs (/employer/applicants), filterable by
 * status: people who applied, and people the company sourced from its talent pool. Each
 * row leads to that job's page for actions.
 */

import { MatchScoreChip } from '@/components/matching/MatchBadge';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Star, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/Pagination';
import {
  getAllEmployerApplications,
  getEmployerApplicationStats,
  type ApplicationStatus,
  type ApplicationSummaryResponse,
} from '@/lib/services/jobService';
import { toArray } from '@/lib/pagination';
import { humanizeEnum } from '@/lib/jobDisplay';
import { getApiErrorMessage } from '@/lib/apiClient';
import { getSourcedForMyJobs, SOURCED_STAGES, type SourcedCandidate, type SourcedStage } from '@/lib/services/talentService';

const TABS: { value: 'ALL' | ApplicationStatus; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'APPLIED', label: 'New' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'INTERVIEW_SCHEDULED', label: 'Interviewing' },
  { value: 'HIRED', label: 'Hired' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

const PAGE_SIZE = 20;

/** Which applicant tab a sourced stage belongs under. "Sourced" is new to the pipeline. */
const TAB_FOR_STAGE: Record<SourcedStage, ApplicationStatus> = {
  SOURCED: 'APPLIED',
  SHORTLISTED: 'SHORTLISTED',
  INTERVIEW_SCHEDULED: 'INTERVIEW_SCHEDULED',
  HIRED: 'HIRED',
  REJECTED: 'REJECTED',
};

export function EmployerApplicantsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = (searchParams.get('status') ?? 'ALL') as 'ALL' | ApplicationStatus;
  const [page, setPage] = useState(0);

  const { data: stats } = useQuery({ queryKey: ['employer-application-stats'], queryFn: getEmployerApplicationStats });
  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['employer-applications', status, page],
    queryFn: () => getAllEmployerApplications(page, PAGE_SIZE, status === 'ALL' ? undefined : status),
  });
  const applications = toArray<ApplicationSummaryResponse>(data);
  const totalPages = (data as { totalPages?: number } | undefined)?.totalPages ?? 1;

  const { data: sourcedAll = [] } = useQuery({ queryKey: ['sourced', 'mine'], queryFn: getSourcedForMyJobs, retry: false });
  const sourced = status === 'ALL' ? sourcedAll : sourcedAll.filter((s) => TAB_FOR_STAGE[s.stage] === status);
  const sourcedCount = (value: string) =>
    value === 'ALL' ? sourcedAll.length : sourcedAll.filter((s) => TAB_FOR_STAGE[s.stage] === value).length;

  const count = (value: string) => {
    const applied = value === 'ALL' ? stats?.totalApplications : (stats?.statusBreakdown as Record<string, number> | undefined)?.[value];
    return applied == null && sourcedAll.length === 0 ? undefined : (applied ?? 0) + sourcedCount(value);
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-6 max-w-5xl">
      <div>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">All applicants</h1>
        <p className="text-muted-foreground mt-1">
          Everyone in the pipelines of your jobs: people who applied, and people you sourced from your talent pool.
        </p>
      </div>

      <Tabs
        value={status}
        onValueChange={(value) => {
          setPage(0);
          setSearchParams(value === 'ALL' ? {} : { status: value }, { replace: true });
        }}
      >
        <TabsList className="flex-wrap h-auto">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
              {count(tab.value) != null && <span className="ml-1.5 text-xs opacity-70">{count(tab.value)}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
      ) : isError ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            {getApiErrorMessage(error, 'Could not load applications.')}
          </CardContent>
        </Card>
      ) : applications.length === 0 && sourced.length > 0 ? null : applications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Users className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="text-muted-foreground">
              {status === 'ALL' ? 'No applications yet.' : `No ${TABS.find((t) => t.value === status)?.label.toLowerCase()} applications.`}
            </p>
            {status === 'ALL' && <Button onClick={() => navigate('/employer/jobs')}>Go to My Jobs</Button>}
          </CardContent>
        </Card>
      ) : (
        <div className={`space-y-3 ${isFetching ? 'opacity-60' : ''}`}>
          {applications.map((app) => (
            <Card
              key={app.applicationId}
              className="cursor-pointer transition-colors hover:border-primary/40"
              onClick={() => navigate(`/employer/jobs/${app.jobId}`)}
            >
              <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{app.candidateName || 'Candidate'}</p>
                  <p className="text-sm text-muted-foreground">
                    {app.jobTitle} · Applied {format(new Date(app.appliedAt), 'dd MMM yyyy')}
                    {app.ratingByEmployer != null && (
                      <span className="ml-2 inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-foreground text-foreground" />
                        {app.ratingByEmployer}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-center">
                  <MatchScoreChip match={app.match} />
                  <Badge variant="secondary">{humanizeEnum(app.applicationStatus)}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} isLoading={isFetching} />

      {sourced.length > 0 && <SourcedList rows={sourced} onOpen={(s) => navigate(`/employer/jobs/${s.jobId}?tab=sourced`)} />}
    </div>
  );
}

/** People sourced from the company's talent pool, under the same status tabs as applicants. */
function SourcedList({ rows, onOpen }: { rows: SourcedCandidate[]; onOpen: (s: SourcedCandidate) => void }) {
  const stageLabel = (s: SourcedStage) => SOURCED_STAGES.find((x) => x.value === s)?.label ?? s;
  return (
    <section className="space-y-3 pt-2">
      <h2 className="eyebrow border-b border-border pb-2">Sourced from your talent pool · {rows.length}</h2>
      {rows.map((s) => (
        <Card key={s.id} className="cursor-pointer transition-colors hover:border-foreground/60" onClick={() => onOpen(s)}>
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{s.candidate?.fullName ?? 'Candidate'}</p>
              <p className="text-sm text-muted-foreground">
                {s.jobTitle} · Sourced {format(new Date(s.createdAt), 'dd MMM yyyy')}
                {s.rating != null && (
                  <span className="ml-2 inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-foreground text-foreground" />
                    {s.rating}
                  </span>
                )}
              </p>
            </div>
            <div className="flex gap-2 self-start sm:self-center">
              <MatchScoreChip match={s.match} />
              <Badge variant="outline">Sourced</Badge>
              <Badge variant="secondary">{stageLabel(s.stage)}</Badge>
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
