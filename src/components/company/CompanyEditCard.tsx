/**
 * The company's public details (what jobseekers see on /companies/:id), editable by
 * its administrator. Separate from the employer profile, which is the admin's own copy.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, Pencil } from 'lucide-react';
import { useCompany, useUpdateCompany } from '@/hooks/useCompanies';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { compact, toNumber } from '@/lib/formUtils';
import type { UpdateCompanyRequest } from '@/api/types/openapi';

const COMPANY_SIZES: Record<string, string> = {
  STARTUP: 'Startup (1–10)',
  SMALL: 'Small (11–50)',
  MEDIUM: 'Medium (51–200)',
  LARGE: 'Large (201–500)',
  ENTERPRISE: 'Enterprise (500+)',
};

interface FormState {
  companyName: string;
  website: string;
  description: string;
  industry: string;
  size: string;
  headquarters: string;
  foundedYear: string;
  employeeCount: string;
}

export function CompanyEditCard({ companyId }: { companyId: number }) {
  const { data: company, isLoading } = useCompany(companyId);
  const update = useUpdateCompany(companyId);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    if (!company) return;
    setForm({
      companyName: company.companyName ?? '',
      website: company.website ?? '',
      description: company.description ?? '',
      industry: company.industry ?? '',
      size: company.size ?? '',
      headquarters: company.headquarters ?? '',
      foundedYear: company.foundedYear?.toString() ?? '',
      employeeCount: company.employeeCount?.toString() ?? '',
    });
  }, [company, editing]);

  if (isLoading || !form) return <Skeleton className="h-40" />;
  if (!company) return null;

  const set = (key: keyof FormState, value: string) => setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.companyName.trim()) {
      showToast.error('Company name is required');
      return;
    }
    try {
      await update.mutateAsync(
        compact({
          companyName: form.companyName.trim(),
          website: form.website.trim(),
          description: form.description.trim(),
          industry: form.industry.trim(),
          size: form.size,
          headquarters: form.headquarters.trim(),
          foundedYear: toNumber(form.foundedYear),
          employeeCount: toNumber(form.employeeCount),
        }) as UpdateCompanyRequest
      );
      showToast.success('Company details updated');
      setEditing(false);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not update the company'));
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Company details
          </CardTitle>
          <CardDescription>
            Shown to jobseekers on your{' '}
            <Link to={`/companies/${companyId}`} className="underline inline-flex items-center gap-1">
              company page <ExternalLink className="h-3 w-3" />
            </Link>
            . Only you, as administrator, can change them.
          </CardDescription>
        </div>
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit company
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {editing ? (
          <form onSubmit={save} className="space-y-4" aria-label="Edit company">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="co-name">Company name *</Label>
                <Input id="co-name" value={form.companyName} onChange={(e) => set('companyName', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-industry">Industry</Label>
                <Input id="co-industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-size">Size</Label>
                <Select value={form.size} onValueChange={(v) => set('size', v)}>
                  <SelectTrigger id="co-size">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(COMPANY_SIZES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-hq">Headquarters</Label>
                <Input id="co-hq" value={form.headquarters} onChange={(e) => set('headquarters', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-founded">Founded (year)</Label>
                <Input id="co-founded" type="number" min={1800} max={new Date().getFullYear()} value={form.foundedYear} onChange={(e) => set('foundedYear', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-employees">Employees</Label>
                <Input id="co-employees" type="number" min={1} value={form.employeeCount} onChange={(e) => set('employeeCount', e.target.value)} />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="co-website">Website</Label>
                <Input id="co-website" type="url" value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="co-description">About the company</Label>
                <Textarea id="co-description" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save company'}</Button>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <Fact label="Name" value={company.companyName} />
            <Fact label="Industry" value={company.industry} />
            <Fact label="Size" value={company.size ? COMPANY_SIZES[company.size] ?? company.size : undefined} />
            <Fact label="Headquarters" value={company.headquarters} />
            <Fact label="Founded" value={company.foundedYear?.toString()} />
            <Fact label="Employees" value={company.employeeCount?.toString()} />
            {company.description && (
              <div className="sm:col-span-2">
                <p className="text-muted-foreground">About</p>
                <p>{company.description}</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="font-medium">{value || 'Not specified'}</p>
    </div>
  );
}
