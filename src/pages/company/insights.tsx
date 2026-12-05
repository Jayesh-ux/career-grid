/**
 * Company admin dashboard (/company/insights): how the team is using the plan.
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useMyCompanies } from '@/hooks/useSubscription';
import { TeamUsagePanel } from '@/components/company/TeamUsagePanel';

export function CompanyInsightsPage() {
  const navigate = useNavigate();
  const { data: companies = [], isLoading } = useMyCompanies();
  const [companyId, setCompanyId] = useState<number | undefined>();

  useEffect(() => {
    if (!companyId && companies.length > 0) setCompanyId(companies[0].companyId);
  }, [companies, companyId]);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (companies.length === 0) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <ShieldAlert className="h-10 w-10 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-3xl sm:text-4xl leading-tight mb-2">Team insights are for company administrators</h1>
        <p className="text-muted-foreground mb-6">Register a company to see how your recruiters use its plan.</p>
        <Button onClick={() => navigate('/profile/employer/me')}>Employer profile</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Team insights</h1>
          <p className="text-muted-foreground mt-1">How each recruiter is using your company's plan.</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {companies.length > 1 && (
            <Select value={companyId ? String(companyId) : ''} onValueChange={(v) => setCompanyId(Number(v))}>
              <SelectTrigger className="w-56" aria-label="Company">
                <SelectValue placeholder="Company" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((c) => (
                  <SelectItem key={c.companyId} value={String(c.companyId)}>{c.companyName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" onClick={() => navigate('/company/audit')}>Audit log</Button>
          <Button variant="outline" onClick={() => navigate('/company/seats')}>Manage seats</Button>
        </div>
      </div>

      {companyId && <TeamUsagePanel companyId={companyId} />}
    </div>
  );
}
