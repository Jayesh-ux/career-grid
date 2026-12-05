import { jobApi, profileApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';
import type { MatchResult } from '@/lib/matching';

/**
 * Candidate directory: jobseekers opt in; employers on paid plans search anonymous cards and
 * unlock contact details (counted against the plan's contact-view limit).
 */

// ---- jobseeker settings (profile-service)

export interface DirectorySettings {
  optedIn: boolean;
  consentAt: string | null;
  consentVersion: string | null;
  showExpectedSalary: boolean;
  hiddenCompanies: { companyId: number; companyName: string }[];
  consentText: string;
  currentConsentVersion: string;
}

export const getDirectorySettings = async () =>
  (await profileApi.get<DirectorySettings>('/api/v1/profiles/jobseeker/me/directory')).data;

export const updateDirectorySettings = async (data: {
  optedIn?: boolean;
  showExpectedSalary?: boolean;
  hiddenCompanyIds?: number[];
  consentVersion?: string;
}) => (await profileApi.put<DirectorySettings>('/api/v1/profiles/jobseeker/me/directory', data)).data;

export interface DirectoryViewedBy {
  companyId: number;
  companyName: string;
  unlockedAt: string;
}

export const getMyDirectoryViews = async () =>
  (await jobApi.get<DirectoryViewedBy[]>('/api/v1/directory/me/views')).data;

// ---- employer side (job-service)

export interface DirectoryCard {
  profileId: number;
  headline: string | null;
  recentTitles: string[];
  totalExperienceMonths: number | null;
  currentLocation: string | null;
  preferredLocation: string | null;
  noticePeriod: string | null;
  /** null when the candidate hides it. */
  expectedSalary: number | null;
  highestEducation: string | null;
  skills: string[];
  updatedAt: string | null;
  match: MatchResult | null;
  /** Your company already unlocked this person this plan period. */
  unlocked: boolean;
}

export interface DirectoryUsage {
  planName: string;
  used: number;
  /** null: unlimited. */
  limit: number | null;
  remaining: number | null;
  periodEnds: string | null;
}

export interface DirectoryFilters {
  jobId?: number;
  q?: string;
  location?: string;
  minYears?: number;
  maxYears?: number;
  maxNotice?: string;
}

export const searchDirectory = async (filters: DirectoryFilters, page = 0, size = 20) =>
  (await jobApi.get<PaginatedResponse<DirectoryCard>>('/api/v1/directory/search', { params: { ...filters, page, size } })).data;

export const getDirectoryUsage = async () => (await jobApi.get<DirectoryUsage>('/api/v1/directory/usage')).data;

export interface UnlockedCandidate {
  profileId: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  profile: {
    firstName?: string;
    lastName?: string;
    currentLocation?: string;
    preferredLocation?: string;
    bio?: string;
    totalExperienceMonths?: number;
    noticePeriod?: string;
    expectedSalary?: number | null;
  };
  skills: { skill?: { skillName?: string }; skillName?: string; proficiencyLevel?: string; yearsOfExperience?: number }[];
  experience: { experienceId: number; jobTitle?: string; companyName?: string; startDate?: string; endDate?: string; isCurrent?: boolean }[];
  education: { educationId: number; degree?: string; fieldOfStudy?: string; institutionName?: string; endDate?: string }[];
  alreadyUnlocked: boolean;
  usage: DirectoryUsage;
}

export const unlockCandidate = async (profileId: number) =>
  (await jobApi.post<UnlockedCandidate>(`/api/v1/directory/${profileId}/unlock`)).data;
