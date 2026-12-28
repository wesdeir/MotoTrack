import BottomNav from './BottomNav';
import { useSwipeNavigation } from '../../hooks/useSwipeNavigation';
import { useDisplayMode } from '../../context/DisplayModeContext';

export default function AppShell({ children }: { children: React.ReactNode }) {
  useSwipeNavigation();
  const { isCarMode, isDesktop } = useDisplayMode();

  if (isCarMode || isDesktop) {
    return (
      <div className="fixed inset-0 flex flex-row bg-transparent overflow-hidden">
        <BottomNav />
        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto scroll-area">
          <div className={isCarMode ? 'h-full w-full' : 'max-w-5xl mx-auto h-full w-full'}>
            {children}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-transparent overflow-hidden">
      <main className="flex-1 min-h-0 overflow-y-auto scroll-area">
        <div className="max-w-lg mx-auto h-full w-full">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
