/**
 * How each recruiter is using the company plan. Shared by the company admin's
 * /company/insights page and the super admin's company drill-down.
 */

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { StackedBars, StatTile, TrendChart } from '@/components/charts/Charts';
import { getAdminTeamUsage, getTeamUsage, type TeamUsageRecruiter } from '@/lib/services/adminService';
import { getCompanyEmployers } from '@/lib/services/profileService';
import { getApiErrorMessage } from '@/lib/apiClient';

const STAGES = [
  { key: 'newApplications', label: 'New' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interviewing', label: 'Interviewing' },
  { key: 'hired', label: 'Hired' },
  { key: 'rejected', label: 'Rejected' },
];

type Row = TeamUsageRecruiter & { name: string; designation?: string; accepted: boolean };

const n = (v?: number) => v ?? 0;
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

export function TeamUsagePanel({ companyId, asPlatformAdmin = false }: { companyId: number; asPlatformAdmin?: boolean }) {
  const { data: usage, isLoading, isError, error } = useQuery({
    queryKey: ['team-usage', companyId, asPlatformAdmin],
    queryFn: () => (asPlatformAdmin ? getAdminTeamUsage(companyId) : getTeamUsage(companyId)),
  });
  const { data: employers = [] } = useQuery({
    queryKey: ['company-employers', companyId],
    queryFn: () => getCompanyEmployers(companyId, 0, 200),
  });

  // Everyone linked to the company, including recruiters with no seat or activity yet.
  const rows = useMemo<Row[]>(() => {
    const byId = new Map<number, TeamUsageRecruiter>((usage?.recruiters ?? []).map((r) => [r.employerId, r]));
    const people: Row[] = employers.map((e) => ({
      employerId: e.employerId as number,
      name: e.contactPersonName || `Recruiter #${e.employerId}`,
      designation: e.contactPersonDesignation as string | undefined,
      accepted: !!e.isVerified,
      ...(byId.get(e.employerId) ?? { employerId: e.employerId, hasSeat: false }),
    }));
    // Recruiters who left the company but still have postings here.
    for (const r of usage?.recruiters ?? []) {
      if (!people.some((p) => p.employerId === r.employerId)) {
        people.push({ ...r, name: `Former recruiter #${r.employerId}`, designation: undefined, accepted: false });
      }
    }
    return people.sort((a, b) => n(b.applications) - n(a.applications) || n(b.totalJobs) - n(a.totalJobs));
  }, [usage, employers]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !usage) {
    return <p className="text-sm text-muted-foreground">{getApiErrorMessage(error, 'Could not load team usage.')}</p>;
  }

  const t = usage.totals;
  const plan = usage.plan;
  const limit = plan?.jobPostingLimit;
  const seated = rows.filter((r) => r.hasSeat);
  const idleSeats = seated.filter((r) => !n(r.activeJobs)).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Plan"
          value={plan ? plan.planName : 'FREE'}
          hint={plan ? `${plan.daysRemaining} days left · renews ${format(new Date(plan.endDate), 'dd MMM')}` : 'No active subscription'}
        />
        <StatTile
          label="Active postings"
          value={limit ? `${n(t.activeJobs)} / ${limit}` : n(t.activeJobs)}
          hint={limit ? `${pct(n(t.activeJobs), limit)} of the plan's allowance` : plan ? 'Unlimited on this plan' : 'Counted per recruiter on FREE'}
        />
        <StatTile
          label="Seats in use"
          value={seated.length}
          hint={idleSeats ? `${idleSeats} seat${idleSeats === 1 ? '' : 's'} with no active posting` : `${rows.length} recruiter${rows.length === 1 ? '' : 's'} linked`}
        />
        <StatTile
          label="Hires"
          value={n(t.hired)}
          hint={`${n(t.applications)} applications · ${pct(n(t.hired), n(t.applications))} hire rate`}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <StackedBars
          title="Pipeline by recruiter"
          description="Where each recruiter's applicants are right now"
          categories={STAGES}
          rows={rows
            .filter((r) => n(r.applications) > 0)
            .map((r) => ({
              label: r.name,
              values: Object.fromEntries(STAGES.map((s) => [s.key, n((r as unknown as Record<string, unknown>)[s.key] as number | null | undefined)])),
            }))}
        />
        <TrendChart
          title="Applications, last 30 days"
          description="Across all of the company's jobs"
          series={[{ label: 'Applications', data: usage.applicationsByDay }]}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seat usage</CardTitle>
          <CardDescription>
            One row per recruiter. A seat shares the company plan; recruiters without one post on FREE.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 font-medium">Recruiter</th>
                <th className="py-2 font-medium">Seat</th>
                <th className="py-2 font-medium text-right">Active jobs</th>
                <th className="py-2 font-medium text-right">All jobs</th>
                <th className="py-2 font-medium text-right">Applicants</th>
                <th className="py-2 font-medium text-right">To review</th>
                <th className="py-2 font-medium text-right">Interviews</th>
                <th className="py-2 font-medium text-right">Hires</th>
                <th className="py-2 font-medium text-right">Last posting</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-muted-foreground">No recruiters linked yet.</td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.employerId} className="border-b border-border/60">
                    <td className="py-2">
                      <p className="font-medium">{r.name}</p>
                      {r.designation && <p className="text-xs text-muted-foreground">{r.designation}</p>}
                    </td>
                    <td className="py-2">
                      {r.hasSeat ? (
                        <Badge className="bg-primary/10 text-primary border-transparent">
                          Seat{r.seatAssignedAt ? ` · since ${format(new Date(r.seatAssignedAt), 'dd MMM')}` : ''}
                        </Badge>
                      ) : r.accepted ? (
                        <Badge variant="secondary">No seat</Badge>
                      ) : (
                        <Badge variant="outline">Not accepted</Badge>
                      )}
                    </td>
                    <td className="py-2 text-right">{n(r.activeJobs)}</td>
                    <td className="py-2 text-right">{n(r.totalJobs)}</td>
                    <td className="py-2 text-right">{n(r.applications)}</td>
                    <td className="py-2 text-right">{n(r.newApplications)}</td>
                    <td className="py-2 text-right">{n(r.interviews)}</td>
                    <td className="py-2 text-right">{n(r.hired)}</td>
                    <td className="py-2 text-right text-muted-foreground">
                      {r.lastPostedAt ? format(new Date(r.lastPostedAt), 'dd MMM yyyy') : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
