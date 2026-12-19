import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { MOCK_AUTH_USERS } from '../data/mockUsers';
import type { AuthContextValue, User } from '../types/auth';

const AUTH_STORAGE_KEY = 'firstgear_auth_user';

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(() => readStoredUser());

  /**
   * Authenticates against local mock accounts.
   * Replace this body with an API request when connecting to the backend.
   */
  const login = async (email: string, password: string): Promise<User> => {
    const normalizedEmail = email.trim().toLowerCase();
    const matched = MOCK_AUTH_USERS.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === password
    );

    if (!matched) {
      throw new Error('Invalid email or password. Please check your credentials.');
    }

    const sessionUser: User = {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      role: matched.role,
    };

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return sessionUser;
  };

  const logout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
