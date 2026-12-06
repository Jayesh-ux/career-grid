/**
 * Candidate directory (/employer/directory), paid plans only. Anonymous cards of jobseekers
 * who opted in; optionally ranked against one of your jobs. Unlocking contact details uses one
 * of the plan's contact unlocks per candidate per plan period, shared with your team.
 */

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Mail, Phone, Search, Unlock, UserPlus, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Pagination } from '@/components/Pagination';
import { MatchBadge, MatchBreakdown } from '@/components/matching/MatchBadge';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatExperienceMonths, label } from '@/lib/labels';
import { formatSalaryRange } from '@/lib/jobDisplay';
import { contactHref } from '@/lib/contact';
import { getMyJobs } from '@/lib/services/jobService';
import { addTalentCandidate } from '@/lib/services/talentService';
import {
  getDirectoryUsage,
  searchDirectory,
  unlockCandidate,
  type DirectoryCard,
  type DirectoryFilters,
  type UnlockedCandidate,
} from '@/lib/services/directoryService';

const ANY = 'any';
const NOTICE = [
  { value: ANY, label: 'Any notice period' },
  { value: 'IMMEDIATE', label: 'Immediate' },
  { value: 'DAYS_15', label: 'Within 15 days' },
  { value: 'MONTH_1', label: 'Within 30 days' },
  { value: 'MONTH_2', label: 'Within 60 days' },
  { value: 'MONTH_3', label: 'Within 90 days' },
];

function filtersFrom(params: URLSearchParams): DirectoryFilters {
  const num = (k: string) => (/^\d+$/.test(params.get(k) ?? '') ? Number(params.get(k)) : undefined);
  return {
    jobId: num('jobId'),
    q: params.get('q') || undefined,
    location: params.get('location') || undefined,
    minYears: num('minYears'),
    maxYears: num('maxYears'),
    maxNotice: params.get('maxNotice') || undefined,
  };
}

export function DirectoryPage() {
  const [params, setParams] = useSearchParams();
  const filters = filtersFrom(params);
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState({ q: filters.q ?? '', location: filters.location ?? '', minYears: params.get('minYears') ?? '', maxYears: params.get('maxYears') ?? '' });

  const usage = useQuery({ queryKey: ['directory', 'usage'], queryFn: getDirectoryUsage, retry: false });
  const paid = usage.isSuccess;
  const { data: jobsPage } = useQuery({ queryKey: ['my-jobs', 'directory'], queryFn: () => getMyJobs(0, 50), enabled: paid });
  const jobs = (jobsPage?.content ?? []).filter((j) => j.jobStatus === 'ACTIVE');
  const results = useQuery({
    queryKey: ['directory', 'search', filters, page],
    queryFn: () => searchDirectory(filters, page, 20),
    enabled: paid,
    placeholderData: (prev) => prev,
  });

  const setFilter = (next: Partial<Record<keyof DirectoryFilters, string | undefined>>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === undefined || v === '' || v === ANY) p.delete(k);
      else p.set(k, String(v));
    }
    setPage(0);
    setParams(p, { replace: true });
  };
  const applyDraft = () => setFilter({ q: draft.q.trim(), location: draft.location.trim(), minYears: draft.minYears.trim(), maxYears: draft.maxYears.trim() });

  if (usage.isLoading) {
    return <div className="container mx-auto max-w-5xl px-4 py-8"><Skeleton className="h-40" /></div>;
  }

  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Candidate directory</p>
          <h1 className="mt-1 text-4xl leading-[1.1] sm:text-[2.75rem]">Find candidates</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            Jobseekers who chose to be found. You see their experience and skills; unlock contact details to reach out.
          </p>
        </div>
        {paid && usage.data && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            <span className="font-medium text-foreground">
              {usage.data.limit == null ? 'Unlimited' : `${usage.data.remaining} of ${usage.data.limit}`}
            </span>{' '}
            contact unlocks left on {usage.data.planName}
          </p>
        )}
      </div>

      {!paid ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="font-display text-2xl">The candidate directory is part of paid plans</p>
            <p className="mx-auto max-w-lg text-muted-foreground">
              {getApiErrorMessage(usage.error, 'Ask your company administrator for a seat, or contact us to set up a plan.')}
            </p>
            <Button asChild variant="accent"><a href={contactHref({ topic: 'plan' })}>Contact us</a></Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="dir-job">Rank against a job</Label>
                <Select value={filters.jobId ? String(filters.jobId) : ANY} onValueChange={(v) => setFilter({ jobId: v })}>
                  <SelectTrigger id="dir-job"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>No job (most recently updated)</SelectItem>
                    {jobs.map((j) => <SelectItem key={j.jobId} value={String(j.jobId)}>{j.jobTitle}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dir-q">Skill, title or keyword</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="dir-q" className="pl-8" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                    onBlur={applyDraft} onKeyDown={(e) => e.key === 'Enter' && applyDraft()} placeholder="React, Java…" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dir-loc">Location</Label>
                <Input id="dir-loc" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  onBlur={applyDraft} onKeyDown={(e) => e.key === 'Enter' && applyDraft()} placeholder="City, or Remote" />
              </div>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium leading-none">Experience (years)</legend>
                <div className="flex items-center gap-2 pt-1.5">
                  <Input aria-label="Minimum years" type="number" min={0} value={draft.minYears} placeholder="Min"
                    onChange={(e) => setDraft({ ...draft, minYears: e.target.value })} onBlur={applyDraft} onKeyDown={(e) => e.key === 'Enter' && applyDraft()} />
                  <span className="text-muted-foreground">to</span>
                  <Input aria-label="Maximum years" type="number" min={0} value={draft.maxYears} placeholder="Max"
                    onChange={(e) => setDraft({ ...draft, maxYears: e.target.value })} onBlur={applyDraft} onKeyDown={(e) => e.key === 'Enter' && applyDraft()} />
                </div>
              </fieldset>
              <div className="space-y-1.5">
                <Label htmlFor="dir-notice">Notice period</Label>
                <Select value={filters.maxNotice ?? ANY} onValueChange={(v) => setFilter({ maxNotice: v })}>
                  <SelectTrigger id="dir-notice"><SelectValue /></SelectTrigger>
                  <SelectContent>{NOTICE.map((n) => <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {results.isLoading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>
          ) : results.isError ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">{getApiErrorMessage(results.error, 'Could not search the directory.')}</CardContent></Card>
          ) : (results.data?.content ?? []).length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">No candidates match. Try fewer filters.</CardContent></Card>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{results.data!.totalElements} candidate{results.data!.totalElements === 1 ? '' : 's'}</p>
              <ul className={`space-y-3 ${results.isFetching ? 'opacity-70' : ''}`}>
                {results.data!.content.map((c) => <CandidateCard key={c.profileId} card={c} remaining={usage.data?.remaining ?? null} />)}
              </ul>
              <Pagination currentPage={page} totalPages={results.data!.totalPages} onPageChange={setPage} isLoading={results.isFetching} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function CandidateCard({ card: c, remaining }: { card: DirectoryCard; remaining: number | null }) {
  const queryClient = useQueryClient();
  const [matchOpen, setMatchOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [details, setDetails] = useState<UnlockedCandidate | null>(null);
  const unlock = useMutation({
    mutationFn: () => unlockCandidate(c.profileId),
    onSuccess: (d) => {
      setDetails(d);
      setConfirming(false);
      queryClient.setQueryData(['directory', 'usage'], d.usage);
      queryClient.invalidateQueries({ queryKey: ['directory', 'search'] });
    },
    onError: (e) => { setConfirming(false); showToast.error(getApiErrorMessage(e, 'Could not unlock')); },
  });

  const facts = [
    c.totalExperienceMonths != null ? formatExperienceMonths(c.totalExperienceMonths) : null,
    c.currentLocation || c.preferredLocation ? [c.currentLocation, c.preferredLocation && c.preferredLocation !== c.currentLocation ? `prefers ${c.preferredLocation}` : null].filter(Boolean).join(', ') : null,
    c.noticePeriod ? `Notice: ${label(c.noticePeriod)}` : null,
    c.expectedSalary != null ? `Expects ${formatSalaryRange(c.expectedSalary, null).replace('From ', '')}` : null,
  ].filter(Boolean);

  return (
    <li>
      <Card>
        <CardContent className="space-y-3 pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border text-muted-foreground"><UserRound className="h-4 w-4" /></span>
                <p className="font-display text-xl">{details?.name ?? c.headline ?? 'Candidate'}</p>
                <MatchBadge match={c.match} expanded={matchOpen} onToggle={() => setMatchOpen((v) => !v)} />
                {(c.unlocked || details) && <Badge variant="secondary">Contact unlocked</Badge>}
              </div>
              {details && c.headline && <p className="text-sm text-muted-foreground">{c.headline}</p>}
              <p className="mt-1 text-sm text-muted-foreground">{facts.join(' · ')}</p>
              {c.recentTitles.length > 1 && <p className="text-xs text-muted-foreground">Recent roles: {c.recentTitles.join(', ')}</p>}
              {c.highestEducation && <p className="text-xs text-muted-foreground">{c.highestEducation}</p>}
            </div>
            {!details && (
              <Button
                size="sm"
                variant={c.unlocked ? 'outline' : 'accent'}
                className="shrink-0"
                disabled={unlock.isPending || (!c.unlocked && remaining === 0)}
                onClick={() => (c.unlocked ? unlock.mutate() : setConfirming(true))}
              >
                <Unlock className="h-4 w-4" /> {c.unlocked ? 'View contact' : remaining === 0 ? 'No unlocks left' : 'Unlock contact'}
              </Button>
            )}
          </div>
          {c.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{c.skills.map((s) => <Badge key={s} variant="outline" className="font-normal">{s}</Badge>)}</div>
          )}
          {matchOpen && c.match && <MatchBreakdown match={c.match} />}
          {details && <UnlockedDetails d={details} headline={c.headline} />}
        </CardContent>
      </Card>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlock this candidate's contact details?</AlertDialogTitle>
            <AlertDialogDescription>
              {remaining == null
                ? 'Your plan has unlimited unlocks.'
                : `This uses 1 of your ${remaining} remaining unlocks this plan period.`}{' '}
              Your team can then see them too, and the candidate can see that your company unlocked them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); unlock.mutate(); }} disabled={unlock.isPending}>Unlock</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function UnlockedDetails({ d, headline }: { d: UnlockedCandidate; headline: string | null }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const fullName = d.name || [d.profile.firstName, d.profile.lastName].filter(Boolean).join(' ');
  const save = useMutation({
    // Same path as adding someone by hand: they get the usual "you were added" email with an opt-out link.
    mutationFn: () => addTalentCandidate({
      fullName,
      mobile: d.phone ?? '',
      email: d.email ?? undefined,
      currentTitle: headline ?? undefined,
      location: d.profile.currentLocation ?? undefined,
    }, null, true),
    onSuccess: (res) => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ['talent'] });
      showToast.success(res.outcome === 'UPDATED' ? 'Already in your talent pool; details refreshed' : 'Added to your talent pool');
    },
    onError: (err) => showToast.error(getApiErrorMessage(err, 'Could not add them to your talent pool')),
  });
  const canSave = Boolean(fullName && d.phone);

  return (
    <div className="space-y-3 rounded-md border bg-background p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {d.email && <a href={`mailto:${d.email}`} className="inline-flex items-center gap-1.5 link-draw"><Mail className="h-4 w-4" /> {d.email}</a>}
        {d.phone && <a href={`tel:${d.phone}`} className="inline-flex items-center gap-1.5 link-draw"><Phone className="h-4 w-4" /> {d.phone}</a>}
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          disabled={!canSave || saved || save.isPending}
          title={canSave ? undefined : 'A name and phone number are needed to add someone to the talent pool'}
          onClick={() => save.mutate()}
        >
          <UserPlus className="h-4 w-4" /> {saved ? 'In your talent pool' : save.isPending ? 'Saving…' : 'Save to talent pool'}
        </Button>
      </div>
      {d.profile.bio && <p className="text-muted-foreground">{d.profile.bio}</p>}
      {d.experience.length > 0 && (
        <div>
          <p className="font-medium">Experience</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {d.experience.map((e) => (
              <li key={e.experienceId}>{e.jobTitle}{e.companyName ? `, ${e.companyName}` : ''}{e.isCurrent ? ' (current)' : ''}</li>
            ))}
          </ul>
        </div>
      )}
      {d.education.length > 0 && (
        <div>
          <p className="font-medium">Education</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {d.education.map((e) => <li key={e.educationId}>{[e.degree, e.fieldOfStudy].filter(Boolean).join(', ')}{e.institutionName ? `, ${e.institutionName}` : ''}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
