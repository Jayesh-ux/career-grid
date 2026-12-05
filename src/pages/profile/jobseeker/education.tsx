/**
 * Education Management Page
 * Add, edit, delete education records
 */

import React, { useRef, useState } from 'react';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import {
  useMyEducation,
  useAddEducation,
  useUpdateEducation,
  useDeleteEducation,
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
import { type AddEducationRequest, type UpdateEducationRequest } from '@/api/types/openapi';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatMonthYear, formatScore } from '@/lib/labels';
import { compact, toNumber } from '@/lib/formUtils';

interface FormState {
  degree: string;
  fieldOfStudy: string;
  institutionName: string;
  university: string;
  startDate: string;
  endDate: string;
  score: string;
  description: string;
  isCurrent: boolean;
}

const EMPTY: FormState = {
  degree: '',
  fieldOfStudy: '',
  institutionName: '',
  university: '',
  startDate: '',
  endDate: '',
  score: '',
  description: '',
  isCurrent: false,
};

const today = () => new Date().toISOString().slice(0, 10);

export function EducationPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: profile, isLoading: profileLoading } = useMyJobseekerProfile();
  const { data: educations = [], isLoading: educationsLoading } = useMyEducation();
  const addEducation = useAddEducation();
  const updateEducation = useUpdateEducation();
  const deleteEducation = useDeleteEducation();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const formRef = useRef<HTMLDivElement>(null);

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (profileLoading || educationsLoading) {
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
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const resetForm = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const handleSubmit = async () => {
    const missing = [
      !form.degree.trim() && 'degree',
      !form.institutionName.trim() && 'institution',
      !form.startDate && 'start date',
      !form.isCurrent && !form.endDate && 'end date (or tick "Currently studying")',
    ].filter(Boolean);
    if (missing.length) {
      showToast.error(`Please add the ${missing.join(', ')}.`);
      return;
    }
    if (!form.isCurrent && form.endDate < form.startDate) {
      showToast.error('The end date must be after the start date.');
      return;
    }
    const score = toNumber(form.score);
    if (score != null && (score < 0 || score > 100)) {
      showToast.error('Enter a CGPA (up to 10) or a percentage (up to 100).');
      return;
    }

    const payload = compact({
      degree: form.degree.trim(),
      fieldOfStudy: form.fieldOfStudy.trim(),
      institutionName: form.institutionName.trim(),
      university: form.university.trim(),
      startDate: form.startDate,
      endDate: form.isCurrent ? undefined : form.endDate,
      percentageOrCgpa: score,
      description: form.description.trim(),
      isCurrent: form.isCurrent,
    }) as AddEducationRequest;

    try {
      if (editingId) {
        await updateEducation.mutateAsync({ educationId: editingId, data: payload as UpdateEducationRequest });
        showToast.success('Education updated');
      } else {
        await addEducation.mutateAsync(payload);
        showToast.success('Education added');
      }
      resetForm();
      setShowForm(false);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not save this education'));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteEducation.mutateAsync(deleteId);
      showToast.success('Education deleted');
      setDeleteId(null);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not delete this education'));
    }
  };

  const handleEdit = (education: any) => {
    setForm({
      degree: education.degree ?? '',
      fieldOfStudy: education.fieldOfStudy ?? '',
      institutionName: education.institutionName ?? '',
      university: education.university ?? '',
      startDate: education.startDate ?? '',
      endDate: education.endDate ?? '',
      score: education.percentageOrCgpa != null ? String(education.percentageOrCgpa) : '',
      description: education.description ?? '',
      isCurrent: !!education.isCurrent,
    });
    setEditingId(education.educationId);
    openForm();
  };

  const saving = addEducation.isPending || updateEducation.isPending;

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="space-y-2">
        <Link to="/profile/jobseeker/me" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to profile
        </Link>
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Education</h1>
        <p className="text-muted-foreground">Manage your educational qualifications</p>
      </div>

      {!showForm && (
        <Button onClick={() => { resetForm(); openForm(); }} size="lg">
          <Plus className="mr-2 h-4 w-4" />
          Add Education
        </Button>
      )}

      {showForm && (
        <div ref={formRef}>
          <Card>
            <CardHeader>
              <CardTitle>{editingId ? 'Edit Education' : 'Add Education'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edu-degree">Degree *</Label>
                  <Input id="edu-degree" value={form.degree} onChange={(e) => set('degree', e.target.value)} placeholder="e.g., Bachelor of Science" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edu-field">Field of study</Label>
                  <Input id="edu-field" value={form.fieldOfStudy} onChange={(e) => set('fieldOfStudy', e.target.value)} placeholder="e.g., Computer Science" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edu-institution">Institution *</Label>
                  <Input id="edu-institution" value={form.institutionName} onChange={(e) => set('institutionName', e.target.value)} placeholder="e.g., College Name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edu-university">University</Label>
                  <Input id="edu-university" value={form.university} onChange={(e) => set('university', e.target.value)} placeholder="e.g., University Name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edu-start">Start date *</Label>
                  <Input id="edu-start" type="date" max={today()} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
                </div>
                {!form.isCurrent && (
                  <div className="space-y-1.5">
                    <Label htmlFor="edu-end">End date *</Label>
                    <Input
                      id="edu-end"
                      type="date"
                      min={form.startDate || undefined}
                      max={today()}
                      value={form.endDate}
                      onChange={(e) => set('endDate', e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="edu-score">CGPA or percentage</Label>
                  <Input
                    id="edu-score"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    value={form.score}
                    onChange={(e) => set('score', e.target.value)}
                    placeholder="e.g., 8.5 or 85"
                  />
                  <p className="text-xs text-muted-foreground">Up to 10 is read as CGPA, above 10 as a percentage.</p>
                </div>
                <div className="flex items-center gap-2 md:pt-7">
                  <Checkbox
                    id="isCurrent"
                    checked={form.isCurrent}
                    onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isCurrent: !!checked, endDate: '' }))}
                  />
                  <Label htmlFor="isCurrent" className="cursor-pointer">Currently studying</Label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edu-description">Description</Label>
                <Textarea
                  id="edu-description"
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="Add any additional details about your education..."
                  rows={4}
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={saving}>
                  {saving ? 'Saving…' : `${editingId ? 'Update' : 'Add'} Education`}
                </Button>
                <Button variant="outline" onClick={() => { resetForm(); setShowForm(false); }}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {educations.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">No education added yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {educations.map((education: any) => (
            <Card key={education.educationId}>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">{education.degree}</h3>
                    <p className="text-muted-foreground">{education.institutionName}</p>
                    {education.university && <p className="text-sm text-muted-foreground">{education.university}</p>}
                    {education.fieldOfStudy && <p className="text-sm text-muted-foreground">Field: {education.fieldOfStudy}</p>}
                    <div className="mt-2 flex gap-2 flex-wrap">
                      {education.isCurrent && <Badge>Currently studying</Badge>}
                      {education.percentageOrCgpa != null && (
                        <Badge variant="secondary">{formatScore(education.percentageOrCgpa)}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {formatMonthYear(education.startDate) || 'Start date not set'} –{' '}
                      {education.isCurrent ? 'Present' : formatMonthYear(education.endDate) || 'End date not set'}
                    </p>
                    {education.description && <p className="text-sm mt-2 line-clamp-2">{education.description}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(education)} aria-label="Edit education">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteId(education.educationId)}
                      className="text-destructive"
                      aria-label="Delete education"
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

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && !deleteEducation.isPending && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this education entry?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteEducation.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteEducation.isPending}>
              {deleteEducation.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
