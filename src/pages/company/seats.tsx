import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Loader2, ShieldAlert, Users } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import {
  useCancelSubscription,
  useCompanyEmployers,
  useCompanySubscription,
  useCompanySubscriptionHistory,
  useMyEntitlement,
  useGrantSeat,
  useMyCompanies,
  useRevokeSeat,
  useSubscriptionSeats,
  useVerifyEmployer,
} from '@/hooks/useSubscription';
import { formatLimit } from '@/lib/services/subscriptionService';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';

/**
 * Company administrator view: who works here, who is verified, and who holds a
 * subscription seat.
 *
 * An employer must be verified before they can be given a seat — `employer_profile.company_id`
 * is self-declared, so verification is what turns a claim into actual membership.
 */
export function CompanySeatsPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const { data: myCompanies = [], isLoading: companiesLoading } = useMyCompanies(isAuthenticated);
  const [companyId, setCompanyId] = useState<number | undefined>();

  useEffect(() => {
    if (!companyId && myCompanies.length > 0) {
      setCompanyId(myCompanies[0].companyId);
    }
  }, [myCompanies, companyId]);

  const { data: subscription, isLoading: subLoading } = useCompanySubscription(companyId);
  const { data: employers = [], isLoading: employersLoading } = useCompanyEmployers(companyId);
  const { data: seats = [] } = useSubscriptionSeats(subscription?.subscriptionId);

  const grant = useGrantSeat();
  const revoke = useRevokeSeat();
  const verify = useVerifyEmployer();
  const cancel = useCancelSubscription();
  const { data: history = [] } = useCompanySubscriptionHistory(companyId);
  const { data: entitlement } = useMyEntitlement(isAuthenticated);
  const [showHistory, setShowHistory] = useState(false);
  // Which recruiter row an action is running for, so only that row shows a spinner.
  const [pending, setPending] = useState<{ employerId: number; action: string } | null>(null);
  const companyUsage = entitlement?.companyId === companyId ? entitlement : undefined;

  const seatFor = (employerId: number) =>
    seats.find((seat) => seat.employerId === employerId && seat.isActive);

  const run = async (
    employerId: number,
    name: string,
    action: () => Promise<unknown>,
    success: string,
    failure: string,
    confirmText?: string
  ) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setPending({ employerId, action: name });
    try {
      await action();
      showToast.success(success);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, failure));
    } finally {
      setPending(null);
    }
  };

  const cancelPlan = async () => {
    if (!subscription) return;
    if (
      !window.confirm(
        `Cancel the ${subscription.plan.planName} plan? Every seat is released straight away and your recruiters drop to the FREE plan (3 active jobs each).`
      )
    )
      return;
    try {
      await cancel.mutateAsync(subscription.subscriptionId);
      showToast.success('Plan cancelled. Everyone is now on FREE.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not cancel the plan'));
    }
  };

  if (companiesLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-10 space-y-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Footer />
      </div>
    );
  }

  if (myCompanies.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-20 text-center">
          <ShieldAlert className="h-10 w-10 mx-auto mb-4 text-muted-foreground/50" />
          <h1 className="text-3xl sm:text-4xl leading-tight mb-2">You do not administer a company</h1>
          <p className="text-muted-foreground mb-6">
            Only the administrator of a company can manage subscription seats.
          </p>
          <Button onClick={() => navigate('/companies')}>Browse companies</Button>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1] mb-1">Team &amp; seats</h1>
            <p className="text-muted-foreground">
              Verify the recruiters in your company and share your plan with them.
            </p>
          </div>

          <Button variant="outline" onClick={() => navigate('/company/insights')}>Team insights</Button>
          <Button variant="outline" onClick={() => navigate('/company/audit')}>Audit log</Button>
          {myCompanies.length > 1 && (
            <Select
              value={companyId ? String(companyId) : ''}
              onValueChange={(value) => setCompanyId(Number(value))}
            >
              <SelectTrigger className="w-full md:w-64">
                <SelectValue placeholder="Select a company" />
              </SelectTrigger>
              <SelectContent>
                {myCompanies.map((company) => (
                  <SelectItem key={company.companyId} value={String(company.companyId)}>
                    {company.companyName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Plan summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Current plan</CardTitle>
            <CardDescription>
              The allowance below is shared by everyone holding a seat.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {subLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : subscription ? (
              <div className="flex flex-wrap gap-6 text-sm">
                <div>
                  <p className="text-muted-foreground">Plan</p>
                  <p className="font-semibold">{subscription.plan.planName}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Active job postings</p>
                  <p className="font-semibold">
                    {companyUsage ? `${companyUsage.jobsUsed} of ` : ''}
                    {formatLimit(subscription.plan.jobPostingLimit)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Seats in use</p>
                  <p className="font-semibold">{subscription.activeSeats ?? 0}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Renews / ends</p>
                  <p className="font-semibold">
                    {new Date(subscription.endDate).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="flex items-end gap-2 ml-auto">
                  <Button size="sm" variant="outline" onClick={() => navigate('/pricing')}>
                    Change plan
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" disabled={cancel.isPending} onClick={cancelPlan}>
                    {cancel.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                    Cancel plan
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-muted-foreground">
                  This company has no active subscription, so everyone is on the FREE plan.
                </p>
                <Button onClick={() => navigate('/pricing')}>View plans</Button>
              </div>
            )}
            {history.length > 0 && (
              <div className="pt-4">
                <button className="text-sm underline text-muted-foreground" onClick={() => setShowHistory((v) => !v)}>
                  {showHistory ? 'Hide' : 'Show'} billing history ({history.length})
                </button>
                {showHistory && (
                  <div className="mt-3 space-y-2 text-sm">
                    {history.map((entry) => (
                      <div key={entry.subscriptionId} className="flex flex-wrap justify-between gap-2 rounded-md border p-3">
                        <span className="font-medium">{entry.plan.planName}</span>
                        <span className="text-muted-foreground">
                          {new Date(entry.startDate).toLocaleDateString('en-IN')} to{' '}
                          {new Date(entry.endDate).toLocaleDateString('en-IN')} · {entry.status}
                          {entry.amountPaid != null && ` · ₹${Number(entry.amountPaid).toLocaleString('en-IN')}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Employees */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5" />
              Recruiters linked to this company
            </CardTitle>
            <CardDescription>
              Anyone can point their profile at your company. Accepting them is what makes
              them a member; a seat then shares your plan with them. Removing access
              suspends their seat immediately.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {employersLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : employers.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center">
                No recruiters have linked themselves to this company yet.
              </p>
            ) : (
              employers.map((employer) => {
                const employerId = employer.employerId as number;
                const seat = seatFor(employerId);
                const busy = pending?.employerId === employerId;
                const spinning = (action: string) =>
                  busy && pending?.action === action ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : null;
                // The admin's own row: removing yourself would lock you out of your plan.
                const isSelf = employer.userId === user?.userId;

                return (
                  <div
                    key={employer.employerId}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg border p-4"
                  >
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        {employer.contactPersonName || `Employer #${employer.employerId}`}
                        {employer.isVerified ? (
                          <Badge className="bg-success/10 text-success">
                            <BadgeCheck className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Unverified</Badge>
                        )}
                        {seat &&
                          (employer.isVerified ? (
                            <Badge className="bg-primary/10 text-primary">Has seat</Badge>
                          ) : (
                            // The seat row survives, but the entitlement ignores it while
                            // the recruiter is unverified — say so rather than implying access.
                            <Badge variant="destructive">Seat suspended</Badge>
                          ))}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {employer.contactPersonDesignation || employer.companyName}
                      </p>
                    </div>

                    {isSelf ? (
                      <Badge variant="secondary" className="self-start md:self-center">You · administrator</Badge>
                    ) : (
                    <div className="flex flex-wrap gap-2">
                      {employer.isVerified ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            run(
                              employerId,
                              'remove',
                              () => verify.mutateAsync({ employerId, verified: false }),
                              'Recruiter access removed.',
                              'Could not update that recruiter',
                              `Remove ${employer.contactPersonName || 'this recruiter'} from the company? Their seat is suspended immediately.`
                            )
                          }
                        >
                          {spinning('remove')}
                          Remove access
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            run(
                              employerId,
                              'accept',
                              () => verify.mutateAsync({ employerId, verified: true }),
                              'Recruiter verified.',
                              'Could not verify that recruiter'
                            )
                          }
                        >
                          {spinning('accept')}
                          Accept into company
                        </Button>
                      )}

                      {subscription && !seat && (
                        <Button
                          size="sm"
                          disabled={busy || !employer.isVerified}
                          title={
                            employer.isVerified
                              ? undefined
                              : 'Verify this recruiter before giving them a seat'
                          }
                          onClick={() =>
                            run(
                              employerId,
                              'grant',
                              () => grant.mutateAsync({ subscriptionId: subscription.subscriptionId, employerId }),
                              'Seat granted.',
                              'Could not grant a seat'
                            )
                          }
                        >
                          {spinning('grant')}
                          Grant seat
                        </Button>
                      )}

                      {subscription && seat && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            run(
                              employerId,
                              'revoke',
                              () => revoke.mutateAsync({ subscriptionId: subscription.subscriptionId, employerId }),
                              'Seat revoked.',
                              'Could not revoke that seat',
                              `Revoke ${employer.contactPersonName || 'this recruiter'}'s seat? They drop to the FREE plan.`
                            )
                          }
                        >
                          {spinning('revoke')}
                          Revoke seat
                        </Button>
                      )}
                    </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}

export default CompanySeatsPage;
