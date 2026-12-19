import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { ROLES } from '../config/roles';
import { MOCK_AUTH_USERS, MOCK_MANAGED_USERS } from '../data/mockUsers';
import type {
  AuthContextValue,
  MockUser,
  RegisterAdminInput,
  User,
} from '../types/auth';

const AUTH_STORAGE_KEY = 'firstgear_auth_user';
export const ADMIN_INVITE_CODE = 'FIRSTGEAR-ADMIN-2026';

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function normalizePhone(phone = ''): string {
  return phone.replace(/\D/g, '');
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(() => readStoredUser());
  const [authUsers, setAuthUsers] = useState<MockUser[]>(MOCK_AUTH_USERS);

  const hasAdminAccount = authUsers.some(
    (account) => account.role === ROLES.ADMIN
  );

  /**
   * Authenticates against local mock accounts.
   * Replace this body with an API request when connecting to the backend.
   */
  const login = async (email: string, password: string): Promise<User> => {
    const normalizedEmail = email.trim().toLowerCase();
    const matched = authUsers.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === password
    );

    if (!matched) {
      throw new Error(
        'Invalid email or password. Please check your credentials.'
      );
    }

    const sessionUser: User = {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      phone: matched.phone,
      role: matched.role,
    };

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return sessionUser;
  };

  /**
   * Simulates Admin registration during initial setup or via an authorized invitation.
   * Real persistence and security enforcement require backend integration.
   */
  const registerAdmin = async (input: RegisterAdminInput): Promise<User> => {
    const isAuthorizedInvite =
      input.inviteCode?.trim() === ADMIN_INVITE_CODE;

    if (hasAdminAccount && !isAuthorizedInvite) {
      throw new Error(
        'An Admin account already exists. Unrestricted Admin registration is disabled; an authorized invitation is required.'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const phoneDigits = normalizePhone(input.phone);

    const duplicateEmail =
      authUsers.some((u) => u.email.toLowerCase() === normalizedEmail) ||
      MOCK_MANAGED_USERS.some((u) => u.email.toLowerCase() === normalizedEmail);

    if (duplicateEmail) {
      throw new Error('An account with this email address already exists.');
    }

    const duplicatePhone =
      authUsers.some((u) => normalizePhone(u.phone) === phoneDigits) ||
      MOCK_MANAGED_USERS.some((u) => normalizePhone(u.phone) === phoneDigits);

    if (duplicatePhone) {
      throw new Error('An account with this phone number already exists.');
    }

    const newAdmin: MockUser = {
      id: `usr-admin-${Date.now()}`,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      password: input.password,
      role: ROLES.ADMIN,
    };

    setAuthUsers((prev) => [...prev, newAdmin]);

    return {
      id: newAdmin.id,
      name: newAdmin.name,
      email: newAdmin.email,
      phone: newAdmin.phone,
      role: newAdmin.role,
    };
  };

  const updateSelfProfile = (values: {
    name: string;
    email: string;
    phone: string;
  }) => {
    if (!user) return;
    const updatedUser: User = {
      ...user,
      name: values.name.trim() || user.name,
      email: values.email.trim() || user.email,
      phone: values.phone.trim(),
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
    setAuthUsers((prev) =>
      prev.map((item) =>
        item.id === user.id
          ? {
              ...item,
              name: updatedUser.name,
              email: updatedUser.email,
              phone: updatedUser.phone,
            }
          : item
      )
    );
  };

  const changeSelfPassword = (currentPassword: string, newPassword: string) => {
    if (!user) return;
    const currentRecord = authUsers.find((u) => u.id === user.id);
    if (currentRecord && currentRecord.password !== currentPassword) {
      throw new Error('Current password is incorrect.');
    }
    setAuthUsers((prev) =>
      prev.map((item) =>
        item.id === user.id ? { ...item, password: newPassword } : item
      )
    );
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
        hasAdminAccount,
        login,
        logout,
        registerAdmin,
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
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
