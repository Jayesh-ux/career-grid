/**
 * Auth token + stored-user management.
 *
 * This is the single source of truth for how credentials are persisted. Nothing
 * else in the app should touch localStorage for auth: previously the token was
 * written under 'token', read under 'auth_token' and read again under 'authToken'
 * in different files, so the Authorization header was never actually sent.
 */

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';
const USER_ID_KEY = 'user_id';

export interface StoredUser {
  userId: number;
  name: string;
  email: string;
  userType: string;
  phone?: string;
  isVerified?: boolean;
}

/** localStorage throws in private mode / when site data is blocked. Never let that crash the app. */
const safeGet = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSet = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — the session simply will not survive a reload */
  }
};

const safeRemove = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing to do */
  }
};

export const getToken = (): string | null => safeGet(TOKEN_KEY);

export const setToken = (token: string, userId?: number | string): void => {
  safeSet(TOKEN_KEY, token);
  if (userId !== undefined && userId !== null) {
    safeSet(USER_ID_KEY, String(userId));
  }
};

export const removeToken = (): void => {
  safeRemove(TOKEN_KEY);
  safeRemove(USER_ID_KEY);
};

export const getStoredUser = (): StoredUser | null => {
  const raw = safeGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    safeRemove(USER_KEY);
    return null;
  }
};

export const setStoredUser = (user: StoredUser): void => {
  safeSet(USER_KEY, JSON.stringify(user));
};

export const removeStoredUser = (): void => safeRemove(USER_KEY);

export const getAuthHeader = (): string | null => {
  const token = getToken();
  return token ? `Bearer ${token}` : null;
};

export const isAuthenticated = (): boolean => getToken() !== null;

export const getUserId = (): string | null => safeGet(USER_ID_KEY);

/** Full logout: drop the token and the cached user. */
export const clearAuth = (): void => {
  removeToken();
  removeStoredUser();
};
