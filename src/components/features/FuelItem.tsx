import { ChevronRight, Droplets } from 'lucide-react';
import type { FuelRecord, Vehicle } from '../../models';
import {
  formatDateShort,
  formatOdometer,
  formatCurrency,
  formatFuelVolume,
  formatFuelPrice,
  formatEconomy,
} from '../../utils/formatters';

interface FuelItemProps {
  record: FuelRecord;
  vehicle?: Vehicle | null;
  compact?: boolean;
  onClick?: () => void;
  isAnomaly?: boolean;
}

export default function FuelItem({
  record,
  vehicle,
  compact = false,
  onClick,
  isAnomaly,
}: FuelItemProps) {
  const units = vehicle?.units ?? 'km';
  const fuelUnits = vehicle?.fuelUnits ?? 'litres';
  const currency = vehicle?.currency ?? 'CAD';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 hover:bg-stone-50 dark:hover:bg-[#1a140f]/60 active:bg-stone-100 dark:active:bg-[#1a140f] text-left transition-colors ${
        compact ? 'px-3 py-1.5' : 'px-3.5 py-2.5'
      }`}
    >
      <div
        className={`rounded-xl bg-emerald-50 dark:bg-emerald-950/40 dark:border dark:border-emerald-500/30 flex items-center justify-center flex-shrink-0 ${
          compact ? 'w-7 h-7' : 'w-9 h-9'
        }`}
      >
        <Droplets size={compact ? 14 : 17} className="text-ios-green" />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`${compact ? 'text-xs' : 'text-[14px]'} font-semibold font-mono text-stone-900 dark:text-amber-50 leading-tight tabular-nums`}>
          {formatFuelVolume(record.litres, fuelUnits)} · {formatCurrency(record.totalCost, currency)}
          {!record.fullTank && (
            <span className="ml-1.5 text-[10px] font-bold uppercase text-stone-400">partial</span>
          )}
          {record.missedPreviousFill && (
            <span className="ml-1.5 text-[10px] font-bold uppercase text-ios-orange">gap</span>
          )}
        </p>
        <p className={`${compact ? 'text-[10px]' : 'text-xs'} font-mono text-stone-500 dark:text-stone-400 mt-0.5 leading-snug tabular-nums`}>
          <span className="whitespace-nowrap">{formatDateShort(record.date)}</span>
          {' · '}
          <span className="whitespace-nowrap">{formatOdometer(record.odometer, units)}</span>
          {!compact && record.pricePerLitre && (
            <span className="whitespace-nowrap text-stone-400 dark:text-stone-500">
              {' · '}
              {formatFuelPrice(record.pricePerLitre, fuelUnits, currency)}
            </span>
          )}
        </p>
      </div>
      <div className="flex-shrink-0 flex items-center gap-1">
        {record.lPer100km != null ? (
          <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-mono font-bold text-ios-blue tabular-nums`}>
            {formatEconomy(record.lPer100km, units, fuelUnits)}
          </span>
        ) : (
          <span className="text-xs font-mono text-stone-500">—</span>
        )}
        {isAnomaly && (
          <span className="px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
            HIGH
          </span>
        )}
        {onClick && !compact && <ChevronRight size={14} className="text-stone-400 dark:text-stone-600" />}
      </div>
    </button>
  );
}
