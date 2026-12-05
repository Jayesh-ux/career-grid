/**
 * Job alerts (/alerts), for jobseekers. Each alert is a saved search; a daily matcher
 * sends a notification when new jobs match it. `?new=1&keywords=…&location=…` opens
 * the create form pre-filled (used by "Create alert" on Find jobs).
 */

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BellRing, ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatPostedAt, formatSalaryRange, humanizeEnum } from '@/lib/jobDisplay';
import {
  createAlert,
  deleteAlert,
  getAlertMatches,
  getMyAlerts,
  toggleAlert,
  updateAlert,
  type AlertFrequency,
  type JobAlert,
  type JobAlertInput,
} from '@/lib/services/alertService';

const EXPERIENCE_LEVELS = ['ENTRY', 'JUNIOR', 'MID', 'SENIOR', 'LEAD'] as const;
const FREQUENCIES: { value: AlertFrequency; label: string }[] = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
];
const ANY = 'ANY';

interface FormState {
  alertName: string;
  keywords: string;
  location: string;
  industry: string;
  experienceLevel: string;
  minSalary: string;
  maxSalary: string;
  frequency: AlertFrequency;
}

const EMPTY_FORM: FormState = {
  alertName: '',
  keywords: '',
  location: '',
  industry: '',
  experienceLevel: ANY,
  minSalary: '',
  maxSalary: '',
  frequency: 'DAILY',
};

const toForm = (a: JobAlert): FormState => ({
  alertName: a.alertName,
  keywords: a.keywords ?? '',
  location: a.location ?? '',
  industry: a.industry ?? '',
  experienceLevel: a.experienceLevel?.toUpperCase() || ANY,
  minSalary: a.minSalary != null ? String(a.minSalary) : '',
  maxSalary: a.maxSalary != null ? String(a.maxSalary) : '',
  frequency: a.frequency,
});

const queryKey = ['job-alerts'];

export function AlertsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<JobAlert | 'new' | null>(null);
  const [prefill, setPrefill] = useState<FormState>(EMPTY_FORM);
  const [deleting, setDeleting] = useState<JobAlert | null>(null);

  // "Create alert" from Find jobs arrives with the search in the URL.
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    const keywords = searchParams.get('keywords') ?? '';
    const location = searchParams.get('location') ?? '';
    setPrefill({
      ...EMPTY_FORM,
      keywords,
      location,
      alertName: [keywords, location].filter(Boolean).join(' in ') || '',
    });
    setEditing('new');
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const { data, isLoading, isError, error } = useQuery({ queryKey, queryFn: () => getMyAlerts() });
  const alerts = data?.content ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const toggle = useMutation({
    mutationFn: toggleAlert,
    onSuccess: (a) => {
      refresh();
      toast.success(a.isActive ? `"${a.alertName}" is on` : `"${a.alertName}" is paused`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not change the alert')),
  });
  const remove = useMutation({
    mutationFn: deleteAlert,
    onSuccess: () => {
      refresh();
      setDeleting(null);
      toast.success('Alert deleted');
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not delete the alert')),
  });

  const errorText = getApiErrorMessage(error, '');
  const needsProfile = isError && /profile/i.test(errorText);

  return (
    <div className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Saved searches</p>
          <h1 className="mt-1 text-4xl leading-[1.1] sm:text-[2.75rem]">Job alerts</h1>
          <p className="mt-1 text-muted-foreground">We check new jobs every morning and notify you when any match.</p>
        </div>
        {!needsProfile && (
          <Button variant="accent" onClick={() => { setPrefill(EMPTY_FORM); setEditing('new'); }}>
            <Plus className="h-4 w-4" /> New alert
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : needsProfile ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p>Create your jobseeker profile first. Alerts are linked to it.</p>
            <Button asChild><Link to="/profile/jobseeker/me">Create profile</Link></Button>
          </CardContent>
        </Card>
      ) : isError ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">{errorText || 'Could not load your alerts.'}</CardContent></Card>
      ) : alerts.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-12 text-center">
            <BellRing className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="text-muted-foreground">No alerts yet. Save a search and we'll tell you when new jobs match.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <AlertCard
              key={alert.alertId}
              alert={alert}
              onToggle={() => toggle.mutate(alert.alertId)}
              toggling={toggle.isPending && toggle.variables === alert.alertId}
              onEdit={() => setEditing(alert)}
              onDelete={() => setDeleting(alert)}
            />
          ))}
        </div>
      )}

      <AlertFormDialog
        open={editing != null}
        alert={editing === 'new' ? null : editing}
        initial={editing === 'new' ? prefill : editing ? toForm(editing) : EMPTY_FORM}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); refresh(); }}
      />

      <AlertDialog open={deleting != null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleting?.alertName}"?</AlertDialogTitle>
            <AlertDialogDescription>You'll stop getting notifications for this search. Pausing it keeps the alert instead.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); if (deleting) remove.mutate(deleting.alertId); }}
              disabled={remove.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function criteria(alert: JobAlert): string[] {
  const parts: string[] = [];
  if (alert.keywords) parts.push(alert.keywords.split(',').map((k) => k.trim()).filter(Boolean).join(' or '));
  if (alert.location) parts.push(`in ${alert.location}`);
  if (alert.industry) parts.push(alert.industry);
  if (alert.experienceLevel) parts.push(`${humanizeEnum(alert.experienceLevel)} level`);
  if (alert.minSalary != null || alert.maxSalary != null) parts.push(formatSalaryRange(alert.minSalary, alert.maxSalary));
  return parts.length ? parts : ['Any job'];
}

function AlertCard({ alert, onToggle, toggling, onEdit, onDelete }: {
  alert: JobAlert;
  onToggle: () => void;
  toggling: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [showMatches, setShowMatches] = useState(false);
  const { data: matches, isLoading } = useQuery({
    queryKey: [...queryKey, alert.alertId, 'matches'],
    queryFn: () => getAlertMatches(alert.alertId, 0, 10),
    enabled: showMatches,
  });

  return (
    <Card role="article" aria-labelledby={`alert-${alert.alertId}-name`} className={alert.isActive ? '' : 'opacity-75'}>
      <CardContent className="space-y-3 py-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`alert-${alert.alertId}-name`} className="font-display text-xl">{alert.alertName}</h2>
              {!alert.isActive && <Badge variant="secondary">Paused</Badge>}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">{criteria(alert).join(' · ')}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {FREQUENCIES.find((f) => f.value === alert.frequency)?.label ?? alert.frequency} ·{' '}
              {alert.lastSentAt ? `last checked ${formatPostedAt(alert.lastSentAt).toLowerCase()}` : 'not checked yet'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Switch checked={alert.isActive} onCheckedChange={onToggle} disabled={toggling} aria-label={alert.isActive ? 'Pause alert' : 'Turn alert on'} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Button variant="link" className="h-auto p-0" onClick={() => setShowMatches((v) => !v)} aria-expanded={showMatches}>
            {alert.matchCount === 1 ? '1 job matches now' : `${alert.matchCount} jobs match now`}
            {showMatches ? <ChevronUp className="ml-1 h-4 w-4" /> : <ChevronDown className="ml-1 h-4 w-4" />}
          </Button>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button variant="ghost" size="sm" onClick={onDelete}><Trash2 className="h-4 w-4" /> Delete</Button>
          </div>
        </div>
        {showMatches && (
          <div className="space-y-2">
            {isLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : !matches?.matchingJobs.length ? (
              <p className="text-sm text-muted-foreground">No open jobs match this search right now.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {matches.matchingJobs.map((job) => (
                  <li key={job.jobId}>
                    <Link to={`/job/${job.jobId}`} className="flex flex-col gap-0.5 px-3 py-2.5 hover:bg-muted/60 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-medium">{job.jobTitle}</span>
                      <span className="text-xs text-muted-foreground">
                        {[job.isRemote ? 'Remote' : job.jobLocation, humanizeEnum(job.employmentType), formatPostedAt(job.postedAt)].filter(Boolean).join(' · ')}
                      </span>
                    </Link>
                  </li>
                ))}
                {matches.matchCount > matches.matchingJobs.length && (
                  <li className="px-3 py-2 text-xs text-muted-foreground">
                    Showing the newest {matches.matchingJobs.length} of {matches.matchCount}.
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AlertFormDialog({ open, alert, initial, onClose, onSaved }: {
  open: boolean;
  alert: JobAlert | null;
  initial: FormState;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  useEffect(() => {
    if (open) {
      setForm(initial);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, alert?.alertId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useMutation({
    mutationFn: async () => {
      const min = form.minSalary.trim() ? Number(form.minSalary) : undefined;
      const max = form.maxSalary.trim() ? Number(form.maxSalary) : undefined;
      const base = {
        alertName: form.alertName.trim(),
        frequency: form.frequency,
      };
      if (alert) {
        // Send every field so cleared ones are removed ("" for text, 0 for salary).
        return updateAlert(alert.alertId, {
          ...base,
          keywords: form.keywords.trim(),
          location: form.location.trim(),
          industry: form.industry.trim(),
          experienceLevel: form.experienceLevel === ANY ? '' : form.experienceLevel,
          minSalary: min ?? 0,
          maxSalary: max ?? 0,
        });
      }
      const input: JobAlertInput = {
        ...base,
        keywords: form.keywords.trim() || undefined,
        location: form.location.trim() || undefined,
        industry: form.industry.trim() || undefined,
        experienceLevel: form.experienceLevel === ANY ? undefined : form.experienceLevel,
        minSalary: min,
        maxSalary: max,
      };
      return createAlert(input);
    },
    onSuccess: (saved) => {
      toast.success(alert ? 'Alert updated' : `Alert created. ${saved.matchCount} job${saved.matchCount === 1 ? '' : 's'} match right now.`);
      onSaved();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not save the alert')),
  });

  const submit = () => {
    const next: typeof errors = {};
    if (!form.alertName.trim()) next.alertName = 'Give the alert a name';
    if (form.alertName.length > 100) next.alertName = 'Keep it under 100 characters';
    if (form.keywords.length > 200) next.keywords = 'Keep keywords under 200 characters';
    const min = form.minSalary.trim() ? Number(form.minSalary) : null;
    const max = form.maxSalary.trim() ? Number(form.maxSalary) : null;
    if (min != null && (Number.isNaN(min) || min < 0)) next.minSalary = 'Enter a positive number';
    if (max != null && (Number.isNaN(max) || max < 0)) next.maxSalary = 'Enter a positive number';
    if (min != null && max != null && min > max) next.maxSalary = 'Must be at least the minimum';
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  };

  const field = (key: keyof FormState, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`alert-${key}`}>{label}</Label>
      <Input
        id={`alert-${key}`}
        value={form[key]}
        onChange={(e) => set(key, e.target.value as never)}
        aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `alert-${key}-error` : undefined}
        {...props}
      />
      {errors[key] ? (
        <p id={`alert-${key}-error`} className="text-sm text-destructive">{errors[key]}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{alert ? 'Edit alert' : 'New job alert'}</DialogTitle>
          <DialogDescription>Leave a field empty to match any value.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {field('alertName', 'Alert name', { placeholder: 'Frontend roles in Bengaluru', maxLength: 100 })}
          {field('keywords', 'Keywords', { placeholder: 'React, TypeScript', maxLength: 200 }, 'Separate with commas. A job matches if any keyword appears in its title or description.')}
          <div className="grid gap-4 sm:grid-cols-2">
            {field('location', 'Location', { placeholder: 'Bengaluru', maxLength: 100 })}
            {field('industry', 'Industry', { placeholder: 'Technology', maxLength: 100 })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="alert-experience">Experience level</Label>
              <Select value={form.experienceLevel} onValueChange={(v) => set('experienceLevel', v)}>
                <SelectTrigger id="alert-experience"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any level</SelectItem>
                  {EXPERIENCE_LEVELS.map((l) => <SelectItem key={l} value={l}>{humanizeEnum(l)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="alert-frequency">Check</Label>
              <Select value={form.frequency} onValueChange={(v) => set('frequency', v as AlertFrequency)}>
                <SelectTrigger id="alert-frequency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('minSalary', 'Minimum salary (₹/year)', { type: 'number', inputMode: 'numeric', min: 0, placeholder: '800000' })}
            {field('maxSalary', 'Maximum salary (₹/year)', { type: 'number', inputMode: 'numeric', min: 0, placeholder: '1500000' })}
          </div>
          <p className="text-xs text-muted-foreground">With a salary set, jobs that don't list a salary won't match.</p>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={save.isPending}>{save.isPending ? 'Saving…' : alert ? 'Save changes' : 'Create alert'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
