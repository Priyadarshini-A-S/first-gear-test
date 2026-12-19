import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import { useAuth } from '../context/AuthContext';

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  dob?: string;
  address?: string;
}

export default function LearnerRegister() {
  const { registerLearner } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    const phoneDigits = phone.replace(/\D/g, '');

    if (!name.trim()) next.name = 'Full name is required.';
    if (!email.trim()) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!phone.trim() || phoneDigits.length < 7) {
      next.phone = 'Valid phone number is required.';
    }
    if (!password) {
      next.password = 'Password is required.';
    } else if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (!confirmPassword) {
      next.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (!dob) next.dob = 'Date of birth is required.';
    if (!address.trim()) next.address = 'Address is required.';

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const created = await registerLearner({
        name,
        email,
        phone,
        password,
        dob,
        address,
        guardian_name: guardianName,
        guardian_phone: guardianPhone,
      });
      setRegisteredEmail(created.email);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to create learner account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-[#FFF7E6] px-4 py-10 sm:px-6 lg:px-8">
      <div className="relative mx-auto w-full max-w-[540px]">
        <div className="mb-7 text-center">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#2D3A47]">
            Create Learner Account
          </h1>
          <p className="mt-1 text-sm text-[#374151]">
            Register as a FirstGear learner to view your courses, bookings, and
            progress.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4DCCB] bg-white p-6 sm:p-8 shadow-xs">
          {registeredEmail ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#2D3A47]">
                  Learner Account Created
                </h2>
                <p className="mt-1 text-sm text-[#2D3A47]">
                  <span className="font-medium text-[#2D3A47]">
                    {registeredEmail}
                  </span>{' '}
                  has been registered with the <strong>Learner</strong> role and
                  linked to a new learner profile.
                </p>
                <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-[#374151]">
                  Mock registration is stored in your browser for this frontend
                  stage; full persistence requires backend integration.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors"
              >
                Sign In with Your New Account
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919800000000"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                  {fieldErrors.dob && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldErrors.dob}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2D3A47]">
                  Address *
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Area, City"
                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
                {fieldErrors.address && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.address}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Guardian Name{' '}
                    <span className="text-xs font-normal text-[#374151]">
                      (optional)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Guardian Phone{' '}
                    <span className="text-xs font-normal text-[#374151]">
                      (optional)
                    </span>
                  </label>
                  <input
                    type="tel"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#2D3A47]">
                    Password *
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="block w-full rounded-lg border border-slate-200 py-2 pl-3 pr-9 text-sm focus:border-[#B46A72] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#374151] hover:text-slate-700"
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
                    Confirm Password *
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                  />
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Creating Account...' : 'Create Learner Account'}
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
            <span>Already have an account? Sign in</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
