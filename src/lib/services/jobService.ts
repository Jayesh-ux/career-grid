import { jobApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';
import type { MatchResult } from '@/lib/matching';

export type { PaginatedResponse };

// ============================================
// TYPES & INTERFACES
// ============================================

export interface JobSkillRequirement {
  skillId: number;
  skillName?: string;
  importance: 'REQUIRED' | 'PREFERRED' | 'NICE_TO_HAVE';
  minExperienceYears?: number;
}

export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACT'
  | 'INTERNSHIP'
  | 'FREELANCE';

export type ExperienceLevel = 'ENTRY' | 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';

/**
 * Only jobTitle, jobDescription, employmentType and jobLocation are required by the
 * backend. The enum-style values match what the server stores and what the search
 * filters compare against — this used to send display strings like 'Full-time'.
 */
export interface CreateJobRequest {
  jobTitle: string;
  jobDescription: string;
  jobRequirements?: string;
  employmentType: EmploymentType;
  experienceLevel?: ExperienceLevel;
  minExperienceYears?: number;
  maxExperienceYears?: number;
  minSalary?: number;
  maxSalary?: number;
  jobLocation: string;
  isRemote?: boolean;
  industry?: string;
  department?: string;
  numberOfOpenings?: number;
  applicationDeadline?: string;
  skills?: JobSkillRequirement[];
}

export interface JobResponse {
  jobId: number;
  jobTitle: string;
  employerId: number;
  /** Null for independent recruiters. */
  companyId?: number | null;
  companyName: string;
  /** True when the posting recruiter was accepted into their company by its admin. */
  employerVerified?: boolean | null;
  jobDescription: string;
  jobRequirements: string;
  employmentType: string;
  experienceLevel: string;
  minExperienceYears: number;
  maxExperienceYears: number;
  minSalary: number;
  maxSalary: number;
  jobLocation: string;
  isRemote: boolean;
  industry: string;
  department: string;
  jobStatus: 'ACTIVE' | 'CLOSED' | 'PAUSED' | 'DELETED';
  numberOfOpenings: number;
  applicationsCount: number;
  viewsCount: number;
  applicationDeadline: string;
  postedAt: string;
  skills?: JobSkillRequirement[];
}

/** Mirrors the backend JobSearchRequest DTO exactly. */
export interface JobSearchRequest {
  jobTitle?: string;
  location?: string;
  industry?: string;
  employmentType?: string;
  experienceLevel?: string;
  minSalary?: number;
  maxSalary?: number;
  isRemote?: boolean;
  skillId?: number;
  companyId?: number;
  postedWithinDays?: number;
  page?: number;
  size?: number;
  /** postedAt | salary | title | deadline */
  sortBy?: string;
  /** ASC | DESC */
  sortDirection?: 'ASC' | 'DESC';
}



export interface JobStatisticsResponse {
  activeJobs: number;
  draftJobs: number;
  closedJobs: number;
  pausedJobs: number;
  totalJobs: number;
  totalViewsLast30Days: number;
  totalApplicationsLast30Days: number;
  avgApplicationsPerJob: number;
}

// ============================================
// JOB MANAGEMENT
// ============================================

export const createJob = async (data: CreateJobRequest): Promise<JobResponse> => {
  const response = await jobApi.post<JobResponse>('/api/v1/jobs', data);
  return response.data;
};

export const getJobById = async (jobId: number): Promise<JobResponse> => {
  const response = await jobApi.get<JobResponse>(`/api/v1/jobs/${jobId}`);
  return response.data;
};

export const getMyJobs = async (page = 0, size = 10): Promise<PaginatedResponse<JobResponse>> => {
  const response = await jobApi.get<PaginatedResponse<JobResponse>>(
    `/api/v1/jobs/my-jobs?page=${page}&size=${size}`
  );
  return response.data;
};

export const updateJob = async (
  jobId: number,
  data: Partial<CreateJobRequest>
): Promise<JobResponse> => {
  const response = await jobApi.put<JobResponse>(`/api/v1/jobs/${jobId}`, data);
  return response.data;
};

export const deleteJob = async (jobId: number): Promise<void> => {
  await jobApi.delete(`/api/v1/jobs/${jobId}`);
};

export type JobStatus = 'ACTIVE' | 'PAUSED' | 'CLOSED' | 'DRAFT';

/** The backend models status as one endpoint with a query param, not three verbs. */
export const updateJobStatus = async (
  jobId: number,
  status: JobStatus
): Promise<JobResponse> => {
  const response = await jobApi.patch<JobResponse>(
    `/api/v1/jobs/${jobId}/status?status=${status}`
  );
  return response.data;
};

export const closeJob = (jobId: number) => updateJobStatus(jobId, 'CLOSED');
export const pauseJob = (jobId: number) => updateJobStatus(jobId, 'PAUSED');
export const reopenJob = (jobId: number) => updateJobStatus(jobId, 'ACTIVE');

export const searchJobs = async (
  searchParams: JobSearchRequest
): Promise<PaginatedResponse<JobResponse>> => {
  const response = await jobApi.post<PaginatedResponse<JobResponse>>(
    '/api/v1/jobs/search',
    searchParams
  );
  return response.data;
};

/** Public paged listing — works without a token, used by the home page and /find-jobs. */
export const browseJobs = async (
  params: Partial<JobSearchRequest> & { page?: number; size?: number } = {}
): Promise<PaginatedResponse<JobResponse>> => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, String(value));
    }
  });

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await jobApi.get<PaginatedResponse<JobResponse>>(`/api/v1/jobs${suffix}`);
  return response.data;
};

export const getJobStatistics = async (): Promise<JobStatisticsResponse> => {
  const response = await jobApi.get<JobStatisticsResponse>('/api/v1/jobs/statistics');
  return response.data;
};

// ============================================
// JOB APPLICATIONS
// ============================================

export type ApplicationStatus =
  | 'APPLIED'
  | 'SHORTLISTED'
  | 'INTERVIEW_SCHEDULED'
  | 'REJECTED'
  | 'HIRED'
  | 'WITHDRAWN';

/** Mirrors the backend ApplicationResponse DTO. */
export interface ApplicationResponse {
  applicationId: number;
  jobId: number;
  jobTitle: string;
  companyName: string;
  profileId: number;
  candidateName: string;
  candidateEmail?: string;
  coverLetter: string;
  resumePath?: string;
  applicationStatus: ApplicationStatus;
  appliedAt: string;
  statusUpdatedAt?: string;
  employerNotes?: string;
  ratingByEmployer?: number;
  trackingHistory?: ApplicationTrackingResponse[];
}

/** The lighter shape returned by the paged application list endpoints. */
export interface ApplicationSummaryResponse {
  applicationId: number;
  jobId: number;
  jobTitle: string;
  companyName: string;
  jobLocation: string;
  profileId: number;
  candidateName: string;
  applicationStatus: ApplicationStatus;
  appliedAt: string;
  ratingByEmployer?: number;
  /** Employer views only: 0–100 over the known parts, null when nothing could be compared. */
  matchScore?: number | null;
  match?: MatchResult | null;
}

/** Mirrors the backend SavedJobResponse DTO. */
export interface SavedJobResponse {
  savedJobId: number;
  jobId: number;
  jobTitle: string;
  companyName: string;
  jobLocation: string;
  isRemote: boolean;
  employmentType: string;
  experienceLevel: string;
  minSalary: number;
  maxSalary: number;
  applicationDeadline: string;
  jobStatus: string;
  postedAt: string;
  savedAt: string;
  applicationsCount: number;
  hasApplied: boolean;
}

export interface ApplicationTrackingResponse {
  trackingId: number;
  oldStatus: string | null;
  newStatus: string;
  changedAt: string;
  changedBy: number | null;
  notes: string | null;
}

export interface ApplicationStatisticsResponse {
  totalApplications: number;
  appliedCount: number;
  shortlistedCount: number;
  interviewScheduledCount: number;
  rejectedCount: number;
  hiredCount: number;
  withdrawnCount: number;
  statusBreakdown: Record<string, number>;
}

export const applyToJob = async (jobId: number, coverLetter: string): Promise<ApplicationResponse> => {
  const response = await jobApi.post<ApplicationResponse>(`/api/v1/jobs/${jobId}/apply`, {
    coverLetter,
  });
  return response.data;
};

/** The endpoint returns a bare boolean, not an object. */
export const hasAppliedToJob = async (jobId: number): Promise<boolean> => {
  const response = await jobApi.get<boolean>(`/api/v1/jobs/${jobId}/has-applied`);
  return response.data;
};

export const getMyApplications = async (
  page = 0,
  size = 10,
  status?: string
): Promise<PaginatedResponse<ApplicationSummaryResponse>> => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) params.append('status', status);
  const response = await jobApi.get<PaginatedResponse<ApplicationSummaryResponse>>(
    `/api/v1/applications/my-applications?${params.toString()}`
  );
  return response.data;
};

export const getJobApplications = async (
  jobId: number,
  page = 0,
  size = 10,
  status?: string,
  /** 'match' ranks by match score (best first); default newest first. */
  sort?: 'match' | 'newest',
  /** Applicant filters (see lib/applicantFilters.ts filtersToApi). */
  filters: Record<string, string> = {}
): Promise<PaginatedResponse<ApplicationSummaryResponse>> => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) params.append('status', status);
  if (sort === 'match') params.append('sort', 'match');
  for (const [key, value] of Object.entries(filters)) params.append(key, value);
  const response = await jobApi.get<PaginatedResponse<ApplicationSummaryResponse>>(
    `/api/v1/jobs/${jobId}/applications?${params.toString()}`
  );
  return response.data;
};

export const getAllEmployerApplications = async (
  page = 0,
  size = 10,
  status?: string
): Promise<PaginatedResponse<ApplicationSummaryResponse>> => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) params.append('status', status);
  const response = await jobApi.get<PaginatedResponse<ApplicationSummaryResponse>>(
    `/api/v1/applications/employer/all?${params.toString()}`
  );
  return response.data;
};

export const getApplicationDetails = async (applicationId: number): Promise<ApplicationResponse> => {
  const response = await jobApi.get<ApplicationResponse>(`/api/v1/applications/${applicationId}`);
  return response.data;
};

export const updateApplicationStatus = async (
  applicationId: number,
  status: string,
  notes?: string
): Promise<ApplicationResponse> => {
  const response = await jobApi.patch<ApplicationResponse>(
    `/api/v1/applications/${applicationId}/status`,
    { status, notes }
  );
  return response.data;
};

export const withdrawApplication = async (applicationId: number): Promise<void> => {
  await jobApi.delete(`/api/v1/applications/${applicationId}`);
};

export const rateCandidate = async (
  applicationId: number,
  rating: number,
  notes?: string
): Promise<ApplicationResponse> => {
  const response = await jobApi.post<ApplicationResponse>(
    `/api/v1/applications/${applicationId}/rate`,
    { rating, notes }
  );
  return response.data;
};

export const getJobseekerApplicationStats = async (): Promise<ApplicationStatisticsResponse> => {
  const response = await jobApi.get<ApplicationStatisticsResponse>(
    '/api/v1/applications/statistics/jobseeker'
  );
  return response.data;
};

export const getEmployerApplicationStats = async (): Promise<ApplicationStatisticsResponse> => {
  const response = await jobApi.get<ApplicationStatisticsResponse>(
    '/api/v1/applications/statistics/employer'
  );
  return response.data;
};

// ============================================
// INTERVIEWS
// ============================================

/** Mirrors the backend InterviewResponse DTO. */
export interface InterviewResponse {
  interviewId: number;
  applicationId: number;
  jobId: number;
  jobTitle: string;
  profileId: number;
  candidateName: string;
  interviewType: string;
  scheduledDatetime: string;
  locationOrLink: string;
  interviewerDetails: string;
  instructions: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
  feedback?: string;
  rating?: number;
  createdAt: string;
}

export const scheduleInterview = async (
  applicationId: number,
  data: {
    interviewType: string;
    scheduledDatetime: string;
    locationOrLink: string;
    interviewerDetails: string;
    instructions?: string;
  }
): Promise<InterviewResponse> => {
  const response = await jobApi.post<InterviewResponse>(
    `/api/v1/applications/${applicationId}/interviews`,
    data
  );
  return response.data;
};

export const getApplicationInterviews = async (applicationId: number): Promise<InterviewResponse[]> => {
  const response = await jobApi.get<InterviewResponse[]>(
    `/api/v1/applications/${applicationId}/interviews`
  );
  return response.data;
};

export const getInterviewDetails = async (interviewId: number): Promise<InterviewResponse> => {
  const response = await jobApi.get<InterviewResponse>(`/api/v1/interviews/${interviewId}`);
  return response.data;
};

export const getEmployerInterviews = async (
  page = 0,
  size = 10,
  status?: string
): Promise<PaginatedResponse<InterviewResponse>> => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) params.append('status', status);
  const response = await jobApi.get<PaginatedResponse<InterviewResponse>>(
    `/api/v1/interviews/employer/my-interviews?${params.toString()}`
  );
  return response.data;
};

export const getCandidateInterviews = async (
  page = 0,
  size = 10
): Promise<PaginatedResponse<InterviewResponse>> => {
  const response = await jobApi.get<PaginatedResponse<InterviewResponse>>(
    `/api/v1/interviews/candidate/my-interviews?page=${page}&size=${size}`
  );
  return response.data;
};

export const getUpcomingInterviews = async (): Promise<InterviewResponse[]> => {
  const response = await jobApi.get<InterviewResponse[]>('/api/v1/interviews/employer/upcoming');
  return response.data;
};

export const updateInterview = async (
  interviewId: number,
  data: Partial<{
    scheduledDatetime: string;
    locationOrLink: string;
    interviewerDetails: string;
    instructions: string;
  }>
): Promise<InterviewResponse> => {
  const response = await jobApi.put<InterviewResponse>(`/api/v1/interviews/${interviewId}`, data);
  return response.data;
};

export const cancelInterview = async (interviewId: number, reason?: string): Promise<void> => {
  // The backend cancels an interview by deleting it; there is no /cancel route.
  await jobApi.delete(`/api/v1/interviews/${interviewId}`, { data: { reason } });
};

export const rescheduleInterview = async (
  interviewId: number,
  newDatetime: string,
  reason?: string
): Promise<InterviewResponse> => {
  // Rescheduling is an ordinary update of the scheduled time.
  const response = await jobApi.put<InterviewResponse>(`/api/v1/interviews/${interviewId}`, {
    scheduledDatetime: newDatetime,
    status: 'RESCHEDULED',
    instructions: reason,
  });
  return response.data;
};

export const submitInterviewFeedback = async (
  interviewId: number,
  feedback: string,
  rating: number
): Promise<InterviewResponse> => {
  const response = await jobApi.post<InterviewResponse>(
    `/api/v1/interviews/${interviewId}/feedback`,
    { feedback, rating }
  );
  return response.data;
};

// ============================================
// SAVED JOBS
// ============================================

export const saveJob = async (jobId: number): Promise<void> => {
  await jobApi.post(`/api/v1/saved-jobs/${jobId}`);
};

export const unsaveJob = async (jobId: number): Promise<void> => {
  await jobApi.delete(`/api/v1/saved-jobs/${jobId}`);
};

export const getSavedJobs = async (
  page = 0,
  size = 10
): Promise<PaginatedResponse<SavedJobResponse>> => {
  const response = await jobApi.get<PaginatedResponse<SavedJobResponse>>(
    `/api/v1/saved-jobs?page=${page}&size=${size}`
  );
  return response.data;
};

export const isJobSaved = async (jobId: number): Promise<{ isSaved: boolean }> => {
  const response = await jobApi.get<{ isSaved: boolean }>(`/api/v1/saved-jobs/${jobId}/is-saved`);
  return response.data;
};

export const getSavedJobsCount = async (): Promise<{ count: number }> => {
  const response = await jobApi.get<{ count: number }>('/api/v1/saved-jobs/count');
  return response.data;
};

export const clearAllSavedJobs = async (): Promise<void> => {
  await jobApi.delete('/api/v1/saved-jobs/clear-all');
};

// Job alerts, messaging and notifications live in alertService.ts,
// messagingService.ts and notificationService.ts.
