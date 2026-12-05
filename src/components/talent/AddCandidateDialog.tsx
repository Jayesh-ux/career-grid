import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { addTalentCandidate, type CandidateFields } from '@/lib/services/talentService';
import { ConsentNote, ResumePicker } from './shared';

const EMPTY: CandidateFields = { fullName: '', mobile: '', email: '', currentTitle: '', location: '', notes: '' };

/** Add one person to the company's talent pool. Re-adding someone updates their record. */
export function AddCandidateDialog({ open, onOpenChange, companyName }: { open: boolean; onOpenChange: (o: boolean) => void; companyName?: string }) {
  const queryClient = useQueryClient();
  const [fields, setFields] = useState<CandidateFields>(EMPTY);
  const [resume, setResume] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);

  const set = (key: keyof CandidateFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  const mobileOk = /^(\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}$/.test(fields.mobile.trim());
  const canSave = fields.fullName.trim() && mobileOk && consent;

  const save = useMutation({
    mutationFn: () => addTalentCandidate(fields, resume, consent),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['talent'] });
      showToast.success(res.outcome === 'ADDED' ? `${res.candidate.fullName} added to your talent pool` : `${res.candidate.fullName} was already in your pool, so we updated them`);
      setFields(EMPTY);
      setResume(null);
      setConsent(false);
      onOpenChange(false);
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not add the candidate')),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Add a candidate</DialogTitle>
          <DialogDescription>Only {companyName ?? 'your company'} can see what you add here.</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tc-name">Full name *</Label>
              <Input id="tc-name" value={fields.fullName} onChange={set('fullName')} maxLength={200} autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tc-mobile">Mobile number *</Label>
              <Input id="tc-mobile" value={fields.mobile} onChange={set('mobile')} placeholder="98765 43210" inputMode="tel" />
              {fields.mobile && !mobileOk && <p className="text-xs text-destructive">Enter a 10-digit Indian mobile number.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tc-email">Email</Label>
              <Input id="tc-email" type="email" value={fields.email} onChange={set('email')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tc-title">Current title</Label>
              <Input id="tc-title" value={fields.currentTitle} onChange={set('currentTitle')} maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tc-loc">Location</Label>
              <Input id="tc-loc" value={fields.location} onChange={set('location')} maxLength={200} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tc-notes">Notes</Label>
              <Textarea id="tc-notes" value={fields.notes} onChange={set('notes')} maxLength={2000} rows={3} />
            </div>
          </div>

          <ResumePicker file={resume} onChange={setResume} />

          <label className="flex items-start gap-3 rounded-md border border-border bg-background/60 p-3 text-sm">
            <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
            <ConsentNote single />
          </label>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!canSave || save.isPending}>
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Add to pool
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
