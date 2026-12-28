import { ChevronRight, Paperclip } from 'lucide-react';
import type { MaintenanceRecord, Vehicle } from '../../models';
import { formatDateShort, formatOdometer, formatCurrency } from '../../utils/formatters';
import { CategoryIcon } from '../../utils/categoryIcon';

interface MaintenanceItemProps {
  record: MaintenanceRecord;
  vehicle?: Vehicle | null;
  compact?: boolean;
  onClick?: () => void;
  onViewReceipt?: () => void;
}

export default function MaintenanceItem({
  record,
  vehicle,
  compact = false,
  onClick,
  onViewReceipt,
}: MaintenanceItemProps) {
  const units = vehicle?.units ?? 'km';
  const currency = vehicle?.currency ?? 'CAD';

  return (
    <div
      className={`flex items-center gap-2.5 hover:bg-stone-50 dark:hover:bg-[#1a140f]/60 transition-colors ${
        compact ? 'px-3 py-1.5' : 'px-3.5 py-2.5'
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
      >
        <div
          className={`rounded-xl bg-stone-100 dark:bg-[#1a140f] dark:border dark:border-[#302317] flex items-center justify-center flex-shrink-0 ${
            compact ? 'w-7 h-7' : 'w-9 h-9'
          }`}
        >
          <CategoryIcon category={record.category} size={compact ? 14 : 17} className="text-ios-blue" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className={`${compact ? 'text-xs' : 'text-[14px]'} font-semibold text-stone-900 dark:text-amber-50 truncate leading-tight`}>
              {record.title}
            </p>
            {record.expenseType === 'mod' && (
              <span className="px-1 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 text-[9px] font-mono font-bold uppercase flex-shrink-0">
                MOD
              </span>
            )}
          </div>
          <p className={`${compact ? 'text-[10px]' : 'text-xs'} font-mono text-stone-500 dark:text-stone-400 mt-0.5 leading-snug tabular-nums`}>
            <span className="whitespace-nowrap">{formatDateShort(record.date)}</span>
            {' · '}
            <span className="whitespace-nowrap">{formatOdometer(record.odometer, units)}</span>
            {!compact && record.shop && (
              <span className="text-stone-400 dark:text-stone-500"> · {record.shop}</span>
            )}
          </p>
        </div>
        <span className={`${compact ? 'text-xs' : 'text-[13px]'} font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums flex-shrink-0`}>
          {formatCurrency(record.totalCost, currency)}
        </span>
      </button>
      {record.receiptImage && onViewReceipt && (
        <button
          type="button"
          onClick={onViewReceipt}
          className="p-1.5 rounded-lg text-ios-blue hover:bg-ios-blue/10 flex-shrink-0"
          aria-label="View receipt"
        >
          <Paperclip size={14} />
        </button>
      )}
      {onClick && !compact && (
        <ChevronRight size={14} className="text-stone-400 dark:text-stone-600 flex-shrink-0 pointer-events-none" />
      )}
    </div>
  );
}
