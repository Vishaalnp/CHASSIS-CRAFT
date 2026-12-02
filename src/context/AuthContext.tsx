import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AuthUser, Role, SubRole } from '../types/domain';
import { apiFetch, clearSession, getStoredTokens, getStoredUser, storeSession } from '../lib/api';

interface RegisterInput {
  fullName: string;
  mobile: string;
  email: string;
  password: string;
  district: string;
  accountType: 'Individual' | 'Fleet Operator' | 'School/Institution' | 'Workshop';
  role: 'CUSTOMER' | 'MANUFACTURER';
  consentAccepted: boolean;
  avatarUrl?: string;
  companyName?: string;
  gstin?: string;
}

interface RegisterResponse {
  requiresOtp: boolean;
  email: string;
  sandboxOtpPreview?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  demoLogin: (roleOrSubRole: Role | SubRole | string) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<RegisterResponse>;
  verifyOtp: (email: string, otp: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function dashboardPathForRole(role: Role): string {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'MANUFACTURER') return '/dashboard/manufacturer';
  return '/dashboard/customer';
}

export function dashboardPathForUser(user: Pick<AuthUser, 'role' | 'subRole'>): string {
  if (user.role === 'ADMIN') return '/dashboard/admin';
  if (user.role === 'MANUFACTURER') {
    if (user.subRole === 'OWNER') return '/dashboard/manufacturer/owner';
    if (user.subRole === 'PROJECT_MANAGER') return '/dashboard/manufacturer/project-manager';
    if (user.subRole === 'SUPERVISOR') return '/dashboard/manufacturer/supervisor';
    if (user.subRole === 'ACCOUNTANT') return '/dashboard/manufacturer/accountant';
    return '/dashboard/manufacturer';
  }
  return '/dashboard/customer';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser<AuthUser>());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: AuthUser }>('/api/v1/auth/me')
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    storeSession(res.accessToken, res.refreshToken, res.user);
    setUser(res.user);
    return res.user;
  };

  const demoLogin = async (roleOrSubRole: Role | SubRole | string) => {
    const res = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/api/v1/auth/demo-login',
      {
        method: 'POST',
        body: JSON.stringify({ subRole: roleOrSubRole }),
      }
    );
    storeSession(res.accessToken, res.refreshToken, res.user);
    setUser(res.user);
    return res.user;
  };

  const register = async (input: RegisterInput) => {
    const res = await apiFetch<RegisterResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res;
  };

  const verifyOtp = async (email: string, otp: string) => {
    const res = await apiFetch<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/api/v1/auth/verify-otp',
      {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      }
    );
    storeSession(res.accessToken, res.refreshToken, res.user);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiFetch('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignore
    }
    clearSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, demoLogin, register, verifyOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
