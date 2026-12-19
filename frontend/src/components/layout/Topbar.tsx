import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import RoleBadge from '../common/RoleBadge';
import { getNavItemByPath } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export default function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { user } = useAuth();
  const location = useLocation();

  const currentNav = getNavItemByPath(user?.role, location.pathname);
  const pageTitle = currentNav?.label || 'Dashboard';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] transition-colors lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-base font-semibold tracking-tight text-[#0F172A] sm:text-lg">
          {pageTitle}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="hidden text-sm text-slate-500 sm:inline">
          {user?.email}
        </span>
        {user?.role && <RoleBadge role={user.role} />}
      </div>
    </header>
  );
}
