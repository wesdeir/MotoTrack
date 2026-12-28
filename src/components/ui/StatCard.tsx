import { ChevronRight } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string;
  subValue?: string;
  accent?: 'blue' | 'green' | 'red' | 'orange';
  onClick?: () => void;
}

const ACCENT_CLS = {
  blue: 'text-ios-blue',
  green: 'text-ios-green',
  red: 'text-ios-red',
  orange: 'text-ios-orange',
};

export default function StatCard({ label, value, subValue, accent = 'blue', onClick }: StatCardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onClick={onClick}
      className={`mt-surface relative bg-white/85 border border-stone-200 dark:bg-[#120e0a] dark:border-[#302317] rounded-2xl p-3.5 ${
        onClick ? 'cursor-pointer hover:border-ios-blue/50 active:opacity-80 transition-colors' : ''
      }`}
    >
      {onClick && (
        <ChevronRight size={13} className="absolute top-3 right-2.5 text-stone-400 dark:text-stone-600" />
      )}
      <p className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-wider mb-1 pr-4 truncate">
        {label}
      </p>
      <p className={`text-xl font-mono font-bold leading-tight tabular-nums truncate ${ACCENT_CLS[accent]}`}>
        {value}
      </p>
      {subValue && (
        <p className="text-[11px] font-mono text-stone-500 mt-0.5 truncate">{subValue}</p>
      )}
    </div>
  );
}
