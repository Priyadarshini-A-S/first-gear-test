import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, LifeBuoy, RotateCcw } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import PageHeader from '../components/common/PageHeader';
import { Button, Notice } from '../components/common/ui';
import { getNavigationForRole } from '../config/navigation';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { useWalkthrough } from '../walkthrough/WalkthroughContext';
import { PAGE_TOURS } from '../walkthrough/tours';

export function WalkthroughControls() {
  const { startWelcome, resetAll, enabled, setEnabled } = useWalkthrough();
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    try {
      await resetAll();
      setEnabled(true);
      setMsg({ tone: 'success', text: 'Walkthroughs reset. Page guides will appear again the first time you open each page.' });
    } catch (err) {
      setMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <ContentCard title="Guided walkthrough" icon={Compass}>
      <div className="space-y-4">
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <p className="text-sm text-[#374151]">
          FirstGear shows a short tour the first time you sign in and when you open key pages. Your progress is saved to your account, so it doesn't repeat on other devices.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Compass className="h-4 w-4" />} onClick={startWelcome}>Start welcome tour</Button>
          <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" />} loading={busy} onClick={reset}>Restart all walkthroughs</Button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Show page guides automatically on first visit (this browser)
        </label>
      </div>
    </ContentCard>
  );
}

export default function Help() {
  const { user } = useAuth();
  const nav = getNavigationForRole(user?.role).filter((n) => n.key !== 'help');
  return (
    <div className="mx-auto max-w-5xl space-y-6" data-tour="page-help">
      <PageHeader title="Help & Guides" description="What each page does, plus guided tours you can replay at any time." />
      <WalkthroughControls />
      <ContentCard title="Pages" icon={LifeBuoy} noPadding>
        <ul className="divide-y divide-[#E4DCCB]/60">
          {nav.flatMap((item) => [item, ...(item.children || [])]).map((item) => {
            const hasTour = Boolean(user && PAGE_TOURS[item.path]?.[user.role]);
            return (
              <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="flex items-start gap-3">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-[#B46A72]" aria-hidden />
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    {item.description && <p className="text-xs text-[#374151]">{item.description}</p>}
                  </div>
                </div>
                <Link to={item.path} className="text-xs font-semibold text-[#8B464E] hover:underline">
                  Open{hasTour ? ' (has a guide)' : ''}
                </Link>
              </li>
            );
          })}
        </ul>
      </ContentCard>
      <ContentCard title="Good to know">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#374151]">
          <li>Look for the <strong>?</strong> icons next to fields and headings for short explanations.</li>
          <li>The <strong>Guide</strong> button at the top of a page replays that page's walkthrough.</li>
          <li>Everything you change is saved to the FirstGear server immediately; there is no separate save-all step.</li>
          <li>If something says you don't have permission, your role doesn't include that action. Ask an Admin.</li>
        </ul>
      </ContentCard>
    </div>
  );
}
