import { useMemo, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { subDays, startOfYear } from 'date-fns';
import { BarChart2, Download, FileText } from 'lucide-react';
import { useGarage } from '../context/GarageContext';
import { useTheme } from '../context/ThemeContext';
import { useColorTheme } from '../context/ColorThemeContext';
import { useVehicleFormatters } from '../hooks/useVehicleFormatters';
import {
  calculateSpendByCategory,
  getMonthlyMaintenanceSpend,
} from '../utils/maintenanceCalc';
import {
  calculateAverageFuelEconomy,
  calculateTotalFuelSpend,
  getFuelEconomyByMonth,
  getFuelPriceTrend,
  getMonthlyFuelSpend,
  detectEconomyAnomalies,
} from '../utils/fuelCalc';
import { calculateCostBreakdown } from '../utils/costOfOwnership';
import {
  formatMonthLabel,
  formatMonthLong,
  GAL_TO_L,
} from '../utils/formatters';
import { exportServiceHistoryPDF } from '../utils/pdfExport';
import { exportFuelCsv, exportMaintenanceCsv } from '../utils/csvExport';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';

type TimeRange = '90d' | 'ytd' | '12m' | 'all';
type BreakdownType = 'maintenance' | 'fuel' | 'economy' | 'total';

const RANGE_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: '90d', label: '90D' },
  { value: 'ytd', label: 'YTD' },
  { value: '12m', label: '12M' },
  { value: 'all', label: 'All' },
];

export default function ReportsPage() {
  const { vehicle, maintenance: allMaint, fuel: allFuel, tireSets } = useGarage();
  const { resolvedTheme } = useTheme();
  const { accentHex } = useColorTheme();
  const fmt = useVehicleFormatters(vehicle);
  const dark = resolvedTheme === 'dark';

  const [range, setRange] = useState<TimeRange>('all');
  const [breakdownType, setBreakdownType] = useState<BreakdownType | null>(null);

  const cutoff = useMemo(() => {
    const now = new Date();
    if (range === '90d') return subDays(now, 90).getTime();
    if (range === 'ytd') return startOfYear(now).getTime();
    if (range === '12m') return subDays(now, 365).getTime();
    return 0;
  }, [range]);

  const maintenance = useMemo(
    () => (cutoff ? allMaint.filter((r) => new Date(r.date).getTime() >= cutoff) : allMaint),
    [allMaint, cutoff],
  );
  const fuel = useMemo(
    () => (cutoff ? allFuel.filter((r) => new Date(r.date).getTime() >= cutoff) : allFuel),
    [allFuel, cutoff],
  );

  const breakdown = useMemo(
    () => (vehicle ? calculateCostBreakdown(maintenance, fuel, vehicle.currentOdometer) : null),
    [maintenance, fuel, vehicle],
  );
  const totalFuel = useMemo(() => calculateTotalFuelSpend(fuel), [fuel]);
  const avgEconomy = useMemo(() => calculateAverageFuelEconomy(fuel), [fuel]);
  const anomalyIds = useMemo(() => detectEconomyAnomalies(fuel), [fuel]);
  const recentAnomalyCount = useMemo(
    () => fuel.slice(0, 5).filter((r) => anomalyIds.has(r.id)).length,
    [fuel, anomalyIds],
  );
  const spendByCategory = useMemo(
    () => calculateSpendByCategory(maintenance.filter((r) => r.expenseType !== 'mod')),
    [maintenance],
  );

  const maintMonthly = useMemo(
    () => getMonthlyMaintenanceSpend(maintenance.filter((r) => r.expenseType !== 'mod')),
    [maintenance],
  );
  const fuelMonthly = useMemo(() => getMonthlyFuelSpend(fuel), [fuel]);
  const fuelEconomyMonthly = useMemo(() => getFuelEconomyByMonth(fuel), [fuel]);
  const fuelPriceMonthly = useMemo(() => getFuelPriceTrend(fuel), [fuel]);

  const monthlyData = useMemo(() => {
    const allMonths = Array.from(
      new Set([...maintMonthly.map((m) => m.month), ...fuelMonthly.map((f) => f.month)]),
    ).sort();
    return allMonths.slice(-12).map((month) => ({
      month: formatMonthLabel(month),
      Maint: parseFloat((maintMonthly.find((m) => m.month === month)?.spend ?? 0).toFixed(2)),
      Fuel: parseFloat((fuelMonthly.find((f) => f.month === month)?.spend ?? 0).toFixed(2)),
    }));
  }, [maintMonthly, fuelMonthly]);

  const fuelEconomyData = useMemo(
    () =>
      fuelEconomyMonthly.slice(-12).map((m) => ({
        month: formatMonthLabel(m.month),
        value: parseFloat(fmt.toDisplayEco(m.lPer100km).toFixed(2)),
      })),
    [fuelEconomyMonthly, fmt],
  );

  const fuelPriceData = useMemo(
    () =>
      fuelPriceMonthly.slice(-12).map((m) => ({
        month: formatMonthLabel(m.month),
        price: parseFloat(
          (fmt.fuelUnits === 'gallons' ? m.avgPricePerLitre * GAL_TO_L : m.avgPricePerLitre).toFixed(3),
        ),
      })),
    [fuelPriceMonthly, fmt.fuelUnits],
  );

  const breakdownData = useMemo(() => {
    if (!breakdownType) return null;
    if (breakdownType === 'maintenance') {
      return {
        title: 'Maintenance & Repairs by Month',
        rows: [...maintMonthly].reverse().map((m) => ({ label: formatMonthLong(m.month), value: fmt.formatMoney(m.spend) })),
      };
    }
    if (breakdownType === 'fuel') {
      return {
        title: 'Fuel Spend by Month',
        rows: [...fuelMonthly].reverse().map((m) => ({ label: formatMonthLong(m.month), value: fmt.formatMoney(m.spend) })),
      };
    }
    if (breakdownType === 'economy') {
      return {
        title: 'Fuel Economy by Month',
        rows: [...fuelEconomyMonthly].reverse().map((m) => ({
          label: formatMonthLong(m.month),
          value: fmt.formatEco(m.lPer100km),
        })),
      };
    }
    const mMap = Object.fromEntries(maintMonthly.map((m) => [m.month, m.spend]));
    const fMap = Object.fromEntries(fuelMonthly.map((f) => [f.month, f.spend]));
    const months = [...new Set([...Object.keys(mMap), ...Object.keys(fMap)])].sort((a, b) =>
      b.localeCompare(a),
    );
    return {
      title: 'Total Operating Spend by Month',
      rows: months.map((month) => ({
        label: formatMonthLong(month),
        value: fmt.formatMoney((mMap[month] ?? 0) + (fMap[month] ?? 0)),
      })),
    };
  }, [breakdownType, maintMonthly, fuelMonthly, fuelEconomyMonthly, fmt]);

  const textColor = dark ? '#a8a29e' : '#57534e';
  const gridColor = dark ? '#2a1e14' : '#e7e5e4';
  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: dark ? '#120e0a' : '#fff',
      border: `1px solid ${dark ? '#3a2b1d' : '#d6d3d1'}`,
      color: dark ? '#fef3c7' : '#1c1917',
      borderRadius: '10px',
      fontSize: '12px',
    }),
    [dark],
  );

  if (allMaint.length === 0 && allFuel.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Reports" />
        <EmptyState
          icon={BarChart2}
          title="No data yet"
          description="Add maintenance records and fuel fill-ups to see analytics."
        />
      </div>
    );
  }

  const maxCatTotal = spendByCategory[0]?.total ?? 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Reports"
        subtitle="Operating cost & economy"
        action={
          vehicle ? (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void exportServiceHistoryPDF(vehicle, allMaint, tireSets)}
              >
                <FileText size={14} className="mr-1" /> PDF
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  exportMaintenanceCsv(vehicle, allMaint);
                  exportFuelCsv(vehicle, allFuel);
                }}
              >
                <Download size={14} className="mr-1" /> CSV
              </Button>
            </div>
          ) : null
        }
      />

      <div className="px-4 py-2 flex gap-1.5 flex-shrink-0">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setRange(opt.value)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold border ${
              range === opt.value
                ? 'bg-ios-blue text-[#140d06] border-ios-blue'
                : 'bg-white dark:bg-[#120e0a] border-stone-200 dark:border-[#302317] text-stone-500'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto scroll-area px-4 pb-6 space-y-4">
        {/* Balanced 6-card grid (2x3 mobile, 3x2 desktop/car) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <StatCard
            label="Maint. + Repairs"
            value={fmt.formatMoney(breakdown?.maintenanceTotal ?? 0)}
            subValue="tap for months"
            accent="orange"
            onClick={() => setBreakdownType('maintenance')}
          />
          <StatCard
            label="Fuel"
            value={fmt.formatMoney(totalFuel)}
            subValue="tap for months"
            accent="green"
            onClick={() => setBreakdownType('fuel')}
          />
          <StatCard
            label="Mods / Upgrades"
            value={fmt.formatMoney(breakdown?.modsTotal ?? 0)}
            subValue="separate from maint."
            accent="blue"
          />
          <StatCard
            label="Weighted Econ"
            value={avgEconomy != null ? fmt.formatEco(avgEconomy) : '—'}
            subValue="tap for months"
            accent="blue"
            onClick={() => setBreakdownType('economy')}
          />
          <StatCard
            label="Operating / km"
            value={breakdown?.operatingCostPerKm != null ? fmt.formatMoney(breakdown.operatingCostPerKm) : '—'}
            subValue={breakdown?.kmDriven ? `${Math.round(breakdown.kmDriven).toLocaleString()} km` : 'need 2+ logs'}
            accent="blue"
          />
          <StatCard
            label="Total Operating"
            value={fmt.formatMoney((breakdown?.maintenanceTotal ?? 0) + totalFuel)}
            subValue="tap for months"
            accent="orange"
            onClick={() => setBreakdownType('total')}
          />
        </div>

        {recentAnomalyCount > 0 && fuel.length >= 5 && (
          <Card className="border-l-4 border-l-ios-orange">
            <p className="text-[10px] font-mono font-bold text-ios-orange uppercase tracking-wide mb-0.5">
              Fuel Economy Notice
            </p>
            <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">
              {recentAnomalyCount} recent fill-up{recentAnomalyCount === 1 ? '' : 's'} 15%+ higher than trailing average
            </p>
          </Card>
        )}

        {monthlyData.length > 0 && (
          <Card>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-3">
              Monthly Operating Spend
            </p>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={monthlyData} margin={{ top: 10, right: 12, left: -12, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, (dataMax: number) => Math.ceil(Math.max(10, dataMax) * 1.18)]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => fmt.formatMoney(v)} />
                <Legend wrapperStyle={{ fontSize: '11px', color: textColor }} />
                <Bar dataKey="Maint" stackId="a" fill={accentHex} isAnimationActive={false} />
                <Bar dataKey="Fuel" stackId="a" fill="#34d399" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fuelEconomyData.length > 1 && (
            <Card>
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-3">
                Fuel Economy ({fmt.economyUnit})
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={fuelEconomyData} margin={{ top: 10, right: 18, left: -10, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} padding={{ left: 10, right: 10 }} />
                  <YAxis tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} domain={[(dataMin: number) => Math.max(0, Number((dataMin - 0.5).toFixed(1))), (dataMax: number) => Number((dataMax + 0.5).toFixed(1))]} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => [`${v.toFixed(1)} ${fmt.economyUnit}`, 'Economy']}
                  />
                  <Line type="monotone" dataKey="value" stroke={accentHex} strokeWidth={2.5} dot={{ fill: accentHex, r: 4 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {fuelPriceData.length > 1 && (
            <Card>
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-3">
                Fuel Price Trend ({fmt.priceUnit})
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={fuelPriceData} margin={{ top: 10, right: 18, left: -6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} padding={{ left: 10, right: 10 }} />
                  <YAxis tick={{ fill: textColor, fontSize: 10 }} axisLine={false} tickLine={false} domain={[(dataMin: number) => Number((dataMin - 0.03).toFixed(2)), (dataMax: number) => Number((dataMax + 0.03).toFixed(2))]} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => [`$${v.toFixed(3)}`, fmt.priceUnit]}
                  />
                  <Line type="monotone" dataKey="price" stroke="#34d399" strokeWidth={2.5} dot={{ fill: '#34d399', r: 4 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}
        </div>

        {spendByCategory.length > 0 && (
          <Card>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-3">
              Spend by Category
            </p>
            <div className="space-y-2.5">
              {spendByCategory.map(({ category, label, total }) => {
                const pct = maxCatTotal > 0 ? Math.min(100, (total / maxCatTotal) * 100) : 0;
                return (
                  <div key={category}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-stone-800 dark:text-amber-50">{label}</span>
                      <span className="text-xs font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums">
                        {fmt.formatMoney(total)}
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill bg-ios-blue" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {breakdownData && (
        <Modal
          isOpen={breakdownType !== null}
          onClose={() => setBreakdownType(null)}
          title={breakdownData.title}
        >
          <div className="p-4">
            {breakdownData.rows.length === 0 ? (
              <p className="text-sm text-stone-500 text-center py-8">No data yet</p>
            ) : (
              <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
                {breakdownData.rows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5">
                    <span className="text-sm text-stone-800 dark:text-amber-50">{row.label}</span>
                    <span className="text-sm font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
