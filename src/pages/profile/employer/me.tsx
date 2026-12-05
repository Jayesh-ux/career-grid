/**
 * Employer profile page (/profile/employer/me).
 *
 * New employers set up their profile here, choosing how they relate to a company:
 *  - create a new company (they become its administrator and are auto-verified),
 *  - join an existing company (pending until that company's admin accepts them), or
 *  - work independently (no company, FREE plan).
 * Existing employers can view and edit their details.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Clock, Pencil } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  useCreateEmployerProfile,
  useMyEmployerProfile,
  useUpdateEmployerProfile,
} from '@/hooks/useEmployerProfile';
import { useCreateCompany } from '@/hooks/useCompanies';
import { useMyCompanies } from '@/hooks/useSubscription';
import { getAllCompanies } from '@/lib/services/profileService';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CompanyEditCard } from '@/components/company/CompanyEditCard';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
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
import type {
  CreateCompanyRequest,
  CreateEmployerProfileRequest,
  EmployerCompanySize,
  EmployerProfileResponse,
} from '@/api/types/openapi';

type CompanyMode = 'create' | 'join' | 'none';

const EMPLOYER_SIZES: Record<string, string> = {
  SIZE_1_10: '1–10 employees',
  SIZE_11_50: '11–50 employees',
  SIZE_51_200: '51–200 employees',
  SIZE_201_500: '201–500 employees',
  SIZE_500_PLUS: '500+ employees',
};

/** Company.size uses a different enum from EmployerProfile.companySize. */
const COMPANY_SIZE_FOR: Record<string, string> = {
  SIZE_1_10: 'STARTUP',
  SIZE_11_50: 'SMALL',
  SIZE_51_200: 'MEDIUM',
  SIZE_201_500: 'LARGE',
  SIZE_500_PLUS: 'ENTERPRISE',
};

interface EmployerFormState {
  companyName: string;
  companyWebsite: string;
  companyDescription: string;
  industry: string;
  companySize: string;
  headquartersLocation: string;
  contactPersonName: string;
  contactPersonDesignation: string;
  foundedYear: string;
}

const toFormState = (profile?: EmployerProfileResponse | null, fallbackName = ''): EmployerFormState => ({
  companyName: profile?.companyName ?? '',
  companyWebsite: profile?.companyWebsite ?? '',
  companyDescription: profile?.companyDescription ?? '',
  industry: profile?.industry ?? '',
  companySize: profile?.companySize ?? '',
  headquartersLocation: profile?.headquartersLocation ?? '',
  contactPersonName: profile?.contactPersonName ?? fallbackName,
  contactPersonDesignation: profile?.contactPersonDesignation ?? '',
  foundedYear: '',
});

export function EmployerProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: profile, isLoading, isError } = useMyEmployerProfile();
  const hasProfile = !!profile && !isError;

  const createProfile = useCreateEmployerProfile();
  const updateProfile = useUpdateEmployerProfile();
  const createCompany = useCreateCompany();

  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<CompanyMode>('create');
  const [joinCompanyId, setJoinCompanyId] = useState('');
  // Kept so a retry after a failed profile save doesn't try to create the company twice.
  const [createdCompanyId, setCreatedCompanyId] = useState<number | undefined>();
  const [form, setForm] = useState<EmployerFormState>(() => toFormState(null, user?.name));

  const { data: companies = [] } = useQuery({
    queryKey: ['companies-for-join'],
    queryFn: () => getAllCompanies(0, 200),
    enabled: !isLoading && !hasProfile,
  });
  const joinCompany = useMemo(
    () => companies.find((c) => String(c.companyId) === joinCompanyId),
    [companies, joinCompanyId]
  );

  useEffect(() => {
    if (!isLoading) setForm(toFormState(hasProfile ? profile : null, user?.name));
  }, [isLoading, hasProfile, profile, user?.name]);

  const set = (key: keyof EmployerFormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  // Company-level details belong to whoever owns them: the admin of a registered company,
  // or an independent recruiter. Someone joining an existing company only gives their own
  // name and designation; the company's details are copied from the company record.
  const { data: adminCompanies = [] } = useMyCompanies(hasProfile);
  const isAdminOfOwnCompany =
    hasProfile && !!profile?.companyId && adminCompanies.some((c) => c.companyId === profile.companyId);
  const showCompanyFields = hasProfile ? !profile?.companyId : mode !== 'join';

  const saving = createProfile.isPending || updateProfile.isPending || createCompany.isPending;

  const personalFields = () =>
    compact({
      contactPersonName: form.contactPersonName.trim(),
      contactPersonDesignation: form.contactPersonDesignation.trim(),
    });

  const companyFields = () =>
    compact({
      companyWebsite: form.companyWebsite.trim(),
      companyDescription: form.companyDescription.trim(),
      industry: form.industry.trim(),
      companySize: form.companySize,
      headquartersLocation: form.headquartersLocation.trim(),
    });

  const profileFields = () => (showCompanyFields ? { ...personalFields(), ...companyFields() } : personalFields());

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      let payload: CreateEmployerProfileRequest;

      if (mode === 'join') {
        if (!joinCompany) {
          showToast.error('Choose the company you work for');
          return;
        }
        payload = compact({
          ...personalFields(),
          companyId: joinCompany.companyId,
          companyName: joinCompany.companyName,
          industry: joinCompany.industry,
          headquartersLocation: joinCompany.headquarters,
          companyWebsite: joinCompany.website,
          companyDescription: joinCompany.description,
        }) as CreateEmployerProfileRequest;
      } else {
        if (!form.companyName.trim()) {
          showToast.error(mode === 'create' ? 'Company name is required' : 'Enter your business or trading name');
          return;
        }
        let companyId: number | undefined;
        if (mode === 'create' && createdCompanyId) {
          companyId = createdCompanyId;
        } else if (mode === 'create') {
          const company = await createCompany.mutateAsync(
            compact({
              companyName: form.companyName.trim(),
              website: form.companyWebsite.trim(),
              description: form.companyDescription.trim(),
              industry: form.industry.trim(),
              size: COMPANY_SIZE_FOR[form.companySize],
              headquarters: form.headquartersLocation.trim(),
              foundedYear: toNumber(form.foundedYear),
            }) as CreateCompanyRequest
          );
          companyId = company.companyId;
          setCreatedCompanyId(companyId);
        }
        payload = {
          ...profileFields(),
          companyId,
          companyName: form.companyName.trim(),
        } as CreateEmployerProfileRequest;
      }

      await createProfile.mutateAsync(payload);
      showToast.success(
        mode === 'create'
          ? 'Company and profile created. You are the company administrator.'
          : mode === 'join'
            ? 'Profile created. The company administrator needs to accept you.'
            : 'Profile created.'
      );
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not create your profile'));
    }
  };

  const handleUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync(
        profileFields() as Partial<CreateEmployerProfileRequest> & { companySize?: EmployerCompanySize }
      );
      showToast.success('Profile updated');
      setEditing(false);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not update your profile'));
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-64" />
      </div>
    );
  }

  const personalSection = (
    <div className="space-y-3">
      <p className="text-sm font-semibold">About you</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="contactPersonName">Your name</Label>
          <Input id="contactPersonName" value={form.contactPersonName} onChange={(e) => set('contactPersonName', e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contactPersonDesignation">Your designation</Label>
          <Input id="contactPersonDesignation" value={form.contactPersonDesignation} onChange={(e) => set('contactPersonDesignation', e.target.value)} placeholder="e.g. Talent Acquisition Lead" />
        </div>
      </div>
    </div>
  );

  const companySection = (
    <div className="space-y-3">
      <p className="text-sm font-semibold">
        {(hasProfile ? !profile?.companyId : mode === 'none') ? 'Business details' : 'Company details'}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="industry">Industry</Label>
          <Input id="industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="e.g. Information Technology" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="companySize">Company size</Label>
          <Select value={form.companySize} onValueChange={(v) => set('companySize', v)}>
            <SelectTrigger id="companySize">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(EMPLOYER_SIZES).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="headquartersLocation">Location</Label>
          <Input id="headquartersLocation" value={form.headquartersLocation} onChange={(e) => set('headquartersLocation', e.target.value)} placeholder="e.g. Bengaluru" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="companyWebsite">Website</Label>
          <Input id="companyWebsite" value={form.companyWebsite} onChange={(e) => set('companyWebsite', e.target.value)} placeholder="https://" />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="companyDescription">About the company</Label>
          <Textarea id="companyDescription" rows={3} value={form.companyDescription} onChange={(e) => set('companyDescription', e.target.value)} />
        </div>
      </div>
    </div>
  );

  const detailFields = (
    <div className="space-y-6">
      {personalSection}
      {showCompanyFields ? (
        companySection
      ) : (
        <p className="text-sm text-muted-foreground">
          {hasProfile
            ? isAdminOfOwnCompany
              ? 'Company details are edited in the Company details card below.'
              : `Company details are managed by the ${profile?.companyName} administrator.`
            : 'Company details come from the company you select.'}
        </p>
      )}
    </div>
  );

  // ---------------- No profile yet: onboarding ----------------
  if (!hasProfile) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
        <div>
          <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Set up your employer profile</h1>
          <p className="text-muted-foreground mt-1">You need a profile before you can post jobs.</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleCreate} className="space-y-6" aria-label="Employer profile form">
              <div className="space-y-3">
                <Label className="text-base">How do you hire?</Label>
                <RadioGroup value={mode} onValueChange={(v) => setMode(v as CompanyMode)} className="space-y-2">
                  <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer">
                    <RadioGroupItem value="create" id="mode-create" className="mt-1" />
                    <span>
                      <span className="font-medium">Register a new company</span>
                      <span className="block text-sm text-muted-foreground">You become the company administrator: you manage the plan and accept your recruiters.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer">
                    <RadioGroupItem value="join" id="mode-join" className="mt-1" />
                    <span>
                      <span className="font-medium">Join an existing company</span>
                      <span className="block text-sm text-muted-foreground">The company administrator accepts you before you can share its plan.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer">
                    <RadioGroupItem value="none" id="mode-none" className="mt-1" />
                    <span>
                      <span className="font-medium">Independent recruiter</span>
                      <span className="block text-sm text-muted-foreground">No company. You post on the FREE plan (3 active jobs).</span>
                    </span>
                  </label>
                </RadioGroup>
              </div>

              {mode === 'join' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="joinCompany">Company *</Label>
                  <Select value={joinCompanyId} onValueChange={setJoinCompanyId}>
                    <SelectTrigger id="joinCompany">
                      <SelectValue placeholder={companies.length ? 'Choose your company' : 'No companies registered yet'} />
                    </SelectTrigger>
                    <SelectContent>
                      {companies.map((c) => (
                        <SelectItem key={c.companyId} value={String(c.companyId)}>
                          {c.companyName}{c.headquarters ? ` · ${c.headquarters}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="companyName">{mode === 'create' ? 'Company name *' : 'Business / trading name *'}</Label>
                    <Input id="companyName" value={form.companyName} onChange={(e) => set('companyName', e.target.value)} />
                  </div>
                  {mode === 'create' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="foundedYear">Founded (year)</Label>
                      <Input id="foundedYear" type="number" min={1800} max={new Date().getFullYear()} value={form.foundedYear} onChange={(e) => set('foundedYear', e.target.value)} />
                    </div>
                  )}
                </div>
              )}

              {detailFields}

              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Create profile'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---------------- Existing profile ----------------
  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
      <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">{isAdminOfOwnCompany ? 'Your profile & company' : 'Employer Profile'}</h1>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1.5">
            <CardTitle className="flex flex-wrap items-center gap-2">
              {profile!.companyName}
              {/*
                Membership status: tells a recruiter whether the company admin has
                accepted them, which decides if they can share the company plan.
              */}
              {!profile!.companyId ? (
                <Badge variant="secondary">Not linked to a company</Badge>
              ) : isAdminOfOwnCompany ? (
                <Badge className="bg-primary/10 text-primary border-transparent gap-1">
                  <BadgeCheck className="h-3 w-3" />
                  Company administrator
                </Badge>
              ) : profile!.isVerified ? (
                <Badge className="bg-success/10 text-success gap-1">
                  <BadgeCheck className="h-3 w-3" />
                  Accepted by {profile!.companyName}
                </Badge>
              ) : (
                <Badge variant="secondary" className="gap-1">
                  <Clock className="h-3 w-3" />
                  Pending approval
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {!profile!.companyId
                ? 'Independent recruiter on the FREE plan.'
                : isAdminOfOwnCompany
                  ? 'You registered this company. You manage its plan, seats and recruiters.'
                  : profile!.isVerified
                  ? 'You can be given a seat on this company’s plan.'
                  : 'An administrator of this company needs to accept you before you can be given a seat on its plan.'}
            </CardDescription>
          </div>
          {!editing && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              {isAdminOfOwnCompany ? 'Edit your details' : 'Edit'}
            </Button>
          )}
        </CardHeader>

        <CardContent>
          {editing ? (
            <form onSubmit={handleUpdate} className="space-y-4" aria-label="Edit employer profile">
              {detailFields}
              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
                <Button type="button" variant="outline" onClick={() => { setEditing(false); setForm(toFormState(profile, user?.name)); }}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <Detail label="Contact person" value={profile!.contactPersonName} />
              <Detail label="Designation" value={profile!.contactPersonDesignation} />
              {/* The admin sees the company once, in the Company details card below. */}
              {!isAdminOfOwnCompany && (
              <>
              <Detail label="Industry" value={profile!.industry} />
              <Detail label="Company size" value={profile!.companySize ? EMPLOYER_SIZES[profile!.companySize] : undefined} />
              <Detail label="Location" value={profile!.headquartersLocation} />
              <div>
                <p className="text-muted-foreground">Website</p>
                {profile!.companyWebsite ? (
                  <a
                    href={/^https?:\/\//i.test(profile!.companyWebsite) ? profile!.companyWebsite : `https://${profile!.companyWebsite}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary underline underline-offset-2 break-all"
                  >
                    {profile!.companyWebsite}
                  </a>
                ) : (
                  <p className="font-medium">Not specified</p>
                )}
              </div>
              {profile!.companyDescription && (
                <div className="sm:col-span-2">
                  <p className="text-muted-foreground">About</p>
                  <p>{profile!.companyDescription}</p>
                </div>
              )}
              </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {isAdminOfOwnCompany && profile!.companyId && <CompanyEditCard companyId={profile!.companyId} />}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigate('/post-job')}>Post a job</Button>
        <Button variant="outline" onClick={() => navigate('/employer/jobs')}>My jobs &amp; applicants</Button>
        {isAdminOfOwnCompany && (
          <>
            <Button variant="outline" onClick={() => navigate('/company/seats')}>Team &amp; seats</Button>
            <Button variant="outline" onClick={() => navigate('/pricing')}>Plans</Button>
          </>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="font-medium">{value || 'Not specified'}</p>
    </div>
  );
}
