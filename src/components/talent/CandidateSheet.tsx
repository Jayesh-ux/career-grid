import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CheckCircle2, Download, Loader2, Mail, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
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
import {
  SOURCED_STAGES,
  downloadTalentResume,
  formatBytes,
  formatMobile,
  getSourcedForCandidate,
  getTalentCandidate,
  removeTalentCandidate,
  sendTalentInvite,
  updateTalentCandidate,
  uploadTalentResume,
} from '@/lib/services/talentService';
import { ResumePicker } from './shared';
import type { ResumeInsight } from '@/lib/services/talentService';

/** One pool candidate: details (editable), resume versions, the jobs they're sourced to. */
export function CandidateSheet({ candidateId, onClose }: { candidateId: number | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const open = candidateId != null;
  const { data: c, isLoading } = useQuery({
    queryKey: ['talent', 'candidate', candidateId],
    queryFn: () => getTalentCandidate(candidateId!),
    enabled: open,
    // A new resume is read in the background; check back until it's done.
    refetchInterval: (query) => (query.state.data?.resumeInsight?.status === 'PENDING' ? 3000 : false),
  });
  const { data: sourced = [] } = useQuery({
    queryKey: ['talent', 'sourced-for', candidateId],
    queryFn: () => getSourcedForCandidate(candidateId!),
    enabled: open,
  });

  const [form, setForm] = useState({ fullName: '', email: '', currentTitle: '', location: '', notes: '' });
  useEffect(() => {
    if (c) setForm({ fullName: c.fullName ?? '', email: c.email ?? '', currentTitle: c.currentTitle ?? '', location: c.location ?? '', notes: c.notes ?? '' });
  }, [c]);
  const dirty = !!c && (form.fullName !== (c.fullName ?? '') || form.email !== (c.email ?? '') || form.currentTitle !== (c.currentTitle ?? '')
    || form.location !== (c.location ?? '') || form.notes !== (c.notes ?? ''));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['talent'] });
  const save = useMutation({
    mutationFn: () => updateTalentCandidate(candidateId!, form),
    onSuccess: () => { refresh(); showToast.success('Saved'); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not save')),
  });
  const [newResume, setNewResume] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: () => uploadTalentResume(candidateId!, newResume!),
    onSuccess: () => { setNewResume(null); refresh(); showToast.success('Resume added'); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not upload the resume')),
  });
  const invite = useMutation({
    mutationFn: () => sendTalentInvite(candidateId!),
    onSuccess: (r) => { refresh(); showToast.success(r.invitesSent > 1 ? 'Reminder sent' : 'Invite sent'); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not send the invite')),
  });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const remove = useMutation({
    mutationFn: () => removeTalentCandidate(candidateId!),
    onSuccess: () => { refresh(); showToast.success('Removed from your talent pool'); setConfirmRemove(false); onClose(); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not remove')),
  });

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const stageLabel = (s: string) => SOURCED_STAGES.find((x) => x.value === s)?.label ?? s;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        {isLoading || !c ? (
          <div className="py-20 text-center">
            {/* The dialog needs a name for screen readers before the record loads. */}
            <SheetTitle className="sr-only">Loading candidate</SheetTitle>
            <SheetDescription className="sr-only">Loading their details</SheetDescription>
            <Loader2 className="mx-auto h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-8">
            <SheetHeader className="text-left">
              <p className="eyebrow">{c.source === 'BULK_IMPORT' ? 'Imported' : 'Added'} {format(new Date(c.createdAt), 'd MMM yyyy')}</p>
              <SheetTitle className="font-display text-3xl font-medium">{c.fullName}</SheetTitle>
              <SheetDescription className="figure">{formatMobile(c.mobile)}</SheetDescription>
            </SheetHeader>

            <section className="space-y-3">
              <h3 className="eyebrow border-b border-border pb-2">CareerGrid account</h3>
              {c.joinedCareerGrid ? (
                <p className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-success" aria-hidden="true" />
                  <span>
                    Joined CareerGrid{c.joinedAt ? ` on ${format(new Date(c.joinedAt), 'd MMM yyyy')}` : ''} and linked this record.
                    They can see the stage of any job you add them to, but not your notes or rating.
                  </span>
                </p>
              ) : !c.email ? (
                <p className="text-sm text-muted-foreground">Add an email address to invite them to CareerGrid.</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {c.invitedAt
                      ? `Invited ${format(new Date(c.invitedAt), 'd MMM yyyy')}${c.invitesSent > 1 ? ' (reminder sent)' : ''}. They haven't joined yet.`
                      : 'Not invited yet. The invite lets them create an account with this email and see where they stand.'}
                  </p>
                  {c.canInvite && (
                    <Button variant="outline" size="sm" onClick={() => invite.mutate()} disabled={invite.isPending}>
                      {invite.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                      {c.invitedAt ? 'Send a reminder' : 'Send invite'}
                    </Button>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h3 className="eyebrow border-b border-border pb-2">Details</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="cs-name">Full name</Label><Input id="cs-name" value={form.fullName} onChange={set('fullName')} maxLength={200} /></div>
                <div className="space-y-1.5"><Label htmlFor="cs-email">Email</Label><Input id="cs-email" type="email" value={form.email} onChange={set('email')} /></div>
                <div className="space-y-1.5"><Label htmlFor="cs-title">Current title</Label><Input id="cs-title" value={form.currentTitle} onChange={set('currentTitle')} /></div>
                <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="cs-loc">Location</Label><Input id="cs-loc" value={form.location} onChange={set('location')} /></div>
                <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="cs-notes">Notes</Label><Textarea id="cs-notes" value={form.notes} onChange={set('notes')} rows={3} maxLength={2000} /></div>
              </div>
              <p className="text-xs text-muted-foreground">The mobile number identifies the person and can't be changed. To change it, remove them and add them again.</p>
              <Button disabled={!dirty || !form.fullName.trim() || save.isPending} onClick={() => save.mutate()}>
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
              </Button>
            </section>

            <section className="space-y-3">
              <h3 className="eyebrow border-b border-border pb-2">Resumes</h3>
              {c.resumes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No resume yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border bg-card">
                  {c.resumes.map((r, i) => (
                    <li key={r.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{r.fileName} {i === 0 && <Badge variant="secondary" className="ml-1">Current</Badge>}</div>
                        <p className="text-xs text-muted-foreground">{formatBytes(r.sizeBytes)} · {format(new Date(r.uploadedAt), 'd MMM yyyy, HH:mm')}</p>
                      </div>
                      <Button variant="ghost" size="icon" aria-label={`Download ${r.fileName}`}
                        onClick={() => downloadTalentResume(c.id, r).catch((e) => showToast.error(getApiErrorMessage(e, 'Could not download')))}>
                        <Download className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <ResumeInsightPanel insight={c.resumeInsight} hasResume={c.resumes.length > 0} />
              <ResumePicker file={newResume} onChange={setNewResume} />
              {newResume && (
                <Button variant="outline" onClick={() => upload.mutate()} disabled={upload.isPending || newResume.size > 5 * 1024 * 1024}>
                  {upload.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Upload as new version
                </Button>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="eyebrow border-b border-border pb-2">Jobs</h3>
              {sourced.length === 0 ? (
                <p className="text-sm text-muted-foreground">Not added to any job yet. Open a job's applicants page and use Sourced → Add from talent pool.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {sourced.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3">
                      <Link to={`/employer/jobs/${s.jobId}?tab=sourced`} className="link-draw truncate">{s.jobTitle ?? `Job #${s.jobId}`}</Link>
                      <Badge variant="outline">{stageLabel(s.stage)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="border-t border-border pt-4">
              <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmRemove(true)}>
                <Trash2 className="h-4 w-4" /> Remove from talent pool
              </Button>
            </section>
          </div>
        )}

        <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove {c?.fullName}?</AlertDialogTitle>
              <AlertDialogDescription>
                Their details and resumes are deleted from your company's talent pool, and they leave any job pipelines you added them to. You can add them again later.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); remove.mutate(); }}>
                {remove.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}

/** Skills found in the resume, and whether its text could be read (and so searched). */
function ResumeInsightPanel({ insight, hasResume }: { insight?: ResumeInsight; hasResume: boolean }) {
  if (!hasResume || !insight || insight.status === 'NONE') return null;
  if (insight.status === 'PENDING') {
    return <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Reading the resume…</p>;
  }
  if (insight.status === 'EMPTY' || insight.status === 'FAILED') {
    return (
      <p className="text-xs text-muted-foreground">
        {insight.status === 'EMPTY'
          ? "The current resume has no text we can read (it may be a scanned image), so it isn't included in search."
          : "We couldn't read the current resume, so it isn't included in search."}
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium">Skills found in resume</p>
      {insight.detectedSkills.length === 0 ? (
        <p className="text-xs text-muted-foreground">None from the skills list. The text is still searchable.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {insight.detectedSkills.map((s) => (
            <Badge key={s.skillId} variant="secondary">{s.skillName}</Badge>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Found by reading the resume; a mention isn't proof of experience. Used in match scores at a lower weight.</p>
    </div>
  );
}
