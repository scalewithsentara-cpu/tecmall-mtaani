import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { SetupNotice } from '../ui/SetupNotice';

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SetupNotice />
      <TopBar />
      {/* Bottom padding keeps content clear of the mobile tab bar. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 lg:pb-12">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
