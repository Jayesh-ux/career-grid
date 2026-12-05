import { useEffect, useState } from 'react';
import { MatchBadge, MatchBreakdown } from '@/components/matching/MatchBadge';
import { SortToggle } from '@/components/matching/SortToggle';
import type { MatchSort } from '@/lib/matching';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Download, Loader2, Plus, Search, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import {
  SOURCED_STAGES,
  addSourcedToJob,
  downloadTalentResume,
  formatMobile,
  getSourcedForJob,
  getSuggestionsForJob,
  removeSourced,
  searchTalent,
  updateSourced,
  type SourcedCandidate,
  type SourcedStage,
} from '@/lib/services/talentService';

const STAGE_STYLE: Record<SourcedStage, string> = {
  SOURCED: 'bg-transparent text-foreground border-foreground/30',
  SHORTLISTED: 'bg-foreground text-background border-transparent',
  INTERVIEW_SCHEDULED: 'bg-warning/10 text-warning border-transparent',
  HIRED: 'bg-success/10 text-success border-transparent',
  REJECTED: 'bg-destructive/10 text-destructive border-transparent',
};
const stageLabel = (s: SourcedStage) => SOURCED_STAGES.find((x) => x.value === s)?.label ?? s;

/**
 * A sourced change shows up in three places: the job's Sourced tab and All applicants
 * (['sourced', …]) and the talent drawer's Jobs list (['talent', 'sourced-for', id]).
 * Refreshing only the first left the drawer stale for up to five minutes.
 */
function refreshSourced(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ['sourced'] });
  queryClient.invalidateQueries({ queryKey: ['talent', 'sourced-for'] });
  queryClient.invalidateQueries({ queryKey: ['talent', 'suggestions'] });
}

/** A job's "Sourced" tab: people the company put forward from its talent pool. */
export function SourcedPanel({ jobId, sort = 'match', onSortChange }: { jobId: number; sort?: MatchSort; onSortChange?: (s: MatchSort) => void }) {
  const [picking, setPicking] = useState(false);
  const [stage, setStage] = useState<'ALL' | SourcedStage>('ALL');
  const { data = [], isLoading, isError, error } = useQuery({ queryKey: ['sourced', jobId], queryFn: () => getSourcedForJob(jobId) });
  const filtered = stage === 'ALL' ? data : data.filter((r) => r.stage === stage);
  // Best match: highest score first, unknown last; ties keep the server's most-recent-first order.
  const rows = sort === 'match'
    ? [...filtered].sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1))
    : filtered;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground max-w-xl">
          People from your company's <Link to="/company/talent" className="text-foreground link-draw">talent pool</Link>. They didn't apply, so they
          aren't notified of stage changes.
        </p>
        <Button onClick={() => setPicking(true)}><Plus className="h-4 w-4" /> Add from talent pool</Button>
      </div>

      <Suggestions jobId={jobId} />

      {data.length > 1 && onSortChange && <SortToggle value={sort} onChange={onSortChange} />}

      {data.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by stage">
          {(['ALL', ...SOURCED_STAGES.map((s) => s.value)] as const).map((s) => {
            const count = s === 'ALL' ? data.length : data.filter((r) => r.stage === s).length;
            if (s !== 'ALL' && count === 0) return null;
            return (
              <Button key={s} size="sm" role="tab" aria-selected={stage === s} variant={stage === s ? 'default' : 'outline'} onClick={() => setStage(s)}>
                {s === 'ALL' ? 'All' : stageLabel(s)} ({count})
              </Button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : isError ? (
        <p className="py-10 text-center text-muted-foreground">{getApiErrorMessage(error, 'Could not load sourced candidates.')}</p>
      ) : data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-foreground/30 py-12 text-center">
          <p className="font-display text-2xl">No one sourced yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Add people from your talent pool, or import a spreadsheet straight into this job.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => <SourcedCard key={row.id} jobId={jobId} row={row} />)}
        </ul>
      )}

      <PoolPicker jobId={jobId} open={picking} onOpenChange={setPicking} alreadyIn={new Set(data.map((r) => r.companyCandidateId))} />
    </div>
  );
}

function SourcedCard({ jobId, row }: { jobId: number; row: SourcedCandidate }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState(row.notes ?? '');
  useEffect(() => setNotes(row.notes ?? ''), [row.notes]);
  const c = row.candidate!;
  const [matchOpen, setMatchOpen] = useState(false);
  const update = useMutation({
    mutationFn: (changes: Parameters<typeof updateSourced>[1]) => updateSourced(row.id, changes),
    onSuccess: () => refreshSourced(queryClient),
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not save')),
  });
  const remove = useMutation({
    mutationFn: () => removeSourced(row.id),
    onSuccess: () => { refreshSourced(queryClient); showToast.success(`${c.fullName} removed from this job`); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not remove')),
  });

  return (
    <li className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-xl">{c.fullName}</p>
            <Badge className={STAGE_STYLE[row.stage]}>{stageLabel(row.stage)}</Badge>
            {c.joinedCareerGrid && <Badge variant="success">Joined CareerGrid</Badge>}
            {row.alsoApplied && <Badge variant="accent" title="They joined CareerGrid and applied to this job themselves; see the Applicants tab">Also applied</Badge>}
            <MatchBadge match={row.match} expanded={matchOpen} onToggle={() => setMatchOpen((v) => !v)} />
          </div>
          <p className="text-sm text-muted-foreground">{[c.currentTitle, c.location].filter(Boolean).join(' · ') || 'No title yet'}</p>
          <p className="mt-1 text-sm">
            <span className="figure">{formatMobile(c.mobile)}</span>
            {c.email && <span className="text-muted-foreground"> · {c.email}</span>}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Sourced {format(new Date(row.createdAt), 'd MMM yyyy')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {c.resumes[0] && (
            <Button variant="outline" size="sm" onClick={() => downloadTalentResume(c.id, c.resumes[0]).catch((e) => showToast.error(getApiErrorMessage(e, 'Could not download')))}>
              <Download className="h-4 w-4" /> Resume
            </Button>
          )}
          <Select value={row.stage} onValueChange={(v) => update.mutate({ stage: v as SourcedStage })}>
            <SelectTrigger className="h-9 w-40" aria-label={`Stage for ${c.fullName}`}><SelectValue /></SelectTrigger>
            <SelectContent>
              {SOURCED_STAGES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" aria-label={`Remove ${c.fullName} from this job`} onClick={() => remove.mutate()} disabled={remove.isPending}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {matchOpen && row.match && <div className="mt-4"><MatchBreakdown match={row.match} /></div>}
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} placeholder="Notes for your team" aria-label={`Notes on ${c.fullName}`} />
        <div className="flex items-center gap-3">
          <div className="flex" role="radiogroup" aria-label={`Rating for ${c.fullName}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={row.rating === n} aria-label={`${n} star${n === 1 ? '' : 's'}`}
                className="p-0.5" onClick={() => update.mutate({ rating: row.rating === n ? null : n })}>
                <Star className={`h-4 w-4 ${row.rating && n <= row.rating ? 'fill-foreground text-foreground' : 'text-muted-foreground'}`} />
              </button>
            ))}
          </div>
          <Button size="sm" variant="outline" disabled={notes === (row.notes ?? '') || update.isPending} onClick={() => update.mutate({ notes })}>
            {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save notes
          </Button>
        </div>
      </div>
    </li>
  );
}

/**
 * Top matches in the company's pool who aren't on this job yet (CANDIDATE_MATCHING_PLAN
 * Phase 3). Hidden when there's nothing to suggest.
 */
function Suggestions({ jobId }: { jobId: number }) {
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState<number | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ['talent', 'suggestions', jobId],
    queryFn: () => getSuggestionsForJob(jobId),
    retry: false,
  });
  const add = useMutation({
    mutationFn: (candidateId: number) => addSourcedToJob(jobId, [candidateId]),
    onSuccess: (_rows, candidateId) => {
      refreshSourced(queryClient);
      const name = data.find((s) => s.candidate.id === candidateId)?.candidate.fullName ?? 'They';
      showToast.success(`${name} added to this job`);
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not add them')),
  });

  if (isLoading || data.length === 0) return null;

  return (
    <section aria-labelledby={`suggested-${jobId}`} className="rounded-lg border border-dashed border-foreground/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`suggested-${jobId}`} className="font-display text-xl">Suggested from your talent pool</h3>
        <p className="text-xs text-muted-foreground">Best matches who aren't on this job yet</p>
      </div>
      <ul className="mt-3 divide-y divide-border">
        {data.map(({ candidate: c, match }) => (
          <li key={c.id} className="py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.fullName}</span>
                  <MatchBadge match={match} expanded={openId === c.id} onToggle={() => setOpenId((v) => (v === c.id ? null : c.id))} />
                  {c.joinedCareerGrid && <Badge variant="success">Joined CareerGrid</Badge>}
                </div>
                <p className="truncate text-sm text-muted-foreground">{[c.currentTitle, c.location].filter(Boolean).join(' · ') || 'No title yet'}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="self-start sm:self-center"
                disabled={add.isPending && add.variables === c.id}
                onClick={() => add.mutate(c.id)}
                aria-label={`Add ${c.fullName} to this job`}
              >
                {add.isPending && add.variables === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
              </Button>
            </div>
            {openId === c.id && <div className="mt-3"><MatchBreakdown match={match} /></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PoolPicker({ jobId, open, onOpenChange, alreadyIn }: { jobId: number; open: boolean; onOpenChange: (o: boolean) => void; alreadyIn: Set<number> }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { if (!open) { setPicked(new Set()); setSearch(''); } }, [open]);

  // Always fetch fresh when the picker opens: names and the pool change on another page.
  const { data, isLoading } = useQuery({ queryKey: ['talent', 'list', q, 0, 'picker'], queryFn: () => searchTalent(q, 0, 50), enabled: open, staleTime: 0 });
  // People already on the job stay in the list, ticked and disabled, so a search for them
  // never comes back as "No one matches".
  const people = data?.content ?? [];
  const addable = people.filter((p) => !alreadyIn.has(p.id));
  const add = useMutation({
    mutationFn: () => addSourcedToJob(jobId, [...picked]),
    onSuccess: () => {
      refreshSourced(queryClient);
      showToast.success(`Added ${picked.size} ${picked.size === 1 ? 'person' : 'people'} to this job`);
      onOpenChange(false);
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not add them')),
  });
  const toggle = (id: number) => setPicked((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Add from talent pool</DialogTitle>
          <DialogDescription>Choose people to put forward for this job.</DialogDescription>
        </DialogHeader>
        <label className="relative">
          <span className="sr-only">Search the talent pool</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, title, mobile or resume words" className="pl-9" />
        </label>
        <div className="min-h-[12rem] flex-1 overflow-y-auto rounded-md border border-border bg-card">
          {isLoading ? (
            <div className="p-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>
          ) : people.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {q ? 'No one in your pool matches.' : <>Your talent pool is empty. <Link to="/company/talent" className="text-foreground link-draw">Open the talent pool</Link> to add people.</>}
            </p>
          ) : (
            <>
            {addable.length === 0 && (
              <p className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
                {q ? 'Everyone who matches is already on this job.' : 'Everyone in your pool is already on this job.'}
              </p>
            )}
            <ul className="divide-y divide-border">
              {people.map((p) => {
                const onJob = alreadyIn.has(p.id);
                return (
                  <li key={p.id}>
                    <label className={`flex items-center gap-3 px-3 py-2.5 ${onJob ? 'cursor-default opacity-70' : 'cursor-pointer hover:bg-muted/50'}`}>
                      <Checkbox checked={onJob || picked.has(p.id)} disabled={onJob} onCheckedChange={() => toggle(p.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{p.fullName}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[p.currentTitle, p.location].filter(Boolean).join(' · ') || formatMobile(p.mobile)}</span>
                      </span>
                      {onJob && <span className="shrink-0 text-xs text-muted-foreground">Already on this job</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={picked.size === 0 || add.isPending} onClick={() => add.mutate()}>
            {add.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add {picked.size || ''} to job
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
