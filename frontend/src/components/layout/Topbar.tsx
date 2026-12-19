import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { getNavItemByPath } from '../../config/navigation';
import { ROLE_META } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export default function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { user } = useAuth();
  const location = useLocation();

  const currentNav = getNavItemByPath(user?.role, location.pathname);
  const pageTitle = currentNav?.label || 'Dashboard';
  const roleInfo = user ? ROLE_META[user.role] : undefined;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] transition-colors lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-[#0F172A] sm:text-lg">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-slate-500 sm:inline">
          {user?.email}
        </span>
        {roleInfo && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${roleInfo.badgeClass}`}
          >
            {roleInfo.label}
          </span>
        )}
      </div>
    </header>
  );
}
