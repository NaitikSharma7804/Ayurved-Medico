'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { webApi } from '@/lib/api';

interface AuthContextValue {
  user: AuthenticatedUser | null;
  loading: boolean;
  setUser: (user: AuthenticatedUser | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  const refreshUser = useCallback(async () => {
    try {
      const session = await webApi.get<{
        authenticated: boolean;
        hasRefresh: boolean;
        user: AuthenticatedUser | null;
      }>('/auth/session');
      if (session.authenticated && session.user) {
        setUser(session.user);
      } else if (session.hasRefresh) {
        try {
          const refreshed = await webApi.post<{ user: AuthenticatedUser }>('/auth/refresh', {
            clientType: 'web',
          });
          setUser(refreshed.user);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await webApi.post('/auth/logout');
    } catch {
      // clear client state regardless
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, setUser, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      user: null,
      loading: false,
      setUser: () => undefined,
      refreshUser: async () => undefined,
      logout: async () => undefined,
    };
  }
  return ctx;
}
