import { jobApi } from '../apiClient';

/**
 * Subscription client.
 *
 * The model is **company-owned**: a company buys a plan, and individual employers are
 * granted seats on it. Quotas are therefore company-wide, not per employer.
 *
 * These types mirror the backend entities exactly. An earlier version of this file
 * assumed an employer-owned subscription with `jobsPosted` / `autoRenew` / `featuredJobSlots`
 * fields that do not exist on the server.
 */

// ============================================
// TYPES
// ============================================

export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED';

/** Where the caller's current entitlement comes from. */
export type EntitlementSource = 'COMPANY' | 'FREE';

export interface SubscriptionPlan {
  planId: number;
  planName: string;
  description: string;
  price: number;
  durationDays: number;
  /** null means unlimited. */
  jobPostingLimit: number | null;
  applicationViewLimit: number | null;
  contactViewLimit: number | null;
  featuredJobs: boolean;
  prioritySupport: boolean;
  isActive: boolean;
}

export interface CompanySubscription {
  subscriptionId: number;
  companyId: number;
  plan: SubscriptionPlan;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  amountPaid: number | null;
  paymentMethod: string | null;
  /** Bookkeeping note for an off-platform payment. */
  paymentNote?: string | null;
  transactionId: string | null;
  createdAt: string;
  activeSeats: number | null;
}

export interface EmployerSeat {
  id: number;
  employerId: number;
  subscriptionId: number;
  isActive: boolean;
  assignedAt: string;
  employerName: string | null;
  companyName: string | null;
  employerVerified: boolean | null;
}

/** The signed-in employer's effective plan, limits and usage. */
export interface SubscriptionEntitlement {
  source: EntitlementSource;
  employerId: number | null;
  companyId: number | null;
  subscriptionId: number | null;
  status: SubscriptionStatus | null;
  startDate: string | null;
  endDate: string | null;
  planId: number;
  planName: string;
  /** null means unlimited. */
  jobPostingLimit: number | null;
  applicationViewLimit: number | null;
  contactViewLimit: number | null;
  featuredJobs: boolean;
  prioritySupport: boolean;
  jobsUsed: number;
  /** null when the limit is unlimited. */
  jobsRemaining: number | null;
  canPostJob: boolean;
  hasActiveSeat: boolean;
}

export interface SubscribeRequest {
  companyId: number;
  planId: number;
  paymentMethod?: string;
  transactionId?: string;
}

// ============================================
// CATALOGUE (public)
// ============================================

export const getSubscriptionPlans = async (): Promise<SubscriptionPlan[]> => {
  const response = await jobApi.get<SubscriptionPlan[]>('/api/v1/subscription-plans');
  return response.data;
};

export const getSubscriptionPlan = async (planId: number): Promise<SubscriptionPlan> => {
  const response = await jobApi.get<SubscriptionPlan>(`/api/v1/subscription-plans/${planId}`);
  return response.data;
};

// ============================================
// EMPLOYER
// ============================================

export const getMyEntitlement = async (): Promise<SubscriptionEntitlement> => {
  const response = await jobApi.get<SubscriptionEntitlement>('/api/v1/subscriptions/me');
  return response.data;
};

// ============================================
// COMPANY ADMIN
// ============================================

export const subscribe = async (data: SubscribeRequest): Promise<CompanySubscription> => {
  const response = await jobApi.post<CompanySubscription>('/api/v1/subscriptions', data);
  return response.data;
};

export const getCompanySubscription = async (
  companyId: number
): Promise<CompanySubscription> => {
  const response = await jobApi.get<CompanySubscription>(
    `/api/v1/subscriptions/company/${companyId}`
  );
  return response.data;
};

export const getCompanySubscriptionHistory = async (
  companyId: number
): Promise<CompanySubscription[]> => {
  const response = await jobApi.get<CompanySubscription[]>(
    `/api/v1/subscriptions/company/${companyId}/history`
  );
  return response.data;
};

export const cancelSubscription = async (
  subscriptionId: number
): Promise<CompanySubscription> => {
  const response = await jobApi.patch<CompanySubscription>(
    `/api/v1/subscriptions/${subscriptionId}/cancel`
  );
  return response.data;
};

// ============================================
// SEATS (company admin)
// ============================================

export const getSeats = async (subscriptionId: number): Promise<EmployerSeat[]> => {
  const response = await jobApi.get<EmployerSeat[]>(
    `/api/v1/subscriptions/${subscriptionId}/seats`
  );
  return response.data;
};

/** The employer must already belong to the company and be verified by its admin. */
export const grantSeat = async (
  subscriptionId: number,
  employerId: number
): Promise<EmployerSeat> => {
  const response = await jobApi.post<EmployerSeat>(
    `/api/v1/subscriptions/${subscriptionId}/seats`,
    { employerId }
  );
  return response.data;
};

export const revokeSeat = async (
  subscriptionId: number,
  employerId: number
): Promise<void> => {
  await jobApi.delete(`/api/v1/subscriptions/${subscriptionId}/seats/${employerId}`);
};

// ============================================
// HELPERS
// ============================================

export const formatPlanPrice = (price: number): string =>
  price === 0
    ? 'Free'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(price);

export const formatPlanPeriod = (durationDays: number): string => {
  if (durationDays >= 3650) return 'forever';
  if (durationDays >= 365) return 'per year';
  if (durationDays >= 28 && durationDays <= 31) return 'per month';
  return `per ${durationDays} days`;
};

export const formatLimit = (limit: number | null): string =>
  limit === null ? 'Unlimited' : String(limit);
