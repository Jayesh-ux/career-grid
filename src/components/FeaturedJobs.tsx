import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { browseJobs } from '@/lib/services/jobService';
import { toArray } from '@/lib/pagination';
import { toJobCardJob } from '@/lib/jobDisplay';

/**
 * The newest active jobs on the landing page, set as a numbered index: one
 * ruled row per role, title in serif, salary in mono on the right.
 * `GET /api/v1/jobs` is public, so this renders for signed-out visitors too.
 */
export default function FeaturedJobs() {
  const navigate = useNavigate();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['featured-jobs'],
    queryFn: () => browseJobs({ page: 0, size: 6, sortBy: 'postedAt', sortDirection: 'DESC' }),
  });

  const jobs = toArray(data).map(toJobCardJob);

  return (
    <section className="py-14 lg:py-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rule-top pt-5 grid gap-6 lg:grid-cols-12 lg:items-end mb-6">
          <div className="lg:col-span-8">
            <p className="eyebrow mb-3">01 / Just posted</p>
            <h2 className="text-4xl lg:text-5xl">The latest roles on CareerGrid</h2>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Button variant="outline" onClick={() => navigate('/find-jobs')}>
              Browse every job <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : isError ? (
          <p className="py-10 text-muted-foreground">Could not load jobs right now. Please try again shortly.</p>
        ) : jobs.length === 0 ? (
          <p className="py-10 text-muted-foreground">No job openings have been posted yet.</p>
        ) : (
          <ol className="border-b border-foreground/15">
            {jobs.map((job, index) => (
              <li key={job.jobId} className="border-t border-foreground/15">
                <Link
                  to={`/job/${job.jobId}`}
                  className="group grid grid-cols-[2.5rem_1fr] md:grid-cols-[3.5rem_1fr_auto_auto] items-baseline gap-x-4 gap-y-1 py-5 transition-colors hover:bg-card/70 px-1 -mx-1 rounded-sm"
                >
                  <span className="figure text-sm text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <p className="font-display text-xl sm:text-2xl leading-snug">
                      <span className="link-draw">{job.title}</span>
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1 text-foreground">
                        {job.company}
                        {job.employerVerified && <BadgeCheck className="h-3.5 w-3.5 text-success" aria-label="Verified recruiter" />}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{job.location}{job.remote ? ' · Remote' : ''}</span>
                      <span aria-hidden="true">·</span>
                      <span>{job.type}</span>
                    </p>
                  </div>
                  <span className="col-start-2 md:col-start-auto figure text-sm md:text-right">{job.salary}</span>
                  <span className="hidden md:flex items-center gap-2 text-xs text-muted-foreground w-28 justify-end">
                    {job.posted}
                    <ArrowUpRight className="h-4 w-4 text-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
