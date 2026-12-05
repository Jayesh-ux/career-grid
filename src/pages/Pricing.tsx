import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Loader2, Sparkles } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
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
import { useAuth } from '@/context/AuthContext';
import {
  useMyCompanies,
  useMyEntitlement,
  useSubscribe,
  useSubscriptionPlans,
} from '@/hooks/useSubscription';
import {
  formatLimit,
  formatPlanPeriod,
  formatPlanPrice,
  type SubscriptionPlan,
} from '@/lib/services/subscriptionService';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { useMyEmployerProfile } from '@/hooks/useEmployerProfile';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Public pricing page.
 *
 * Plans are company-wide: a company subscribes once and shares the allowance with the
 * employers it grants seats to. Only the administrator of a company can purchase.
 */
export default function Pricing() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const isEmployer = isAuthenticated && user?.userType === 'EMPLOYER';
  const { data: employerProfile } = useMyEmployerProfile({ enabled: isEmployer });

  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: entitlement } = useMyEntitlement(isAuthenticated);
  const { data: myCompanies = [] } = useMyCompanies(isAuthenticated);
  const subscribeMutation = useSubscribe();

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [companyId, setCompanyId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [reference, setReference] = useState('');

  const currentPlanId = entitlement?.planId;
  const canSubscribe = isAuthenticated && myCompanies.length > 0;

  /** Why this signed-in user can't subscribe, shown up front instead of after a click. */
  const blockedReason = !isAuthenticated || canSubscribe
    ? null
    : !isEmployer
      ? 'Plans are for employers. Jobseekers use CareerGrid for free.'
      : !employerProfile
        ? 'Set up your employer profile and register your company to subscribe.'
        : employerProfile.companyId
          ? `Only the ${employerProfile.companyName} administrator can change the company plan. Ask them for a seat.`
          : 'Plans are bought by a company. Register a company to subscribe; independent recruiters stay on FREE.';

  const openCheckout = (plan: SubscriptionPlan) => {
    if (!isAuthenticated) {
      showToast.error('Please sign in to choose a plan.');
      navigate('/auth', { state: { from: location } });
      return;
    }
    if (!canSubscribe) {
      showToast.error(blockedReason ?? 'Only a company administrator can subscribe.');
      return;
    }
    setSelectedPlan(plan);
    setCompanyId(String(myCompanies[0]?.companyId ?? ''));
    setReference('');
  };

  const confirmSubscribe = async () => {
    if (!selectedPlan || !companyId) return;
    try {
      await subscribeMutation.mutateAsync({
        companyId: Number(companyId),
        planId: selectedPlan.planId,
        paymentMethod,
        transactionId: reference || undefined,
      });
      showToast.success(`${selectedPlan.planName} is now active for your company.`);
      setSelectedPlan(null);
      // Next step for an admin: give recruiters seats on the new plan.
      navigate('/company/seats');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not activate that plan'));
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <p className="eyebrow mb-4">Pricing</p>
          <h1 className="text-5xl lg:text-6xl mb-4">
            Plans for <span className="accent-italic">hiring teams</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            A plan belongs to your company, not to one person. Subscribe once, then share the
            allowance with the recruiters you give a seat to.
          </p>
        </div>

        {blockedReason && (
          <Alert className="mb-8 max-w-3xl mx-auto">
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <span>{blockedReason}</span>
              {isEmployer && !employerProfile && (
                <Button size="sm" onClick={() => navigate('/profile/employer/me')}>
                  Set up profile
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-96 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(plans ?? []).map((plan) => {
              const isCurrent = plan.planId === currentPlanId;
              const highlighted = plan.planName === 'GROWTH';

              return (
                <Card
                  key={plan.planId}
                  className={`flex flex-col ${
                    highlighted ? 'border-foreground ring-1 ring-foreground' : ''
                  } ${isCurrent ? 'ring-2 ring-primary/40' : ''}`}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-2xl capitalize">{plan.planName.toLowerCase()}</CardTitle>
                      {highlighted && (
                        <Badge variant="accent">
                          <Sparkles className="h-3 w-3 mr-1" />
                          Popular
                        </Badge>
                      )}
                    </div>
                    <div className="pt-2">
                      <span className="font-display text-4xl">{formatPlanPrice(plan.price)}</span>
                      <span className="text-sm text-muted-foreground ml-1">
                        {formatPlanPeriod(plan.durationDays)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground pt-2">{plan.description}</p>
                  </CardHeader>

                  <CardContent className="flex flex-col flex-1 justify-between gap-6">
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        {formatLimit(plan.jobPostingLimit)} active job postings
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        {formatLimit(plan.applicationViewLimit)} application views
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-primary shrink-0" />
                        {formatLimit(plan.contactViewLimit)} contact views
                      </li>
                      {plan.featuredJobs && (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-primary shrink-0" />
                          Featured job placements
                        </li>
                      )}
                      {plan.prioritySupport && (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-primary shrink-0" />
                          Priority support
                        </li>
                      )}
                    </ul>

                    {isCurrent ? (
                      <Button variant="outline" className="w-full" disabled>
                        Current plan
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        variant={highlighted ? 'accent' : 'outline'}
                        onClick={() => openCheckout(plan)}
                        disabled={plan.price === 0 || !!blockedReason}
                      >
                        {plan.price === 0 ? 'Included by default' : `Choose ${plan.planName.charAt(0)}${plan.planName.slice(1).toLowerCase()}`}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <p className="text-center text-sm text-muted-foreground mt-10">
          Every employer starts on the FREE plan. Seats on a paid plan are granted by the
          company administrator to verified recruiters.
        </p>
      </main>

      <Footer />

      {/* Mock checkout: payment details are recorded, not charged. */}
      <Dialog open={!!selectedPlan} onOpenChange={(open) => !open && setSelectedPlan(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Activate {selectedPlan?.planName}</DialogTitle>
            <DialogDescription>
              {selectedPlan && formatPlanPrice(selectedPlan.price)}{' '}
              {selectedPlan && formatPlanPeriod(selectedPlan.durationDays)}. Payment is recorded
              for your records — no card is charged in this environment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger id="company">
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="method">Payment method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger id="method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="NETBANKING">Net banking</SelectItem>
                  <SelectItem value="INVOICE">Invoice</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reference">Payment reference (optional)</Label>
              <Input
                id="reference"
                placeholder="e.g. TXN-10293"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedPlan(null)}>
              Cancel
            </Button>
            <Button onClick={confirmSubscribe} disabled={subscribeMutation.isPending || !companyId}>
              {subscribeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Activate plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
