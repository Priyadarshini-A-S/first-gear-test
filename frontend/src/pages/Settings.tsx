import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, KeyRound, ShieldCheck, UserPlus, Users } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import RoleBadge from '../components/common/RoleBadge';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, FILTER_SELECT_CLASS, HelpTip, LoadingState, Notice, Pagination, SelectField, Tabs, TextField, useFlash } from '../components/common/ui';
import SelfProfileSettings from '../components/settings/SelfProfileSettings';
import { useAuth } from '../context/AuthContext';
import { useApi, useDebounced } from '../hooks/useApi';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { ManagedUserDto } from '../types/api';
import type { Role } from '../types/auth';
import { WalkthroughControls } from './Help';

type Tab = 'profile' | 'users' | 'guides';

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-settings">
      <PageHeader title="Settings" description={isAdmin ? 'Your account, user accounts and walkthroughs.' : 'Your account and walkthroughs.'} />
      <Tabs
        ariaLabel="Settings sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'profile', label: 'My profile' },
          ...(isAdmin ? [{ value: 'users' as Tab, label: 'Users & roles' }] : []),
          { value: 'guides', label: 'Walkthrough & help' },
        ]}
      />
      {tab === 'profile' && <SelfProfileSettings />}
      {tab === 'users' && isAdmin && <UsersAdmin />}
      {tab === 'guides' && <WalkthroughControls />}
    </div>
  );
}

function UsersAdmin() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ManagedUserDto | null>(null);
  const [toggling, setToggling] = useState<ManagedUserDto | null>(null);
  const [resetting, setResetting] = useState<ManagedUserDto | null>(null);
  const [secret, setSecret] = useState<{ who: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.getPaged<ManagedUserDto>('/users', { search: q, role, page, pageSize: 25 }), [q, role, page]);

  const toggle = async () => {
    if (!toggling) return;
    setBusy(true);
    try {
      await api.patch(`/users/${toggling.id}/status`, { isActive: !toggling.isActive });
      success(toggling.isActive ? `${toggling.name} deactivated and signed out.` : `${toggling.name} reactivated.`);
      setToggling(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!resetting) return;
    setBusy(true);
    try {
      const res = await api.post<{ temporaryPassword: string }>(`/users/${resetting.id}/reset-password`, {});
      setSecret({ who: resetting.email, password: res.data.temporaryPassword });
      setResetting(null);
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableColumn<ManagedUserDto>[] = [
    { key: 'name', header: 'User', render: (u) => <div><p className="font-medium">{u.name}{u.id === me?.id && <span className="ml-1 text-xs text-[#374151]">(you)</span>}</p><p className="text-xs text-[#374151]">{u.email} · {u.phone}</p></div> },
    { key: 'role', header: 'Role', render: (u) => <RoleBadge role={u.role.toLowerCase() as Role} /> },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge label={u.isActive ? 'Active' : 'Inactive'} tone={u.isActive ? 'emerald' : 'slate'} dot /> },
    { key: 'last', header: 'Last sign-in', render: (u) => (u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never') },
    {
      key: 'act',
      header: '',
      render: (u) => (
        <div className="flex flex-wrap gap-1.5">
          {['ADMIN', 'STAFF'].includes(u.role) && <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>Edit</Button>}
          {u.id !== me?.id && <Button size="sm" variant="ghost" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => setResetting(u)}>Reset password</Button>}
          {u.id !== me?.id && <Button size="sm" variant="ghost" onClick={() => setToggling(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</Button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {flash}
      {secret && (
        <Notice tone="warning" onClose={() => setSecret(null)}>
          New temporary password for {secret.who}: <code className="rounded bg-white px-1.5">{secret.password}</code>{' '}
          <button type="button" className="inline-flex items-center gap-1 text-xs underline cursor-pointer" onClick={() => navigator.clipboard?.writeText(secret.password)}><Copy className="h-3 w-3" />Copy</button>. Share it securely; it is shown only once. Their other sessions were signed out.
        </Notice>
      )}
      <Notice tone="info">
        <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Roles are enforced by the server on every request. Learner and instructor accounts are created from the Learners and Instructors pages so their profiles are complete.</span>
      </Notice>
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search name, email or phone"
        filters={
          <>
            <select aria-label="Role" className={FILTER_SELECT_CLASS} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
              <option value="">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="STAFF">Staff</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="LEARNER">Learner</option>
            </select>
            <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>Add admin / staff</Button>
            <HelpTip text="Admin: full access including analytics, refunds and user management. Staff: front desk (learners, lessons, payments) without refunds, analytics or user management." />
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(u) => u.id} emptyTitle="No users found" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
      <UserForm
        open={creating}
        user={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={(u, tempPassword) => {
          setCreating(false);
          setEditing(null);
          if (tempPassword) setSecret({ who: u.email, password: tempPassword });
          success(`${u.name} saved.`);
          reload();
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(toggling)}
        title={toggling?.isActive ? 'Deactivate account' : 'Activate account'}
        tone={toggling?.isActive ? 'danger' : 'primary'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        loading={busy}
        onConfirm={toggle}
        onClose={() => setToggling(null)}
        message={toggling && <p>{toggling.isActive ? `${toggling.name} will be signed out everywhere and won't be able to sign in. Their records are kept.` : `${toggling.name} will be able to sign in again.`}</p>}
      />
      <ConfirmDialog
        isOpen={Boolean(resetting)}
        title="Reset password"
        confirmLabel="Generate new password"
        loading={busy}
        onConfirm={resetPassword}
        onClose={() => setResetting(null)}
        message={resetting && <p>Generate a new temporary password for {resetting.name}? Their current password stops working immediately.</p>}
      />
    </div>
  );
}

function UserForm({ open, user, onClose, onSaved }: { open: boolean; user: ManagedUserDto | null; onClose: () => void; onSaved: (u: ManagedUserDto, tempPassword?: string) => void }) {
  const isOpen = open || Boolean(user);
  const [v, setV] = useState({ name: '', email: '', phone: '', role: 'STAFF', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setErrors({});
    setError('');
    setV(user ? { name: user.name, email: user.email, phone: user.phone, role: user.role, password: '' } : { name: '', email: '', phone: '', role: 'STAFF', password: '' });
  }, [user, open]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (user) {
        const res = await api.patch<ManagedUserDto>(`/users/${user.id}`, { name: v.name, email: v.email, phone: v.phone, role: v.role });
        onSaved(res.data);
      } else {
        const res = await api.post<ManagedUserDto>('/users', { name: v.name, email: v.email, phone: v.phone, role: v.role, password: v.password || undefined });
        onSaved(res.data, res.data.temporaryPassword);
      }
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={isOpen} title={user ? `Edit ${user.name}` : 'Add admin or staff account'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <TextField label="Full name" required value={v.name} onChange={set('name')} error={errors.name} />
        <TextField label="Email" type="email" required value={v.email} onChange={set('email')} error={errors.email} />
        <TextField label="Phone" required value={v.phone} onChange={set('phone')} error={errors.phone} />
        <SelectField label="Role" value={v.role} onChange={set('role')} error={errors.role} hint="Changing a role signs the user out so the new permissions apply immediately.">
          <option value="STAFF">Staff</option>
          <option value="ADMIN">Admin</option>
        </SelectField>
        {!user && <TextField label="Initial password" type="password" autoComplete="new-password" value={v.password} onChange={set('password')} error={errors.password} hint="Leave blank to generate a temporary password." />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} icon={<Users className="h-4 w-4" />}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
