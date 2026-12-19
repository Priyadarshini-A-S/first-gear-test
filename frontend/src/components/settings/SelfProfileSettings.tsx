import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Lock, UserCog } from 'lucide-react';
import PageHeader from '../common/PageHeader';
import StatusBadge from '../common/StatusBadge';
import { ROLE_META } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';

export default function SelfProfileSettings() {
  const { user, updateSelfProfile, changeSelfPassword } = useAuth();
  const roleInfo = user ? ROLE_META[user.role] : undefined;

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);

  const handleSaveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateSelfProfile(profile);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleChangePassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSaved(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('All password fields are required.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    try {
      changeSelfPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Settings"
        description="View and update your own profile information and account password."
      />

      {/* Profile Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <UserCog className="h-5 w-5 text-[#0D9488]" />
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                My Profile
              </h3>
              <p className="text-xs text-slate-500">
                Role assignment and system settings are managed by an Admin.
              </p>
            </div>
          </div>
          {roleInfo && <StatusBadge label={roleInfo.label} tone="slate" />}
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Full Name
              </label>
              <input
                required
                type="text"
                value={profile.name}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, name: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Email Address
              </label>
              <input
                required
                type="email"
                value={profile.email}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, email: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Phone Number
              </label>
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, phone: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {profileSaved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Profile updated in session state
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>

      {/* Password Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Lock className="h-5 w-5 text-[#0D9488]" />
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Change Password
            </h3>
            <p className="text-xs text-slate-500">
              Updates your mock session password for this browser session.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
          {passwordError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Confirm Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {passwordSaved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Password updated in mock session
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Update Password
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
