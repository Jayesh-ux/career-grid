/**
 * Company detail page.
 * Shows company info, reviews, and button to add review.
 */

import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCompany } from '@/hooks/useCompanies';
import { useCompanyReviews, useMyReviews } from '@/hooks/useReviews';
import { CompanyMonogram } from '@/components/company/CompanyMonogram';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Star, Globe, Users, MapPin, Calendar, Briefcase } from 'lucide-react';
import { label } from '@/lib/labels';
import { useAuth } from '@/context/AuthContext';
import { useMyJobseekerProfile } from '@/hooks/useProfile';

export function CompanyDetailPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const navigate = useNavigate();
  const id = parseInt(companyId || '0', 10);

  const { data: company, isLoading: isLoadingCompany, error: companyError } =
    useCompany(id);
  const { data: reviews = [], isLoading: isLoadingReviews, error: reviewsError } =
    useCompanyReviews(id, true);

  // Reviews need a jobseeker profile (the API rejects anyone else), so only offer the
  // button to people who can actually submit one.
  const { user, isAuthenticated } = useAuth();
  const isJobseeker = isAuthenticated && user?.userType === 'JOBSEEKER';
  const { data: myProfile, isError: noProfile } = useMyJobseekerProfile({ enabled: isJobseeker });
  const canReview = isJobseeker && !!myProfile && !noProfile;
  // Reviews are hidden until approved, so tell the author theirs is waiting instead of
  // showing "No reviews yet" (which invited a duplicate submission).
  const { data: myReviews = [] } = useMyReviews({ enabled: canReview });
  const myReview = (myReviews as any[]).find((r) => r.companyId === id);

  if (isLoadingCompany) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="container mx-auto px-4 py-8">
        <p className="text-destructive">Company not found.</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Company Header */}
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1 flex items-start gap-4">
              <CompanyMonogram name={company.companyName} logo={company.logo} className="h-16 w-16 text-2xl" />
              <div>
              <p className="eyebrow mb-2">Company profile</p>
              <h1 className="text-4xl sm:text-5xl leading-[1.08]">{company.companyName}</h1>
              {company.industry && (
                <CardDescription className="mt-2">{company.industry}</CardDescription>
              )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {company.description && <p className="text-foreground/90">{company.description}</p>}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              {(company.reviewCount ?? 0) > 0 && company.rating ? (
                <div className="flex items-center gap-1 mb-1">
                  <Star className="h-4 w-4 fill-foreground text-foreground" />
                  <span className="font-bold text-lg">{company.rating.toFixed(1)}</span>
                </div>
              ) : (
                <p className="font-medium mb-1">No ratings yet</p>
              )}
              <p className="text-xs text-muted-foreground">
                {company.reviewCount ?? 0} review{company.reviewCount === 1 ? '' : 's'}
              </p>
            </div>
            {company.size && (
              <div>
                <p className="font-medium mb-1 flex items-center gap-1"><Users className="h-4 w-4" />{label(company.size)}</p>
                <p className="text-xs text-muted-foreground">
                  {company.employeeCount ? `${company.employeeCount} employees` : 'Company size'}
                </p>
              </div>
            )}
            {company.headquarters && (
              <div>
                <p className="font-medium mb-1 flex items-center gap-1"><MapPin className="h-4 w-4" />{company.headquarters}</p>
                <p className="text-xs text-muted-foreground">Headquarters</p>
              </div>
            )}
            {company.foundedYear && (
              <div>
                <p className="font-medium mb-1 flex items-center gap-1"><Calendar className="h-4 w-4" />{company.foundedYear}</p>
                <p className="text-xs text-muted-foreground">Founded</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            {company.website && (
              <a
                href={/^https?:\/\//i.test(company.website) ? company.website : `https://${company.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-primary hover:underline break-all"
              >
                <Globe className="h-4 w-4" />
                {company.website}
              </a>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                navigate(`/find-jobs?companyId=${id}&companyName=${encodeURIComponent(company.companyName)}`)
              }
            >
              <Briefcase className="mr-2 h-4 w-4" />
              Open jobs
            </Button>
          </div>

          {canReview && myReview ? (
            <p className="text-sm text-muted-foreground mt-4 text-center">
              {myReview.isApproved ? 'Thanks, your review is published below.' : 'Your review is awaiting moderation. It will appear here once approved.'}
            </p>
          ) : canReview ? (
            <Button
              onClick={() => navigate(`/companies/${id}/reviews/new`)}
              variant="accent"
              className="mt-4"
            >
              Write a review
            </Button>
          ) : !isAuthenticated ? (
            <Button
              variant="outline"
              onClick={() => navigate('/auth', { state: { from: { pathname: `/companies/${id}` } } })}
              className="w-full mt-4"
            >
              Sign in as a jobseeker to write a review
            </Button>
          ) : isJobseeker ? (
            <Button variant="outline" onClick={() => navigate('/profile/jobseeker/me')} className="w-full mt-4">
              Create your profile to write a review
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* Reviews Section */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Reviews</h2>

        {isLoadingReviews ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-muted-foreground">
            {myReview && !myReview.isApproved ? 'No published reviews yet. Yours is awaiting moderation.' : 'No reviews yet.'}
          </p>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => (
              <Card key={review.reviewId}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{review.reviewTitle || 'Review'}</CardTitle>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
                        <Star className="h-4 w-4 fill-foreground text-foreground" />
                        <span className="font-bold">{Number(review.overallRating).toFixed(1)}</span>
                        <span className="text-muted-foreground">
                          {[review.jobTitle, review.employmentStatus && label(review.employmentStatus), (review as any).reviewerName]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {([
                      ['Work-life balance', (review as any).workLifeBalance],
                      ['Pay & benefits', (review as any).salaryBenefits],
                      ['Career growth', (review as any).careerGrowth],
                      ['Management', (review as any).management],
                      ['Culture', (review as any).culture],
                    ] as [string, number | undefined][])
                      .filter(([, value]) => value != null)
                      .map(([name, value]) => (
                        <span key={name}>
                          {name}: <span className="text-foreground font-medium">{Number(value).toFixed(1)}</span>
                        </span>
                      ))}
                  </div>
                  {review.pros && (
                    <p>
                      <strong>Pros:</strong> {review.pros}
                    </p>
                  )}
                  {review.cons && (
                    <p>
                      <strong>Cons:</strong> {review.cons}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {review.createdAt
                      ? new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                      : 'Recently'}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
