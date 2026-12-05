import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Building2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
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
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatMobile, getMyTalentRecords, removeMyTalentRecord, type MyTalentRecord } from '@/lib/services/talentService';

const STATUS_STYLE: Record<string, string> = {
  'Under review': 'bg-transparent text-foreground border-foreground/30',
  Interviewing: 'bg-warning/10 text-warning border-transparent',
  Hired: 'bg-success/10 text-success border-transparent',
  'Not progressing': 'bg-muted text-muted-foreground border-transparent',
};

/**
 * The jobseeker's view of companies that added them to a talent pool and that they linked
 * to their account: what each holds, where they stand, and a way to remove it.
 */
export function AddedByCompanies() {
  const queryClient = useQueryClient();
  const { data = [], isLoading, isError, error } = useQuery({ queryKey: ['talent', 'me'], queryFn: getMyTalentRecords });
  const [removing, setRemoving] = useState<MyTalentRecord | null>(null);
  const remove = useMutation({
    mutationFn: (id: number) => removeMyTalentRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent', 'me'] });
      showToast.success(`${removing?.companyName} no longer has your details`);
      setRemoving(null);
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not remove')),
  });

  if (isLoading) return <Skeleton className="h-40" />;
  if (isError) return <p className="text-muted-foreground">{getApiErrorMessage(error, 'Could not load this.')}</p>;
  if (data.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-foreground/30 py-12 px-6 text-center">
        <Building2 className="mx-auto h-8 w-8 text-muted-foreground/60 mb-3" aria-hidden="true" />
        <p className="font-display text-2xl">No companies yet</p>
        <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
          When a company adds you to its talent pool, we email you an invite. Open it while signed in to see that company here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-2xl">
        These companies added you to their talent pool themselves. Each sees only what it added. You see the stage of any role they've put you
        forward for, but not their notes.
      </p>
      {data.map((r) => (
        <article key={r.id} className="rounded-lg border border-border bg-card p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Added {format(new Date(r.addedAt), 'd MMM yyyy')}</p>
              <h3 className="mt-1 text-2xl">{r.companyName}</h3>
            </div>
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(r)}>
              Remove my details
            </Button>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <section>
              <h4 className="eyebrow border-b border-border pb-2 mb-2">Where you stand</h4>
              {!r.statusShared ? (
                <p className="text-sm text-muted-foreground">{r.companyName} doesn't share progress on CareerGrid. They'll contact you directly.</p>
              ) : r.jobs.length === 0 ? (
                <p className="text-sm text-muted-foreground">In their talent pool. They haven't put you forward for a specific role yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {r.jobs.map((j) => (
                    <li key={j.jobId} className="flex items-center justify-between gap-3">
                      <span>{j.jobTitle}</span>
                      <Badge className={STATUS_STYLE[j.status] ?? ''}>{j.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h4 className="eyebrow border-b border-border pb-2 mb-2">What {r.companyName} holds</h4>
              <dl className="grid grid-cols-[7rem_1fr] gap-y-1 text-sm">
                <dt className="text-muted-foreground">Name</dt><dd>{r.fullName}</dd>
                {r.email && (<><dt className="text-muted-foreground">Email</dt><dd className="break-all">{r.email}</dd></>)}
                {r.mobile && (<><dt className="text-muted-foreground">Mobile</dt><dd className="figure">{formatMobile(r.mobile)}</dd></>)}
                {r.currentTitle && (<><dt className="text-muted-foreground">Title</dt><dd>{r.currentTitle}</dd></>)}
                {r.location && (<><dt className="text-muted-foreground">Location</dt><dd>{r.location}</dd></>)}
                <dt className="text-muted-foreground">Resume</dt>
                <dd>{r.resumeFiles.length ? r.resumeFiles.join(', ') : 'None'}</dd>
              </dl>
            </section>
          </div>
        </article>
      ))}

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove your details from {removing?.companyName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Your details and resume are deleted from {removing?.companyName}'s talent pool, and they can't add you again. Other companies and your
              own CareerGrid profile aren't affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); if (removing) remove.mutate(removing.id); }}>
              {remove.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
