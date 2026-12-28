import { useLocation, NavLink } from 'react-router-dom';
import { Home, Wrench, Droplets, BarChart2, Settings2 } from 'lucide-react';
import { useGarage } from '../../context/GarageContext';
import { useDisplayMode } from '../../context/DisplayModeContext';

const TABS = [
  { to: '/',            icon: Home,      label: 'Home',     exact: true  },
  { to: '/maintenance', icon: Wrench,    label: 'Service',  exact: false },
  { to: '/fuel',        icon: Droplets,  label: 'Fuel',     exact: false },
  { to: '/reports',     icon: BarChart2, label: 'Reports',  exact: false },
  { to: '/settings',    icon: Settings2, label: 'Settings', exact: false },
] as const;

export default function BottomNav() {
  const location = useLocation();
  const { urgentCount } = useGarage();
  const { isCarMode, isDesktop } = useDisplayMode();

  if (isCarMode) {
    // 76px vertical machined rail matching ep3-s2k-dash AppDock aesthetic
    return (
      <nav
        className="dock-surface w-[76px] flex-shrink-0 h-full border-r border-[#2a2118] flex flex-col justify-between p-1.5 gap-1.5"
        aria-label="Primary navigation"
      >
        {TABS.map(({ to, icon: Icon, label, exact }) => {
          const active = exact ? location.pathname === to : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className={`relative flex-1 min-h-[60px] rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors ${
                active
                  ? 'bg-[#21150b] border-[#ff9d1c]/65 text-[#ffc966]'
                  : 'bg-[#13110e] border-[#251f19] text-stone-400 active:bg-[#191511]'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full bg-[#ff9d1c]" />
              )}
              <div className="relative">
                <Icon
                  size={20}
                  className={active ? 'text-[#ff9d1c] nav-icon-active' : 'text-stone-400'}
                  strokeWidth={active ? 2.3 : 1.8}
                />
                {to === '/maintenance' && urgentCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-ios-red text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {urgentCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono font-semibold leading-none">{label}</span>
            </NavLink>
          );
        })}
      </nav>
    );
  }

  if (isDesktop) {
    return (
      <nav
        className="w-56 flex-shrink-0 h-full border-r border-stone-200 dark:border-[#2a2118] bg-white/85 dark:bg-[#0d0a08] flex flex-col p-4 gap-2"
        aria-label="Primary navigation"
      >
        <div className="px-2 pb-4 mb-2 border-b border-stone-200 dark:border-[#2a2118]">
          <p className="text-base font-bold font-mono tracking-wider text-stone-900 dark:text-s2k-bright">
            MOTOTRACK
          </p>
          <p className="text-[11px] font-mono text-stone-500 mt-0.5">Vehicle Utility</p>
        </div>
        {TABS.map(({ to, icon: Icon, label, exact }) => {
          const active = exact ? location.pathname === to : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? 'bg-ios-blue/15 text-ios-blue border border-ios-blue/35'
                  : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-[#191511]'
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.4 : 1.8} />
              <span>{label}</span>
              {to === '/maintenance' && urgentCount > 0 && (
                <span className="ml-auto px-1.5 py-0.5 rounded-full bg-ios-red text-white text-[10px] font-mono font-bold">
                  {urgentCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      className="relative flex-shrink-0 bg-white/95 dark:bg-[#0d0a08] border-t border-stone-200 dark:border-[#2a2118]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Primary navigation"
    >
      <div className="flex h-14 items-center max-w-lg mx-auto">
        {TABS.map(({ to, icon: Icon, label, exact }) => {
          const active = exact ? location.pathname === to : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 h-full"
            >
              <div className="relative">
                <Icon
                  size={22}
                  className={`${active ? 'text-ios-blue nav-icon-active' : 'text-stone-500'}`}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                {to === '/maintenance' && urgentCount > 0 && (
                  <span className="absolute -top-0.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-ios-red text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {urgentCount}
                  </span>
                )}
              </div>
              <span className={`text-[10px] font-medium ${active ? 'text-ios-blue' : 'text-stone-500'}`}>
                {label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
