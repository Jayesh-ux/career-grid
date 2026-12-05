/**
 * Company talent pool (/company/talent): people the company added itself, one at a time
 * or by bulk import. Only this company's own records are ever shown.
 */

import { Highlight } from '@/components/talent/Highlight';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { FileText, Search, ShieldAlert, Upload, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/Pagination';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatMobile, getRecentTalentImports, getTalentSummary, searchTalent, updateTalentSettings } from '@/lib/services/talentService';
import { Switch } from '@/components/ui/switch';
import { showToast } from '@/components/Toast';
import { AddCandidateDialog } from '@/components/talent/AddCandidateDialog';
import { ImportDialog } from '@/components/talent/ImportDialog';
import { CandidateSheet } from '@/components/talent/CandidateSheet';

const PAGE_SIZE = 25;

export function CompanyTalentPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setQ(search.trim()); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const summary = useQuery({ queryKey: ['talent', 'summary'], queryFn: getTalentSummary, retry: false });
  const list = useQuery({
    queryKey: ['talent', 'list', q, page],
    queryFn: () => searchTalent(q, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
    enabled: summary.isSuccess,
  });
  const imports = useQuery({ queryKey: ['talent', 'imports'], queryFn: getRecentTalentImports, enabled: summary.isSuccess });
  const queryClient = useQueryClient();
  const sharing = useMutation({
    mutationFn: (share: boolean) => updateTalentSettings(share),
    onSuccess: (s) => {
      queryClient.setQueryData(['talent', 'summary'], s);
      showToast.success(s.shareSourcedStatus ? 'Candidates who join will see their stage' : 'Candidates who join won’t see their stage');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not change the setting')),
  });
  const running = (imports.data ?? []).filter((b) => b.status === 'QUEUED' || b.status === 'RUNNING');

  if (summary.isLoading) {
    return <div className="container mx-auto px-4 py-8"><Skeleton className="h-96" /></div>;
  }
  if (summary.isError) {
    return (
      <div className="container mx-auto px-4 py-20 text-center max-w-lg">
        <ShieldAlert className="h-10 w-10 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-3xl sm:text-4xl leading-tight mb-3">The talent pool is for company recruiters</h1>
        <p className="text-muted-foreground mb-6">{getApiErrorMessage(summary.error, 'Join a company to use it.')}</p>
        <Button onClick={() => navigate('/profile/employer/me')}>Employer profile</Button>
      </div>
    );
  }

  const rows = list.data?.content ?? [];
  const total = summary.data?.candidates ?? 0;

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      <div className="flex flex-col gap-5 border-b border-foreground/15 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-2">{summary.data?.companyName} · Private to your company</p>
          <h1 className="text-4xl sm:text-5xl leading-[1.08]">Talent pool</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            People you've added yourselves, ready to put forward for a job. Other companies never see your records, even for the same person.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" /> Add one</Button>
          <Button variant="accent" onClick={() => setImporting(true)}><Upload className="h-4 w-4" /> Import candidates</Button>
        </div>
      </div>

      {summary.data?.companyAdmin && (
        <label className="flex items-start justify-between gap-4 rounded-md border border-border bg-card px-4 py-3 text-sm">
          <span>
            <span className="font-medium">Show sourced candidates where they stand</span>
            <span className="block text-muted-foreground">
              People you invite who join CareerGrid see a simple stage (Under review, Interviewing, Hired, Not progressing) for jobs you add them to. Never your notes or ratings.
            </span>
          </span>
          <Switch
            checked={summary.data.shareSourcedStatus}
            disabled={sharing.isPending}
            onCheckedChange={(v) => sharing.mutate(v)}
            aria-label="Show sourced candidates where they stand"
          />
        </label>
      )}

      {running.length > 0 && (
        <p className="rounded-md border border-border bg-card px-4 py-3 text-sm" aria-live="polite">
          Importing {running[0].manifestName}: {running[0].added + running[0].updated + running[0].failed} of {running[0].total} rows done.
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-md">
          <span className="sr-only">Search the talent pool</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, title, mobile or words in their resume" className="pl-9" />
        </label>
        <p className="figure text-sm text-muted-foreground">
          {q ? `${list.data?.totalElements ?? 0} of ${total}` : total} {total === 1 ? 'person' : 'people'}
        </p>
      </div>

      {list.isLoading ? (
        <Skeleton className="h-72" />
      ) : rows.length === 0 ? (
        <div className="rule-top pt-10 pb-16 text-center">
          <p className="font-display text-3xl">{q ? 'No one matches that search' : 'Your talent pool is empty'}</p>
          <p className="mt-2 text-muted-foreground">
            {q ? 'Try a name, part of an email address, or the last digits of a mobile number.' : 'Add people one at a time, or import a spreadsheet with their resumes.'}
          </p>
          {!q && (
            <div className="mt-6 flex justify-center gap-2">
              <Button variant="outline" onClick={() => setAdding(true)}>Add one</Button>
              <Button onClick={() => setImporting(true)}>Import candidates</Button>
            </div>
          )}
        </div>
      ) : (
        <ul className="border-t-2 border-foreground">
          {rows.map((c) => (
            <li key={c.id} className="border-b border-foreground/15">
              <button
                type="button"
                onClick={() => setOpenId(c.id)}
                className="group grid w-full grid-cols-1 gap-x-6 gap-y-1 px-1 py-4 text-left transition-colors hover:bg-card/70 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto]"
              >
                <span className="min-w-0">
                  <span className="font-display text-xl"><span className="link-draw">{c.fullName}</span></span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {[c.currentTitle, c.location].filter(Boolean).join(' · ') || 'No title yet'}
                  </span>
                  {q && c.resumeInsight?.match && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">In resume:</span>{' '}
                      <Highlight text={c.resumeInsight.match} query={q} />
                    </span>
                  )}
                </span>
                <span className="min-w-0 text-sm">
                  <span className="figure block">{formatMobile(c.mobile)}</span>
                  {c.email && <span className="block truncate text-muted-foreground">{c.email}</span>}
                </span>
                <span className="flex items-center gap-3 text-xs text-muted-foreground md:justify-end">
                  {c.resumes.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-foreground"><FileText className="h-3.5 w-3.5" /> Resume</span>
                  ) : (
                    <span>No resume</span>
                  )}
                  {c.joinedCareerGrid && <Badge variant="success">Joined CareerGrid</Badge>}
                  {c.source === 'BULK_IMPORT' && <Badge variant="secondary">Imported</Badge>}
                  <span>Updated {formatDistanceToNow(new Date(c.updatedAt), { addSuffix: true })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Pagination currentPage={page} totalPages={list.data?.totalPages ?? 1} onPageChange={setPage} isLoading={list.isFetching} />

      <AddCandidateDialog open={adding} onOpenChange={setAdding} companyName={summary.data?.companyName} />
      <ImportDialog open={importing} onOpenChange={setImporting} />
      <CandidateSheet candidateId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
