import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { AppRole } from '@/lib/constants';

type AuthValue = {
  user: { id: string; email: string } | null;
  profile: any | null;
  roles: AppRole[];
  primaryRole: AppRole | null;
  loading: boolean;
  hasRole: (...roles: AppRole[]) => boolean;
  canManage: boolean;
  isAdmin: boolean;
  refresh: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const identity = useQuery({ queryKey: ['identity'], queryFn: api.auth.me, retry: false, staleTime: 60_000 });
  const value = useMemo<AuthValue>(() => {
    const roles = (identity.data?.roles ?? []) as AppRole[];
    const hasRole = (...check: AppRole[]) => check.some((role) => roles.includes(role));
    return {
      user: identity.data?.user ?? null,
      profile: identity.data?.profile ?? null,
      roles,
      primaryRole: roles[0] ?? null,
      loading: identity.isLoading,
      hasRole,
      canManage: hasRole('system_admin', 'ict_admin', 'finance_officer', 'SUPER_USER', 'SYSTEM_ADMINISTRATOR'),
      isAdmin: hasRole('system_admin', 'ict_admin', 'SUPER_USER', 'SYSTEM_ADMINISTRATOR'),
      refresh: () => void queryClient.invalidateQueries({ queryKey: ['identity'] }),
    };
  }, [identity.data, identity.isLoading, queryClient]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
