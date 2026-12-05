/**
 * The page behind "Create your account" in a talent-pool invite (/talent/join/:token).
 * Signed out: create an account (pre-filled from the invite) or sign in, then come back.
 * Signed in as a jobseeker with the invited email: one click links the company's record.
 * Linking is always the person's own choice, never automatic.
 */

import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/lib/apiClient';
import { claimInvite, getInviteInfo } from '@/lib/services/talentService';

export default function TalentJoinPage() {
  const { token = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();
  const info = useQuery({ queryKey: ['invite', token], queryFn: () => getInviteInfo(token), retry: false });
  const claim = useMutation({ mutationFn: () => claimInvite(token) });

  const company = info.data?.companyName;
  const here = { pathname: location.pathname };
  const isJobseeker = isAuthenticated && user?.userType === 'JOBSEEKER';
  const emailMatches = isJobseeker && info.data && user?.email?.toLowerCase() === info.data.email.toLowerCase();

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
          ) : info.isError || info.data?.optedOut ? (
            <>
              <p className="eyebrow mb-3">Invite not valid</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">This invite can't be used</h1>
              <p className="mt-4 text-muted-foreground">
                {info.data?.optedOut ? 'These details were removed at your request.' : getApiErrorMessage(info.error, 'The link may be incomplete.')}
              </p>
            </>
          ) : claim.isSuccess ? (
            <>
              <CheckCircle2 className="h-8 w-8 text-success mb-4" aria-hidden="true" />
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">You're all set</h1>
              <p className="mt-4 text-muted-foreground">
                {claim.data.companies.join(', ')} {claim.data.companies.length === 1 ? 'is' : 'are'} now listed on your Applications page,
                with where you stand. You can remove a company's record of you there at any time.
              </p>
              <Button className="mt-8" size="lg" onClick={() => navigate('/applications?tab=companies')}>See where you stand</Button>
            </>
          ) : (
            <>
              <p className="eyebrow mb-3">Invitation from {company}</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">
                See where you stand with <span className="accent-italic">{company}</span>
              </h1>
              <p className="mt-4 text-muted-foreground">
                {company} added {info.data!.fullName ? <span className="text-foreground">{info.data!.fullName}</span> : 'you'} to its talent pool.
                Link it to a free CareerGrid account to see the roles they've put you forward for and how each is going.
                You'll see the stage only; their notes stay private to them.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                The invite was sent to <span className="text-foreground">{info.data!.email}</span>. Use that email address.
              </p>

              {info.data!.linked && !isAuthenticated ? (
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" onClick={() => navigate('/auth', { state: { from: { pathname: '/applications', search: '?tab=companies' } } })}>
                    Sign in to see it
                  </Button>
                </div>
              ) : !isAuthenticated ? (
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" variant="accent" onClick={() => navigate(`/auth?tab=register&invite=${encodeURIComponent(token)}`, { state: { from: here } })}>
                    Create a free account
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => navigate('/auth', { state: { from: here } })}>
                    I already have an account
                  </Button>
                </div>
              ) : !isJobseeker ? (
                <div className="mt-8 space-y-3">
                  <p className="text-sm">You're signed in with an employer account. Sign out and use a jobseeker account with {info.data!.email}.</p>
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
                    {claim.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add {company}'s record to my account
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Records other companies hold for {info.data!.email} are added too, so you can see them all in one place.
                  </p>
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
