/**
 * Super admin console and company-insights API. Every /api/v1/admin/** route is
 * SUPER_ADMIN-only on the server (URL rule + @PreAuthorize in each service).
 */

import { jobApi, profileApi, userApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';
import type { CompanySubscription } from '@/lib/services/subscriptionService';
import type { JobResponse } from '@/lib/services/jobService';
import type { CompanyReviewResponse } from '@/api/types/openapi';

export interface DayPoint {
  date: string;
  count: number;
}

export interface AdminUser {
  userId: number;
  name: string;
  email: string;
  phone?: string;
  userType: 'JOBSEEKER' | 'EMPLOYER' | 'COMPANY_ADMIN' | 'SUPER_ADMIN';
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface UserStats {
  totalUsers: number;
  byType: Record<string, number>;
  active: number;
  suspended: number;
  verified: number;
  newLast7Days: number;
  newLast30Days: number;
  signupsByDay: DayPoint[];
}

export interface ProfileStats {
  companies: number;
  verifiedCompanies: number;
  employerProfiles: number;
  independentEmployers: number;
  jobseekerProfiles: number;
  pendingReviews: number;
  approvedReviews: number;
  companiesByDay: DayPoint[];
}

export interface JobStats {
  subscriptionsByStatus: Record<string, number>;
  activeSubscriptionsByPlan: Record<string, number>;
  activeSubscriptions: number;
  expiringWithin7Days: number;
  activeSeats: number;
  monthlyRecurringRevenue: number;
  totalRevenue: number;
  revenueByMonth: { month: string; revenue: number }[];
  jobsByStatus: Record<string, number>;
  totalJobs: number;
  jobsPostedByDay: DayPoint[];
  applicationsByStatus: Record<string, number>;
  totalApplications: number;
  applicationsByDay: DayPoint[];
  interviewsByStatus: Record<string, number>;
}

export interface AdminCompany {
  companyId: number;
  companyName: string;
  industry?: string;
  headquarters?: string;
  size?: string;
  /** null while an onboarded company's administrator hasn't accepted the invite yet. */
  adminUserId: number | null;
  pendingAdminEmail?: string | null;
  pendingAdminName?: string | null;
  adminInvitedAt?: string | null;
  isVerified: boolean;
  rating?: number;
  reviewCount?: number;
  createdAt: string;
  recruiters: number;
  acceptedRecruiters: number;
  pendingReviews: number;
}

export interface CurrentPlan {
  subscriptionId: number;
  planName: string;
  endDate: string;
  activeSeats: number;
}

export interface TeamUsageRecruiter {
  employerId: number;
  hasSeat: boolean;
  seatAssignedAt?: string;
  activeJobs?: number;
  pausedJobs?: number;
  closedJobs?: number;
  totalJobs?: number;
  lastPostedAt?: string;
  applications?: number;
  newApplications?: number;
  shortlisted?: number;
  interviewing?: number;
  hired?: number;
  rejected?: number;
  withdrawn?: number;
  interviews?: number;
}

export interface TeamUsage {
  companyId: number;
  plan: {
    subscriptionId: number;
    planName: string;
    jobPostingLimit: number | null;
    startDate: string;
    endDate: string;
    daysRemaining: number;
    activeSeats: number;
  } | null;
  totals: Record<string, number>;
  recruiters: TeamUsageRecruiter[];
  applicationsByDay: DayPoint[];
}

const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : '';
};

// ---- users (user-service) ----
export const getUserStats = async () => (await userApi.get<UserStats>('/api/v1/admin/users/stats')).data;
export const searchUsers = async (p: { userType?: string; active?: boolean; q?: string; page?: number; size?: number }) =>
  (await userApi.get<PaginatedResponse<AdminUser>>(`/api/v1/admin/users${qs(p)}`)).data;
export const getUsersByIds = async (ids: number[]) =>
  ids.length ? (await userApi.get<Record<string, AdminUser>>(`/api/v1/admin/users/by-ids${qs({ ids: ids.join(',') })}`)).data : {};
export const setUserActive = async (userId: number, active: boolean, reason?: string) =>
  (await userApi.patch<AdminUser>(`/api/v1/admin/users/${userId}/status`, { active, reason })).data;

// ---- companies & reviews (profile-service) ----
export const getProfileStats = async () => (await profileApi.get<ProfileStats>('/api/v1/admin/profile-stats')).data;
export const searchCompanies = async (p: { q?: string; verified?: boolean; page?: number; size?: number }) =>
  (await profileApi.get<PaginatedResponse<AdminCompany>>(`/api/v1/admin/companies${qs(p)}`)).data;
export const setCompanyVerified = async (companyId: number, verified: boolean) =>
  (await profileApi.patch<AdminCompany>(`/api/v1/admin/companies/${companyId}/verify${qs({ verified })}`)).data;
export const searchReviews = async (p: { status?: string; page?: number; size?: number }) =>
  (await profileApi.get<PaginatedResponse<{ review: CompanyReviewResponse & { moderationStatus?: string; moderationNote?: string }; companyName?: string }>>(
    `/api/v1/admin/reviews${qs(p)}`
  )).data;
export const moderateReview = async (reviewId: number, approve: boolean, note?: string) =>
  (await profileApi.patch(`/api/v1/admin/reviews/${reviewId}/moderate`, { approve, note })).data;

// ---- subscriptions, jobs, hiring (job-service) ----
export const getJobStats = async () => (await jobApi.get<JobStats>('/api/v1/admin/job-stats')).data;
export const searchSubscriptions = async (p: { status?: string; planId?: number; companyId?: number; expiringWithinDays?: number; page?: number; size?: number }) =>
  (await jobApi.get<PaginatedResponse<{ subscription: CompanySubscription; companyName?: string }>>(`/api/v1/admin/subscriptions${qs(p)}`)).data;
export const getCurrentPlans = async (companyIds: number[]) =>
  companyIds.length
    ? (await jobApi.get<Record<string, CurrentPlan>>(`/api/v1/admin/subscriptions/current${qs({ companyIds: companyIds.join(',') })}`)).data
    : {};
// ---- Company onboarding and plans (money is handled off the platform)

export interface OnboardCompanyRequest {
  companyName: string;
  website?: string;
  industry?: string;
  size?: string;
  headquarters?: string;
  description?: string;
  adminName: string;
  adminEmail: string;
  /** Omit to list the company on FREE. */
  planId?: number;
  startDate?: string;
  endDate?: string;
  amountPaid?: number;
  paymentNote?: string;
}

export interface OnboardResult {
  companyId: number;
  companyName: string;
  /** LINKED: existing account, done. INVITED: emailed a link to set up their account. */
  adminStatus: 'LINKED' | 'INVITED';
  adminEmail: string;
  inviteUrl: string | null;
  /** False when mail is in log mode (no SMTP yet) or sending failed. */
  emailSent: boolean;
  plan: { subscriptionId?: number; planName?: string; startDate?: string; endDate?: string };
}

export const onboardCompany = async (data: OnboardCompanyRequest) =>
  (await profileApi.post<OnboardResult>('/api/v1/admin/companies/onboard', data)).data;

export const resendAdminInvite = async (companyId: number, data: { adminEmail?: string; adminName?: string } = {}) =>
  (await profileApi.post<OnboardResult>(`/api/v1/admin/companies/${companyId}/admin-invite`, data)).data;

export interface StartPlanRequest {
  companyId: number;
  planId: number;
  startDate?: string;
  endDate?: string;
  amountPaid?: number;
  paymentNote?: string;
}

/** Puts a company on a plan, or moves it to another one (seats carry over). */
export const adminStartPlan = async (data: StartPlanRequest) =>
  (await jobApi.post<CompanySubscription>('/api/v1/admin/subscriptions', data)).data;

export const adminUpdatePlan = async (subscriptionId: number, data: { endDate?: string; amountPaid?: number; paymentNote?: string }) =>
  (await jobApi.patch<CompanySubscription>(`/api/v1/admin/subscriptions/${subscriptionId}`, data)).data;

export const adminCancelSubscription = async (subscriptionId: number, reason: string) =>
  (await jobApi.patch(`/api/v1/admin/subscriptions/${subscriptionId}/cancel`, { reason })).data;
export const searchAdminJobs = async (p: { status?: string; companyId?: number; q?: string; page?: number; size?: number }) =>
  (await jobApi.get<PaginatedResponse<JobResponse>>(`/api/v1/admin/jobs${qs(p)}`)).data;
export const adminCloseJob = async (jobId: number, reason: string) =>
  (await jobApi.patch(`/api/v1/admin/jobs/${jobId}/close`, { reason })).data;

/** The company admin's own view; super admins use getAdminTeamUsage for any company. */
export const getTeamUsage = async (companyId: number) =>
  (await jobApi.get<TeamUsage>(`/api/v1/subscriptions/company/${companyId}/team-usage`)).data;
export const getAdminTeamUsage = async (companyId: number) =>
  (await jobApi.get<TeamUsage>(`/api/v1/admin/companies/${companyId}/team-usage`)).data;

// ---- audit log (profile-service reads the shared audit_events table) ----
export interface AuditEvent {
  id: number;
  occurredAt: string;
  category: string;
  action: string;
  summary: string;
  actorUserId?: number | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  companyId?: number | null;
  companyName?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  /** JSON object as a string, or null. */
  details?: string | null;
  ipAddress?: string | null;
  service: string;
}

export interface AuditFilter {
  q?: string;
  category?: string;
  action?: string;
  actorUserId?: number;
  /** Platform scope only. */
  companyId?: number;
  from?: string;
  to?: string;
}

/** Audit rows for everyone (super admin) or for one company (its administrator). */
export type AuditScope = { kind: 'platform' } | { kind: 'company'; companyId: number };

const auditBase = (scope: AuditScope) =>
  scope.kind === 'platform' ? '/api/v1/admin/audit' : `/api/v1/companies/${scope.companyId}/audit`;

export const searchAudit = async (scope: AuditScope, f: AuditFilter & { page?: number; size?: number }) => {
  const params = { ...f, companyId: scope.kind === 'company' ? undefined : f.companyId };
  return (await profileApi.get<PaginatedResponse<AuditEvent>>(`${auditBase(scope)}${qs(params)}`)).data;
};

/** Downloads the filtered log as CSV (the server caps it at the newest 10,000 rows). */
export const exportAudit = async (scope: AuditScope, f: AuditFilter, filename: string) => {
  const params = { ...f, companyId: scope.kind === 'company' ? undefined : f.companyId };
  const res = await profileApi.get<Blob>(`${auditBase(scope)}/export${qs(params)}`, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
