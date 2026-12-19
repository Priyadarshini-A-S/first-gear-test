import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import { ROLE_META } from '../config/roles';
import { MOCK_AUTH_USERS } from '../data/mockUsers';
import { useAuth } from '../context/AuthContext';
import type { MockUser } from '../types/auth';

interface FieldErrors {
  email?: string;
  password?: string;
}

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const signedInUser = await login(email, password);
      const landingPath = ROLE_META[signedInUser.role]?.defaultPath || '/dashboard';
      navigate(landingPath, { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoAccount = (account: MockUser) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    setFieldErrors({});
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-[#F8FAFC] px-4 py-12 sm:px-6 lg:px-8">
      {/* Subtle geometric background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-teal-500/5 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-slate-900/5 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[420px]">
        {/* Brand header */}
        <div className="mb-8 text-center">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Sign in to your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Driving school operations, scheduling, and learner progress.
          </p>
        </div>

        {/* Login card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  placeholder="you@firstgear.com"
                  className={`block w-full rounded-lg border bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.email
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-[#0D9488] focus:ring-[#0D9488]/20'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  placeholder="Enter your password"
                  className={`block w-full rounded-lg border bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.password
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-[#0D9488] focus:ring-[#0D9488]/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs text-rose-600">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/40 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {!isAuthenticated && (
            <div className="mt-5 border-t border-slate-100 pt-4 text-center">
              <p className="text-xs text-slate-500">
                New student?{' '}
                <Link
                  to="/register"
                  className="font-medium text-[#0D9488] hover:text-[#0F766E] transition-colors"
                >
                  Create Learner Account
                </Link>
              </p>
            </div>
          )}
        </div>

        {/* Quick-fill demo credentials for Stage 1 testing */}
        <div className="mt-5 rounded-xl border border-slate-200/80 bg-white/80 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Demo Accounts (Click to fill)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {MOCK_AUTH_USERS.map((account) => {
              const meta = ROLE_META[account.role];
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => fillDemoAccount(account)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-left text-xs hover:border-[#0D9488]/50 hover:bg-teal-50/40 transition-colors cursor-pointer"
                >
                  <span className="font-medium text-[#0F172A]">
                    {meta?.label}
                  </span>
                  <span className="text-[11px] text-slate-400">Fill</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
