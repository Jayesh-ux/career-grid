import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CompanyCard } from '@/components/CompanyCard';
import { getAllCompanies } from '@/lib/services/profileService';

/**
 * Companies on the landing page. Reads the public `GET /api/v1/companies`.
 */
export default function CompanyShowcase() {
  const navigate = useNavigate();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['featured-companies'],
    queryFn: () => getAllCompanies(0, 6),
  });
  const companies = data ?? [];

  return (
    <section className="py-14 lg:py-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rule-top pt-5 grid gap-6 lg:grid-cols-12 lg:items-end mb-8">
          <div className="lg:col-span-8">
            <p className="eyebrow mb-3">02 / The directory</p>
            <h2 className="text-4xl lg:text-5xl">Companies hiring now</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">
              Read what their people say before you apply. Reviews are checked before they appear.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Button variant="outline" onClick={() => navigate('/companies')}>
              All companies <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-52" />)}
          </div>
        ) : isError ? (
          <p className="py-10 text-muted-foreground">Could not load companies right now. Please try again shortly.</p>
        ) : companies.length === 0 ? (
          <p className="py-10 text-muted-foreground">No companies have registered yet.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => (
              <CompanyCard
                key={company.companyId}
                company={company}
                onViewDetails={(id) => navigate(`/companies/${id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
