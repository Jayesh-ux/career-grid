import { profileApi } from '../apiClient';

/** The invite a company administrator gets when the platform onboards their company. */
export interface CompanyInvite {
  companyName: string;
  email: string;
  adminName: string | null;
  status: 'PENDING' | 'ACCEPTED';
  planName: string | null;
  planEndDate: string | null;
}

export const getCompanyInvite = async (token: string) =>
  (await profileApi.get<CompanyInvite>(`/api/v1/company-invites/${encodeURIComponent(token)}`)).data;

export const claimCompanyInvite = async (token: string) =>
  (await profileApi.post<{ companyId: number; companyName: string }>(`/api/v1/company-invites/${encodeURIComponent(token)}/claim`)).data;
