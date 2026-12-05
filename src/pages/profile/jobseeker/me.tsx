/**
 * Jobseeker profile hub (/profile/jobseeker/me).
 *
 * Creates the profile when the user has none (every other jobseeker page needs it),
 * edits it afterwards, and links to the experience / education / skills editors.
 */

import { DirectorySettingsCard } from '@/components/directory/DirectorySettingsCard';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, ChevronRight, GraduationCap, Award, Pencil } from 'lucide-react';
import {
  useCreateJobseekerProfile,
  useMyEducation,
  useMyJobseekerProfile,
  useMyWorkExperience,
  useProfileCompletion,
  useUpdateJobseekerProfile,
} from '@/hooks/useProfile';
import { useMySkills } from '@/hooks/useSkills';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/context/ProfileContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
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
import { formatExperienceMonths } from '@/lib/labels';
import type { CreateJobseekerProfileRequest, JobseekerProfileResponse } from '@/api/types/openapi';

const NOTICE_PERIODS: Record<string, string> = {
  IMMEDIATE: 'Immediate',
  DAYS_15: '15 days',
  MONTH_1: '1 month',
  MONTH_2: '2 months',
  MONTH_3: '3 months',
};

interface ProfileFormState {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  currentLocation: string;
  preferredLocation: string;
  bio: string;
  totalExperienceMonths: string;
  currentSalary: string;
  expectedSalary: string;
  noticePeriod: string;
}

const toFormState = (profile?: JobseekerProfileResponse | null, fallbackName = ''): ProfileFormState => {
  const [first = '', ...rest] = fallbackName.trim().split(/\s+/);
  return {
    firstName: profile?.firstName ?? first,
    lastName: profile?.lastName ?? rest.join(' '),
    dateOfBirth: profile?.dateOfBirth ?? '',
    gender: profile?.gender ?? '',
    currentLocation: profile?.currentLocation ?? '',
    preferredLocation: profile?.preferredLocation ?? '',
    bio: profile?.bio ?? '',
    totalExperienceMonths: profile?.totalExperienceMonths?.toString() ?? '',
    currentSalary: profile?.currentSalary?.toString() ?? '',
    expectedSalary: profile?.expectedSalary?.toString() ?? '',
    noticePeriod: profile?.noticePeriod ?? '',
  };
};

export function JobseekerProfilePage() {
  const { user } = useAuth();
  const { refreshProfile } = useProfile();
  const { data: profile, isLoading, isError } = useMyJobseekerProfile();
  const hasProfile = !!profile && !isError;

  const { data: experiences = [] } = useMyWorkExperience();
  const { data: educations = [] } = useMyEducation();
  const { data: skills = [] } = useMySkills();
  const { data: completion } = useProfileCompletion();

  const createProfile = useCreateJobseekerProfile();
  const updateProfile = useUpdateJobseekerProfile();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ProfileFormState>(() => toFormState(null, user?.name));

  useEffect(() => {
    if (!isLoading) setForm(toFormState(hasProfile ? profile : null, user?.name));
  }, [isLoading, hasProfile, profile, user?.name]);

  const set = (key: keyof ProfileFormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      showToast.error('First and last name are required');
      return;
    }

    const payload = compact({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      currentLocation: form.currentLocation.trim(),
      preferredLocation: form.preferredLocation.trim(),
      bio: form.bio.trim(),
      totalExperienceMonths: toNumber(form.totalExperienceMonths),
      currentSalary: toNumber(form.currentSalary),
      expectedSalary: toNumber(form.expectedSalary),
      noticePeriod: form.noticePeriod,
    }) as CreateJobseekerProfileRequest;

    try {
      if (hasProfile) {
        await updateProfile.mutateAsync(payload);
        showToast.success('Profile updated');
      } else {
        await createProfile.mutateAsync(payload);
        showToast.success('Profile created. Now add your experience, education and skills.');
      }
      setEditing(false);
      void refreshProfile();
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not save your profile'));
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const saving = createProfile.isPending || updateProfile.isPending;
  const showForm = !hasProfile || editing;
  const percentage = completion?.percentage ?? 0;

  // What's still missing, so the bar tells people what to do next.
  const missing: { label: string; to?: string; onClick?: () => void }[] = hasProfile
    ? [
        !profile!.bio && { label: 'Professional summary', onClick: () => setEditing(true) },
        !profile!.currentLocation && { label: 'Current location', onClick: () => setEditing(true) },
        !profile!.expectedSalary && { label: 'Expected salary', onClick: () => setEditing(true) },
        experiences.length === 0 && { label: 'Work experience', to: '/profile/jobseeker/experience' },
        educations.length === 0 && { label: 'Education', to: '/profile/jobseeker/education' },
        skills.length === 0 && { label: 'Skills', to: '/profile/jobseeker/skills' },
      ].filter(Boolean) as { label: string; to?: string; onClick?: () => void }[]
    : [];

  return (
    <div className="container mx-auto px-4 py-8 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">My Profile</h1>
        <p className="text-muted-foreground mt-1">
          {hasProfile
            ? 'Keep your profile up to date so employers can find you.'
            : 'Create your jobseeker profile to start applying for jobs.'}
        </p>
      </div>

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>{hasProfile ? 'Edit profile' : 'Create your profile'}</CardTitle>
            <CardDescription>Fields marked * are required.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" aria-label="Jobseeker profile form">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="firstName">First name *</Label>
                  <Input id="firstName" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName">Last name *</Label>
                  <Input id="lastName" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dateOfBirth">Date of birth</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={form.dateOfBirth}
                    onChange={(e) => set('dateOfBirth', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gender">Gender</Label>
                  <Select value={form.gender} onValueChange={(v) => set('gender', v)}>
                    <SelectTrigger id="gender">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="currentLocation">Current location</Label>
                  <Input id="currentLocation" value={form.currentLocation} onChange={(e) => set('currentLocation', e.target.value)} placeholder="e.g. Chennai" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="preferredLocation">Preferred location</Label>
                  <Input id="preferredLocation" value={form.preferredLocation} onChange={(e) => set('preferredLocation', e.target.value)} placeholder="e.g. Bengaluru or Remote" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="totalExperienceMonths">Total experience (months)</Label>
                  <Input id="totalExperienceMonths" type="number" min={0} value={form.totalExperienceMonths} onChange={(e) => set('totalExperienceMonths', e.target.value)} placeholder="0 for freshers" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="noticePeriod">Notice period</Label>
                  <Select value={form.noticePeriod} onValueChange={(v) => set('noticePeriod', v)}>
                    <SelectTrigger id="noticePeriod">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(NOTICE_PERIODS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="currentSalary">Current salary (₹ / year)</Label>
                  <Input id="currentSalary" type="number" min={1} value={form.currentSalary} onChange={(e) => set('currentSalary', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expectedSalary">Expected salary (₹ / year)</Label>
                  <Input id="expectedSalary" type="number" min={1} value={form.expectedSalary} onChange={(e) => set('expectedSalary', e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bio">Professional summary</Label>
                <Textarea id="bio" rows={4} maxLength={1000} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="A few lines about your experience and what you're looking for" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving…' : hasProfile ? 'Save changes' : 'Create profile'}
                </Button>
                {hasProfile && (
                  <Button type="button" variant="outline" onClick={() => { setEditing(false); setForm(toFormState(profile)); }}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle>{profile!.firstName} {profile!.lastName}</CardTitle>
              <CardDescription className="mt-1">{profile!.bio || 'No professional summary yet.'}</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit profile
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <Detail label="Current location" value={profile!.currentLocation} />
            <Detail label="Preferred location" value={profile!.preferredLocation} />
            <Detail
              label="Total experience"
              value={formatExperienceMonths(profile!.totalExperienceMonths)}
            />
            <Detail label="Notice period" value={profile!.noticePeriod ? NOTICE_PERIODS[profile!.noticePeriod] : undefined} />
            <Detail label="Date of birth" value={profile!.dateOfBirth ? new Date(profile!.dateOfBirth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : undefined} />
            <Detail label="Gender" value={profile!.gender ? profile!.gender.charAt(0) + profile!.gender.slice(1).toLowerCase() : undefined} />
            <Detail label="Current salary" value={profile!.currentSalary ? `₹${profile!.currentSalary.toLocaleString('en-IN')}` : undefined} />
            <Detail label="Expected salary" value={profile!.expectedSalary ? `₹${profile!.expectedSalary.toLocaleString('en-IN')}` : undefined} />
          </CardContent>
        </Card>
      )}

      {hasProfile && (
        <>
          <Card>
            <CardContent className="pt-6 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Profile completion</span>
                <span className="font-semibold">{percentage}%</span>
              </div>
              <Progress value={percentage} />
              {missing.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 text-sm">
                  <span className="text-muted-foreground">Add:</span>
                  {missing.map((item) =>
                    item.to ? (
                      <Link key={item.label} to={item.to} className="rounded-full border px-2.5 py-0.5 hover:border-primary/60">
                        {item.label}
                      </Link>
                    ) : (
                      <button key={item.label} onClick={item.onClick} className="rounded-full border px-2.5 py-0.5 hover:border-primary/60">
                        {item.label}
                      </button>
                    )
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SectionLink to="/profile/jobseeker/experience" icon={<Briefcase className="h-5 w-5" />} title="Work experience" count={experiences.length} noun={["role", "roles"]} />
            <SectionLink to="/profile/jobseeker/education" icon={<GraduationCap className="h-5 w-5" />} title="Education" count={educations.length} noun={["entry", "entries"]} />
            <SectionLink to="/profile/jobseeker/skills" icon={<Award className="h-5 w-5" />} title="Skills" count={skills.length} noun={["skill", "skills"]} />
          </div>
          <DirectorySettingsCard />
        </>
      )}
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

function SectionLink({ to, icon, title, count, noun }: { to: string; icon: React.ReactNode; title: string; count: number; noun: [string, string] }) {
  return (
    <Link to={to} className="block">
      <Card className="h-full transition-colors hover:border-primary/50">
        <CardContent className="pt-6 flex items-center gap-3">
          <div className="text-primary">{icon}</div>
          <div className="flex-1">
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">
              {count === 0 ? 'None added yet' : `${count} ${count === 1 ? noun[0] : noun[1]}`}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </CardContent>
      </Card>
    </Link>
  );
}
