/**
 * Public page behind the link in our "a company added you" email. No account needed:
 * the token in the URL identifies the one company record to delete. Removal needs a click
 * (a POST), so email link scanners that open links can't trigger it.
 */

import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/brand/Logo';
import { getApiErrorMessage } from '@/lib/apiClient';
import { confirmOptOut, getOptOutInfo } from '@/lib/services/talentService';

export default function TalentOptOutPage() {
  const { token = '' } = useParams();
  const info = useQuery({ queryKey: ['opt-out', token], queryFn: () => getOptOutInfo(token), retry: false });
  const optOut = useMutation({ mutationFn: () => confirmOptOut(token) });
  const done = optOut.isSuccess || info.data?.optedOut;
  const company = optOut.data?.companyName ?? info.data?.companyName;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-foreground/15">
        <div className="container mx-auto px-4 h-16 flex items-center"><Logo /></div>
      </header>
      <main className="container mx-auto px-4 flex-1 flex items-center">
        <div className="max-w-xl py-16">
          {info.isLoading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : info.isError ? (
            <>
              <p className="eyebrow mb-3">Link not valid</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">We couldn't find this link</h1>
              <p className="mt-4 text-muted-foreground">{getApiErrorMessage(info.error, 'It may have been copied incompletely.')} Check the email and try the link again.</p>
            </>
          ) : done ? (
            <>
              <CheckCircle2 className="h-8 w-8 text-success mb-4" aria-hidden="true" />
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">Your details were removed</h1>
              <p className="mt-4 text-muted-foreground">
                {company} no longer has your details or resume in its CareerGrid talent pool, and can't add you again.
                This doesn't affect any other company, or a CareerGrid account if you have one.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow mb-3">Your data, your choice</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">Remove your details from {company}'s talent pool?</h1>
              <p className="mt-4 text-muted-foreground">
                {company} added your name, contact details and possibly your resume to its private talent pool on CareerGrid.
                If you remove them, they're deleted for good and {company} can't add you again.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button variant="accent" size="lg" onClick={() => optOut.mutate()} disabled={optOut.isPending}>
                  {optOut.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Remove my details
                </Button>
              </div>
              {optOut.isError && <p className="mt-3 text-sm text-destructive">{getApiErrorMessage(optOut.error, 'Something went wrong. Please try again.')}</p>}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
