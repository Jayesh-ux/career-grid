/**
 * Super admin console (/admin/*). SUPER_ADMIN only, enforced by the route guard here
 * and, authoritatively, by every /api/v1/admin/** endpoint on the servers.
 */

import type { CurrentPlan, AdminUser } from '@/lib/services/adminService';
import type { CompanySubscription } from '@/lib/services/subscriptionService';
import { useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  BarChart3,
  Briefcase,
  Building2,
  CreditCard,
  MessageSquareWarning,
  Users,
  BadgeCheck,
  ScrollText,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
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
import { Pagination } from '@/components/Pagination';
import { BarSeries, StatTile, TrendChart, formatINR } from '@/components/charts/Charts';
import { TeamUsagePanel } from '@/components/company/TeamUsagePanel';
import { AuditLogTable } from '@/components/audit/AuditLogTable';
import {
  adminCancelSubscription,
  adminCloseJob,
  getCurrentPlans,
  getJobStats,
  getProfileStats,
  getUserStats,
  getUsersByIds,
  moderateReview,
  searchAdminJobs,
  searchCompanies,
  searchReviews,
  searchSubscriptions,
  searchUsers,
  setCompanyVerified,
  setUserActive,
  type AdminCompany,
} from '@/lib/services/adminService';
import { toArray } from '@/lib/pagination';
import { label } from '@/lib/labels';
import { humanizeEnum } from '@/lib/jobDisplay';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import { EditPlanDialog, OnboardCompanyDialog, ResendInviteDialog, StartPlanDialog } from '@/components/admin/PlanDialogs';

const SECTIONS = [
  { to: '', label: 'Overview', icon: BarChart3 },
  { to: 'companies', label: 'Companies', icon: Building2 },
  { to: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: 'users', label: 'Users', icon: Users },
  { to: 'jobs', label: 'Jobs', icon: Briefcase },
  { to: 'reviews', label: 'Reviews', icon: MessageSquareWarning },
  { to: 'audit', label: 'Audit log', icon: ScrollText },
];

/** A row of the admin jobs table (job-service admin endpoint). */
interface AdminJobRow {
  jobId: number;
  jobTitle: string;
  companyName?: string | null;
  jobLocation?: string | null;
  employmentType?: string | null;
  jobStatus: string;
  postedAt?: string | null;
  applicationsCount?: number | null;
}


const fmtDate = (v?: string | null) => (v ? format(new Date(v), 'dd MMM yyyy') : '—');
const totalPagesOf = (data: unknown) => (data as { totalPages?: number } | undefined)?.totalPages ?? 1;

export function AdminConsole() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div>
        <p className="eyebrow mb-2">Platform administration</p>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Admin console</h1>
        <p className="text-muted-foreground mt-1">Everything happening on CareerGrid.</p>
      </div>

      <nav className="flex gap-6 overflow-x-auto border-b border-border" aria-label="Admin sections">
        {SECTIONS.map((section) => (
          <NavLink
            key={section.label}
            to={`/admin${section.to ? `/${section.to}` : ''}`}
            end={!section.to}
            className={({ isActive }) =>
              `-mb-px flex shrink-0 items-center gap-2 border-b-2 pb-2.5 text-sm transition-colors ${
                isActive ? 'border-foreground text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`
            }
          >
            <section.icon className="h-4 w-4" />
            {section.label}
          </NavLink>
        ))}
      </nav>

      <Routes>
        <Route index element={<Overview />} />
        <Route path="companies" element={<CompaniesSection />} />
        <Route path="subscriptions" element={<SubscriptionsSection />} />
        <Route path="users" element={<UsersSection />} />
        <Route path="jobs" element={<JobsSection />} />
        <Route path="reviews" element={<ReviewsSection />} />
        <Route path="audit" element={<AuditLogTable scope={{ kind: 'platform' }} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </div>
  );
}

// ===========================================================================
// Overview
// ===========================================================================

function Overview() {
  const users = useQuery({ queryKey: ['admin', 'user-stats'], queryFn: getUserStats });
  const profiles = useQuery({ queryKey: ['admin', 'profile-stats'], queryFn: getProfileStats });
  const jobs = useQuery({ queryKey: ['admin', 'job-stats'], queryFn: getJobStats });

  if (users.isLoading || profiles.isLoading || jobs.isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
    );
  }
  const error = users.error || profiles.error || jobs.error;
  if (error || !users.data || !profiles.data || !jobs.data) {
    return <p className="text-muted-foreground">{getApiErrorMessage(error, 'Could not load platform stats.')}</p>;
  }
  const u = users.data;
  const p = profiles.data;
  const j = jobs.data;
  const apps = j.applicationsByStatus;

  const funnel = [
    { label: 'Applied', value: j.totalApplications },
    { label: 'Shortlisted', value: (apps.SHORTLISTED ?? 0) + (apps.INTERVIEW_SCHEDULED ?? 0) + (apps.HIRED ?? 0) },
    { label: 'Interviewed', value: (apps.INTERVIEW_SCHEDULED ?? 0) + (apps.HIRED ?? 0) },
    { label: 'Hired', value: apps.HIRED ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Users" value={u.totalUsers.toLocaleString('en-IN')} hint={`+${u.newLast7Days} in the last 7 days · ${u.suspended} suspended`} to="/admin/users" />
        <StatTile label="Companies" value={p.companies} hint={`${p.verifiedCompanies} verified · ${p.independentEmployers} independent recruiters`} to="/admin/companies" />
        <StatTile label="Active subscriptions" value={j.activeSubscriptions} hint={`${j.activeSeats} seat${j.activeSeats === 1 ? '' : 's'} · ${j.expiringWithin7Days} expiring within 7 days`} to="/admin/subscriptions" />
        <StatTile label="Monthly recurring revenue" value={formatINR(Number(j.monthlyRecurringRevenue))} hint={`${formatINR(Number(j.totalRevenue))} collected all-time`} to="/admin/subscriptions" />
        <StatTile label="Open jobs" value={j.jobsByStatus.ACTIVE ?? 0} hint={`${j.totalJobs} posted in total`} to="/admin/jobs" />
        <StatTile label="Applications" value={j.totalApplications} hint={`${apps.APPLIED ?? 0} awaiting review`} />
        <StatTile label="Hires" value={apps.HIRED ?? 0} hint={j.totalApplications ? `${Math.round(((apps.HIRED ?? 0) / j.totalApplications) * 100)}% of applications` : 'No applications yet'} />
        <StatTile label="Reviews to moderate" value={p.pendingReviews} hint={`${p.approvedReviews} published`} to="/admin/reviews" />
      </div>

      <TrendChart
        title="Activity, last 30 days"
        description="New accounts, job postings and applications per day"
        series={[
          { label: 'Sign-ups', data: u.signupsByDay },
          { label: 'Jobs posted', data: j.jobsPostedByDay },
          { label: 'Applications', data: j.applicationsByDay },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <BarSeries
          title="Revenue by month"
          description="Subscription payments recorded, last 12 months"
          valueLabel="Revenue"
          format={formatINR}
          data={j.revenueByMonth.map((m) => ({
            label: format(new Date(`${m.month}-01T00:00:00`), 'MMM'),
            value: Number(m.revenue),
          }))}
        />
        <BarSeries
          title="Hiring funnel"
          description="Applications that reached each stage"
          valueLabel="Applications"
          horizontal
          data={funnel}
        />
        <BarSeries
          title="Active subscriptions by plan"
          valueLabel="Companies"
          horizontal
          data={Object.entries(j.activeSubscriptionsByPlan).map(([plan, count]) => ({ label: plan, value: count }))}
        />
        <BarSeries
          title="Accounts by type"
          valueLabel="Accounts"
          horizontal
          data={Object.entries(u.byType)
            .filter(([, count]) => count > 0)
            .map(([type, count]) => ({ label: humanizeEnum(type), value: count }))}
        />
      </div>
    </div>
  );
}

// ===========================================================================
// Shared: reason dialog for audited actions
// ===========================================================================

function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  requireReason = true,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  requireReason?: boolean;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && (setReason(''), onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="admin-reason">{requireReason ? 'Reason *' : 'Note (optional)'}</Label>
          <Textarea id="admin-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="text-xs text-muted-foreground">Recorded in the audit log.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={busy || (requireReason && !reason.trim())}
            onClick={() => {
              onConfirm(reason.trim());
              setReason('');
            }}
          >
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SearchBar({ value, onChange, placeholder, children }: { value: string; onChange: (v: string) => void; placeholder: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <Input className="sm:max-w-sm" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Search" />
      {children}
    </div>
  );
}

function FilterSelect({ value, onChange, options, label: aria }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="sm:w-48" aria-label={aria}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, text]) => (
          <SelectItem key={v} value={v}>{text}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function TableShell({ head, children, empty }: { head: string[]; children: React.ReactNode; empty: boolean }) {
  return (
    <Card>
      <CardContent className="pt-4 overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-muted-foreground border-b border-border">
              {head.map((h, i) => (
                <th key={h || i} className={`py-2 font-medium ${i === head.length - 1 ? 'text-right' : ''}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {empty ? (
              <tr>
                <td colSpan={head.length} className="py-10 text-center text-muted-foreground">Nothing here.</td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

// ===========================================================================
// Companies
// ===========================================================================

function CompaniesSection() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [verified, setVerified] = useState('all');
  const [page, setPage] = useState(0);
  const [drillDown, setDrillDown] = useState<AdminCompany | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [planFor, setPlanFor] = useState<AdminCompany | null>(null);
  const [inviteFor, setInviteFor] = useState<AdminCompany | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'companies', q, verified, page],
    queryFn: () => searchCompanies({ q, verified: verified === 'all' ? undefined : verified === 'yes', page, size: 20 }),
  });
  const companies = toArray<AdminCompany>(data);
  const ids = companies.map((c) => c.companyId);
  const { data: plans = {} } = useQuery({
    queryKey: ['admin', 'current-plans', ids],
    queryFn: () => getCurrentPlans(ids),
    enabled: ids.length > 0,
  });
  const adminIds = [...new Set(companies.map((c) => c.adminUserId).filter((id): id is number => id != null))];
  const { data: admins = {} } = useQuery({
    queryKey: ['admin', 'users-by-ids', adminIds],
    queryFn: () => getUsersByIds(adminIds),
    enabled: adminIds.length > 0,
  });

  const verify = useMutation({
    mutationFn: ({ id, value }: { id: number; value: boolean }) => setCompanyVerified(id, value),
    onSuccess: (_, { value }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'companies'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'profile-stats'] });
      showToast.success(value ? 'Company verified' : 'Verification removed');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not update the company')),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <SearchBar value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder="Search by name, industry or city">
          <FilterSelect label="Verification" value={verified} onChange={(v) => { setVerified(v); setPage(0); }} options={[['all', 'All companies'], ['yes', 'Verified'], ['no', 'Not verified']]} />
        </SearchBar>
        <Button variant="accent" className="shrink-0" onClick={() => setOnboarding(true)}>Onboard a company</Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <TableShell head={['Company', 'Administrator', 'Recruiters', 'Plan', 'Reviews', 'Joined', '']} empty={companies.length === 0}>
          {companies.map((c) => {
            const plan = (plans as Record<string, CurrentPlan>)[String(c.companyId)];
            const admin = (admins as Record<string, AdminUser>)[String(c.adminUserId)];
            return (
              <tr key={c.companyId} className="border-b border-border/60">
                <td className="py-2">
                  <p className="font-medium flex items-center gap-1.5">
                    {c.companyName}
                    {c.isVerified && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Verified" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{[c.industry, c.headquarters, label(c.size)].filter(Boolean).join(' · ')}</p>
                </td>
                <td className="py-2">
                  {c.adminUserId == null ? (
                    <>
                      <p>{c.pendingAdminName ?? 'Not set'}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{c.pendingAdminEmail ?? ''}</span>
                        {c.pendingAdminEmail && <Badge variant="secondary">Invite pending</Badge>}
                      </div>
                    </>
                  ) : (
                    <>
                      <p>{admin?.name ?? `User #${c.adminUserId}`}</p>
                      <p className="text-xs text-muted-foreground">{admin?.email}</p>
                    </>
                  )}
                </td>
                <td className="py-2 tabular-nums">{c.acceptedRecruiters} / {c.recruiters}</td>
                <td className="py-2">
                  {plan ? (
                    <span>{plan.planName} <span className="text-xs text-muted-foreground">· {plan.activeSeats} seat{plan.activeSeats === 1 ? '' : 's'} · to {fmtDate(plan.endDate)}</span></span>
                  ) : (
                    <span className="text-muted-foreground">FREE</span>
                  )}
                </td>
                <td className="py-2 tabular-nums">
                  {c.reviewCount ?? 0}
                  {c.pendingReviews > 0 && <Badge variant="secondary" className="ml-2">{c.pendingReviews} pending</Badge>}
                </td>
                <td className="py-2 text-muted-foreground">{fmtDate(c.createdAt)}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  {c.adminUserId == null && (
                    <Button size="sm" variant="ghost" onClick={() => setInviteFor(c)}>Resend invite</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setPlanFor(c)}>{plan ? 'Change plan' : 'Start plan'}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDrillDown(c)}>Team usage</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/admin/audit?${new URLSearchParams({ company: String(c.companyId), companyLabel: c.companyName })}`)}
                  >
                    Audit log
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={verify.isPending}
                    onClick={() => verify.mutate({ id: c.companyId, value: !c.isVerified })}
                  >
                    {c.isVerified ? 'Unverify' : 'Verify'}
                  </Button>
                </td>
              </tr>
            );
          })}
        </TableShell>
      )}
      <Pagination currentPage={page} totalPages={totalPagesOf(data)} onPageChange={setPage} />

      <Dialog open={!!drillDown} onOpenChange={(o) => !o && setDrillDown(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{drillDown?.companyName}: team usage</DialogTitle>
            <DialogDescription>The same view the company's administrator sees.</DialogDescription>
          </DialogHeader>
          {drillDown && <TeamUsagePanel companyId={drillDown.companyId} asPlatformAdmin />}
        </DialogContent>
      </Dialog>
      <OnboardCompanyDialog open={onboarding} onOpenChange={setOnboarding} />
      <StartPlanDialog
        company={planFor}
        currentPlanName={planFor ? (plans as Record<string, CurrentPlan>)[String(planFor.companyId)]?.planName : null}
        onClose={() => setPlanFor(null)}
      />
      <ResendInviteDialog company={inviteFor} onClose={() => setInviteFor(null)} />
    </div>
  );
}

// ===========================================================================
// Subscriptions
// ===========================================================================

function SubscriptionsSection() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('ACTIVE');
  const [page, setPage] = useState(0);
  const [cancelling, setCancelling] = useState<{ id: number; company?: string; plan: string } | null>(null);
  const [editing, setEditing] = useState<{ subscription: CompanySubscription; companyName?: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'subscriptions', status, page],
    queryFn: () => searchSubscriptions(
      status === 'EXPIRING'
        ? { expiringWithinDays: 30, page, size: 20 }
        : { status: status === 'ALL' ? undefined : status, page, size: 20 },
    ),
  });
  const rows = toArray<{ subscription: CompanySubscription; companyName?: string }>(data);

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => adminCancelSubscription(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setCancelling(null);
      showToast.success('Subscription cancelled; seats released');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not cancel the subscription')),
  });

  return (
    <div className="space-y-4">
      <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[['ACTIVE', 'Active'], ['EXPIRING', 'Ending within 30 days'], ['CANCELLED', 'Cancelled'], ['EXPIRED', 'Expired'], ['ALL', 'All']]} />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <TableShell head={['Company', 'Plan', 'Status', 'Period', 'Seats', 'Paid', '']} empty={rows.length === 0}>
          {rows.map(({ subscription: s, companyName }) => (
            <tr key={s.subscriptionId} className="border-b border-border/60">
              <td className="py-2 font-medium">{companyName ?? `Company #${s.companyId}`}</td>
              <td className="py-2">{s.plan?.planName}</td>
              <td className="py-2"><Badge variant={s.status === 'ACTIVE' ? 'default' : 'secondary'}>{humanizeEnum(s.status)}</Badge></td>
              <td className="py-2 text-muted-foreground">{fmtDate(s.startDate)} – {fmtDate(s.endDate)}</td>
              <td className="py-2 tabular-nums">{s.activeSeats ?? 0}</td>
              <td className="py-2 tabular-nums">
                {s.amountPaid != null ? formatINR(Number(s.amountPaid)) : '—'}
                {s.paymentMethod && <span className="text-xs text-muted-foreground"> · {humanizeEnum(s.paymentMethod)}</span>}
                {s.paymentNote && <p className="max-w-[16rem] truncate text-xs text-muted-foreground" title={s.paymentNote}>{s.paymentNote}</p>}
              </td>
              <td className="py-2 text-right whitespace-nowrap">
                {s.status === 'ACTIVE' && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setEditing({ subscription: s, companyName })}>Edit</Button>
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => setCancelling({ id: s.subscriptionId, company: companyName, plan: s.plan?.planName })}>
                      Cancel
                    </Button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </TableShell>
      )}
      <Pagination currentPage={page} totalPages={totalPagesOf(data)} onPageChange={setPage} />
      <ReasonDialog
        open={!!cancelling}
        title={`Cancel ${cancelling?.company ?? 'this company'}'s ${cancelling?.plan ?? ''} plan?`}
        description="Every seat is released at once and the company's recruiters drop to FREE (3 active jobs each)."
        confirmLabel="Cancel subscription"
        busy={cancel.isPending}
        onClose={() => setCancelling(null)}
        onConfirm={(reason) => cancelling && cancel.mutate({ id: cancelling.id, reason })}
      />
      <EditPlanDialog subscription={editing?.subscription ?? null} companyName={editing?.companyName} onClose={() => setEditing(null)} />
    </div>
  );
}

// ===========================================================================
// Users
// ===========================================================================

function UsersSection() {
  const queryClient = useQueryClient();
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [type, setType] = useState('ALL');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [suspending, setSuspending] = useState<{ id: number; name: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', q, type, status, page],
    queryFn: () =>
      searchUsers({
        q,
        userType: type === 'ALL' ? undefined : type,
        active: status === 'all' ? undefined : status === 'active',
        page,
        size: 20,
      }),
  });
  const users = toArray<AdminUser>(data);

  const setActive = useMutation({
    mutationFn: ({ id, active, reason }: { id: number; active: boolean; reason?: string }) => setUserActive(id, active, reason),
    onSuccess: (_, { active }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-stats'] });
      setSuspending(null);
      showToast.success(active ? 'Account reactivated' : 'Account suspended');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not update the account')),
  });

  return (
    <div className="space-y-4">
      <SearchBar value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder="Search by name or email">
        <FilterSelect label="Account type" value={type} onChange={(v) => { setType(v); setPage(0); }} options={[['ALL', 'All types'], ['JOBSEEKER', 'Jobseekers'], ['EMPLOYER', 'Employers'], ['SUPER_ADMIN', 'Super admins']]} />
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[['all', 'Any status'], ['active', 'Active'], ['suspended', 'Suspended']]} />
      </SearchBar>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <TableShell head={['Name', 'Email', 'Type', 'Status', 'Joined', '']} empty={users.length === 0}>
          {users.map((u) => {
            const protectedRow = u.userType === 'SUPER_ADMIN' || u.userId === me?.userId;
            return (
              <tr key={u.userId} className="border-b border-border/60">
                <td className="py-2 font-medium">{u.name || '—'}</td>
                <td className="py-2 text-muted-foreground">{u.email}</td>
                <td className="py-2">{humanizeEnum(u.userType)}</td>
                <td className="py-2">
                  {u.isActive ? <Badge variant="secondary">Active</Badge> : <Badge variant="destructive">Suspended</Badge>}
                  {!u.isVerified && <Badge variant="outline" className="ml-1">Unverified</Badge>}
                </td>
                <td className="py-2 text-muted-foreground">{fmtDate(u.createdAt)}</td>
                <td className="py-2 text-right">
                  {protectedRow ? (
                    <span className="text-xs text-muted-foreground">{u.userId === me?.userId ? 'You' : 'Protected'}</span>
                  ) : u.isActive ? (
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => setSuspending({ id: u.userId, name: u.name || u.email })}>
                      Suspend
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={setActive.isPending} onClick={() => setActive.mutate({ id: u.userId, active: true })}>
                      Reactivate
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </TableShell>
      )}
      <Pagination currentPage={page} totalPages={totalPagesOf(data)} onPageChange={setPage} />
      <ReasonDialog
        open={!!suspending}
        title={`Suspend ${suspending?.name}?`}
        description="They won't be able to sign in until reactivated. A session they already have stays valid until it expires (up to 24 hours)."
        confirmLabel="Suspend account"
        busy={setActive.isPending}
        onClose={() => setSuspending(null)}
        onConfirm={(reason) => suspending && setActive.mutate({ id: suspending.id, active: false, reason })}
      />
    </div>
  );
}

// ===========================================================================
// Jobs
// ===========================================================================

function JobsSection() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [page, setPage] = useState(0);
  const [closing, setClosing] = useState<{ id: number; title: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'jobs', q, status, page],
    queryFn: () => searchAdminJobs({ q, status: status === 'ALL' ? undefined : status, page, size: 20 }),
  });
  const jobs = toArray<AdminJobRow>(data);

  const close = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => adminCloseJob(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'jobs'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'job-stats'] });
      setClosing(null);
      showToast.success('Job closed');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not close the job')),
  });

  return (
    <div className="space-y-4">
      <SearchBar value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder="Search job titles">
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[['ACTIVE', 'Active'], ['PAUSED', 'Paused'], ['CLOSED', 'Closed'], ['ALL', 'All']]} />
      </SearchBar>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <TableShell head={['Job', 'Company', 'Status', 'Posted', 'Applicants', '']} empty={jobs.length === 0}>
          {jobs.map((job) => (
            <tr key={job.jobId} className="border-b border-border/60">
              <td className="py-2">
                <button className="font-medium hover:underline text-left" onClick={() => navigate(`/job/${job.jobId}`)}>{job.jobTitle}</button>
                <p className="text-xs text-muted-foreground">{[job.jobLocation, label(job.employmentType)].filter(Boolean).join(' · ')}</p>
              </td>
              <td className="py-2">{job.companyName || '—'}</td>
              <td className="py-2"><Badge variant={job.jobStatus === 'ACTIVE' ? 'default' : 'secondary'}>{humanizeEnum(job.jobStatus)}</Badge></td>
              <td className="py-2 text-muted-foreground">{fmtDate(job.postedAt)}</td>
              <td className="py-2 tabular-nums">{job.applicationsCount ?? 0}</td>
              <td className="py-2 text-right">
                {job.jobStatus !== 'CLOSED' && (
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => setClosing({ id: job.jobId, title: job.jobTitle })}>
                    Close
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </TableShell>
      )}
      <Pagination currentPage={page} totalPages={totalPagesOf(data)} onPageChange={setPage} />
      <ReasonDialog
        open={!!closing}
        title={`Close "${closing?.title}"?`}
        description="It stops accepting applications and disappears from search. The employer can see it's closed."
        confirmLabel="Close job"
        busy={close.isPending}
        onClose={() => setClosing(null)}
        onConfirm={(reason) => closing && close.mutate({ id: closing.id, reason })}
      />
    </div>
  );
}

// ===========================================================================
// Reviews (moderation queue)
// ===========================================================================

function ReviewsSection() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(0);
  const [rejecting, setRejecting] = useState<{ id: number; title: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'reviews', status, page],
    queryFn: () => searchReviews({ status, page, size: 20 }),
  });
  const rows = toArray(data);

  const moderate = useMutation({
    mutationFn: ({ id, approve, note }: { id: number; approve: boolean; note?: string }) => moderateReview(id, approve, note),
    onSuccess: (_, { approve }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'profile-stats'] });
      queryClient.invalidateQueries({ queryKey: ['company-reviews'] });
      setRejecting(null);
      showToast.success(approve ? 'Review published' : 'Review rejected');
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not moderate the review')),
  });

  const statusBadge = useMemo(
    () => ({ PENDING: 'Pending', APPROVED: 'Published', REJECTED: 'Rejected' } as Record<string, string>),
    []
  );

  return (
    <div className="space-y-4">
      <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[['PENDING', 'Waiting for review'], ['APPROVED', 'Published'], ['REJECTED', 'Rejected'], ['ALL', 'All']]} />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {status === 'PENDING' ? 'The moderation queue is empty.' : 'No reviews here.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map(({ review: r, companyName }) => (
            <Card key={r.reviewId}>
              <CardContent className="pt-5 space-y-2">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{r.reviewTitle || 'Untitled review'}</p>
                    <p className="text-sm text-muted-foreground">
                      {companyName ?? `Company #${r.companyId}`} · ★ {Number(r.overallRating).toFixed(1)} ·{' '}
                      {[r.jobTitle, r.isAnonymous ? 'Anonymous' : null, fmtDate(r.createdAt)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Badge variant={r.moderationStatus === 'REJECTED' ? 'destructive' : r.moderationStatus === 'APPROVED' ? 'default' : 'secondary'}>
                    {statusBadge[r.moderationStatus] ?? 'Pending'}
                  </Badge>
                </div>
                {r.pros && <p className="text-sm"><span className="text-muted-foreground">Pros:</span> {r.pros}</p>}
                {r.cons && <p className="text-sm"><span className="text-muted-foreground">Cons:</span> {r.cons}</p>}
                {r.adviceToManagement && <p className="text-sm"><span className="text-muted-foreground">Advice:</span> {r.adviceToManagement}</p>}
                {r.moderationNote && <p className="text-xs text-muted-foreground">Moderator note: {r.moderationNote}</p>}
                <div className="flex gap-2 pt-1">
                  {r.moderationStatus !== 'APPROVED' && (
                    <Button size="sm" disabled={moderate.isPending} onClick={() => moderate.mutate({ id: r.reviewId, approve: true })}>
                      Approve
                    </Button>
                  )}
                  {r.moderationStatus !== 'REJECTED' && (
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => setRejecting({ id: r.reviewId, title: r.reviewTitle })}>
                      Reject
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Pagination currentPage={page} totalPages={totalPagesOf(data)} onPageChange={setPage} />
      <ReasonDialog
        open={!!rejecting}
        title="Reject this review?"
        description="It stays hidden from the company page. The note is kept with the review."
        confirmLabel="Reject review"
        requireReason={false}
        busy={moderate.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(note) => rejecting && moderate.mutate({ id: rejecting.id, approve: false, note })}
      />
    </div>
  );
}
