import { jobApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';

/**
 * Job alerts (job-service /api/v1/job-alerts). Jobseekers only: the server needs a
 * jobseeker profile. A daily matcher notifies the owner when new jobs match.
 *
 * Matching rules (server side): any keyword in the title, description or requirements;
 * location and industry are "contains"; experience level is exact; the salary range
 * must overlap the job's.
 */

export type AlertFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface JobAlert {
  alertId: number;
  alertName: string;
  keywords: string | null;
  location: string | null;
  industry: string | null;
  minSalary: number | null;
  maxSalary: number | null;
  experienceLevel: string | null;
  frequency: AlertFrequency;
  isActive: boolean;
  createdAt: string;
  lastSentAt: string | null;
  /** Active jobs matching right now. */
  matchCount: number;
}

export interface JobAlertInput {
  alertName: string;
  keywords?: string;
  location?: string;
  industry?: string;
  minSalary?: number;
  maxSalary?: number;
  experienceLevel?: string;
  frequency: AlertFrequency;
}

export interface AlertMatchJob {
  jobId: number;
  jobTitle: string;
  companyName: string | null;
  jobLocation: string | null;
  isRemote: boolean | null;
  employmentType: string | null;
  experienceLevel: string | null;
  minSalary: number | null;
  maxSalary: number | null;
  postedAt: string | null;
}

export interface AlertMatches {
  alertId: number;
  alertName: string;
  matchCount: number;
  matchingJobs: AlertMatchJob[];
}

export const getMyAlerts = async (page = 0, size = 50) =>
  (await jobApi.get<PaginatedResponse<JobAlert>>('/api/v1/job-alerts', { params: { page, size } })).data;

export const createAlert = async (data: JobAlertInput): Promise<JobAlert> =>
  (await jobApi.post<JobAlert>('/api/v1/job-alerts', data)).data;

/**
 * Omitted fields are left as they are. To clear a criterion, send "" for text fields
 * and 0 for a salary bound.
 */
export const updateAlert = async (alertId: number, data: Partial<JobAlertInput> & { isActive?: boolean }) =>
  (await jobApi.put<JobAlert>(`/api/v1/job-alerts/${alertId}`, data)).data;

export const toggleAlert = async (alertId: number): Promise<JobAlert> =>
  (await jobApi.patch<JobAlert>(`/api/v1/job-alerts/${alertId}/toggle`)).data;

export const deleteAlert = async (alertId: number): Promise<void> => {
  await jobApi.delete(`/api/v1/job-alerts/${alertId}`);
};

export const getAlertMatches = async (alertId: number, page = 0, size = 10): Promise<AlertMatches> =>
  (await jobApi.get<AlertMatches>(`/api/v1/job-alerts/${alertId}/matches`, { params: { page, size } })).data;
