export interface AuthUser {
  userId: number;
  email: string;
  fullName: string | null;
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
}

const TOKEN_KEY = 'bookstore_access_token';
const USER_KEY = 'bookstore_auth_user';
const AUTH_EVENT = 'bookstore-auth-change';

export const authStorage = {
  getToken: (): string | null => localStorage.getItem(TOKEN_KEY),

  getUser: (): AuthUser | null => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  },

  saveSession: (accessToken: string, user: AuthUser): void => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  clearSession: (): void => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  subscribe: (listener: () => void): (() => void) => {
    window.addEventListener(AUTH_EVENT, listener);
    window.addEventListener('storage', listener);
    return () => {
      window.removeEventListener(AUTH_EVENT, listener);
      window.removeEventListener('storage', listener);
    };
  },
};
