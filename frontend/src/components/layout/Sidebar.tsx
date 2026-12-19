import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { getNavigationForRole } from '../../config/navigation';
import { ROLE_META } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

function getInitials(name = ''): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = getNavigationForRole(user?.role);
  const roleInfo = (user && ROLE_META[user.role]) || {
    label: user?.role || 'User',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (mobile = false) => {
    const collapsed = !mobile && isCollapsed;

    return (
      <div className="flex h-full flex-col bg-white border-r border-slate-200/90">
        {/* Top branding & collapse/close control */}
        <div
          className={`flex h-16 items-center border-b border-slate-200/80 px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <BrandLogo collapsed={collapsed} />

          {mobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {!mobile && collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation links */}
        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.key}
                to={item.path}
                onClick={mobile ? onCloseMobile : undefined}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    collapsed ? 'justify-center px-2' : ''
                  } ${
                    isActive
                      ? 'bg-teal-50/90 text-[#0D9488]'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0F172A]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive
                          ? 'text-[#0D9488]'
                          : 'text-slate-400 group-hover:text-slate-700'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom user profile & logout */}
        <div className="border-t border-slate-200/80 p-3">
          <div
            className={`flex items-center gap-3 rounded-lg px-2 py-2 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F172A] text-xs font-semibold text-white">
              {getInitials(user?.name)}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#0F172A]">
                  {user?.name}
                </p>
                <span
                  className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${roleInfo.badgeClass}`}
                >
                  {roleInfo.label}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-rose-600 transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop fixed/collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
