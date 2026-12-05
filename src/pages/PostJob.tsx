import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  createJob,
  getJobById,
  updateJob,
  type CreateJobRequest,
  type EmploymentType,
  type JobSkillRequirement,
} from '@/lib/services/jobService';
import { useSkillsCatalog } from '@/hooks/useSkills';
import { Badge } from '@/components/ui/badge';
import { useMyCompanies, useMyEntitlement } from '@/hooks/useSubscription';
import { useMyEmployerProfile } from '@/hooks/useEmployerProfile';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';

/**
 * Employer job posting form.
 *
 * Job creation is gated by the company's subscription allowance, so the remaining
 * quota is shown up front and the server's 403 is surfaced inline rather than as a
 * toast that disappears.
 */
const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full time' },
  { value: 'PART_TIME', label: 'Part time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'FREELANCE', label: 'Freelance' },
];

const EXPERIENCE_LEVELS = ['ENTRY', 'JUNIOR', 'MID', 'SENIOR', 'LEAD'] as const;

/** Also serves /employer/jobs/:jobId/edit, pre-filled with that job. */
export default function PostJob() {
  const navigate = useNavigate();
  const editId = Number(useParams<{ jobId?: string }>().jobId) || undefined;
  const isEdit = !!editId;
  const queryClient = useQueryClient();
  const { data: entitlement, refetch: refetchEntitlement } = useMyEntitlement();
  const { data: employerProfile, isLoading: profileLoading, isError: noEmployerProfile } = useMyEmployerProfile();
  // Known before the form is filled in, instead of discovering it from a 403 on submit.
  // Editing an existing posting doesn't use a slot, so only new postings are gated.
  const overQuota = !isEdit && entitlement?.canPostJob === false;
  const { data: adminCompanies = [] } = useMyCompanies();
  // A recruiter in someone else's company gets a seat from its admin; everyone else upgrades.
  const isCompanyMember = !!entitlement?.companyId && !adminCompanies.some((c) => c.companyId === entitlement.companyId);

  const [form, setForm] = useState<CreateJobRequest>({
    jobTitle: '',
    jobDescription: '',
    jobRequirements: '',
    employmentType: 'FULL_TIME',
    experienceLevel: 'MID',
    jobLocation: '',
    isRemote: false,
    industry: '',
    department: '',
    numberOfOpenings: 1,
  });

  const { data: skillsCatalog = [] } = useSkillsCatalog();
  const [skills, setSkills] = useState<JobSkillRequirement[]>([]);
  const toggleSkill = (skillId: number) =>
    setSkills((prev) =>
      prev.some((s) => s.skillId === skillId)
        ? prev.filter((s) => s.skillId !== skillId)
        : [...prev, { skillId, importance: 'REQUIRED' }]
    );
  const setImportance = (skillId: number, importance: JobSkillRequirement['importance']) =>
    setSkills((prev) => prev.map((s) => (s.skillId === skillId ? { ...s, importance } : s)));

  const [submitting, setSubmitting] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const { data: existingJob, isLoading: jobLoading, isError: jobError } = useQuery({
    queryKey: ['job', editId],
    queryFn: () => getJobById(editId!),
    enabled: isEdit,
  });

  // Edit: load the job into the form once.
  useEffect(() => {
    if (!existingJob) return;
    setForm({
      jobTitle: existingJob.jobTitle ?? '',
      jobDescription: existingJob.jobDescription ?? '',
      jobRequirements: existingJob.jobRequirements ?? '',
      employmentType: (existingJob.employmentType as EmploymentType) || 'FULL_TIME',
      experienceLevel: (existingJob.experienceLevel?.toUpperCase() as CreateJobRequest['experienceLevel']) || 'MID',
      minExperienceYears: existingJob.minExperienceYears ?? undefined,
      maxExperienceYears: existingJob.maxExperienceYears ?? undefined,
      minSalary: existingJob.minSalary ?? undefined,
      maxSalary: existingJob.maxSalary ?? undefined,
      jobLocation: existingJob.jobLocation ?? '',
      isRemote: !!existingJob.isRemote,
      industry: existingJob.industry ?? '',
      department: existingJob.department ?? '',
      numberOfOpenings: existingJob.numberOfOpenings ?? 1,
      applicationDeadline: existingJob.applicationDeadline ?? undefined,
    });
    setSkills(
      (existingJob.skills ?? []).map((s) => ({
        skillId: s.skillId,
        importance: s.importance,
        minExperienceYears: s.minExperienceYears,
      }))
    );
  }, [existingJob]);

  // New posting: start from the employer's industry and location.
  useEffect(() => {
    if (isEdit || !employerProfile) return;
    setForm((prev) => ({
      ...prev,
      industry: prev.industry || employerProfile.industry || '',
      jobLocation: prev.jobLocation || employerProfile.headquartersLocation || '',
    }));
  }, [isEdit, employerProfile]);

  const set = <K extends keyof CreateJobRequest>(key: K, value: CreateJobRequest[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const remainingLabel =
    entitlement == null
      ? null
      : entitlement.jobPostingLimit == null
        ? 'Unlimited postings on your plan'
        : `${entitlement.jobsRemaining} of ${entitlement.jobPostingLimit} postings left on the ${entitlement.planName} plan`;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setQuotaError(null);

    if (!form.jobTitle || !form.jobDescription || !form.jobLocation) {
      showToast.error('Title, description and location are required.');
      return;
    }

    if (form.minSalary && form.maxSalary && form.minSalary > form.maxSalary) {
      showToast.error('Minimum salary cannot be greater than maximum salary.');
      return;
    }

    if (
      form.minExperienceYears != null &&
      form.maxExperienceYears != null &&
      form.minExperienceYears > form.maxExperienceYears
    ) {
      showToast.error('Minimum experience cannot be greater than maximum experience.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        department: form.department?.trim() || undefined,
        applicationDeadline: form.applicationDeadline || undefined,
        numberOfOpenings: Math.max(1, Number(form.numberOfOpenings) || 1),
      };
      if (isEdit) {
        // Send the full list so removed skills are removed; on create, omit it when empty.
        await updateJob(editId!, { ...payload, skills });
        showToast.success('Job updated.');
      } else {
        const job = await createJob({ ...payload, skills: skills.length ? skills : undefined });
        showToast.success('Job posted.', {
          action: { label: 'View', onClick: () => navigate(`/job/${job.jobId}`) },
        });
        void refetchEntitlement();
      }
      // My Jobs and the job page are cached; make them show the change straight away.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['job'] }),
        queryClient.invalidateQueries({ queryKey: ['my-entitlement'] }),
      ]);
      navigate('/employer/jobs');
    } catch (error) {
      const message = getApiErrorMessage(error, isEdit ? 'Could not update this job' : 'Could not post this job');
      const status = (error as { response?: { status?: number } })?.response?.status;

      // 403 here means the subscription allowance is used up — keep it on screen.
      if (status === 403) {
        setQuotaError(message);
      } else {
        showToast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1] mb-2">{isEdit ? 'Edit job' : 'Post a job'}</h1>
        {isEdit && jobError && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>Could not load this job. It may have been removed.</AlertDescription>
          </Alert>
        )}
        {!isEdit && remainingLabel && (
          <p className="text-sm text-muted-foreground mb-6">{remainingLabel}</p>
        )}

        {!profileLoading && (noEmployerProfile || !employerProfile) && (
          <Alert className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-3">
              <span>Set up your employer profile before posting a job.</span>
              <Button size="sm" onClick={() => navigate('/profile/employer/me')}>
                Set up profile
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {overQuota && !quotaError && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="flex flex-col gap-3">
              <span>
                You've used all {entitlement?.jobPostingLimit} active postings on the {entitlement?.planName} plan.
                Pause or close a job to free a slot
                {isCompanyMember
                  ? ', or ask your company administrator for a seat on a bigger plan.'
                  : ', or upgrade your plan.'}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate('/employer/jobs')}>
                  My jobs
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate('/pricing')}>
                  View plans
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {quotaError && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-3">
              <span>{quotaError}</span>
              <Button size="sm" variant="outline" onClick={() => navigate('/pricing')}>
                View plans
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Role details</CardTitle>
            <CardDescription>
              This posting is published under your company and counts towards its allowance.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="jobTitle">Job title *</Label>
                <Input
                  id="jobTitle"
                  value={form.jobTitle}
                  onChange={(e) => set('jobTitle', e.target.value)}
                  placeholder="Senior Backend Engineer"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="jobDescription">Description *</Label>
                <Textarea
                  id="jobDescription"
                  rows={6}
                  value={form.jobDescription}
                  onChange={(e) => set('jobDescription', e.target.value)}
                  placeholder="What will this person work on?"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="jobRequirements">Requirements</Label>
                <Textarea
                  id="jobRequirements"
                  rows={4}
                  value={form.jobRequirements ?? ''}
                  onChange={(e) => set('jobRequirements', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="jobLocation">Location *</Label>
                  <Input
                    id="jobLocation"
                    value={form.jobLocation}
                    onChange={(e) => set('jobLocation', e.target.value)}
                    placeholder="Pune, Maharashtra"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="employmentType">Employment type</Label>
                  <Select
                    value={form.employmentType}
                    onValueChange={(v) => set('employmentType', v as EmploymentType)}
                  >
                    <SelectTrigger id="employmentType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EMPLOYMENT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="experienceLevel">Experience level</Label>
                  <Select
                    value={form.experienceLevel}
                    onValueChange={(v) =>
                      set('experienceLevel', v as CreateJobRequest['experienceLevel'])
                    }
                  >
                    <SelectTrigger id="experienceLevel">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPERIENCE_LEVELS.map((level) => (
                        <SelectItem key={level} value={level}>
                          {level.charAt(0) + level.slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    value={form.industry ?? ''}
                    onChange={(e) => set('industry', e.target.value)}
                    placeholder="Technology"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={form.department ?? ''}
                    onChange={(e) => set('department', e.target.value)}
                    placeholder="Engineering"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="minExperienceYears">Min experience (years)</Label>
                  <Input
                    id="minExperienceYears"
                    type="number"
                    min={0}
                    value={form.minExperienceYears ?? ''}
                    onChange={(e) => set('minExperienceYears', e.target.value === '' ? undefined : Number(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxExperienceYears">Max experience (years)</Label>
                  <Input
                    id="maxExperienceYears"
                    type="number"
                    min={0}
                    value={form.maxExperienceYears ?? ''}
                    onChange={(e) => set('maxExperienceYears', e.target.value === '' ? undefined : Number(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="minSalary">Minimum salary (₹/yr)</Label>
                  <Input
                    id="minSalary"
                    type="number"
                    value={form.minSalary ?? ''}
                    onChange={(e) =>
                      set('minSalary', e.target.value ? Number(e.target.value) : undefined)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxSalary">Maximum salary (₹/yr)</Label>
                  <Input
                    id="maxSalary"
                    type="number"
                    value={form.maxSalary ?? ''}
                    onChange={(e) =>
                      set('maxSalary', e.target.value ? Number(e.target.value) : undefined)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="numberOfOpenings">Openings</Label>
                  <Input
                    id="numberOfOpenings"
                    type="number"
                    min={1}
                    value={form.numberOfOpenings ?? 1}
                    onChange={(e) => set('numberOfOpenings', Number(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="applicationDeadline">Apply by</Label>
                  <Input
                    id="applicationDeadline"
                    type="date"
                    min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                    value={form.applicationDeadline ?? ''}
                    onChange={(e) => set('applicationDeadline', e.target.value || undefined)}
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={!!form.isRemote}
                      onCheckedChange={(checked) => set('isRemote', checked === true)}
                    />
                    Remote friendly
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Skills</Label>
                <p className="text-xs text-muted-foreground">
                  Click to add a skill. Candidates searching by skill will find this job.
                </p>
                <div className="flex flex-wrap gap-2">
                  {skillsCatalog.map((skill: any) => {
                    const selected = skills.some((s) => s.skillId === skill.skillId);
                    return (
                      <Badge
                        key={skill.skillId}
                        role="button"
                        aria-pressed={selected}
                        variant={selected ? 'default' : 'outline'}
                        className="cursor-pointer select-none"
                        onClick={() => toggleSkill(skill.skillId)}
                      >
                        {skill.skillName}
                      </Badge>
                    );
                  })}
                </div>
                {skills.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {skills.map((selected) => {
                      const name = skillsCatalog.find((s: any) => s.skillId === selected.skillId)?.skillName;
                      return (
                        <div key={selected.skillId} className="flex items-center gap-3">
                          <span className="w-40 text-sm">{name}</span>
                          <Select
                            value={selected.importance}
                            onValueChange={(v) => setImportance(selected.skillId, v as JobSkillRequirement['importance'])}
                          >
                            <SelectTrigger className="w-44" aria-label={`${name} importance`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="REQUIRED">Required</SelectItem>
                              <SelectItem value="PREFERRED">Preferred</SelectItem>
                              <SelectItem value="NICE_TO_HAVE">Nice to have</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={
                    submitting ||
                    overQuota ||
                    noEmployerProfile ||
                    (!profileLoading && !employerProfile) ||
                    (isEdit && (jobLoading || jobError))
                  }
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isEdit ? 'Save changes' : 'Publish job'}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/employer/jobs')}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
