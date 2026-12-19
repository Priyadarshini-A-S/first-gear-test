import { useLocation } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { getNavItemByPath } from '../config/navigation';
import { ROLE_META } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function ModulePlaceholder() {
  const { user } = useAuth();
  const location = useLocation();

  const activeItem = getNavItemByPath(user?.role, location.pathname);
  const roleInfo = (user && ROLE_META[user.role]) || {
    label: user?.role || 'User',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${roleInfo.badgeClass}`}
          >
            {roleInfo.label}
          </span>
          {activeItem && (
            <span className="text-xs font-medium text-[#374151]">
              / {activeItem.label}
            </span>
          )}
        </div>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#2D3A47]">
          {activeItem?.label || 'Module'}
        </h2>

        <div className="mt-6 flex items-start gap-3.5 rounded-xl border border-dashed border-slate-200 bg-[#FFF7E6] p-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7C8D3]/40 text-[#B46A72]">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-[#2D3A47]">
              {activeItem?.label || 'Module'} Placeholder
            </p>
            <p className="mt-1 text-sm text-[#374151]">
              Detailed features for{' '}
              <span className="font-medium text-slate-700">
                {activeItem?.label || 'this module'}
              </span>{' '}
              will be implemented in a later stage.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
