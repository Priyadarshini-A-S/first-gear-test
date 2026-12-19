import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo';
import Sidebar from './Sidebar';

export default function MainLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#FFF7E6] text-[#2D3A47]">
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        {/* Compact mobile-only drawer trigger (hidden on desktop lg+) */}
        <div className="flex h-14 items-center justify-between border-b border-[#E4DCCB] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex items-center gap-2 rounded-lg p-2 text-[#2D3A47] hover:bg-[#FFF7E6] transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span className="text-sm font-semibold">Menu</span>
          </button>
          <BrandLogo />
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:px-7 lg:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
