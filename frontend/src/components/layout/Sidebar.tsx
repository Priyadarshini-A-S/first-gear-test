import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import RoleBadge from '../common/RoleBadge';
import { getNavigationForRole } from '../../config/navigation';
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
  const location = useLocation();

  const navItems = getNavigationForRole(user?.role);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    'fleet-management': location.pathname.startsWith('/fleet'),
  }));

  useEffect(() => {
    if (location.pathname.startsWith('/fleet')) {
      setOpenGroups((prev) => ({ ...prev, 'fleet-management': true }));
    }
  }, [location.pathname]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (mobile = false) => {
    const collapsed = !mobile && isCollapsed;

    return (
      <div
        className={`flex h-full flex-col bg-[#2D3A47] text-[#FFF7E6] shadow-md ${
          mobile ? '' : collapsed ? 'rounded-3xl' : 'rounded-l-3xl'
        }`}
      >
        {/* Top brand bar & collapse/close control */}
        <div
          className={`flex shrink-0 items-center px-5 pt-4 pb-2 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <BrandLogo collapsed={collapsed} lightText />

          {mobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {!mobile && collapsed && (
          <div className="flex shrink-0 justify-center pb-1">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="rounded-lg p-1.5 text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Centered Profile Section at the Top (no divider lines) */}
        <div
          className={`shrink-0 px-4 ${
            collapsed ? 'py-2.5 flex justify-center' : 'pt-3 pb-3 text-center'
          }`}
        >
          <div
            className={`mx-auto flex items-center justify-center rounded-full bg-[#B46A72] font-bold text-white ring-2 ring-[#F7C8D3]/60 ${
              collapsed ? 'h-9 w-9 text-xs' : 'h-10 w-10 text-xs'
            }`}
          >
            {getInitials(user?.name)}
          </div>

          {!collapsed && (
            <div className="mt-2 min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {user?.name}
              </p>
              <p className="truncate text-[11px] text-[#FFF7E6]/90">
                {user?.email}
              </p>
              {user?.role && (
                <div className="mt-1.5 flex justify-center">
                  <RoleBadge role={user.role} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Section (aligned icons, balanced spacing, zero visible scrollbar) */}
        <nav
          aria-label="Main navigation"
          className={`no-scrollbar flex-1 py-1 space-y-0.5 overflow-y-auto ${
            mobile
              ? 'px-3'
              : `flex flex-col justify-start ${
                  collapsed ? 'px-3' : 'pl-3 pr-0'
                }`
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;

            if (item.children && item.children.length > 0 && !collapsed) {
              const isGroupActive = item.children.some(
                (child) => location.pathname === child.path
              );
              const isExpanded = Boolean(openGroups[item.key]);

              return (
                <div key={item.key} className="space-y-0.5">
                  <button
                    type="button"
                    data-tour={`nav-${item.key}`}
                    title={item.description || item.label}
                    onClick={() => toggleGroup(item.key)}
                    aria-expanded={isExpanded}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                      mobile ? 'rounded-xl' : 'mr-3 rounded-xl'
                    } ${
                      isGroupActive
                        ? 'bg-white/10 text-white font-semibold'
                        : 'text-[#FFF7E6] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${
                          isGroupActive ? 'text-white' : 'text-[#FFF7E6]/85'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="ml-3 pl-2.5 border-l border-[#FFF7E6]/15 space-y-0.5">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.key}
                          to={child.path}
                          onClick={mobile ? onCloseMobile : undefined}
                          className={({ isActive }) =>
                            mobile
                              ? `flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                                  isActive
                                    ? 'bg-[#FFF7E6] text-[#2D3A47] font-semibold'
                                    : 'text-[#FFF7E6]/85 hover:bg-white/10 hover:text-white'
                                }`
                              : `relative flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                                  isActive
                                    ? 'rounded-l-full bg-[#FFF7E6] text-[#2D3A47] font-semibold'
                                    : 'mr-3 rounded-xl text-[#FFF7E6]/85 hover:bg-white/10 hover:text-white'
                                }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <span
                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                  isActive ? 'bg-[#B46A72]' : 'bg-[#FFF7E6]/50'
                                }`}
                              />
                              <span className="truncate">{child.label}</span>
                            </>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.key}
                to={item.path}
                data-tour={mobile ? undefined : `nav-${item.key}`}
                onClick={mobile ? onCloseMobile : undefined}
                title={collapsed ? `${item.label}: ${item.description || ''}` : item.description}
                className={({ isActive }) =>
                  collapsed
                    ? `group flex items-center justify-center rounded-xl px-2 py-2 text-[14px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#FFF7E6] text-[#2D3A47] font-semibold shadow-xs'
                          : 'text-[#FFF7E6] hover:bg-white/10 hover:text-white'
                      }`
                    : mobile
                      ? `group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition-colors ${
                          isActive
                            ? 'bg-[#FFF7E6] text-[#2D3A47] font-semibold shadow-xs'
                            : 'text-[#FFF7E6] hover:bg-white/10 hover:text-white'
                        }`
                      : `group relative flex items-center gap-3 px-2.5 py-2 text-[14px] font-medium transition-colors ${
                          isActive
                            ? 'rounded-l-full bg-[#FFF7E6] text-[#2D3A47] font-semibold'
                            : 'mr-3 rounded-xl text-[#FFF7E6] hover:bg-white/10 hover:text-white'
                        }`
                }
              >
                {({ isActive }) => (
                  <>
                    {!mobile && !collapsed && isActive && (
                      <>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-4 right-0 h-4 w-4 bg-[radial-gradient(circle_at_0_0,transparent_16px,#FFF7E6_16.5px)]"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -bottom-4 right-0 h-4 w-4 bg-[radial-gradient(circle_at_0_100%,transparent_16px,#FFF7E6_16.5px)]"
                        />
                      </>
                    )}
                    <Icon
                      className={`h-[16px] w-[16px] shrink-0 transition-colors ${
                        isActive
                          ? 'text-[#B46A72]'
                          : 'text-[#FFF7E6]/85 group-hover:text-white'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Logout Section at the Bottom (aligned with nav icons) */}
        <div className="shrink-0 p-3 pt-2">
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-[14px] font-medium text-[#FFF7E6] hover:bg-white/10 hover:text-white transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-[17px] w-[17px] shrink-0 text-[#F7C8D3]" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 p-3 pr-0 transition-all duration-200 ${
          isCollapsed ? 'w-[92px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-3 h-[calc(100vh-1.5rem)]">
          {sidebarContent(false)}
        </div>
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#2D3A47]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
