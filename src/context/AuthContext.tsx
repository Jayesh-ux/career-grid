import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import { queryClient } from '@/lib/react-query';
import {
  registerUser,
  verifyRegistrationOtp as verifyRegistrationOtpApi,
  loginUser,
  verifyLoginOtp as verifyLoginOtpApi,
  resendOtp as resendOtpApi,
  getCurrentUser,
  updateCurrentUser,
  changePassword as changePasswordApi,
  deactivateAccount as deactivateAccountApi,
  requestEmailVerification as requestEmailVerificationApi,
  verifyUpdatedEmail as verifyUpdatedEmailApi,
  type AuthResponse,
  type OtpPurpose,
  type UpdateUserRequest,
  type UserType,
} from '@/lib/services/userService';
import { clearAuth, getStoredUser, getToken, setStoredUser, setToken } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/apiClient';
import { showToast } from '@/components/Toast';

export type { UserType };

export interface AuthUser {
  userId: number;
  name: string;
  email: string;
  userType: UserType;
  phone?: string;
  isVerified?: boolean;
}

/** What an OTP-capable step hands back to the caller. */
export interface AuthStepResult {
  /** true → show the OTP modal for `email`. false → already signed in. */
  otpRequired: boolean;
  email: string;
  message: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;

  login: (email: string, password: string) => Promise<AuthStepResult>;
  register: (data: RegisterInput) => Promise<AuthStepResult>;
  verifyOtp: (email: string, otp: string, purpose: 'login' | 'registration') => Promise<void>;
  verifyLoginOtp: (email: string, otp: string) => Promise<void>;
  verifyRegistrationOtp: (email: string, otp: string) => Promise<void>;
  resendOtp: (email: string, purpose: OtpPurpose) => Promise<void>;

  /** Aliases kept so existing callers (Header) keep working. */
  initiateLogin: (email: string, password: string) => Promise<AuthStepResult>;
  initiateRegister: (data: RegisterInput) => Promise<AuthStepResult>;

  logout: () => void;
  refreshUser: () => Promise<void>;
  updateMe: (data: UpdateUserRequest) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deactivate: (password: string, reason?: string) => Promise<void>;
  requestEmailVerification: () => Promise<void>;
  verifyUpdatedEmail: (otp: string) => Promise<void>;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  userType: UserType;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  autoLoad?: boolean;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children, autoLoad = true }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const applyAuth = useCallback((auth: AuthResponse) => {
    const authUser: AuthUser = {
      userId: auth.userId,
      name: auth.name,
      email: auth.email,
      userType: auth.userType as UserType,
    };

    // Cached queries (profile, applications, entitlement...) belong to whoever was
    // signed in before; drop them so the new user never sees someone else's data.
    queryClient.clear();
    setToken(auth.token, auth.userId);
    setStoredUser(authUser);
    setTokenState(auth.token);
    setUser(authUser);
  }, []);

  const logout = useCallback(() => {
    queryClient.clear();
    clearAuth();
    setTokenState(null);
    setUser(null);
  }, []);

  // Restore a previous session.
  useEffect(() => {
    const storedToken = getToken();
    const storedUser = getStoredUser();

    if (storedToken && storedUser) {
      setTokenState(storedToken);
      setUser(storedUser as AuthUser);
    } else if (storedToken || storedUser) {
      clearAuth(); // half-written state from an older build
    }

    setLoading(false);
  }, []);

  // The axios interceptor raises this when a protected call returns 401.
  useEffect(() => {
    const onUnauthorized = () => {
      logout();
      showToast.error('Your session has expired. Please sign in again.');
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, [logout]);

  // Optionally refresh the cached user from the server on mount.
  useEffect(() => {
    if (!autoLoad || loading || !token) return;
    void refreshUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLoad, loading, token]);

  const isAuthenticated = !!token && !!user;

  /**
   * Step 1 of login. The OTP is now keyed by email, which the login form already
   * has — previously this returned an empty phone string and the OTP step could
   * never succeed.
   */
  const login = async (email: string, password: string): Promise<AuthStepResult> => {
    setIsLoading(true);
    try {
      const result = await loginUser({ email, password });

      if (!result.otpRequired && result.auth) {
        applyAuth(result.auth);
        showToast.success(result.message || 'Signed in.');
        return { otpRequired: false, email, message: result.message };
      }

      showToast.success(result.message || `OTP sent to ${email}`);
      return { otpRequired: true, email, message: result.message };
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to sign in'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterInput): Promise<AuthStepResult> => {
    setIsLoading(true);
    try {
      const result = await registerUser(data);

      if (!result.otpRequired && result.auth) {
        applyAuth(result.auth);
        showToast.success(result.message || 'Account created.');
        return { otpRequired: false, email: data.email, message: result.message };
      }

      showToast.success(result.message || `OTP sent to ${data.email}`);
      return { otpRequired: true, email: data.email, message: result.message };
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to create your account'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtp = async (
    email: string,
    otp: string,
    purpose: 'login' | 'registration'
  ): Promise<void> => {
    setIsLoading(true);
    try {
      const auth =
        purpose === 'login'
          ? await verifyLoginOtpApi({ email, otp })
          : await verifyRegistrationOtpApi({ email, otp });

      applyAuth(auth);
      showToast.success(purpose === 'login' ? 'Signed in.' : 'Account verified.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Invalid or expired code'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const resendOtp = async (email: string, purpose: OtpPurpose): Promise<void> => {
    try {
      const result = await resendOtpApi({ email, purpose });
      showToast.success(result.message || `New code sent to ${email}`);
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to resend the code'));
      throw error;
    }
  };

  const refreshUser = useCallback(async (): Promise<void> => {
    if (!getToken()) return;
    try {
      const me = await getCurrentUser();
      const authUser: AuthUser = {
        userId: me.userId,
        name: me.name,
        email: me.email,
        userType: me.userType as UserType,
        phone: me.phone,
        isVerified: me.isVerified,
      };
      setStoredUser(authUser);
      setUser(authUser);
    } catch {
      // A 401 is already handled by the interceptor; anything else is transient
      // and must not drop a working session.
    }
  }, []);

  const updateMe = async (data: UpdateUserRequest): Promise<void> => {
    setIsLoading(true);
    try {
      const me = await updateCurrentUser(data);
      const authUser: AuthUser = {
        userId: me.userId,
        name: me.name,
        email: me.email,
        userType: me.userType as UserType,
        phone: me.phone,
        isVerified: me.isVerified,
      };
      setStoredUser(authUser);
      setUser(authUser);
      showToast.success('Profile updated.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to update your profile'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<void> => {
    setIsLoading(true);
    try {
      const result = await changePasswordApi({ currentPassword, newPassword });
      showToast.success(result.message || 'Password changed.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to change your password'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const deactivate = async (password: string, reason?: string): Promise<void> => {
    setIsLoading(true);
    try {
      await deactivateAccountApi({ password, reason });
      showToast.success('Account deactivated.');
      logout();
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to deactivate your account'));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const requestEmailVerification = async (): Promise<void> => {
    try {
      const result = await requestEmailVerificationApi();
      showToast.success(result.message || 'Verification code sent.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Unable to send the verification code'));
      throw error;
    }
  };

  const verifyUpdatedEmail = async (otp: string): Promise<void> => {
    try {
      const me = await verifyUpdatedEmailApi({ otp });
      const authUser: AuthUser = {
        userId: me.userId,
        name: me.name,
        email: me.email,
        userType: me.userType as UserType,
        phone: me.phone,
        isVerified: me.isVerified,
      };
      setStoredUser(authUser);
      setUser(authUser);
      showToast.success('Email verified.');
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Invalid or expired code'));
      throw error;
    }
  };

  const value: AuthContextValue = {
    user,
    token,
    loading,
    isLoading,
    isAuthenticated,
    login,
    register,
    verifyOtp,
    verifyLoginOtp: (email, otp) => verifyOtp(email, otp, 'login'),
    verifyRegistrationOtp: (email, otp) => verifyOtp(email, otp, 'registration'),
    resendOtp,
    initiateLogin: login,
    initiateRegister: register,
    logout,
    refreshUser,
    updateMe,
    changePassword,
    deactivate,
    requestEmailVerification,
    verifyUpdatedEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
