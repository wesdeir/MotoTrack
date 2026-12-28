import { ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import type { ReminderWithStatus, Vehicle } from '../../models';
import { StatusBadge } from '../ui/Badge';
import { formatOdometer, formatDate } from '../../utils/formatters';
import { CategoryIcon } from '../../utils/categoryIcon';

const PROGRESS_COLOR: Record<string, string> = {
  overdue: 'bg-ios-red',
  'due-now': 'bg-ios-orange',
  'due-soon': 'bg-ios-yellow',
  'needs-baseline': 'bg-stone-400',
  ok: 'bg-ios-blue',
};

function buildSubtext(r: ReminderWithStatus, units: Vehicle['units']): string {
  if (r.status === 'needs-baseline') {
    return 'Tap to log service or set baseline';
  }

  const parts: string[] = [];

  if (r.kmUntilDue != null) {
    if (r.kmUntilDue <= 0) {
      parts.push(`${formatOdometer(-r.kmUntilDue, units)} overdue`);
    } else {
      parts.push(`${formatOdometer(r.kmUntilDue, units)} left`);
    }
  }

  if (r.daysUntilDue != null) {
    if (r.daysUntilDue <= 0) {
      const abs = Math.abs(r.daysUntilDue);
      parts.push(`${abs}d overdue`);
    } else if (r.daysUntilDue < 60) {
      parts.push(`${r.daysUntilDue}d left`);
    } else if (r.estimatedDueDate) {
      parts.push(`due ${formatDate(r.estimatedDueDate)}`);
    }
  } else if (r.estimatedDueDate && r.kmUntilDue != null && r.kmUntilDue > 0) {
    parts.push(`est. ${format(r.estimatedDueDate, 'MMM d, yyyy')}`);
  }

  return parts.join(' · ') || 'Active';
}

export default function ReminderCard({
  reminder,
  units = 'km',
  onClick,
  lastServiceShop,
}: {
  reminder: ReminderWithStatus;
  units?: Vehicle['units'];
  onClick?: () => void;
  lastServiceShop?: string;
}) {
  const subtext = buildSubtext(reminder, units);
  const pct = Math.max(0, Math.min(100, reminder.progressPercent ?? 0));
  const interactive = !!onClick;

  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`car-touch w-full flex items-center gap-3 px-4 py-3 text-left ${
        interactive ? 'cursor-pointer active:bg-stone-100 dark:active:bg-[#1a140f]' : ''
      }`}
    >
      <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-[#1a140f] dark:border dark:border-[#302317] flex items-center justify-center flex-shrink-0">
        <CategoryIcon category={reminder.serviceType} size={17} className="text-ios-blue" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <p className="text-[14px] font-semibold text-stone-900 dark:text-amber-50 leading-tight">
            {reminder.title}
          </p>
          <StatusBadge status={reminder.status} />
        </div>
        <p className="text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums truncate">
          {subtext}
        </p>
        {lastServiceShop && (
          <p className="text-[11px] text-stone-400 dark:text-stone-500 truncate mt-0.5">
            Last at {lastServiceShop}
          </p>
        )}
        {reminder.progressPercent != null && reminder.status !== 'needs-baseline' && (
          <div className="progress-bar mt-1.5">
            <div
              className={`progress-fill ${PROGRESS_COLOR[reminder.status]}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
      {interactive && (
        <ChevronRight size={16} className="text-stone-400 dark:text-stone-600 flex-shrink-0" />
      )}
    </div>
  );
}
