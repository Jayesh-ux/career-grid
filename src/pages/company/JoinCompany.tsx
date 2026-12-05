/**
 * The link in the "You're set up on CareerGrid" email (/company/join/:token).
 * Signed out: create an employer account (pre-filled) or sign in, then come back.
 * Signed in as an employer with the invited, verified email: one click makes them the
 * company's administrator, already on its plan.
 */

import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/lib/apiClient';
import { claimCompanyInvite, getCompanyInvite } from '@/lib/services/companyInviteService';

export default function JoinCompanyPage() {
  const { token = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, user, logout } = useAuth();
  const info = useQuery({ queryKey: ['company-invite', token], queryFn: () => getCompanyInvite(token), retry: false });
  const claim = useMutation({
    mutationFn: () => claimCompanyInvite(token),
    // Their profile and plan changed: drop cached employer data.
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const company = info.data?.companyName;
  const here = { pathname: location.pathname };
  const isEmployer = isAuthenticated && user?.userType === 'EMPLOYER';
  const emailMatches = isEmployer && info.data && user?.email?.toLowerCase() === info.data.email.toLowerCase();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-foreground/15">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" aria-label="CareerGrid home"><Logo /></Link>
          {isAuthenticated && <span className="text-sm text-muted-foreground truncate max-w-[50%]">Signed in as {user?.email}</span>}
        </div>
      </header>
      <main className="container mx-auto px-4 flex-1 flex items-center">
        <div className="max-w-xl py-16">
          {info.isLoading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : claim.isSuccess ? (
            <>
              <CheckCircle2 className="h-8 w-8 text-success mb-4" aria-hidden="true" />
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">You're all set</h1>
              <p className="mt-4 text-muted-foreground">
                You're now the administrator of <span className="text-foreground">{claim.data.companyName}</span>. Post your first job,
                or accept your recruiters and give them seats on the plan.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button size="lg" variant="accent" onClick={() => navigate('/post-job')}>Post a job</Button>
                <Button size="lg" variant="outline" onClick={() => navigate('/company/seats')}>Team &amp; seats</Button>
              </div>
            </>
          ) : info.isError || info.data?.status === 'ACCEPTED' ? (
            <>
              <p className="eyebrow mb-3">Invite not valid</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">This invite can't be used</h1>
              <p className="mt-4 text-muted-foreground">
                {info.data?.status === 'ACCEPTED'
                  ? 'It has already been accepted. Sign in to get to your company.'
                  : getApiErrorMessage(info.error, 'The link may be incomplete, or a newer invite replaced it.')}
              </p>
              <Button className="mt-8" variant="outline" onClick={() => navigate('/auth')}>Sign in</Button>
            </>
          ) : (
            <>
              <p className="eyebrow mb-3">Welcome to CareerGrid</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">
                <span className="accent-italic">{company}</span> is set up on CareerGrid
              </h1>
              <p className="mt-4 text-muted-foreground">
                The CareerGrid team has added {company}
                {info.data!.planName ? <> on the <span className="text-foreground">{info.data!.planName}</span> plan</> : null}
                {' '}and named {info.data!.adminName ? <span className="text-foreground">{info.data!.adminName}</span> : 'you'} as its administrator.
                Accept to start posting jobs and bring in your team.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                The invite was sent to <span className="text-foreground">{info.data!.email}</span>. Use that email address.
              </p>

              {!isAuthenticated ? (
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" variant="accent" onClick={() => navigate(`/auth?tab=register&companyInvite=${encodeURIComponent(token)}`, { state: { from: here } })}>
                    Create your employer account
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => navigate(`/auth?companyInvite=${encodeURIComponent(token)}`, { state: { from: here } })}>
                    I already have an account
                  </Button>
                </div>
              ) : !isEmployer ? (
                <div className="mt-8 space-y-3">
                  <p className="text-sm">
                    You're signed in with a {user?.userType === 'JOBSEEKER' ? 'jobseeker' : 'platform'} account. Sign out, then create an employer account with {info.data!.email}.
                  </p>
                  <Button variant="outline" onClick={() => { logout(); }}>Sign out</Button>
                </div>
              ) : !emailMatches ? (
                <div className="mt-8 space-y-3">
                  <p className="text-sm">
                    You're signed in as <span className="font-medium">{user?.email}</span>, but this invite is for {info.data!.email}.
                    Sign out and sign in (or create an account) with {info.data!.email}.
                  </p>
                  <Button variant="outline" onClick={() => { logout(); }}>Sign out</Button>
                </div>
              ) : (
                <div className="mt-8 space-y-3">
                  <Button size="lg" variant="accent" onClick={() => claim.mutate()} disabled={claim.isPending}>
                    {claim.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Accept and become administrator
                  </Button>
                  {claim.isError && <p className="text-sm text-destructive">{getApiErrorMessage(claim.error, 'Something went wrong. Please try again.')}</p>}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
