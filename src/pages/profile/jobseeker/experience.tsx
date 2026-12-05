/**
 * Work Experience Management Page
 * Add, edit, delete work experiences
 */

import React, { useRef, useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import {
  useMyWorkExperience,
  useAddWorkExperience,
  useUpdateWorkExperience,
  useDeleteWorkExperience,
} from '@/hooks/useProfile';
import { useMyJobseekerProfile } from '@/hooks/useProfile';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Trash2, Edit, Plus, ArrowLeft } from 'lucide-react';
import { type AddWorkExperienceRequest, type UpdateWorkExperienceRequest } from '@/lib/services/profileService';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { EMPLOYMENT_TYPE_LABELS, formatMonthYear, label } from '@/lib/labels';
import { compact, toNumber } from '@/lib/formUtils';

interface FormState {
  companyName: string;
  jobTitle: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  jobDescription: string;
  location: string;
  salary: string;
}

const EMPTY: FormState = {
  companyName: '',
  jobTitle: '',
  employmentType: 'FULL_TIME',
  startDate: '',
  endDate: '',
  isCurrent: false,
  jobDescription: '',
  location: '',
  salary: '',
};

const today = () => new Date().toISOString().slice(0, 10);

export function WorkExperiencePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: profile, isLoading: profileLoading } = useMyJobseekerProfile();
  const { data: experiences = [], isLoading: experiencesLoading } = useMyWorkExperience();
  const addExperience = useAddWorkExperience();
  const deleteExperienceMutation = useDeleteWorkExperience();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const formRef = useRef<HTMLDivElement>(null);

  const updateExperienceMutation = useUpdateWorkExperience(editingId || 0);

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (profileLoading || experiencesLoading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-6">
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6">
            <p>Please create a jobseeker profile first.</p>
            <Button className="mt-4" onClick={() => navigate('/profile/jobseeker/me')}>
              Go to Profile
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const openForm = () => {
    setShowForm(true);
    // The form sits above the list; bring it into view when editing a row lower down.
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const resetForm = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const handleSubmit = async () => {
    const missing = [
      !form.companyName.trim() && 'company name',
      !form.jobTitle.trim() && 'job title',
      !form.startDate && 'start date',
      !form.isCurrent && !form.endDate && 'end date (or tick "Currently working here")',
    ].filter(Boolean);
    if (missing.length) {
      showToast.error(`Please add the ${missing.join(', ')}.`);
      return;
    }
    if (!form.isCurrent && form.endDate < form.startDate) {
      showToast.error('The end date must be after the start date.');
      return;
    }

    const payload = compact({
      companyName: form.companyName.trim(),
      jobTitle: form.jobTitle.trim(),
      employmentType: form.employmentType,
      startDate: form.startDate,
      endDate: form.isCurrent ? undefined : form.endDate,
      isCurrent: form.isCurrent,
      jobDescription: form.jobDescription.trim(),
      location: form.location.trim(),
      salary: toNumber(form.salary),
    }) as AddWorkExperienceRequest;

    try {
      if (editingId) {
        await updateExperienceMutation.mutateAsync(payload as UpdateWorkExperienceRequest);
        showToast.success('Experience updated');
      } else {
        await addExperience.mutateAsync(payload);
        showToast.success('Experience added');
      }
      resetForm();
      setShowForm(false);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not save this experience'));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteExperienceMutation.mutateAsync(deleteId);
      showToast.success('Experience deleted');
      setDeleteId(null);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not delete this experience'));
    }
  };

  const handleEdit = (experience: any) => {
    setForm({
      companyName: experience.companyName ?? '',
      jobTitle: experience.jobTitle ?? '',
      employmentType: experience.employmentType || 'FULL_TIME',
      startDate: experience.startDate ?? '',
      endDate: experience.endDate ?? '',
      isCurrent: !!experience.isCurrent,
      jobDescription: experience.jobDescription ?? '',
      location: experience.location ?? '',
      salary: experience.salary != null ? String(experience.salary) : '',
    });
    setEditingId(experience.experienceId);
    openForm();
  };

  const saving = addExperience.isPending || updateExperienceMutation.isPending;

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="space-y-2">
        <Link to="/profile/jobseeker/me" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to profile
        </Link>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Work Experience</h1>
        <p className="text-muted-foreground">Manage your professional work history</p>
      </div>

      {!showForm && (
        <Button onClick={() => { resetForm(); openForm(); }} size="lg">
          <Plus className="mr-2 h-4 w-4" />
          Add Experience
        </Button>
      )}

      {showForm && (
        <div ref={formRef}>
          <Card>
            <CardHeader>
              <CardTitle>{editingId ? 'Edit Experience' : 'Add Work Experience'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="exp-company">Company name *</Label>
                  <Input id="exp-company" value={form.companyName} onChange={(e) => set('companyName', e.target.value)} placeholder="e.g., Tech Corp" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-title">Job title *</Label>
                  <Input id="exp-title" value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} placeholder="e.g., Software Engineer" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-type">Employment type</Label>
                  <Select value={form.employmentType} onValueChange={(value) => set('employmentType', value)}>
                    <SelectTrigger id="exp-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([value, text]) => (
                        <SelectItem key={value} value={value}>{text}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-location">Location</Label>
                  <Input id="exp-location" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g., Mumbai" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-start">Start date *</Label>
                  <Input id="exp-start" type="date" max={today()} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
                </div>
                {!form.isCurrent && (
                  <div className="space-y-1.5">
                    <Label htmlFor="exp-end">End date *</Label>
                    <Input
                      id="exp-end"
                      type="date"
                      min={form.startDate || undefined}
                      max={today()}
                      value={form.endDate}
                      onChange={(e) => set('endDate', e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="exp-salary">Annual salary (₹)</Label>
                  <Input id="exp-salary" type="number" min={0} value={form.salary} onChange={(e) => set('salary', e.target.value)} placeholder="Optional" />
                </div>
                <div className="flex items-center gap-2 md:pt-7">
                  <Checkbox
                    id="isCurrent"
                    checked={form.isCurrent}
                    onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isCurrent: !!checked, endDate: '' }))}
                  />
                  <Label htmlFor="isCurrent" className="cursor-pointer">Currently working here</Label>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-description">Job description</Label>
                <Textarea
                  id="exp-description"
                  value={form.jobDescription}
                  onChange={(e) => set('jobDescription', e.target.value)}
                  placeholder="Describe your responsibilities and achievements..."
                  rows={4}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={saving}>
                  {saving ? 'Saving…' : `${editingId ? 'Update' : 'Add'} Experience`}
                </Button>
                <Button variant="outline" onClick={() => { resetForm(); setShowForm(false); }}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {experiences.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">No work experience added yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {experiences.map((experience: any) => (
            <Card key={experience.experienceId}>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">{experience.jobTitle}</h3>
                    <p className="text-muted-foreground">{experience.companyName}</p>
                    {experience.location && <p className="text-sm text-muted-foreground">{experience.location}</p>}
                    <div className="mt-2 flex gap-2 flex-wrap">
                      {experience.employmentType && <Badge variant="secondary">{label(experience.employmentType)}</Badge>}
                      {experience.isCurrent && <Badge>Current</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {formatMonthYear(experience.startDate) || 'Start date not set'} –{' '}
                      {experience.isCurrent ? 'Present' : formatMonthYear(experience.endDate) || 'End date not set'}
                    </p>
                    {experience.salary != null && (
                      <p className="text-sm text-muted-foreground">
                        Salary: ₹{Number(experience.salary).toLocaleString('en-IN')}/year
                      </p>
                    )}
                    {experience.jobDescription && (
                      <p className="text-sm mt-2 line-clamp-2">{experience.jobDescription}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(experience)} aria-label="Edit experience">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteId(experience.experienceId)}
                      className="text-destructive"
                      aria-label="Delete experience"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && !deleteExperienceMutation.isPending && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this experience?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteExperienceMutation.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteExperienceMutation.isPending}>
              {deleteExperienceMutation.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
