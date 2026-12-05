/**
 * Applicants for one of the employer's jobs (/employer/jobs/:jobId).
 *
 * Covers the hiring pipeline: review the application, shortlist / reject, rate,
 * schedule an interview, record interview feedback and finally hire.
 */

import { ApplicantFilters } from '@/components/matching/ApplicantFilters';
import { filtersFromParams, filtersToApi, filtersToParams, type ApplicantFilters as ApplicantFiltersValue } from '@/lib/applicantFilters';
import { MatchBadge, MatchBreakdown } from '@/components/matching/MatchBadge';
import { SortToggle } from '@/components/matching/SortToggle';
import type { MatchSort } from '@/lib/matching';
import { MessageApplicationButton } from '@/components/messages/MessageApplicationButton';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SourcedPanel } from '@/components/talent/SourcedPanel';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Star, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  cancelInterview,
  getApplicationDetails,
  getApplicationInterviews,
  getJobApplications,
  getJobById,
  rateCandidate,
  scheduleInterview,
  submitInterviewFeedback,
  updateApplicationStatus,
  type ApplicationStatus,
  type ApplicationSummaryResponse,
  type InterviewResponse,
} from '@/lib/services/jobService';
import { toArray } from '@/lib/pagination';
import { getApplicationCandidate } from '@/lib/services/profileService';
import { humanizeEnum } from '@/lib/jobDisplay';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';

const STATUS_STYLE: Record<ApplicationStatus, string> = {
  APPLIED: 'bg-transparent text-foreground border-foreground/30',
  SHORTLISTED: 'bg-foreground text-background border-transparent',
  INTERVIEW_SCHEDULED: 'bg-warning/10 text-warning border-transparent',
  HIRED: 'bg-success/10 text-success border-transparent',
  REJECTED: 'bg-destructive/10 text-destructive border-transparent',
  WITHDRAWN: 'bg-muted text-muted-foreground border-transparent',
};

/** "YYYY-MM-DDTHH:mm" in local time, the format a datetime-local input uses. */
const toLocalInput = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const fmt = (value?: string | null, pattern = 'dd MMM yyyy, h:mm a') => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : format(date, pattern);
};

export function JobApplicantsPage() {
  const navigate = useNavigate();
  const jobId = Number(useParams<{ jobId: string }>().jobId);

  const { data: job } = useQuery({ queryKey: ['job', jobId], queryFn: () => getJobById(jobId), enabled: jobId > 0 });
  const [params, setParams] = useSearchParams();
  const sort: MatchSort = params.get('sort') === 'newest' ? 'newest' : 'match';
  const filters = filtersFromParams(params);
  const apiFilters = filtersToApi(filters);
  const filtering = Object.keys(apiFilters).length > 0;
  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['job-applicants', jobId, sort, apiFilters],
    queryFn: () => getJobApplications(jobId, 0, 100, undefined, sort, apiFilters),
    enabled: jobId > 0,
    placeholderData: (previous) => previous,
  });
  // Everyone, for the header count and "Showing 3 of 8" while filters are on.
  const { data: unfiltered } = useQuery({
    queryKey: ['job-applicants', jobId, 'newest', {}],
    queryFn: () => getJobApplications(jobId, 0, 100, undefined, 'newest'),
    enabled: jobId > 0 && filtering,
  });
  const setFilters = (next: ApplicantFiltersValue) => setParams(filtersToParams(next, params), { replace: true });
  const setSort = (next: MatchSort) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'match') nextParams.delete('sort');
    else nextParams.set('sort', next);
    setParams(nextParams, { replace: true });
  };
  const allApplicants = toArray<ApplicationSummaryResponse>(data);
  const totalApplicants = filtering
    ? (unfiltered as { totalElements?: number } | undefined)?.totalElements ?? toArray(unfiltered).length
    : allApplicants.length;
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const applicants =
    statusFilter === 'ALL' ? allApplicants : allApplicants.filter((a) => a.applicationStatus === statusFilter);
  const countFor = (status: ApplicationStatus) => allApplicants.filter((a) => a.applicationStatus === status).length;
  // Sourcing draws on the company's talent pool, so it only exists for company jobs.
  const tab = params.get('tab') === 'sourced' && job?.companyId ? 'sourced' : 'applicants';

  const applicantsView = (
    <div className="space-y-6">

      {totalApplicants > 1 && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <ApplicantFilters value={filters} onChange={setFilters} shown={allApplicants.length} total={totalApplicants} />
          <SortToggle value={sort} onChange={setSort} busy={isFetching} />
        </div>
      )}

      {allApplicants.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
          {(['ALL', 'APPLIED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'HIRED', 'REJECTED', 'WITHDRAWN'] as const).map((status) => {
            const count = status === 'ALL' ? allApplicants.length : countFor(status);
            if (status !== 'ALL' && count === 0) return null;
            return (
              <Button
                key={status}
                size="sm"
                role="tab"
                aria-selected={statusFilter === status}
                variant={statusFilter === status ? 'default' : 'outline'}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'ALL' ? 'All' : status === 'APPLIED' ? 'New' : humanizeEnum(status)} ({count})
              </Button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
      ) : isError ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            {getApiErrorMessage(error, 'Could not load applicants.')}
          </CardContent>
        </Card>
      ) : applicants.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {allApplicants.length > 0
              ? 'No applicants with this status.'
              : filtering && totalApplicants > 0
                ? 'No applicants match these filters.'
                : 'No one has applied yet.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {applicants.map((applicant) => (
            <ApplicantCard key={applicant.applicationId} jobId={jobId} applicant={applicant} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-8 space-y-6 max-w-5xl">
      <Button variant="ghost" onClick={() => navigate('/employer/jobs')} className="px-0">
        <ArrowLeft className="mr-2 h-4 w-4" />
        My jobs
      </Button>

      <div>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">{job?.jobTitle ?? 'Applicants'}</h1>
        <p className="text-muted-foreground mt-1 flex items-center gap-2">
          <Users className="h-4 w-4" />
          {isLoading ? 'Loading applicants…' : `${totalApplicants} applicant${totalApplicants === 1 ? '' : 's'}`}
        </p>
      </div>

      {job?.companyId ? (
        <Tabs
          value={tab}
          onValueChange={(v) => {
            const nextParams = new URLSearchParams(params);
            if (v === 'sourced') nextParams.set('tab', 'sourced');
            else nextParams.delete('tab');
            setParams(nextParams, { replace: true });
          }}
        >
          <TabsList>
            <TabsTrigger value="applicants">Applicants ({totalApplicants})</TabsTrigger>
            <TabsTrigger value="sourced">Sourced</TabsTrigger>
          </TabsList>
          <TabsContent value="applicants" className="mt-6">{applicantsView}</TabsContent>
          <TabsContent value="sourced" className="mt-6"><SourcedPanel jobId={jobId} sort={sort} onSortChange={setSort} /></TabsContent>
        </Tabs>
      ) : (
        applicantsView
      )}
    </div>
  );
}

function ApplicantCard({ jobId, applicant }: { jobId: number; applicant: ApplicationSummaryResponse }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [feedbackFor, setFeedbackFor] = useState<InterviewResponse | null>(null);
  const [matchOpen, setMatchOpen] = useState(false);

  const id = applicant.applicationId;
  const status = applicant.applicationStatus;
  const closed = status === 'HIRED' || status === 'REJECTED' || status === 'WITHDRAWN';

  const { data: details } = useQuery({
    queryKey: ['application', id],
    queryFn: () => getApplicationDetails(id),
    enabled: open,
  });
  const { data: interviews = [] } = useQuery({
    queryKey: ['application-interviews', id],
    queryFn: () => getApplicationInterviews(id),
    enabled: open,
  });
  const { data: candidate } = useQuery({
    queryKey: ['application-candidate', id],
    queryFn: () => getApplicationCandidate(id),
    enabled: open,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['job-applicants', jobId] });
    queryClient.invalidateQueries({ queryKey: ['application', id] });
    queryClient.invalidateQueries({ queryKey: ['application-interviews', id] });
    queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
    queryClient.invalidateQueries({ queryKey: ['employer-applications'] });
    queryClient.invalidateQueries({ queryKey: ['employer-application-stats'] });
    queryClient.invalidateQueries({ queryKey: ['employer-upcoming-interviews'] });
  };

  const statusMutation = useMutation({
    mutationFn: (next: ApplicationStatus) => updateApplicationStatus(id, next),
    onSuccess: (_, next) => {
      refresh();
      showToast.success(`Candidate ${humanizeEnum(next).toLowerCase()}`);
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not update the application')),
  });

  const cancelMutation = useMutation({
    mutationFn: (interviewId: number) => cancelInterview(interviewId),
    onSuccess: () => {
      refresh();
      showToast.success('Interview cancelled');
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not cancel the interview')),
  });

  const act = (next: ApplicationStatus, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    statusMutation.mutate(next);
  };

  return (
    <Card data-testid={`applicant-${id}`}>
      <CardContent className="pt-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-lg font-semibold">{applicant.candidateName || 'Candidate'}</p>
              <Badge className={STATUS_STYLE[status]}>{humanizeEnum(status)}</Badge>
              <MatchBadge match={applicant.match} expanded={matchOpen} onToggle={() => setMatchOpen((v) => !v)} />
            </div>
            <p className="text-sm text-muted-foreground">
              Applied {fmt(applicant.appliedAt, 'dd MMM yyyy')}
              {applicant.ratingByEmployer != null && (
                <span className="ml-3 inline-flex items-center gap-1">
                  <Star className="h-3 w-3 fill-foreground text-foreground" />
                  {applicant.ratingByEmployer}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 md:justify-end">
            {status === 'APPLIED' && (
              <Button size="sm" disabled={statusMutation.isPending} onClick={() => act('SHORTLISTED')}>
                Shortlist
              </Button>
            )}
            {!closed && (
              <Button size="sm" variant="outline" onClick={() => setScheduleOpen(true)}>
                <Calendar className="mr-2 h-4 w-4" />
                Schedule interview
              </Button>
            )}
            {!closed && (
              <Button size="sm" variant="outline" disabled={statusMutation.isPending} onClick={() => act('HIRED', 'Mark this candidate as hired?')}>
                Hire
              </Button>
            )}
            {!closed && (
              <Button size="sm" variant="outline" className="text-destructive" disabled={statusMutation.isPending} onClick={() => act('REJECTED', 'Reject this candidate?')}>
                Reject
              </Button>
            )}
            {(status === 'REJECTED' || status === 'HIRED') && (
              <Button
                size="sm"
                variant="outline"
                disabled={statusMutation.isPending}
                onClick={() =>
                  act(
                    'SHORTLISTED',
                    status === 'HIRED'
                      ? 'Undo the hire and move this candidate back to Shortlisted?'
                      : 'Move this candidate back to Shortlisted?'
                  )
                }
              >
                Move back to shortlist
              </Button>
            )}
            <MessageApplicationButton applicationId={id} variant="ghost" />
            {status !== 'WITHDRAWN' && (
              <Button size="sm" variant="ghost" onClick={() => setRateOpen(true)}>
                <Star className="mr-2 h-4 w-4" />
                Rate
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              <span className="ml-1">{open ? 'Hide' : 'Details'}</span>
            </Button>
          </div>
        </div>

        {matchOpen && applicant.match && <MatchBreakdown match={applicant.match} />}

        {open && candidate && <CandidateSnapshot candidate={candidate} />}

        {open && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 border-t pt-4">
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold mb-1">Cover letter</p>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {details ? details.coverLetter || 'No cover letter.' : 'Loading…'}
                </p>
              </div>
              {details?.employerNotes && (
                <div>
                  <p className="text-sm font-semibold mb-1">Your notes</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{details.employerNotes}</p>
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold mb-2">Interviews</p>
              {interviews.length === 0 ? (
                <p className="text-sm text-muted-foreground">None scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {interviews.map((interview) => (
                    <div key={interview.interviewId} className="rounded-md border p-3 text-sm space-y-1" data-testid={`interview-${interview.interviewId}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{interview.interviewType} · {fmt(interview.scheduledDatetime)}</span>
                        <Badge variant="secondary">{humanizeEnum(interview.status)}</Badge>
                      </div>
                      {interview.locationOrLink && <p className="text-muted-foreground">{interview.locationOrLink}</p>}
                      {interview.feedback && (
                        <p className="text-muted-foreground">
                          Feedback: {interview.feedback}
                          {interview.rating != null && ` (${interview.rating}/5)`}
                        </p>
                      )}
                      {(interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED') && (
                        <div className="flex gap-2 pt-1">
                          {/* Feedback marks the interview completed, so only after it has taken place. */}
                          {new Date(interview.scheduledDatetime) <= new Date() ? (
                            <Button size="sm" onClick={() => setFeedbackFor(interview)}>Record feedback</Button>
                          ) : (
                            <span className="text-xs text-muted-foreground self-center">
                              Feedback opens after the interview
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={cancelMutation.isPending}
                            onClick={() => window.confirm('Cancel this interview?') && cancelMutation.mutate(interview.interviewId)}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>

      <ScheduleInterviewDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        applicationId={id}
        candidateName={applicant.candidateName}
        onDone={() => {
          setOpen(true);
          refresh();
        }}
      />
      <RateDialog
        open={rateOpen}
        onOpenChange={setRateOpen}
        applicationId={id}
        currentRating={applicant.ratingByEmployer}
        onDone={refresh}
      />
      <FeedbackDialog interview={feedbackFor} onClose={() => setFeedbackFor(null)} onDone={refresh} />
    </Card>
  );
}

function CandidateSnapshot({ candidate }: { candidate: import('@/lib/services/profileService').CandidateSummary }) {
  const { profile, skills, experience, education } = candidate;
  const months = profile.totalExperienceMonths;
  const facts = [
    profile.currentLocation && `Lives in ${profile.currentLocation}`,
    profile.preferredLocation && `Prefers ${profile.preferredLocation}`,
    months != null && (months === 0 ? 'Fresher' : `${Math.floor(months / 12)}y ${months % 12}m experience`),
    profile.noticePeriod && `Notice: ${humanizeEnum(profile.noticePeriod)}`,
    profile.expectedSalary && `Expects ₹${Number(profile.expectedSalary).toLocaleString('en-IN')}/yr`,
  ].filter(Boolean) as string[];
  const latestRoles = [...experience]
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))
    .slice(0, 3);

  return (
    <div className="border-t pt-4 space-y-3" data-testid="candidate-snapshot">
      <p className="text-sm font-semibold">Candidate</p>
      {facts.length > 0 && <p className="text-sm text-muted-foreground">{facts.join(' · ')}</p>}
      {profile.bio && <p className="text-sm">{profile.bio}</p>}
      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <Badge key={skill.id ?? skill.skillId} variant="secondary">
              {skill.skillName}
              {skill.proficiencyLevel && <span className="ml-1 opacity-70">· {humanizeEnum(skill.proficiencyLevel)}</span>}
            </Badge>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="font-medium mb-1">Experience</p>
          {latestRoles.length === 0 ? (
            <p className="text-muted-foreground">None listed</p>
          ) : (
            latestRoles.map((role: any) => (
              <p key={role.experienceId} className="text-muted-foreground">
                {role.jobTitle} at {role.companyName}
                {role.isCurrent ? ' (current)' : ''}
              </p>
            ))
          )}
        </div>
        <div>
          <p className="font-medium mb-1">Education</p>
          {education.length === 0 ? (
            <p className="text-muted-foreground">None listed</p>
          ) : (
            education.map((edu: any) => (
              <p key={edu.educationId} className="text-muted-foreground">
                {edu.degree}
                {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''} · {edu.institutionName}
              </p>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ScheduleInterviewDialog({
  open,
  onOpenChange,
  applicationId,
  candidateName,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: number;
  candidateName: string;
  onDone: () => void;
}) {
  const emptyForm = {
    interviewType: 'Video',
    scheduledDatetime: '',
    locationOrLink: '',
    interviewerDetails: '',
    instructions: '',
  };
  const [form, setForm] = useState(emptyForm);
  // Start blank every time it opens instead of showing the previous interview's details.
  useEffect(() => {
    if (open) setForm(emptyForm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const mutation = useMutation({
    mutationFn: () =>
      scheduleInterview(applicationId, {
        ...form,
        // datetime-local gives "YYYY-MM-DDTHH:mm"; the API wants seconds too.
        scheduledDatetime: form.scheduledDatetime.length === 16 ? `${form.scheduledDatetime}:00` : form.scheduledDatetime,
      }),
    onSuccess: () => {
      showToast.success('Interview scheduled. The candidate has been notified.');
      onOpenChange(false);
      onDone();
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not schedule the interview')),
  });

  const submit = () => {
    if (!form.scheduledDatetime) {
      showToast.error('Choose a date and time');
      return;
    }
    if (new Date(form.scheduledDatetime) <= new Date()) {
      showToast.error('Pick a time in the future');
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule interview</DialogTitle>
          <DialogDescription>With {candidateName || 'the candidate'}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="interviewType">Type</Label>
            <Select value={form.interviewType} onValueChange={(v) => setForm({ ...form, interviewType: v })}>
              <SelectTrigger id="interviewType"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['Video', 'Phone', 'In-person', 'Technical'].map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scheduledDatetime">Date and time *</Label>
            <Input
              id="scheduledDatetime"
              type="datetime-local"
              min={toLocalInput(new Date(Date.now() + 5 * 60 * 1000))}
              value={form.scheduledDatetime}
              onChange={(e) => setForm({ ...form, scheduledDatetime: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="locationOrLink">Location or meeting link</Label>
            <Input id="locationOrLink" value={form.locationOrLink} onChange={(e) => setForm({ ...form, locationOrLink: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="interviewerDetails">Interviewers</Label>
            <Input id="interviewerDetails" value={form.interviewerDetails} onChange={(e) => setForm({ ...form, interviewerDetails: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="instructions">Instructions for the candidate</Label>
            <Textarea id="instructions" rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending}>{mutation.isPending ? 'Scheduling…' : 'Schedule'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RateDialog({
  open,
  onOpenChange,
  applicationId,
  currentRating,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: number;
  currentRating?: number | null;
  onDone: () => void;
}) {
  const [rating, setRating] = useState('4');
  const [notes, setNotes] = useState('');
  // Start from the rating already given, so re-rating shows what was there.
  useEffect(() => {
    if (open) {
      setRating(currentRating != null ? String(Math.round(Number(currentRating))) : '4');
      setNotes('');
    }
  }, [open, currentRating]);
  const mutation = useMutation({
    mutationFn: () => rateCandidate(applicationId, Number(rating), notes.trim() || undefined),
    onSuccess: () => {
      showToast.success('Rating saved');
      onOpenChange(false);
      onDone();
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not save the rating')),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rate candidate</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rating">Rating</Label>
            <Select value={rating} onValueChange={setRating}>
              <SelectTrigger id="rating"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['1', '2', '3', '4', '5'].map((r) => (
                  <SelectItem key={r} value={r}>{r} / 5</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rating-notes">Notes</Label>
            <Textarea id="rating-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>Save rating</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FeedbackDialog({
  interview,
  onClose,
  onDone,
}: {
  interview: InterviewResponse | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState('4');
  const mutation = useMutation({
    mutationFn: () => submitInterviewFeedback(interview!.interviewId, feedback.trim(), Number(rating)),
    onSuccess: () => {
      showToast.success('Feedback recorded. The interview is marked completed.');
      setFeedback('');
      onClose();
      onDone();
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not save feedback')),
  });

  return (
    <Dialog open={!!interview} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Interview feedback</DialogTitle>
          <DialogDescription>Recording feedback marks the interview as completed.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="feedback">Feedback *</Label>
            <Textarea id="feedback" rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="feedback-rating">Rating</Label>
            <Select value={rating} onValueChange={setRating}>
              <SelectTrigger id="feedback-rating"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['1', '2', '3', '4', '5'].map((r) => (
                  <SelectItem key={r} value={r}>{r} / 5</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => (feedback.trim() ? mutation.mutate() : showToast.error('Feedback is required'))}
            disabled={mutation.isPending}
          >
            Save feedback
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
