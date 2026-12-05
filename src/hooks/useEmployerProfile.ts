/**
 * React Query hooks for employer profile.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  EmployerProfileResponse,
  CreateEmployerProfileRequest,
  UpdateEmployerProfileRequest,
} from '@/api/types/openapi';
import { EmployerProfileApi } from '@/lib/services/profileService';

/**
 * Hook: Get my employer profile.
 */
export function useMyEmployerProfile(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['my-employer-profile'],
    queryFn: () => EmployerProfileApi.getMe(),
    enabled: options.enabled ?? true,
  });
}

/**
 * Hook: Get employer profile by ID (public).
 */
export function useEmployerProfile(employerId: number) {
  return useQuery({
    queryKey: ['employer-profile', employerId],
    queryFn: () => EmployerProfileApi.getById(employerId),
    enabled: !!employerId,
  });
}

/**
 * Hook: Create employer profile.
 */
export function useCreateEmployerProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateEmployerProfileRequest) =>
      EmployerProfileApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-employer-profile'] });
      // A new profile changes which plan applies and which companies the user admins.
      queryClient.invalidateQueries({ queryKey: ['my-entitlement'] });
      queryClient.invalidateQueries({ queryKey: ['my-companies'] });
      queryClient.invalidateQueries({
        queryKey: ['employer-profile-exists'],
      });
    },
  });
}

/**
 * Hook: Update my employer profile.
 */
export function useUpdateEmployerProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateEmployerProfileRequest) =>
      EmployerProfileApi.updateMe(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-employer-profile'] });
    },
  });
}

/**
 * Hook: Delete my employer profile.
 */
export function useDeleteEmployerProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => EmployerProfileApi.deleteMe(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-employer-profile'] });
      queryClient.invalidateQueries({
        queryKey: ['employer-profile-exists'],
      });
    },
  });
}

/**
 * Hook: Check if user has employer profile.
 */
export function useHasEmployerProfile() {
  return useQuery({
    queryKey: ['employer-profile-exists'],
    queryFn: () => EmployerProfileApi.exists(),
  });
}
