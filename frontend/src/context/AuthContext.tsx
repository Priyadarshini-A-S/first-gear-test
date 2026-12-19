import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { UNAUTHORIZED_EVENT, api, getToken, setToken } from '../lib/api';
import type { AuthContextValue, BootstrapAdminInput, Role, User } from '../types/auth';
import type { SessionUser } from '../types/api';

const AuthContext = createContext<AuthContextValue | null>(null);

function toUser(u: SessionUser): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role.toLowerCase() as Role,
    learnerId: u.learnerId,
    instructorId: u.instructorId,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState<boolean>(Boolean(getToken()));
  const [hasAdminAccount, setHasAdminAccount] = useState(true);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  // Restore the session from a stored token (validated by the server).
  useEffect(() => {
    let cancelled = false;
    if (getToken()) {
      api
        .get<SessionUser>('/auth/me')
        .then((u) => !cancelled && setUser(toUser(u)))
        .catch(() => !cancelled && clearSession())
        .finally(() => !cancelled && setInitializing(false));
    }
    api
      .get<{ hasAdminAccount: boolean }>('/auth/setup-status')
      .then((s) => !cancelled && setHasAdminAccount(s.hasAdminAccount))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Any 401 from the API (expired/revoked token, deactivated account) signs the user out.
  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [clearSession]);

  const login = async (email: string, password: string): Promise<User> => {
    const result = await api.post<{ token: string; user: SessionUser }>('/auth/login', { email: email.trim(), password });
    setToken(result.data.token);
    const next = toUser(result.data.user);
    setUser(next);
    return next;
  };

  const bootstrapAdmin = async (input: BootstrapAdminInput): Promise<User> => {
    const result = await api.post<{ token: string; user: SessionUser }>('/auth/bootstrap-admin', input);
    setToken(result.data.token);
    const next = toUser(result.data.user);
    setUser(next);
    setHasAdminAccount(true);
    return next;
  };

  const logout = async () => {
    try {
      if (getToken()) await api.post('/auth/logout');
    } catch {
      // Even if the server call fails, clear the local session.
    }
    clearSession();
  };

  const updateSelfProfile = async (values: { name: string; email: string; phone: string }) => {
    const result = await api.patch<SessionUser>('/auth/me', values);
    setUser(toUser(result.data));
  };

  const changeSelfPassword = async (currentPassword: string, newPassword: string) => {
    const result = await api.post<{ token: string }>('/auth/change-password', { currentPassword, newPassword });
    setToken(result.data.token);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        initializing,
        hasAdminAccount,
        login,
        logout,
        bootstrapAdmin,
        updateSelfProfile,
        changeSelfPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
