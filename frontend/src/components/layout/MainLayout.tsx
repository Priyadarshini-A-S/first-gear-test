import { useState } from 'react';
import { Compass, Menu } from 'lucide-react';
import { Outlet, useLocation } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo';
import Sidebar from './Sidebar';
import { WalkthroughProvider, useWalkthrough } from '../../walkthrough/WalkthroughContext';
import { PAGE_HELP } from '../../walkthrough/tours';

function GuideBar() {
  const { startPageGuide, hasPageGuide } = useWalkthrough();
  const { pathname } = useLocation();
  const help = PAGE_HELP[pathname];
  if (!help && !hasPageGuide) return null;
  return (
    <div className="mb-4 flex items-center justify-end gap-3">
      {help && <p className="hidden text-xs text-[#374151] md:block">{help}</p>}
      {hasPageGuide && (
        <button
          type="button"
          onClick={startPageGuide}
          data-tour="guide-button"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DCCB] bg-white px-3 py-1.5 text-xs font-semibold text-[#2D3A47] hover:bg-[#F7C8D3]/40 cursor-pointer"
          aria-label="Show the guided tour for this page"
        >
          <Compass className="h-3.5 w-3.5" /> Guide
        </button>
      )}
    </div>
  );
}

export default function MainLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <WalkthroughProvider>
      <div className="flex min-h-screen bg-[#FFF7E6] text-[#2D3A47]">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm">
          Skip to content
        </a>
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

          <main id="main-content" className="flex-1 p-4 sm:p-6 lg:px-7 lg:py-6">
            <GuideBar />
            <Outlet />
          </main>
        </div>
      </div>
    </WalkthroughProvider>
  );
}
