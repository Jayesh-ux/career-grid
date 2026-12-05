import axios, { AxiosInstance } from 'axios';
import { clearAuth, getToken } from '@/lib/auth';

/**
 * One axios instance per backend service.
 *
 * The three services are addressed directly (there is no gateway), so each gets
 * its own base URL from the environment. All three share the same interceptors:
 * attach the JWT on the way out, clear the session on a 401 on the way back.
 */

const USER_SERVICE_URL = import.meta.env.VITE_USER_SERVICE_URL ?? 'http://localhost:8080';
const PROFILE_SERVICE_URL = import.meta.env.VITE_PROFILE_SERVICE_URL ?? 'http://localhost:8081';
const JOB_SERVICE_URL = import.meta.env.VITE_JOB_SERVICE_URL ?? 'http://localhost:8082';
const API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 10000;

/** Endpoints that are legitimately callable while logged out. */
const isPublicRequest = (url?: string): boolean => {
  if (!url) return false;
  return url.startsWith('/api/v1/auth/') || url.startsWith('/api/v1/health');
};

const createServiceClient = (baseURL: string): AxiosInstance => {
  const client = axios.create({
    baseURL,
    timeout: API_TIMEOUT,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use(
    (config) => {
      const token = getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error.response?.status;
      const requestUrl: string | undefined = error.config?.url;

      // A 401 on a public endpoint (e.g. a failed login) is an ordinary error and
      // must not nuke the session. Only an expired/invalid token on a protected
      // call should log the user out.
      if (status === 401 && !isPublicRequest(requestUrl)) {
        clearAuth();
        // Let the app re-render as logged out rather than forcing a full reload,
        // which used to fire even mid-login and caused a redirect loop.
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }

      return Promise.reject(error);
    }
  );

  return client;
};

export const userApi = createServiceClient(USER_SERVICE_URL);
export const profileApi = createServiceClient(PROFILE_SERVICE_URL);
export const jobApi = createServiceClient(JOB_SERVICE_URL);

// Backwards-compatible aliases.
export const userServiceClient = userApi;
export const profileServiceClient = profileApi;
export const jobServiceClient = jobApi;

/**
 * Normalises an axios failure into a human-readable message.
 * The backend returns { status, error, message, path, timestamp, validationErrors }.
 */
export const getApiErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  const data = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;

  if (data) {
    const validationErrors = data.validationErrors as Record<string, string> | undefined;
    if (validationErrors && Object.keys(validationErrors).length > 0) {
      return Object.values(validationErrors).join(', ');
    }
    if (typeof data.message === 'string' && data.message) return data.message;
    if (typeof data.error === 'string' && data.error) return data.error;
  }

  const message = (error as { message?: string })?.message;
  return message || fallback;
};

/** Unwraps `response.data`, rethrowing the backend's error body when present. */
export const apiCall = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw (error as { response?: { data?: unknown } })?.response?.data ?? error;
  }
};
