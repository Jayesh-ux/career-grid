import { format } from 'date-fns';
import { Check, Mail, Sparkles } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/context/AuthContext';
import { useMyEntitlement, useSubscriptionPlans } from '@/hooks/useSubscription';
import { useMyEmployerProfile } from '@/hooks/useEmployerProfile';
import { formatLimit, formatPlanPeriod, formatPlanPrice } from '@/lib/services/subscriptionService';
import { CONTACT_EMAIL, contactHref } from '@/lib/contact';

/**
 * Public plans page. Plans are company-wide and set up by the CareerGrid team: there's no
 * checkout here (money is handled off the platform). Each plan's button emails the team.
 */
export default function Pricing() {
  const { isAuthenticated, user } = useAuth();
  const isEmployer = isAuthenticated && user?.userType === 'EMPLOYER';
  const { data: employerProfile } = useMyEmployerProfile({ enabled: isEmployer });
  const { data: plans, isLoading } = useSubscriptionPlans();
  const { data: entitlement } = useMyEntitlement(isAuthenticated);

  const company = employerProfile?.companyName ?? undefined;
  const onCompanyPlan = entitlement?.source === 'COMPANY';
  const currentPlanId = entitlement?.planId;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <p className="eyebrow mb-4">Plans</p>
          <h1 className="text-5xl lg:text-6xl mb-4">
            Plans for <span className="accent-italic">hiring teams</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            A plan belongs to your company, not to one person. The CareerGrid team sets your company up and puts it on a plan;
            your administrator then shares it with the recruiters they give a seat to.
          </p>
        </div>

        {isEmployer && entitlement && (
          <Alert className="mb-8 max-w-3xl mx-auto">
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <span>
                {onCompanyPlan ? (
                  <>
                    {company ?? 'Your company'} is on the <span className="font-medium">{entitlement.planName}</span> plan
                    {entitlement.endDate ? <> until {format(new Date(entitlement.endDate), 'd MMM yyyy')}</> : null}.
                  </>
                ) : employerProfile?.companyId ? (
                  <>You're on FREE: your company has no plan yet, or you don't have a seat on it. Ask your administrator.</>
                ) : (
                  <>You're on FREE ({formatLimit(entitlement.jobPostingLimit)} active jobs). Plans are for companies, so independent recruiters stay on FREE. Setting up a company? Get in touch.</>
                )}
              </span>
              <Button size="sm" variant="outline" asChild>
                <a href={contactHref({ topic: onCompanyPlan ? 'change' : 'plan', company })}>
                  <Mail className="h-4 w-4" /> {onCompanyPlan ? 'Change plan' : 'Contact us'}
                </a>
              </Button>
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
              const isCurrent = onCompanyPlan && plan.planId === currentPlanId;
              const highlighted = plan.planName === 'GROWTH';
              const free = plan.price === 0 || plan.planName.toUpperCase() === 'FREE';
              const name = `${plan.planName.charAt(0)}${plan.planName.slice(1).toLowerCase()}`;

              return (
                <Card
                  key={plan.planId}
                  className={`flex flex-col ${highlighted ? 'border-foreground ring-1 ring-foreground' : ''} ${isCurrent ? 'ring-2 ring-primary/40' : ''}`}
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
                      <span className="text-sm text-muted-foreground ml-1">{formatPlanPeriod(plan.durationDays)}</span>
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
                        <Check className={`h-4 w-4 shrink-0 ${free ? 'text-muted-foreground/40' : 'text-primary'}`} />
                        {free ? 'Candidate directory: paid plans only' : `Candidate directory: ${formatLimit(plan.contactViewLimit)} contact unlocks`}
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
                      <Button variant="outline" className="w-full" disabled>Current plan</Button>
                    ) : free ? (
                      <Button variant="outline" className="w-full" disabled>Included for every employer</Button>
                    ) : (
                      <Button className="w-full" variant={highlighted ? 'accent' : 'outline'} asChild>
                        <a href={contactHref({ plan: plan.planName, company, topic: onCompanyPlan ? 'change' : 'plan' })}>
                          Talk to us about {name}
                        </a>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <p className="text-center text-sm text-muted-foreground mt-10">
          Every employer starts on FREE. To put your company on a plan, email{' '}
          <a href={contactHref({ company })} className="text-foreground link-draw">{CONTACT_EMAIL}</a>: we'll set it up and
          send your administrator an invite.
        </p>
      </main>

      <Footer />
    </div>
  );
}
