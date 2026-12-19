import { useState } from 'react';
import type { FormEvent } from 'react';
import { Lock, UserCog } from 'lucide-react';
import ContentCard from '../common/ContentCard';
import StatusBadge from '../common/StatusBadge';
import { Button, Notice, TextField } from '../common/ui';
import { ROLE_META } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import { ApiError, errorMessage } from '../../lib/api';

/** Own profile + password change; used on Settings and the My Profile pages. */
export default function SelfProfileSettings() {
  const { user, updateSelfProfile, changeSelfPassword } = useAuth();
  const roleInfo = user ? ROLE_META[user.role] : undefined;
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileMsg, setProfileMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErrors({});
    try {
      await updateSelfProfile(profile);
      setProfileMsg({ tone: 'success', text: 'Profile saved.' });
    } catch (err) {
      if (err instanceof ApiError) setProfileErrors(err.fieldErrors());
      setProfileMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!pw.current || !pw.next) return setPwMsg({ tone: 'error', text: 'Enter your current and new password.' });
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) {
      return setPwMsg({ tone: 'error', text: 'New password needs 8+ characters with a letter and a number.' });
    }
    if (pw.next !== pw.confirm) return setPwMsg({ tone: 'error', text: 'New password and confirmation do not match.' });
    setSavingPw(true);
    try {
      await changeSelfPassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ tone: 'success', text: 'Password changed. Other devices have been signed out.' });
    } catch (err) {
      setPwMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ContentCard title="My details" icon={UserCog} headerAction={roleInfo && <StatusBadge label={roleInfo.label} tone="teal" />}>
        <form onSubmit={saveProfile} noValidate className="space-y-4">
          {profileMsg && <Notice tone={profileMsg.tone}>{profileMsg.text}</Notice>}
          <TextField label="Full name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} error={profileErrors.name} required />
          <TextField label="Email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} error={profileErrors.email} required />
          <TextField label="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} error={profileErrors.phone} />
          <div className="flex justify-end">
            <Button type="submit" loading={savingProfile}>Save profile</Button>
          </div>
        </form>
      </ContentCard>
      <ContentCard title="Change password" icon={Lock}>
        <form onSubmit={savePassword} noValidate className="space-y-4">
          {pwMsg && <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>}
          <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="At least 8 characters, including a letter and a number." />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <div className="flex justify-end">
            <Button type="submit" loading={savingPw}>Update password</Button>
          </div>
        </form>
      </ContentCard>
    </div>
  );
}
