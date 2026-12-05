/**
 * Company talent pool (profile-service /api/v1/talent) and a job's "Sourced" pipeline
 * (job-service). Everything is scoped server-side to the caller's own company.
 */

import type { MatchResult } from '@/lib/matching';
import { jobApi, profileApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';

export interface TalentResume {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface TalentCandidate {
  id: number;
  fullName: string;
  email?: string | null;
  mobile?: string | null;
  currentTitle?: string | null;
  location?: string | null;
  notes?: string | null;
  source: 'MANUAL' | 'BULK_IMPORT';
  createdAt: string;
  updatedAt: string;
  resumes: TalentResume[];
  /** The person linked this record to their own CareerGrid account. */
  joinedCareerGrid: boolean;
  joinedAt?: string | null;
  invitedAt?: string | null;
  invitesSent: number;
  canInvite: boolean;
  /** What the company's resumes for this person say (text read on CareerGrid's servers). */
  resumeInsight?: ResumeInsight;
}

/**
 * OK: text read. EMPTY: no text in the file (usually a scanned image). FAILED: unreadable.
 * PENDING: not read yet. NONE: no resume.
 */
export type ResumeTextStatus = 'OK' | 'EMPTY' | 'FAILED' | 'PENDING' | 'NONE';

export interface ResumeInsight {
  status: ResumeTextStatus;
  /** Catalogue skills named in the resume. A mention isn't proof of experience. */
  detectedSkills: { skillId: number; skillName: string }[];
  /** When a search matched the resume text: a short excerpt around the match. */
  match: string | null;
}

export interface CandidateFields {
  fullName: string;
  mobile: string;
  email?: string;
  currentTitle?: string;
  location?: string;
  notes?: string;
}

export interface ImportBatch {
  id: number;
  status: 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
  manifestName?: string;
  jobId?: number | null;
  total: number;
  added: number;
  updated: number;
  failed: number;
  warnings: number;
  message?: string | null;
  createdAt: string;
  finishedAt?: string | null;
}

export interface ImportRow {
  rowNumber: number;
  fullName?: string | null;
  outcome: 'ADDED' | 'UPDATED' | 'FAILED';
  message?: string | null;
  candidateId?: number | null;
}

export type SourcedStage = 'SOURCED' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'HIRED' | 'REJECTED';

export interface SourcedCandidate {
  id: number;
  jobId: number;
  jobTitle?: string;
  companyCandidateId: number;
  stage: SourcedStage;
  notes?: string | null;
  rating?: number | null;
  createdAt: string;
  updatedAt: string;
  candidate?: TalentCandidate | null;
  /** The sourced person joined CareerGrid and also applied to this job themselves. */
  alsoApplied: boolean;
  /** Scored on their own profile if they joined CareerGrid, otherwise on title only (`limited`). */
  match?: MatchResult | null;
}

// The axios clients default to JSON. For FormData the browser must set the multipart
// boundary itself, which axios does once the content type is multipart.
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 5 * 60 * 1000 };

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---- pool ----
export const searchTalent = async (q: string, page = 0, size = 25) =>
  (await profileApi.get<PaginatedResponse<TalentCandidate>>('/api/v1/talent/candidates', { params: { q: q || undefined, page, size } })).data;

export interface TalentSettings {
  companyName: string;
  companyAdmin: boolean;
  shareSourcedStatus: boolean;
  candidates: number;
}

export const getTalentSummary = async () =>
  (await profileApi.get<TalentSettings>('/api/v1/talent/summary')).data;

export const updateTalentSettings = async (shareSourcedStatus: boolean) =>
  (await profileApi.patch<TalentSettings>('/api/v1/talent/settings', { shareSourcedStatus })).data;

/** Send the invite email, or the one reminder. */
export const sendTalentInvite = async (id: number) =>
  (await profileApi.post<TalentCandidate>(`/api/v1/talent/candidates/${id}/invite`)).data;

export const getTalentCandidate = async (id: number) =>
  (await profileApi.get<TalentCandidate>(`/api/v1/talent/candidates/${id}`)).data;

export const addTalentCandidate = async (fields: CandidateFields, resume: File | null, consent: boolean) => {
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => v && form.append(k, v));
  form.append('consent', String(consent));
  if (resume) form.append('resume', resume);
  return (await profileApi.post<{ outcome: 'ADDED' | 'UPDATED'; candidate: TalentCandidate }>('/api/v1/talent/candidates', form, MULTIPART)).data;
};

export const updateTalentCandidate = async (id: number, changes: Partial<Omit<CandidateFields, 'mobile'>>) =>
  (await profileApi.patch<TalentCandidate>(`/api/v1/talent/candidates/${id}`, changes)).data;

export const removeTalentCandidate = async (id: number) => {
  await profileApi.delete(`/api/v1/talent/candidates/${id}`);
};

export const uploadTalentResume = async (id: number, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return (await profileApi.post<TalentCandidate>(`/api/v1/talent/candidates/${id}/resumes`, form, MULTIPART)).data;
};

export const downloadTalentResume = async (id: number, resume: TalentResume) => {
  const res = await profileApi.get<Blob>(`/api/v1/talent/candidates/${id}/resumes/${resume.id}`, { responseType: 'blob' });
  saveBlob(res.data, resume.fileName);
};

// ---- bulk import ----
export const startTalentImport = async (manifest: File, resumes: File | null, jobId: number | undefined, consent: boolean) => {
  const form = new FormData();
  form.append('manifest', manifest);
  if (resumes) form.append('resumes', resumes);
  if (jobId) form.append('jobId', String(jobId));
  form.append('consent', String(consent));
  return (await profileApi.post<ImportBatch>('/api/v1/talent/imports', form, MULTIPART)).data;
};

export const getTalentImport = async (id: number) =>
  (await profileApi.get<{ batch: ImportBatch; rows: ImportRow[] }>(`/api/v1/talent/imports/${id}`)).data;

export const getRecentTalentImports = async () =>
  (await profileApi.get<ImportBatch[]>('/api/v1/talent/imports')).data;

export const downloadImportTemplate = async () => {
  const res = await profileApi.get<Blob>('/api/v1/talent/imports/template.csv', { responseType: 'blob' });
  saveBlob(res.data, 'careergrid-candidates-template.csv');
};

export const downloadImportReport = async (id: number) => {
  const res = await profileApi.get<Blob>(`/api/v1/talent/imports/${id}/report.csv`, { responseType: 'blob' });
  saveBlob(res.data, `import-${id}-report.csv`);
};

// ---- opt-out (public, from the candidate's email) ----
export const getOptOutInfo = async (token: string) =>
  (await profileApi.get<{ companyName: string; optedOut: boolean }>(`/api/v1/talent/opt-out/${encodeURIComponent(token)}`)).data;

export const confirmOptOut = async (token: string) =>
  (await profileApi.post<{ companyName: string; optedOut: boolean }>(`/api/v1/talent/opt-out/${encodeURIComponent(token)}`)).data;

// ---- a job's Sourced pipeline (job-service) ----
export const getSourcedForJob = async (jobId: number) =>
  (await jobApi.get<SourcedCandidate[]>(`/api/v1/jobs/${jobId}/sourced`)).data;

/** "Suggested from your talent pool": best matches in the company pool who aren't on the job yet. */
export interface TalentSuggestion {
  candidate: TalentCandidate;
  match: MatchResult;
}

export const getSuggestionsForJob = async (jobId: number, limit = 10) =>
  (await jobApi.get<TalentSuggestion[]>(`/api/v1/jobs/${jobId}/suggestions`, { params: { limit } })).data;

export const addSourcedToJob = async (jobId: number, companyCandidateIds: number[]) =>
  (await jobApi.post<SourcedCandidate[]>(`/api/v1/jobs/${jobId}/sourced`, { companyCandidateIds })).data;

export const updateSourced = async (id: number, changes: { stage?: SourcedStage; notes?: string; rating?: number | null }) =>
  (await jobApi.patch<SourcedCandidate>(`/api/v1/sourced/${id}`, changes)).data;

export const removeSourced = async (id: number) => {
  await jobApi.delete(`/api/v1/sourced/${id}`);
};

/** Sourced candidates on the jobs the caller posted (for the All applicants page). */
export const getSourcedForMyJobs = async () =>
  (await jobApi.get<SourcedCandidate[]>('/api/v1/sourced/mine')).data;

export const getSourcedForCandidate = async (companyCandidateId: number) =>
  (await jobApi.get<SourcedCandidate[]>('/api/v1/sourced', { params: { companyCandidateId } })).data;

export const SOURCED_STAGES: { value: SourcedStage; label: string }[] = [
  { value: 'SOURCED', label: 'Sourced' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'INTERVIEW_SCHEDULED', label: 'Interviewing' },
  { value: 'HIRED', label: 'Hired' },
  { value: 'REJECTED', label: 'Not a fit' },
];

export const formatMobile = (m?: string | null) =>
  m && /^\+91\d{10}$/.test(m) ? `+91 ${m.slice(3, 8)} ${m.slice(8)}` : m ?? '';

export const formatBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

// ---- the candidate's side ----
export interface InviteInfo {
  companyName: string;
  fullName: string;
  email: string;
  linked: boolean;
  optedOut: boolean;
}

export interface MyTalentRecord {
  id: number;
  companyName: string;
  addedAt: string;
  fullName: string;
  email?: string | null;
  mobile?: string | null;
  currentTitle?: string | null;
  location?: string | null;
  resumeFiles: string[];
  statusShared: boolean;
  jobs: { jobId: number; jobTitle: string; status: 'Under review' | 'Interviewing' | 'Hired' | 'Not progressing'; updatedAt?: string | null }[];
}

export const getInviteInfo = async (token: string) =>
  (await profileApi.get<InviteInfo>(`/api/v1/talent/invites/${encodeURIComponent(token)}`)).data;

export const claimInvite = async (token: string) =>
  (await profileApi.post<{ linked: number; companies: string[] }>(`/api/v1/talent/invites/${encodeURIComponent(token)}/claim`)).data;

export const getMyTalentRecords = async () =>
  (await profileApi.get<MyTalentRecord[]>('/api/v1/talent/me')).data;

export const removeMyTalentRecord = async (id: number) => {
  await profileApi.delete(`/api/v1/talent/me/${id}`);
};
