import { useDisplayMode } from '../../context/DisplayModeContext';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  const { isCarMode } = useDisplayMode();

  return (
    <div
      className={`flex items-center justify-between px-4 border-b border-stone-200/80 dark:border-[#2a1f16] bg-white/90 dark:bg-[#070605] flex-shrink-0 ${
        isCarMode ? 'py-2' : 'pb-2.5'
      }`}
      style={isCarMode ? undefined : { paddingTop: `calc(0.85rem + var(--safe-top))` }}
    >
      <div className="min-w-0 flex-1 flex items-baseline gap-2.5 flex-wrap">
        <h1
          className={`font-bold text-stone-900 dark:text-s2k-bright leading-tight ${
            isCarMode ? 'text-base font-mono uppercase tracking-wider' : 'text-[22px]'
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs font-mono text-stone-500 dark:text-stone-400 truncate">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex-shrink-0 ml-3">{action}</div>}
    </div>
  );
}
