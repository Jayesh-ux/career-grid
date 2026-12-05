import { userApi } from '../apiClient';

/**
 * User service client — authentication and account management.
 *
 * OTPs are delivered by email and keyed by email address. `register` and `login`
 * both return an {@link AuthInitResponse}: when `otpRequired` is false the OTP
 * step was skipped server-side (dev mode) and `auth` already holds the JWT.
 */

// ============================================
// TYPES
// ============================================

export type UserType = 'JOBSEEKER' | 'EMPLOYER' | 'COMPANY_ADMIN' | 'SUPER_ADMIN';

export type OtpPurpose = 'registration' | 'login' | 'password_reset';

export interface RegisterRequest {
  email: string;
  password: string;
  phone: string;
  userType: UserType;
  name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Used for both registration and login OTP verification. */
export interface OtpRequest {
  email: string;
  otp: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface VerifyResetOtpRequest {
  email: string;
  otp: string;
}

export interface ResetPasswordRequest {
  resetToken: string;
  newPassword: string;
}

export interface ResendOtpRequest {
  email: string;
  purpose: OtpPurpose;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  phone?: string;
}

export interface DeactivateAccountRequest {
  password: string;
  reason?: string;
}

export interface VerifyUpdatedEmailRequest {
  otp: string;
}

export interface AuthResponse {
  token: string;
  userId: number;
  name: string;
  email: string;
  userType: string;
}

/** Response shape of POST /auth/register and POST /auth/login. */
export interface AuthInitResponse {
  otpRequired: boolean;
  message: string;
  /** Present only when otpRequired is false. */
  auth?: AuthResponse;
}

export interface ForgotPasswordResponse {
  otpRequired: boolean;
  message: string;
  /** Present only when otpRequired is false. */
  resetToken?: string;
}

export interface ResetTokenResponse {
  resetToken: string;
  message: string;
}

export interface MessageResponse {
  message: string;
}

export interface UserResponse {
  userId: number;
  name: string;
  email: string;
  phone: string;
  userType: string;
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface LoginHistoryResponse {
  loginId: number;
  phone: string;
  email: string;
  ipAddress: string;
  browser: string;
  loginTime: string;
  status: 'SUCCESS' | 'FAILED';
  failureReason: string | null;
}

// ============================================
// AUTHENTICATION (public)
// ============================================

/** Step 1: create the account. Emails an OTP unless the server skips it. */
export const registerUser = async (data: RegisterRequest): Promise<AuthInitResponse> => {
  const response = await userApi.post<AuthInitResponse>('/api/v1/auth/register', data);
  return response.data;
};

/** Step 2: confirm the emailed registration code. */
export const verifyRegistrationOtp = async (data: OtpRequest): Promise<AuthResponse> => {
  const response = await userApi.post<AuthResponse>('/api/v1/auth/verify-registration-otp', data);
  return response.data;
};

/** Step 1: check credentials. Emails an OTP unless the server skips it. */
export const loginUser = async (data: LoginRequest): Promise<AuthInitResponse> => {
  const response = await userApi.post<AuthInitResponse>('/api/v1/auth/login', data);
  return response.data;
};

/** Step 2: confirm the emailed login code. */
export const verifyLoginOtp = async (data: OtpRequest): Promise<AuthResponse> => {
  const response = await userApi.post<AuthResponse>('/api/v1/auth/verify-login-otp', data);
  return response.data;
};

export const forgotPassword = async (
  data: ForgotPasswordRequest
): Promise<ForgotPasswordResponse> => {
  const response = await userApi.post<ForgotPasswordResponse>('/api/v1/auth/forgot-password', data);
  return response.data;
};

export const verifyResetOtp = async (
  data: VerifyResetOtpRequest
): Promise<ResetTokenResponse> => {
  const response = await userApi.post<ResetTokenResponse>('/api/v1/auth/verify-reset-otp', data);
  return response.data;
};

export const resetPassword = async (data: ResetPasswordRequest): Promise<MessageResponse> => {
  const response = await userApi.post<MessageResponse>('/api/v1/auth/reset-password', data);
  return response.data;
};

export const resendOtp = async (data: ResendOtpRequest): Promise<MessageResponse> => {
  const response = await userApi.post<MessageResponse>('/api/v1/auth/resend-otp', data);
  return response.data;
};

// ============================================
// ACCOUNT (authenticated)
// ============================================

export const getCurrentUser = async (): Promise<UserResponse> => {
  const response = await userApi.get<UserResponse>('/api/v1/users/me');
  return response.data;
};

export const updateCurrentUser = async (data: UpdateUserRequest): Promise<UserResponse> => {
  const response = await userApi.put<UserResponse>('/api/v1/users/me', data);
  return response.data;
};

export const changePassword = async (data: ChangePasswordRequest): Promise<MessageResponse> => {
  const response = await userApi.post<MessageResponse>('/api/v1/users/change-password', data);
  return response.data;
};

export const getLoginHistory = async (limit = 10): Promise<LoginHistoryResponse[]> => {
  const response = await userApi.get<LoginHistoryResponse[]>(
    `/api/v1/users/login-history?limit=${limit}`
  );
  return response.data;
};

export const deactivateAccount = async (
  data: DeactivateAccountRequest
): Promise<MessageResponse> => {
  const response = await userApi.delete<MessageResponse>('/api/v1/users/me', { data });
  return response.data;
};

/** Sends a verification OTP to the account's current email address. */
export const requestEmailVerification = async (): Promise<MessageResponse> => {
  const response = await userApi.post<MessageResponse>('/api/v1/users/request-email-verification');
  return response.data;
};

export const verifyUpdatedEmail = async (
  data: VerifyUpdatedEmailRequest
): Promise<UserResponse> => {
  const response = await userApi.post<UserResponse>('/api/v1/users/verify-updated-email', data);
  return response.data;
};


/**
 * Verify (or un-verify) an employer profile. Company administrators only —
 * ownership is checked against Company.adminUserId by the profile service.
 */
export const verifyEmployer = async (
  employerId: number,
  verified = true
): Promise<Record<string, unknown>> => {
  const response = await userApi.put<Record<string, unknown>>(
    `/api/v1/users/employers/${employerId}/verify?verified=${verified}`
  );
  return response.data;
};

// ============================================
// HEALTH
// ============================================

export const checkHealth = async (): Promise<Record<string, unknown>> => {
  const response = await userApi.get<Record<string, unknown>>('/api/v1/health');
  return response.data;
};

export const checkReadiness = async (): Promise<Record<string, unknown>> => {
  const response = await userApi.get<Record<string, unknown>>('/api/v1/health/ready');
  return response.data;
};
