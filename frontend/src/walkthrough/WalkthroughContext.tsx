import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { driver } from 'driver.js';
import type { DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import './walkthrough.css';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Tour } from './tours';
import { PAGE_TOURS, WELCOME_TOURS } from './tours';

interface WalkthroughState {
  completed: Record<string, string>;
  dismissed: Record<string, string>;
}

interface WalkthroughContextValue {
  /** Starts the guide for the current page (or the role's welcome tour on the dashboard). */
  startPageGuide: () => void;
  startWelcome: () => void;
  hasPageGuide: boolean;
  resetAll: () => Promise<void>;
  enabled: boolean;
  setEnabled: (v: boolean) => void;
}

const Ctx = createContext<WalkthroughContextValue | null>(null);
const AUTO_KEY = 'firstgear_walkthrough_auto';

function toSteps(tour: Tour): DriveStep[] {
  return tour.steps.map((s) => {
    const el = s.element ? document.querySelector(`[data-tour="${s.element}"]`) : null;
    // Only anchor to elements that are actually visible (e.g. sidebar is hidden on mobile).
    const visible = el instanceof HTMLElement && el.offsetParent !== null;
    return {
      element: visible ? (el as HTMLElement) : undefined,
      popover: { title: s.title, description: s.description, side: 'bottom', align: 'start' },
    };
  });
}

/**
 * Shows each user's role welcome tour on first sign-in and a short guide the first
 * time they open key workflow pages. Progress is stored per user on the server.
 * Tours never block the app: they can be closed with Esc, the × button or
 * "Skip", and are not shown again once completed or dismissed.
 */
export function WalkthroughProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const [state, setState] = useState<WalkthroughState | null>(null);
  const [enabled, setEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const activeRef = useRef<ReturnType<typeof driver> | null>(null);

  useEffect(() => {
    if (!user) return;
    api
      .get<WalkthroughState>('/me/walkthrough')
      .then(setState)
      .catch(() => setState({ completed: {}, dismissed: {} }));
  }, [user]);

  const record = useCallback(async (tourId: string, result: 'completed' | 'dismissed') => {
    setState((prev) => (prev ? { ...prev, [result]: { ...prev[result], [tourId]: new Date().toISOString() } } : prev));
    try {
      await api.put('/me/walkthrough', { tourId, state: result });
    } catch {
      // Non-critical: worst case the tour shows again next time.
    }
  }, []);

  const run = useCallback(
    (tour: Tour) => {
      activeRef.current?.destroy();
      const steps = toSteps(tour);
      let finished = false;
      const d = driver({
        showProgress: steps.length > 1,
        allowClose: true,
        overlayClickBehavior: 'close',
        smoothScroll: true,
        stagePadding: 6,
        popoverClass: 'firstgear-tour',
        nextBtnText: 'Next',
        prevBtnText: 'Back',
        doneBtnText: 'Done',
        progressText: '{{current}} of {{total}}',
        steps,
        onNextClick: () => {
          if (!d.hasNextStep()) finished = true;
          d.moveNext();
        },
        onDestroyed: () => {
          activeRef.current = null;
          record(tour.id, finished ? 'completed' : 'dismissed');
        },
      });
      activeRef.current = d;
      d.drive();
    },
    [record]
  );

  const role = user?.role;
  const pageTour = role ? PAGE_TOURS[location.pathname]?.[role] : undefined;
  const welcome = role ? WELCOME_TOURS[role] : undefined;

  // Auto-start on first visit (after the page has rendered its anchors).
  useEffect(() => {
    if (!state || !role || !enabled) return undefined;
    const seen = (id: string) => Boolean(state.completed[id] || state.dismissed[id]);
    const candidate = location.pathname === '/dashboard' ? welcome : pageTour;
    if (!candidate || seen(candidate.id)) return undefined;
    const timer = setTimeout(() => {
      if (!activeRef.current) run(candidate);
    }, 900);
    return () => clearTimeout(timer);
  }, [state, role, enabled, location.pathname, pageTour, welcome, run]);

  // Close an open tour when navigating away.
  useEffect(() => () => activeRef.current?.destroy(), [location.pathname]);

  const value: WalkthroughContextValue = {
    startPageGuide: () => {
      const tour = location.pathname === '/dashboard' ? welcome : pageTour || welcome;
      if (tour) run(tour);
    },
    startWelcome: () => welcome && run(welcome),
    hasPageGuide: Boolean(pageTour || location.pathname === '/dashboard'),
    resetAll: async () => {
      await api.put('/me/walkthrough', { tourId: 'all', state: 'reset' });
      setState({ completed: {}, dismissed: {} });
    },
    enabled,
    setEnabled: (v) => {
      setEnabledState(v);
      try {
        localStorage.setItem(AUTO_KEY, v ? 'on' : 'off');
      } catch {
        /* ignore */
      }
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWalkthrough(): WalkthroughContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useWalkthrough must be used inside WalkthroughProvider');
  return v;
}
