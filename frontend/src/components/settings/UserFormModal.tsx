import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ROLE_META, ROLES } from '../../config/roles';
import type { Role } from '../../types/auth';
import type { AccountStatus, ManagedUser, UserFormValues } from '../../types/user';

interface UserFormModalProps {
  isOpen: boolean;
  editingUser: ManagedUser | null;
  canAssignRoles: boolean;
  onClose: () => void;
  onSubmit: (values: UserFormValues) => void;
}

const INITIAL_VALUES: UserFormValues = {
  name: '',
  email: '',
  phone: '',
  role: ROLES.STAFF,
  status: 'active',
  gender: 'MALE',
  qualification: 'LMV',
};

const MANAGEABLE_ROLES: Role[] = [ROLES.STAFF, ROLES.INSTRUCTOR, ROLES.LEARNER];

export default function UserFormModal({
  isOpen,
  editingUser,
  canAssignRoles,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const [values, setValues] = useState<UserFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const isEditingAdmin = editingUser?.role === ROLES.ADMIN;

  useEffect(() => {
    if (!isOpen) return;
    if (editingUser) {
      setValues({
        name: editingUser.name,
        email: editingUser.email,
        phone: editingUser.phone || '',
        role: editingUser.role,
        status: editingUser.status,
        gender: 'MALE',
        qualification: 'LMV',
      });
    } else {
      setValues(INITIAL_VALUES);
    }
    setErrors({});
  }, [isOpen, editingUser]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: { name?: string; email?: string } = {};
    if (!values.name.trim()) {
      nextErrors.name = 'Full name is required.';
    }
    if (!values.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3
            id="user-modal-title"
            className="text-lg font-semibold text-[#2D3A47]"
          >
            {editingUser ? 'Edit User' : 'Add New User'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#374151] hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isEditingAdmin && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Admin role and account status are protected. You can update permitted profile details only.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="user-name"
              className="block text-sm font-medium text-[#2D3A47]"
            >
              Full Name
            </label>
            <input
              id="user-name"
              type="text"
              value={values.name}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, name: e.target.value }));
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g. Jordan Taylor"
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="user-email"
              className="block text-sm font-medium text-[#2D3A47]"
            >
              Email Address
            </label>
            <input
              id="user-email"
              type="email"
              value={values.email}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, email: e.target.value }));
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="jordan@firstgear.com"
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="user-phone"
              className="block text-sm font-medium text-[#2D3A47]"
            >
              Phone{' '}
              <span className="text-xs font-normal text-[#374151]">
                (optional)
              </span>
            </label>
            <input
              id="user-phone"
              type="tel"
              value={values.phone}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="+1 (555) 000-0000"
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="user-role"
                className="block text-sm font-medium text-[#2D3A47]"
              >
                Role
              </label>
              <select
                id="user-role"
                disabled={!canAssignRoles || isEditingAdmin}
                value={values.role}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    role: e.target.value as Role,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-[#374151]"
              >
                {isEditingAdmin ? (
                  <option value={ROLES.ADMIN}>{ROLE_META[ROLES.ADMIN].label}</option>
                ) : (
                  MANAGEABLE_ROLES.map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {ROLE_META[roleKey].label}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="user-status"
                className="block text-sm font-medium text-[#2D3A47]"
              >
                Status
              </label>
              <select
                id="user-status"
                disabled={isEditingAdmin}
                value={values.status}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    status: e.target.value as AccountStatus,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-[#374151]"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {!editingUser && values.role === ROLES.INSTRUCTOR && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-[#FFF7E6] p-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#2D3A47]">
                  Gender (Instructor Profile)
                </label>
                <select
                  value={values.gender || 'MALE'}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, gender: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="MALE">MALE</option>
                  <option value="FEMALE">FEMALE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2D3A47]">
                  Qualification
                </label>
                <input
                  type="text"
                  value={values.qualification || ''}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      qualification: e.target.value,
                    }))
                  }
                  placeholder="e.g. LMV, MCWG"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>
            </div>
          )}

          {!editingUser && (
            <p className="text-[11px] text-[#374151]">
              Account invitation emails and employee password setup will be
              enabled once backend &amp; email services are connected.
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E] transition-colors cursor-pointer"
            >
              {editingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
