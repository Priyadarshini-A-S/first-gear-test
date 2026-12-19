import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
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
    <div className="grid min-h-screen bg-[#F4F2EF] lg:grid-cols-2">
      {/* Left visual panel */}
      <div className="relative hidden overflow-hidden bg-[#111827] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/hero-driving.jpg"
          alt="FirstGear driving training session"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#111827]/70 to-[#111827]/40"
        />

        <div className="relative z-10">
          <Link to="/" aria-label="Back to FirstGear home">
            <BrandLogo size="lg" lightText />
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
            Driving School Platform
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">
            Your Journey Starts Here.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Access your lessons, schedules, progress evaluations, and driving
            school operations in one unified workspace.
          </p>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-6 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Home</span>
            </Link>
            <div className="lg:hidden">
              <BrandLogo />
            </div>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Sign in to FirstGear
          </h1>
          <p className="mt-1.5 text-sm text-[#6B7280]">
            Enter your account credentials to open your dashboard.
          </p>

          <div className="mt-6 rounded-2xl border border-[#E8E7E4] bg-white p-6 sm:p-8 shadow-xs">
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
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-[#111827]"
                >
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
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
                    className={`block w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.email
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-[#E8E7E4] focus:border-[#F97316] focus:ring-[#F97316]/20'
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-[#111827]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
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
                    className={`block w-full rounded-xl border bg-white py-2.5 pl-10 pr-10 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.password
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-[#E8E7E4] focus:border-[#F97316] focus:ring-[#F97316]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C] focus:outline-none focus:ring-2 focus:ring-[#F97316]/40 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {!isAuthenticated && (
              <div className="mt-5 border-t border-[#E8E7E4] pt-4 text-center">
                <p className="text-xs text-[#6B7280]">
                  New student?{' '}
                  <Link
                    to="/register"
                    className="font-semibold text-[#F97316] hover:text-[#EA580C] transition-colors"
                  >
                    Create Learner Account
                  </Link>
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 rounded-2xl border border-[#E8E7E4] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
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
                    className="flex items-center justify-between rounded-xl border border-[#E8E7E4] bg-[#F4F2EF]/60 px-3 py-2 text-left text-xs hover:border-[#F97316]/60 hover:bg-orange-50/50 transition-colors cursor-pointer"
                  >
                    <span className="font-medium text-[#111827]">
                      {meta?.label}
                    </span>
                    <span className="text-[11px] text-[#6B7280]">Fill</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
