import { useMemo } from 'react';
import { Droplets, Wrench, Paperclip } from 'lucide-react';
import { format } from 'date-fns';
import type { MaintenanceRecord, FuelRecord, Vehicle } from '../../models';
import {
  formatDateShort,
  formatOdometer,
  formatCurrency,
  formatFuelVolume,
  formatEconomy,
} from '../../utils/formatters';
import { CategoryIcon } from '../../utils/categoryIcon';
import EmptyState from '../../components/ui/EmptyState';

type TimelineEntry =
  | { type: 'maintenance'; id: string; date: Date; record: MaintenanceRecord }
  | { type: 'fuel'; id: string; date: Date; record: FuelRecord };

type MonthGroup = {
  key: string;
  label: string;
  entries: TimelineEntry[];
};

interface TimelineViewProps {
  vehicle?: Vehicle | null;
  maintenanceRecords: MaintenanceRecord[];
  fuelRecords: FuelRecord[];
  onEditMaintenance: (r: MaintenanceRecord) => void;
  onEditFuel?: (r: FuelRecord) => void;
  onViewReceipt?: (r: MaintenanceRecord) => void;
}

export default function TimelineView({
  vehicle,
  maintenanceRecords,
  fuelRecords,
  onEditMaintenance,
  onEditFuel,
  onViewReceipt,
}: TimelineViewProps) {
  const units = vehicle?.units ?? 'km';
  const fuelUnits = vehicle?.fuelUnits ?? 'litres';
  const currency = vehicle?.currency ?? 'CAD';

  const groups: MonthGroup[] = useMemo(() => {
    const all: TimelineEntry[] = [
      ...maintenanceRecords.map((r) => ({
        type: 'maintenance' as const,
        id: r.id,
        date: new Date(r.date),
        record: r,
      })),
      ...fuelRecords.map((r) => ({
        type: 'fuel' as const,
        id: r.id,
        date: new Date(r.date),
        record: r,
      })),
    ];

    all.sort((a, b) => b.date.getTime() - a.date.getTime());

    const map = new Map<string, TimelineEntry[]>();
    for (const entry of all) {
      const y = entry.date.getFullYear();
      const m = String(entry.date.getMonth() + 1).padStart(2, '0');
      const key = `${y}-${m}`;
      const bucket = map.get(key) ?? [];
      bucket.push(entry);
      map.set(key, bucket);
    }

    return Array.from(map.entries()).map(([key, entries]) => {
      const [year, month] = key.split('-');
      const d = new Date(Number(year), Number(month) - 1, 1);
      return { key, label: format(d, 'MMMM yyyy'), entries };
    });
  }, [maintenanceRecords, fuelRecords]);

  if (maintenanceRecords.length === 0 && fuelRecords.length === 0) {
    return (
      <EmptyState
        icon={Wrench}
        title="No history yet"
        description="Your maintenance and fuel records will appear here."
      />
    );
  }

  return (
    <div className="py-2">
      {groups.map((group) => (
        <div key={group.key}>
          <div className="flex items-center gap-3 px-2 py-2.5">
            <div className="h-px flex-1 bg-stone-200 dark:bg-[#2a1f16]" />
            <span className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider flex-shrink-0">
              {group.label}
            </span>
            <div className="h-px flex-1 bg-stone-200 dark:bg-[#2a1f16]" />
          </div>

          {group.entries.map((entry, i) => {
            const isLast = i === group.entries.length - 1;
            const isMaint = entry.type === 'maintenance';
            return (
              <div key={entry.id} className="flex px-2">
                <div className="relative flex flex-col items-center mr-3 flex-shrink-0">
                  <div
                    className={`mt-2.5 w-8 h-8 rounded-full flex items-center justify-center z-10 border ${
                      isMaint
                        ? 'bg-stone-100 border-stone-200 dark:bg-[#1a140f] dark:border-[#3a2b1d]'
                        : 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-500/35'
                    }`}
                  >
                    {isMaint ? (
                      <CategoryIcon category={entry.record.category} size={15} className="text-ios-blue" />
                    ) : (
                      <Droplets size={15} className="text-ios-green" />
                    )}
                  </div>
                  {!isLast && <div className="w-px flex-1 bg-stone-200 dark:bg-[#2a1f16] mt-1" />}
                </div>

                <div className="flex-1 pb-2.5 pt-2 min-w-0 flex items-start gap-2">
                  {isMaint ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditMaintenance(entry.record)}
                        className="flex-1 min-w-0 text-left rounded-xl px-1.5 py-1 hover:bg-stone-100 dark:hover:bg-[#1a140f] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-stone-900 dark:text-amber-50 leading-snug">
                              {entry.record.title}
                            </p>
                            <p className="text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums mt-0.5 truncate">
                              {formatDateShort(entry.record.date)} · {formatOdometer(entry.record.odometer, units)}
                              {entry.record.shop ? ` · ${entry.record.shop}` : ''}
                            </p>
                          </div>
                          {entry.record.totalCost > 0 && (
                            <span className="text-xs font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums flex-shrink-0">
                              {formatCurrency(entry.record.totalCost, currency)}
                            </span>
                          )}
                        </div>
                      </button>
                      {entry.record.receiptImage && onViewReceipt && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(entry.record)}
                          className="p-2 text-ios-blue hover:bg-ios-blue/10 rounded-lg flex-shrink-0"
                          aria-label="View receipt"
                        >
                          <Paperclip size={14} />
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEditFuel?.(entry.record)}
                      className="flex-1 min-w-0 text-left rounded-xl px-1.5 py-1 hover:bg-stone-100 dark:hover:bg-[#1a140f] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold font-mono text-stone-900 dark:text-amber-50 tabular-nums">
                            {formatFuelVolume(entry.record.litres, fuelUnits)} · {formatCurrency(entry.record.totalCost, currency)}
                            {!entry.record.fullTank && (
                              <span className="ml-1.5 text-[10px] font-bold uppercase text-stone-400">partial</span>
                            )}
                          </p>
                          <p className="text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                            {formatDateShort(entry.record.date)} · {formatOdometer(entry.record.odometer, units)}
                          </p>
                        </div>
                        {entry.record.lPer100km != null && (
                          <span className="text-xs font-mono font-bold text-ios-blue tabular-nums flex-shrink-0">
                            {formatEconomy(entry.record.lPer100km, units, fuelUnits)}
                          </span>
                        )}
                      </div>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
