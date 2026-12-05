import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelSubscription,
  getCompanySubscription,
  getCompanySubscriptionHistory,
  getMyEntitlement,
  getSeats,
  getSubscriptionPlans,
  grantSeat,
  revokeSeat,
  subscribe,
  type SubscribeRequest,
} from '@/lib/services/subscriptionService';
import { getCompanyEmployers, getMyCompanies } from '@/lib/services/profileService';
import { verifyEmployer } from '@/lib/services/userService';

/**
 * Subscription hooks. Same shape as the other react-query hooks in this folder
 * (useCompanies, useSkills), so caches invalidate consistently.
 */

/** Public plan catalogue — no token required. */
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ['subscription-plans'],
    queryFn: () => getSubscriptionPlans(),
    staleTime: 10 * 60 * 1000, // the catalogue barely changes
  });
}

/** The signed-in employer's effective plan, limits and usage. */
export function useMyEntitlement(enabled = true) {
  return useQuery({
    queryKey: ['my-entitlement'],
    queryFn: () => getMyEntitlement(),
    enabled,
    retry: false, // a missing employer profile is an expected 400, not a transient failure
  });
}

/** Companies the signed-in user administers. */
export function useMyCompanies(enabled = true) {
  return useQuery({
    queryKey: ['my-companies'],
    queryFn: () => getMyCompanies(),
    enabled,
  });
}

export function useCompanySubscription(companyId?: number) {
  return useQuery({
    queryKey: ['company-subscription', companyId],
    queryFn: () => getCompanySubscription(companyId as number),
    enabled: !!companyId,
    retry: false, // 404 simply means "no active subscription"
  });
}

export function useCompanySubscriptionHistory(companyId?: number) {
  return useQuery({
    queryKey: ['company-subscription-history', companyId],
    queryFn: () => getCompanySubscriptionHistory(companyId as number),
    enabled: !!companyId,
  });
}

export function useCompanyEmployers(companyId?: number) {
  return useQuery({
    queryKey: ['company-employers', companyId],
    queryFn: () => getCompanyEmployers(companyId as number),
    enabled: !!companyId,
  });
}

export function useSubscriptionSeats(subscriptionId?: number) {
  return useQuery({
    queryKey: ['subscription-seats', subscriptionId],
    queryFn: () => getSeats(subscriptionId as number),
    enabled: !!subscriptionId,
  });
}

/** Invalidates everything a seat/plan change can affect. */
function useSubscriptionInvalidator() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['my-entitlement'] });
    queryClient.invalidateQueries({ queryKey: ['company-subscription'] });
    queryClient.invalidateQueries({ queryKey: ['company-subscription-history'] });
    queryClient.invalidateQueries({ queryKey: ['subscription-seats'] });
    queryClient.invalidateQueries({ queryKey: ['company-employers'] });
  };
}

export function useSubscribe() {
  const invalidate = useSubscriptionInvalidator();
  return useMutation({
    mutationFn: (data: SubscribeRequest) => subscribe(data),
    onSuccess: invalidate,
  });
}

export function useCancelSubscription() {
  const invalidate = useSubscriptionInvalidator();
  return useMutation({
    mutationFn: (subscriptionId: number) => cancelSubscription(subscriptionId),
    onSuccess: invalidate,
  });
}

export function useGrantSeat() {
  const invalidate = useSubscriptionInvalidator();
  return useMutation({
    mutationFn: ({ subscriptionId, employerId }: { subscriptionId: number; employerId: number }) =>
      grantSeat(subscriptionId, employerId),
    onSuccess: invalidate,
  });
}

export function useRevokeSeat() {
  const invalidate = useSubscriptionInvalidator();
  return useMutation({
    mutationFn: ({ subscriptionId, employerId }: { subscriptionId: number; employerId: number }) =>
      revokeSeat(subscriptionId, employerId),
    onSuccess: invalidate,
  });
}

/** Verifying an employer is a prerequisite for granting them a seat. */
export function useVerifyEmployer() {
  const invalidate = useSubscriptionInvalidator();
  return useMutation({
    mutationFn: ({ employerId, verified }: { employerId: number; verified: boolean }) =>
      verifyEmployer(employerId, verified),
    onSuccess: invalidate,
  });
}
