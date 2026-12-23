import { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { WhatsAppButton } from './WhatsAppButton';
import { SetupNotice } from '../ui/SetupNotice';

/** Opening a new page (e.g. a product from the grid) starts at its top. Back keeps the browser's own position. */
function ScrollToTopOnNewPage() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTopOnNewPage />
      <SetupNotice />
      <TopBar />
      {/* Bottom padding keeps content clear of the mobile tab bar and the WhatsApp button. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-40 pt-5 lg:pb-24">
        <Outlet />
      </main>
      <WhatsAppButton />
      <BottomNav />
    </div>
  );
}
