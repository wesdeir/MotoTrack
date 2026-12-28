import type { ReminderStatus, MaintenanceCategory } from '../../models';
import { CATEGORY_LABELS } from '../../models';

const STATUS_CONFIG: Record<ReminderStatus, { label: string; cls: string }> = {
  overdue: {
    label: 'Overdue',
    cls: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400 dark:border dark:border-red-500/40',
  },
  'due-now': {
    label: 'Due Now',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 dark:border dark:border-amber-400/50',
  },
  'due-soon': {
    label: 'Due Soon',
    cls: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border dark:border-yellow-500/35',
  },
  'needs-baseline': {
    label: 'Set Baseline',
    cls: 'bg-stone-200 text-stone-700 dark:bg-[#231b14] dark:text-stone-300 dark:border dark:border-[#3e2f21]',
  },
  ok: {
    label: 'OK',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border dark:border-emerald-500/35',
  },
};

export function StatusBadge({ status }: { status: ReminderStatus }) {
  const { label, cls } = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-tight flex-shrink-0 ${cls}`}>
      {label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: MaintenanceCategory }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 border border-stone-200 text-stone-600 dark:bg-[#1a140f] dark:border-[#302317] dark:text-stone-400">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
