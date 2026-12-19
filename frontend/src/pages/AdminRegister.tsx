import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
}

export default function AdminRegister() {
  // Public registration only exists to create the very first Admin account.
  // Afterwards, Admins create other accounts under Settings > Users.
  const { hasAdminAccount, bootstrapAdmin } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    const phoneDigits = phone.replace(/\D/g, '');

    if (!name.trim()) {
      next.name = 'Full name is required.';
    }
    if (!email.trim()) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!phone.trim() || phoneDigits.length < 7) {
      next.phone = 'Please enter a valid phone number (at least 7 digits).';
    }
    if (!password) {
      next.password = 'Password is required.';
    } else if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      next.password = 'Use at least 8 characters including a letter and a number.';
    }
    if (!confirmPassword) {
      next.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const created = await bootstrapAdmin({ name, email, phone, password });
      setRegisteredEmail(created.email);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        const fe = err.fieldErrors();
        if (Object.keys(fe).length) setFieldErrors(fe as FieldErrors);
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to register Admin account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-[#FFF7E6] px-4 py-12 sm:px-6 lg:px-8">
      <div className="relative mx-auto w-full max-w-[460px]">
        <div className="mb-8 text-center">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#2D3A47]">
            Administrator Registration
          </h1>
          <p className="mt-1.5 text-sm text-[#374151]">
            Restricted setup for authorized FirstGear administrators.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
          {registeredEmail ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#2D3A47]">
                  Admin Account Created
                </h2>
                <p className="mt-1 text-sm text-[#2D3A47]">
                  <span className="font-medium text-[#2D3A47]">
                    {registeredEmail}
                  </span>{' '}
                  has been registered as the school's first <strong>Admin</strong>.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors"
              >
                <span>Proceed to Sign In</span>
              </Link>
            </div>
          ) : hasAdminAccount ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Admin registration is closed</p>
                  <p className="mt-1 text-xs text-amber-800">
                    This school already has an Administrator. New Admin and Staff
                    accounts are created by an existing Admin under Settings &gt; Users.
                  </p>
                </div>
              </div>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#2D3A47] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
              >
                Go to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Fixed non-editable role */}
              <div className="flex items-center justify-between rounded-lg border border-[#B46A72]/40 bg-[#F7C8D3]/40/70 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#2D3A47]">
                  <ShieldCheck className="h-4 w-4 text-[#B46A72]" />
                  <span>Assigned Role</span>
                </div>
                <span className="rounded-full border border-[#B46A72]/40 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#B46A72]">
                  Admin (Fixed)
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Vance"
                    className="block w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3.5 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
                  />
                </div>
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="new.admin@firstgear.com"
                    className="block w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3.5 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 234-5678"
                    className="block w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3.5 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
                  />
                </div>
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="block w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-10 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#374151] hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="block w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3.5 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
                  />
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Registering...' : 'Complete Admin Registration'}
              </button>
            </form>
          )}
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#374151] hover:text-[#2D3A47] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
