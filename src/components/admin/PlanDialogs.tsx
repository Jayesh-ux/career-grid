/**
 * Super admin dialogs for onboarding companies and managing their plans. Money is handled
 * off the platform; the amount and note are a bookkeeping record only.
 */

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { CheckCircle2, Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatINR } from '@/components/charts/Charts';
import {
  adminStartPlan,
  adminUpdatePlan,
  onboardCompany,
  resendAdminInvite,
  type OnboardResult,
} from '@/lib/services/adminService';
import { getSubscriptionPlans, type SubscriptionPlan } from '@/lib/services/subscriptionService';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const SIZES = ['STARTUP', 'SMALL', 'MEDIUM', 'LARGE', 'ENTERPRISE'];

function usePaidPlans() {
  const { data = [] } = useQuery({ queryKey: ['subscription-plans'], queryFn: getSubscriptionPlans });
  return useMemo(() => data.filter((p) => p.planName.toUpperCase() !== 'FREE'), [data]);
}

function refreshAdmin(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['admin'] });
}

/** Plan, dates, amount and note: shared by onboarding and "change plan". */
const NO_PLAN = 'none';

function PlanFields({ plans, value, onChange, allowNone = false }: {
  plans: SubscriptionPlan[];
  value: PlanForm;
  onChange: (next: PlanForm) => void;
  /** Onboarding can list a company on FREE and start a plan later. */
  allowNone?: boolean;
}) {
  const set = <K extends keyof PlanForm>(k: K, v: PlanForm[K]) => onChange({ ...value, [k]: v });
  const plan = plans.find((p) => String(p.planId) === value.planId);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="plan-id">Plan</Label>
        <Select
          value={value.planId}
          onValueChange={(v) => {
            const p = plans.find((x) => String(x.planId) === v);
            const end = p ? iso(addDays(new Date(value.startDate || iso(new Date())), p.durationDays)) : value.endDate;
            onChange({ ...value, planId: v, endDate: p ? end : '', amountPaid: p ? value.amountPaid || String(p.price) : '' });
          }}
        >
          <SelectTrigger id="plan-id"><SelectValue placeholder="Choose a plan" /></SelectTrigger>
          <SelectContent>
            {allowNone && <SelectItem value={NO_PLAN}>No plan yet (FREE: 3 active jobs per recruiter)</SelectItem>}
            {plans.map((p) => (
              <SelectItem key={p.planId} value={String(p.planId)}>
                {p.planName} · {p.jobPostingLimit == null ? 'unlimited' : p.jobPostingLimit} active jobs · list price {formatINR(Number(p.price))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {plan && <p className="text-xs text-muted-foreground">{plan.description}</p>}
      </div>
      {value.planId !== NO_PLAN && (
      <>
      <div className="space-y-1.5">
        <Label htmlFor="plan-start">Starts</Label>
        <Input id="plan-start" type="date" value={value.startDate} onChange={(e) => set('startDate', e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="plan-end">Ends</Label>
        <Input id="plan-end" type="date" value={value.endDate} min={value.startDate} onChange={(e) => set('endDate', e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="plan-amount">Amount received (₹)</Label>
        <Input id="plan-amount" type="number" inputMode="decimal" min={0} value={value.amountPaid} onChange={(e) => set('amountPaid', e.target.value)} placeholder="Optional" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="plan-note">Payment note</Label>
        <Textarea id="plan-note" rows={2} maxLength={500} value={value.paymentNote} onChange={(e) => set('paymentNote', e.target.value)} placeholder="Invoice INV-1042, paid by bank transfer on 3 Dec" />
        <p className="text-xs text-muted-foreground">For your records only. Nothing is charged on CareerGrid.</p>
      </div>
      </>
      )}
    </div>
  );
}

interface PlanForm {
  planId: string;
  startDate: string;
  endDate: string;
  amountPaid: string;
  paymentNote: string;
}

const emptyPlan = (): PlanForm => ({ planId: '', startDate: iso(new Date()), endDate: '', amountPaid: '', paymentNote: '' });

function planPayload(f: PlanForm) {
  if (f.planId === NO_PLAN) return {};
  return {
    planId: Number(f.planId),
    startDate: f.startDate || undefined,
    endDate: f.endDate || undefined,
    amountPaid: f.amountPaid.trim() ? Number(f.amountPaid) : undefined,
    paymentNote: f.paymentNote.trim() || undefined,
  };
}

function planError(f: PlanForm): string | null {
  if (!f.planId) return 'Choose a plan.';
  if (f.endDate && f.startDate && f.endDate <= f.startDate) return 'The end date must be after the start date.';
  if (f.amountPaid.trim() && (Number.isNaN(Number(f.amountPaid)) || Number(f.amountPaid) < 0)) return 'Enter the amount as a positive number.';
  return null;
}

// ---------------------------------------------------------------------------
// Onboard a company
// ---------------------------------------------------------------------------

export function OnboardCompanyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const plans = usePaidPlans();
  const [company, setCompany] = useState({ companyName: '', website: '', industry: '', size: '', headquarters: '' });
  const [admin, setAdmin] = useState({ adminName: '', adminEmail: '' });
  const [plan, setPlan] = useState<PlanForm>(emptyPlan());
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OnboardResult | null>(null);

  useEffect(() => {
    if (open) {
      setCompany({ companyName: '', website: '', industry: '', size: '', headquarters: '' });
      setAdmin({ adminName: '', adminEmail: '' });
      setPlan(emptyPlan());
      setError(null);
      setResult(null);
    }
  }, [open]);

  const submit = useMutation({
    mutationFn: () => onboardCompany({
      companyName: company.companyName.trim(),
      website: company.website.trim() || undefined,
      industry: company.industry.trim() || undefined,
      size: company.size || undefined,
      headquarters: company.headquarters.trim() || undefined,
      adminName: admin.adminName.trim(),
      adminEmail: admin.adminEmail.trim(),
      ...planPayload(plan),
    }),
    onSuccess: (r) => {
      setResult(r);
      refreshAdmin(queryClient);
    },
    onError: (e) => setError(getApiErrorMessage(e, 'Could not onboard the company')),
  });

  const go = () => {
    if (!company.companyName.trim()) return setError('Enter the company name.');
    if (!admin.adminName.trim()) return setError("Enter the administrator's name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(admin.adminEmail.trim())) return setError("Enter the administrator's email address.");
    const pe = planError(plan);
    if (pe) return setError(pe);
    setError(null);
    submit.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{result ? `${result.companyName} is on CareerGrid` : 'Onboard a company'}</DialogTitle>
          <DialogDescription>
            {result ? null : "Create the company, put it on a plan and name its administrator. They'll get an email."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <OnboardSummary result={result} onClose={() => onOpenChange(false)} />
        ) : (
          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); go(); }}>
            <fieldset className="space-y-4">
              <legend className="eyebrow mb-1">01 / Company</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="onb-name">Company name</Label>
                  <Input id="onb-name" value={company.companyName} maxLength={200} onChange={(e) => setCompany({ ...company, companyName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-industry">Industry</Label>
                  <Input id="onb-industry" value={company.industry} maxLength={100} onChange={(e) => setCompany({ ...company, industry: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-hq">Headquarters</Label>
                  <Input id="onb-hq" value={company.headquarters} maxLength={200} onChange={(e) => setCompany({ ...company, headquarters: e.target.value })} placeholder="City" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-size">Size</Label>
                  <Select value={company.size || 'none'} onValueChange={(v) => setCompany({ ...company, size: v === 'none' ? '' : v })}>
                    <SelectTrigger id="onb-size"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not specified</SelectItem>
                      {SIZES.map((s) => <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-web">Website</Label>
                  <Input id="onb-web" type="url" value={company.website} maxLength={500} onChange={(e) => setCompany({ ...company, website: e.target.value })} placeholder="https://" />
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="eyebrow mb-1">02 / Administrator</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="onb-admin-name">Name</Label>
                  <Input id="onb-admin-name" value={admin.adminName} maxLength={200} onChange={(e) => setAdmin({ ...admin, adminName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-admin-email">Work email</Label>
                  <Input id="onb-admin-email" type="email" value={admin.adminEmail} onChange={(e) => setAdmin({ ...admin, adminEmail: e.target.value })} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                If this email already has a verified employer account, they become the administrator straight away. Otherwise they get a link to set one up.
              </p>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="eyebrow mb-1">03 / Plan</legend>
              <PlanFields plans={plans} value={plan} onChange={setPlan} allowNone />
            </fieldset>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" variant="accent" disabled={submit.isPending}>
                {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Onboard company
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OnboardSummary({ result, onClose }: { result: OnboardResult; onClose: () => void }) {
  const copy = () => {
    if (!result.inviteUrl) return;
    navigator.clipboard?.writeText(result.inviteUrl).then(
      () => showToast.success('Invite link copied'),
      () => showToast.error('Could not copy; select the link instead'),
    );
  };
  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
        <span>
          On the <span className="font-medium">{result.plan.planName}</span> plan
          {result.plan.endDate ? <> until <span className="font-medium">{format(new Date(result.plan.endDate), 'd MMM yyyy')}</span></> : null}.
        </span>
      </p>
      {result.adminStatus === 'LINKED' ? (
        <p>
          <span className="font-medium">{result.adminEmail}</span> already had an employer account, so they're now the administrator.
          {result.emailSent ? ' We emailed them to sign in.' : ''}
        </p>
      ) : (
        <p>
          We invited <span className="font-medium">{result.adminEmail}</span> to set up their account. They become the administrator once they accept.
        </p>
      )}
      {!result.emailSent && (
        <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          Email isn't set up on this server yet, so the email was written to the server log, not sent.
          {result.inviteUrl ? ' Send them this link yourself:' : ' Let them know they can sign in.'}
        </div>
      )}
      {result.inviteUrl && (
        <div className="flex items-center gap-2">
          <Input readOnly value={result.inviteUrl} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" variant="outline" onClick={copy}><Copy className="h-4 w-4" /> Copy</Button>
        </div>
      )}
      <DialogFooter>
        <Button onClick={onClose}>Done</Button>
      </DialogFooter>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Start or change a company's plan
// ---------------------------------------------------------------------------

export function StartPlanDialog({ company, currentPlanName, onClose }: {
  company: { companyId: number; companyName: string } | null;
  currentPlanName?: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const plans = usePaidPlans();
  const [plan, setPlan] = useState<PlanForm>(emptyPlan());
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (company) { setPlan(emptyPlan()); setError(null); }
  }, [company]);

  const save = useMutation({
    mutationFn: () => adminStartPlan({ companyId: company!.companyId, planId: Number(plan.planId), ...planPayload(plan) }),
    onSuccess: (s) => {
      refreshAdmin(queryClient);
      showToast.success(`${company!.companyName} is now on ${s.plan.planName}`);
      onClose();
    },
    onError: (e) => setError(getApiErrorMessage(e, 'Could not set the plan')),
  });

  return (
    <Dialog open={!!company} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{currentPlanName ? 'Change plan' : 'Start a plan'}: {company?.companyName}</DialogTitle>
          <DialogDescription>
            {currentPlanName
              ? `Replaces the current ${currentPlanName} plan. The team keeps its seats.`
              : 'The company moves off FREE as soon as this starts.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const pe = planError(plan); if (pe) setError(pe); else { setError(null); save.mutate(); } }}>
          <PlanFields plans={plans} value={plan} onChange={setPlan} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={save.isPending}>
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} {currentPlanName ? 'Change plan' : 'Start plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Extend a plan / correct the payment record
// ---------------------------------------------------------------------------

export function EditPlanDialog({ subscription, companyName, onClose }: {
  subscription: { subscriptionId: number; endDate: string; startDate: string; amountPaid: number | null; paymentNote?: string | null; plan?: { planName: string } } | null;
  companyName?: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ endDate: '', amountPaid: '', paymentNote: '' });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (subscription) {
      setForm({
        endDate: subscription.endDate?.slice(0, 10) ?? '',
        amountPaid: subscription.amountPaid != null ? String(subscription.amountPaid) : '',
        paymentNote: subscription.paymentNote ?? '',
      });
      setError(null);
    }
  }, [subscription]);

  const save = useMutation({
    mutationFn: () => adminUpdatePlan(subscription!.subscriptionId, {
      endDate: form.endDate || undefined,
      amountPaid: form.amountPaid.trim() ? Number(form.amountPaid) : undefined,
      paymentNote: form.paymentNote,
    }),
    onSuccess: () => {
      refreshAdmin(queryClient);
      showToast.success('Plan updated');
      onClose();
    },
    onError: (e) => setError(getApiErrorMessage(e, 'Could not update the plan')),
  });

  const extend = (days: number) => {
    const from = form.endDate ? new Date(form.endDate) : new Date();
    setForm({ ...form, endDate: iso(addDays(from, days)) });
  };

  return (
    <Dialog open={!!subscription} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit {companyName ?? 'the'} {subscription?.plan?.planName} plan</DialogTitle>
          <DialogDescription>Extend it, or correct the payment record.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="edit-end">Ends</Label>
            <Input id="edit-end" type="date" value={form.endDate} min={iso(new Date())} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" size="sm" variant="outline" onClick={() => extend(30)}>+30 days</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => extend(90)}>+90 days</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => extend(365)}>+1 year</Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-amount">Amount received (₹)</Label>
            <Input id="edit-amount" type="number" min={0} value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-note">Payment note</Label>
            <Textarea id="edit-note" rows={2} maxLength={500} value={form.paymentNote} onChange={(e) => setForm({ ...form, paymentNote: e.target.value })} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Resend the administrator invite
// ---------------------------------------------------------------------------

export function ResendInviteDialog({ company, onClose }: {
  company: { companyId: number; companyName: string; pendingAdminEmail?: string | null; pendingAdminName?: string | null } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<OnboardResult | null>(null);
  useEffect(() => {
    if (company) { setEmail(company.pendingAdminEmail ?? ''); setResult(null); }
  }, [company]);
  const send = useMutation({
    mutationFn: () => resendAdminInvite(company!.companyId, { adminEmail: email.trim() }),
    onSuccess: (r) => { setResult(r); refreshAdmin(queryClient); },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not send the invite')),
  });
  return (
    <Dialog open={!!company} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Administrator invite: {company?.companyName}</DialogTitle>
          <DialogDescription>Sending again creates a new link; the old one stops working.</DialogDescription>
        </DialogHeader>
        {result ? (
          <OnboardSummary result={result} onClose={onClose} />
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
            <div className="space-y-1.5">
              <Label htmlFor="resend-email">Administrator's email</Label>
              <Input id="resend-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={send.isPending || !email.trim()}>{send.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Send invite</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
