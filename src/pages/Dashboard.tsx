import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  Circle,
  Cloud,
  CloudOff,
  Droplets,
  FolderOpen,
  Gauge,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import { useGarage } from '../context/GarageContext';
import { useSync } from '../context/SyncContext';
import { useDisplayMode } from '../context/DisplayModeContext';
import { useVehicleFormatters } from '../hooks/useVehicleFormatters';
import { useRecalls } from '../hooks/useRecalls';
import GloveBox from './GloveBox';
import { buildLastShopMap, getRecentRecords } from '../utils/maintenanceCalc';
import { calculateAverageFuelEconomy, calculateTotalFuelSpend } from '../utils/fuelCalc';
import { calculateCostBreakdown } from '../utils/costOfOwnership';
import { getUrgentReminders } from '../utils/reminderLogic';
import { computeVehicleStatus } from '../utils/vehicleStatus';
import { getTireSetTotalKm } from '../components/features/TireSetModal';
import type { FuelRecord, MaintenanceRecord, ReminderWithStatus } from '../models';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import StatCard from '../components/ui/StatCard';
import Modal from '../components/ui/Modal';
import { FormField, Input } from '../components/ui/FormField';
import RecallCard from '../components/features/RecallCard';
import ReminderCard from '../components/features/ReminderCard';
import ReminderActionSheet from '../components/features/ReminderActionSheet';
import ReminderForm from '../components/features/ReminderForm';
import TireSetModal from '../components/features/TireSetModal';
import MaintenanceItem from '../components/features/MaintenanceItem';
import FuelItem from '../components/features/FuelItem';
import MaintenanceForm, { type MaintenancePrefill } from './Maintenance/MaintenanceForm';
import FuelForm from './Fuel/FuelForm';

export default function Dashboard() {
  const {
    vehicle,
    allVehicles,
    switchVehicle,
    setManualOdometer,
    maintenance,
    fuel,
    reminders,
    documents,
    activeTireSet,
    addMaintenance,
    updateMaintenance,
    deleteMaintenance,
    addFuel,
    updateFuel,
    deleteFuel,
    updateReminder,
    deleteReminder,
  } = useGarage();
  const { status: syncStatus, syncNow } = useSync();
  const { isCarMode } = useDisplayMode();
  const fmt = useVehicleFormatters(vehicle);
  const { unacknowledged: openRecalls } = useRecalls(vehicle);

  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [editingMaint, setEditingMaint] = useState<MaintenanceRecord | null>(null);
  const [maintPrefill, setMaintPrefill] = useState<MaintenancePrefill | null>(null);
  const [fuelFormOpen, setFuelFormOpen] = useState(false);
  const [editingFuel, setEditingFuel] = useState<FuelRecord | null>(null);
  const [gloveBoxOpen, setGloveBoxOpen] = useState(false);
  const [tireModalOpen, setTireModalOpen] = useState(false);
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [odoInput, setOdoInput] = useState('');
  const [actionReminder, setActionReminder] = useState<ReminderWithStatus | null>(null);
  const [editingReminder, setEditingReminder] = useState<ReminderWithStatus | null>(null);

  const urgentReminders = useMemo(() => getUrgentReminders(reminders), [reminders]);
  const lastShopMap = useMemo(() => buildLastShopMap(maintenance), [maintenance]);
  const recentMaintenance = useMemo(
    () => getRecentRecords(maintenance, isCarMode ? 2 : 3),
    [maintenance, isCarMode],
  );
  const recentFuel = useMemo(() => fuel.slice(0, isCarMode ? 2 : 3), [fuel, isCarMode]);
  const avgEconomy = useMemo(() => calculateAverageFuelEconomy(fuel), [fuel]);
  const totalFuelSpend = useMemo(() => calculateTotalFuelSpend(fuel), [fuel]);
  const costBreakdown = useMemo(
    () => (vehicle ? calculateCostBreakdown(maintenance, fuel, vehicle.currentOdometer) : null),
    [maintenance, fuel, vehicle],
  );

  const statusSummary = useMemo(
    () => computeVehicleStatus(reminders, documents, openRecalls),
    [reminders, documents, openRecalls],
  );

  const thisYearSpend = useMemo(() => {
    const year = new Date().getFullYear();
    const mSpend = maintenance
      .filter((r) => r.expenseType !== 'mod' && new Date(r.date).getFullYear() === year)
      .reduce((s, r) => s + r.totalCost, 0);
    const fSpend = fuel
      .filter((r) => new Date(r.date).getFullYear() === year)
      .reduce((s, r) => s + r.totalCost, 0);
    return mSpend + fSpend;
  }, [maintenance, fuel]);

  const estimatedRangeKm = useMemo(() => {
    if (!vehicle?.tankSizeLitres || !avgEconomy) return null;
    return Math.round((vehicle.tankSizeLitres * 100) / avgEconomy);
  }, [vehicle?.tankSizeLitres, avgEconomy]);

  const tireKm = vehicle && activeTireSet
    ? getTireSetTotalKm(activeTireSet, vehicle.currentOdometer)
    : null;

  if (vehicle === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-stone-500 font-mono text-sm">Loading...</p>
      </div>
    );
  }

  if (vehicle === null) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-8 text-center">
        <Gauge size={40} className="text-ios-blue mb-3" />
        <h2 className="text-xl font-bold text-stone-900 dark:text-amber-50 mb-2">No vehicle added</h2>
        <p className="text-sm text-stone-500 mb-6">Head to Settings to add your vehicle or connect Sync.</p>
        <Link to="/settings">
          <Button>Go to Settings</Button>
        </Link>
      </div>
    );
  }

  const openOdoEditor = () => {
    setOdoInput(String(Math.round(vehicle.currentOdometer)));
    setOdoModalOpen(true);
  };

  const handleSaveOdo = async () => {
    const val = Number(odoInput);
    if (!Number.isFinite(val) || val < 0) return;
    await setManualOdometer(Math.round(val), vehicle.id);
    setOdoModalOpen(false);
  };

  const handleLogAndReset = (r: ReminderWithStatus) => {
    setEditingMaint(null);
    setMaintPrefill({
      category: r.serviceType,
      title: r.title,
      shop: lastShopMap.get(r.serviceType),
      odometer: vehicle.currentOdometer,
      resetReminderId: r.id,
    });
    setServiceFormOpen(true);
  };

  const handleSetBaseline = async (r: ReminderWithStatus) => {
    await updateReminder(r.id, {
      lastServiceOdometer: vehicle.currentOdometer,
      lastServiceDate: new Date(),
    });
  };

  const syncChip = (
    <button
      type="button"
      onClick={() => void syncNow()}
      disabled={syncStatus === 'unconfigured' || syncStatus === 'syncing'}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wide border border-stone-200 dark:border-[#302317] bg-white dark:bg-[#1a140f] text-stone-600 dark:text-stone-300 disabled:opacity-70"
      title={syncStatus === 'unconfigured' ? 'Configure Cloud Sync in Settings' : 'Tap to sync now'}
    >
      {syncStatus === 'syncing' ? (
        <RefreshCw size={11} className="animate-spin text-ios-blue" />
      ) : syncStatus === 'offline' || syncStatus === 'error' ? (
        <CloudOff size={11} className={syncStatus === 'error' ? 'text-ios-red' : 'text-stone-400'} />
      ) : (
        <Cloud size={11} className={syncStatus === 'synced' ? 'text-ios-green' : 'text-stone-400'} />
      )}
      {syncStatus === 'unconfigured'
        ? 'Local'
        : syncStatus === 'syncing'
        ? 'Syncing'
        : syncStatus === 'synced'
        ? 'Synced'
        : syncStatus === 'offline'
        ? 'Offline'
        : syncStatus === 'error'
        ? 'Sync Err'
        : 'Sync'}
    </button>
  );

  // ---------------- CAR MODE: 800x436 2-COLUMN COCKPIT ----------------
  if (isCarMode) {
    return (
      <div className="h-full w-full p-2.5 flex flex-col gap-2 overflow-hidden">
        {/* Compact single-row header */}
        <header className="flex items-center justify-between gap-2 px-1 pb-1.5 border-b border-[#2a1f16] flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm font-mono font-bold tracking-wider text-s2k-bright truncate">
              {vehicle.nickname.toUpperCase()}
            </h1>
            <span className="text-[11px] font-mono text-stone-400 truncate">
              {vehicle.year} {vehicle.make} {vehicle.model}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {allVehicles.length > 1 && (
              <select
                value={vehicle.id}
                onChange={(e) => switchVehicle(e.target.value)}
                aria-label="Switch vehicle"
                className="px-2 py-1 rounded-lg bg-[#1a140f] border border-[#3a2b1d] text-[11px] font-mono text-amber-100"
              >
                {allVehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.nickname}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={openOdoEditor}
              className="px-2.5 py-1 rounded-lg bg-[#1a140f] border border-[#3a2b1d] text-xs font-mono font-bold text-s2k-bright tabular-nums"
            >
              {fmt.formatOdo(vehicle.currentOdometer)}
            </button>
            {syncChip}
          </div>
        </header>

        {/* 2-column content grid filling remaining height */}
        <div className="flex-1 min-h-0 grid grid-cols-12 gap-2">
          {/* Left column: Quick actions + Alerts */}
          <div className="col-span-6 flex flex-col gap-1.5 min-h-0 overflow-hidden">
            <div className="grid grid-cols-2 gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingFuel(null);
                  setFuelFormOpen(true);
                }}
                className="h-[46px] rounded-xl bg-s2k-amber text-[#140d06] font-mono font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Droplets size={16} strokeWidth={2.5} /> LOG FUEL
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingMaint(null);
                  setMaintPrefill(null);
                  setServiceFormOpen(true);
                }}
                className="h-[46px] rounded-xl bg-[#21150b] border border-s2k-amber/60 text-s2k-bright font-mono font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Wrench size={16} /> SERVICE
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setGloveBoxOpen(true)}
                className="h-[40px] rounded-xl bg-[#120e0a] border border-[#302317] text-stone-200 font-mono text-xs font-semibold flex items-center justify-between px-3"
              >
                <span className="flex items-center gap-1.5">
                  <FolderOpen size={13} className="text-s2k-amber" /> Docs
                </span>
                <span className={statusSummary.expiredDocsCount + statusSummary.expiringDocsCount > 0 ? 'text-ios-orange font-bold' : 'text-stone-400'}>
                  {documents.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTireModalOpen(true)}
                className="h-[40px] rounded-xl bg-[#120e0a] border border-[#302317] text-stone-200 font-mono text-xs font-semibold flex items-center justify-between px-3 min-w-0"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Circle size={13} className="text-s2k-cold flex-shrink-0" />
                  <span className="truncate capitalize">{activeTireSet ? activeTireSet.season : 'Tires'}</span>
                </span>
                <span className="text-stone-400 tabular-nums ml-1 flex-shrink-0">
                  {tireKm != null ? `${Math.round(tireKm / 1000)}k` : 'Set'}
                </span>
              </button>
            </div>

            <RecallCard vehicle={vehicle} compact />

            <Card padding={false} className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-[#2a1f16] flex items-center justify-between flex-shrink-0">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                  {urgentReminders.length > 0 && <AlertTriangle size={12} className="text-ios-red" />}
                  Action Needed ({urgentReminders.length})
                </span>
                <Link to="/maintenance" className="text-[10px] font-mono font-bold text-s2k-amber">
                  ALL ›
                </Link>
              </div>
              <div className="flex-1 overflow-y-auto scroll-area divide-y divide-[#2a1f16]">
                {urgentReminders.length === 0 ? (
                  <p className="text-xs font-mono text-emerald-400 p-3">
                    All tracked reminders are up to date.
                  </p>
                ) : (
                  urgentReminders.slice(0, 4).map((r) => (
                    <ReminderCard
                      key={r.id}
                      reminder={r}
                      units={vehicle.units}
                      onClick={() => setActionReminder(r)}
                    />
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Right column: Key telemetry + Recent activity */}
          <div className="col-span-6 flex flex-col gap-1.5 min-h-0 overflow-hidden">
            <div className="grid grid-cols-3 gap-1.5 flex-shrink-0">
              <div className="rounded-xl bg-[#120e0a] border border-[#302317] p-2">
                <p className="text-[9px] font-mono uppercase tracking-wider text-stone-500">Avg Econ</p>
                <p className="text-sm font-mono font-bold text-s2k-bright tabular-nums leading-tight mt-0.5">
                  {avgEconomy != null ? fmt.toDisplayEco(avgEconomy).toFixed(1) : '—'}
                </p>
                <p className="text-[9px] font-mono text-stone-500">{fmt.economyUnit}</p>
              </div>
              <div className="rounded-xl bg-[#120e0a] border border-[#302317] p-2">
                <p className="text-[9px] font-mono uppercase tracking-wider text-stone-500">Est Range</p>
                <p className="text-sm font-mono font-bold text-emerald-400 tabular-nums leading-tight mt-0.5">
                  {estimatedRangeKm != null ? `${Math.round(estimatedRangeKm)}` : '—'}
                </p>
                <p className="text-[9px] font-mono text-stone-500">
                  {vehicle.tankSizeLitres ? `${vehicle.tankSizeLitres}L tank` : 'km'}
                </p>
              </div>
              <div className="rounded-xl bg-[#120e0a] border border-[#302317] p-2">
                <p className="text-[9px] font-mono uppercase tracking-wider text-stone-500">YTD Spend</p>
                <p className="text-sm font-mono font-bold text-amber-100 tabular-nums leading-tight mt-0.5 truncate">
                  {fmt.formatMoney(thisYearSpend).replace('.00', '')}
                </p>
                <p className="text-[9px] font-mono text-stone-500">{fmt.currency}</p>
              </div>
            </div>

            <Card padding={false} className="flex-shrink-0">
              <div className="px-3 py-1 border-b border-[#2a1f16] flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400">
                  Recent Services
                </span>
                <Link to="/maintenance" className="text-[10px] font-mono font-bold text-s2k-amber">
                  ALL ›
                </Link>
              </div>
              <div className="divide-y divide-[#2a1f16]">
                {recentMaintenance.length === 0 ? (
                  <p className="text-xs font-mono text-stone-500 p-2.5">No services logged yet.</p>
                ) : (
                  recentMaintenance.map((r) => (
                    <MaintenanceItem
                      key={r.id}
                      record={r}
                      vehicle={vehicle}
                      compact
                      onClick={() => {
                        setEditingMaint(r);
                        setMaintPrefill(null);
                        setServiceFormOpen(true);
                      }}
                    />
                  ))
                )}
              </div>
            </Card>

            <Card padding={false} className="flex-shrink-0">
              <div className="px-3 py-1 border-b border-[#2a1f16] flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400">
                  Recent Fuel
                </span>
                <Link to="/fuel" className="text-[10px] font-mono font-bold text-s2k-amber">
                  ALL ›
                </Link>
              </div>
              <div className="divide-y divide-[#2a1f16]">
                {recentFuel.length === 0 ? (
                  <p className="text-xs font-mono text-stone-500 p-2.5">No fill-ups logged yet.</p>
                ) : (
                  recentFuel.map((r) => (
                    <FuelItem
                      key={r.id}
                      record={r}
                      vehicle={vehicle}
                      compact
                      onClick={() => {
                        setEditingFuel(r);
                        setFuelFormOpen(true);
                      }}
                    />
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>

        {/* Modals */}
        <Modal isOpen={odoModalOpen} onClose={() => setOdoModalOpen(false)} title="Update Odometer">
          <div className="p-4 space-y-3">
            <FormField label="Odometer (km)" required>
              <Input type="number" value={odoInput} onChange={(e) => setOdoInput(e.target.value)} min={0} />
            </FormField>
            <Button fullWidth onClick={handleSaveOdo}>Save Odometer</Button>
          </div>
        </Modal>

        <MaintenanceForm
          isOpen={serviceFormOpen}
          record={editingMaint}
          vehicle={vehicle}
          vehicleId={vehicle.id}
          currentOdometer={vehicle.currentOdometer}
          historyRecords={maintenance}
          reminders={reminders}
          prefill={maintPrefill}
          onSave={async (data, remAction) => {
            if (editingMaint) await updateMaintenance(editingMaint.id, data);
            else {
              await addMaintenance(data);
              if (remAction) {
                await updateReminder(remAction.reminderId, {
                  lastServiceOdometer: remAction.resetOdometer,
                  lastServiceDate: remAction.resetDate,
                });
              }
            }
            setServiceFormOpen(false);
            setEditingMaint(null);
            setMaintPrefill(null);
          }}
          onDelete={async () => {
            if (editingMaint) await deleteMaintenance(editingMaint.id);
            setServiceFormOpen(false);
            setEditingMaint(null);
          }}
          onClose={() => {
            setServiceFormOpen(false);
            setEditingMaint(null);
            setMaintPrefill(null);
          }}
        />
        <FuelForm
          isOpen={fuelFormOpen}
          record={editingFuel}
          vehicle={vehicle}
          vehicleId={vehicle.id}
          currentOdometer={vehicle.currentOdometer}
          allRecords={fuel}
          onSave={async (data) => {
            if (editingFuel) await updateFuel(editingFuel.id, data);
            else await addFuel(data);
            setFuelFormOpen(false);
            setEditingFuel(null);
          }}
          onDelete={async () => {
            if (editingFuel) await deleteFuel(editingFuel.id);
            setFuelFormOpen(false);
            setEditingFuel(null);
          }}
          onClose={() => {
            setFuelFormOpen(false);
            setEditingFuel(null);
          }}
        />
        <ReminderActionSheet
          reminder={actionReminder}
          lastShop={actionReminder ? lastShopMap.get(actionReminder.serviceType) : undefined}
          onLogAndReset={handleLogAndReset}
          onSetBaseline={handleSetBaseline}
          onEditRule={(r) => setEditingReminder(r)}
          onClose={() => setActionReminder(null)}
        />
        <ReminderForm
          isOpen={editingReminder != null}
          reminder={editingReminder}
          vehicleId={vehicle.id}
          currentOdometer={vehicle.currentOdometer}
          onSave={async (data) => {
            if (editingReminder) await updateReminder(editingReminder.id, data);
            setEditingReminder(null);
          }}
          onDelete={async () => {
            if (editingReminder) await deleteReminder(editingReminder.id);
            setEditingReminder(null);
          }}
          onClose={() => setEditingReminder(null)}
        />
        {gloveBoxOpen && <GloveBox vehicleId={vehicle.id} onClose={() => setGloveBoxOpen(false)} />}
        <TireSetModal isOpen={tireModalOpen} vehicle={vehicle} onClose={() => setTireModalOpen(false)} />
      </div>
    );
  }

  // ---------------- PHONE / DESKTOP UTILITY LAYOUT ----------------
  return (
    <div
      className="px-4 space-y-4 pb-6"
      style={{ paddingTop: `calc(1rem + var(--safe-top))` }}
    >
      {/* Vehicle Header Card */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[11px] font-mono font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                {vehicle.year} {vehicle.make}
              </p>
              {syncChip}
            </div>
            <h1 className="text-xl font-bold text-stone-900 dark:text-amber-50 mt-1 leading-tight truncate">
              {vehicle.nickname}
            </h1>
            <p className="text-xs font-mono text-stone-500 dark:text-stone-400 mt-0.5 leading-snug">
              {vehicle.model}{vehicle.trim ? ` ${vehicle.trim}` : ''}
              {vehicle.engine ? (
                <span className="block text-[11px] text-stone-400 dark:text-stone-500">
                  {vehicle.engine}
                </span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={openOdoEditor}
            className="flex-shrink-0 text-right px-3 py-2 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#3a2b1d] active:opacity-80"
          >
            <p className="text-[10px] font-mono uppercase tracking-wide text-stone-500">
              Odometer
            </p>
            <p className="text-base font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums">
              {fmt.formatOdo(vehicle.currentOdometer)}
            </p>
          </button>
        </div>

        {allVehicles.length > 1 && (
          <div className="mt-3 pt-3 border-t border-stone-200 dark:border-[#2a1f16]">
            <select
              value={vehicle.id}
              onChange={(e) => switchVehicle(e.target.value)}
              aria-label="Switch active vehicle"
              className="w-full px-3 py-2 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#3a2b1d] text-xs font-mono font-semibold text-stone-800 dark:text-amber-100"
            >
              {allVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nickname} — {v.year} {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>
        )}

        {(vehicle.tankSizeLitres || thisYearSpend > 0) && (
          <div className="mt-3 pt-3 border-t border-stone-200 dark:border-[#2a1f16] flex items-center justify-between gap-2 text-xs font-mono">
            {vehicle.tankSizeLitres ? (
              <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                Tank {vehicle.tankSizeLitres} L
                {estimatedRangeKm != null ? ` · ~${fmt.formatOdo(estimatedRangeKm)}` : ''}
              </span>
            ) : <span />}
            {thisYearSpend > 0 && (
              <span className="text-stone-800 dark:text-amber-200 font-semibold tabular-nums">
                YTD {fmt.formatMoney(thisYearSpend)}
              </span>
            )}
          </div>
        )}
      </Card>

      {/* Open Recalls (urgent safety first) */}
      <RecallCard vehicle={vehicle} />

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          size="lg"
          onClick={() => {
            setEditingFuel(null);
            setFuelFormOpen(true);
          }}
        >
          <Droplets size={17} className="mr-2" /> Log Fuel
        </Button>
        <Button
          size="lg"
          variant="secondary"
          onClick={() => {
            setEditingMaint(null);
            setMaintPrefill(null);
            setServiceFormOpen(true);
          }}
        >
          <Wrench size={17} className="mr-2 text-ios-blue" /> Log Service
        </Button>
        <Button variant="secondary" onClick={() => setTireModalOpen(true)}>
          <Circle size={15} className="mr-1.5 text-s2k-cold" />
          {activeTireSet ? `${activeTireSet.season} · ${Math.round((tireKm ?? 0) / 1000)}k` : 'Tire Sets'}
        </Button>
        <Button variant="secondary" onClick={() => setGloveBoxOpen(true)}>
          <FolderOpen size={15} className="mr-1.5 text-ios-blue" />
          Docs ({documents.length})
          {(statusSummary.expiredDocsCount > 0 || statusSummary.expiringDocsCount > 0) && (
            <span className={`ml-1.5 w-2 h-2 rounded-full ${statusSummary.expiredDocsCount > 0 ? 'bg-ios-red' : 'bg-ios-orange'}`} />
          )}
        </Button>
      </div>

      {/* Action Needed reminders */}
      {urgentReminders.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-amber-100 flex items-center gap-2">
              Action Needed
              <span className="px-1.5 py-0.5 rounded-full bg-ios-red text-white text-[10px] font-bold">
                {urgentReminders.length}
              </span>
            </h2>
            <Link to="/maintenance" className="text-xs font-mono font-bold text-ios-blue">
              Reminders ›
            </Link>
          </div>
          <Card padding={false}>
            <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
              {urgentReminders.map((r) => (
                <ReminderCard
                  key={r.id}
                  reminder={r}
                  units={vehicle.units}
                  onClick={() => setActionReminder(r)}
                  lastServiceShop={lastShopMap.get(r.serviceType)}
                />
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Key Stats 2x2 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <StatCard
          label="Avg Economy"
          value={avgEconomy != null ? fmt.toDisplayEco(avgEconomy).toFixed(1) : '—'}
          subValue={fmt.economyUnit}
          accent="blue"
        />
        <StatCard
          label="Operating / km"
          value={costBreakdown?.operatingCostPerKm != null ? fmt.formatMoney(costBreakdown.operatingCostPerKm) : '—'}
          subValue={costBreakdown?.kmDriven ? `${Math.round(costBreakdown.kmDriven).toLocaleString()} km span` : 'need 2+ logs'}
          accent="blue"
        />
        <StatCard
          label="Maint. + Repairs"
          value={fmt.formatMoney(costBreakdown?.maintenanceTotal ?? 0)}
          subValue="excludes mods"
          accent="orange"
        />
        <StatCard
          label="Fuel Spend"
          value={fmt.formatMoney(totalFuelSpend)}
          subValue="all time"
          accent="green"
        />
      </div>

      {/* Recent Maintenance (tappable) */}
      {recentMaintenance.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-amber-100">
              Recent Services
            </h2>
            <Link to="/maintenance" className="text-xs font-mono font-bold text-ios-blue flex items-center">
              All <ChevronRight size={14} />
            </Link>
          </div>
          <Card padding={false}>
            <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
              {recentMaintenance.map((r) => (
                <MaintenanceItem
                  key={r.id}
                  record={r}
                  vehicle={vehicle}
                  onClick={() => {
                    setEditingMaint(r);
                    setMaintPrefill(null);
                    setServiceFormOpen(true);
                  }}
                />
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Recent Fuel (tappable) */}
      {recentFuel.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-amber-100">
              Recent Fuel
            </h2>
            <Link to="/fuel" className="text-xs font-mono font-bold text-ios-blue flex items-center">
              All <ChevronRight size={14} />
            </Link>
          </div>
          <Card padding={false}>
            <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
              {recentFuel.map((r) => (
                <FuelItem
                  key={r.id}
                  record={r}
                  vehicle={vehicle}
                  onClick={() => {
                    setEditingFuel(r);
                    setFuelFormOpen(true);
                  }}
                />
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Modals */}
      <Modal isOpen={odoModalOpen} onClose={() => setOdoModalOpen(false)} title="Update Odometer">
        <div className="p-4 space-y-3">
          <FormField label="Current Odometer (km)" required>
            <Input type="number" value={odoInput} onChange={(e) => setOdoInput(e.target.value)} min={0} />
          </FormField>
          <Button fullWidth size="lg" onClick={handleSaveOdo}>Save Odometer</Button>
        </div>
      </Modal>

      <MaintenanceForm
        isOpen={serviceFormOpen}
        record={editingMaint}
        vehicle={vehicle}
        vehicleId={vehicle.id}
        currentOdometer={vehicle.currentOdometer}
        historyRecords={maintenance}
        reminders={reminders}
        prefill={maintPrefill}
        onSave={async (data, remAction) => {
          if (editingMaint) await updateMaintenance(editingMaint.id, data);
          else {
            await addMaintenance(data);
            if (remAction) {
              await updateReminder(remAction.reminderId, {
                lastServiceOdometer: remAction.resetOdometer,
                lastServiceDate: remAction.resetDate,
              });
            }
          }
          setServiceFormOpen(false);
          setEditingMaint(null);
          setMaintPrefill(null);
        }}
        onDelete={async () => {
          if (editingMaint) await deleteMaintenance(editingMaint.id);
          setServiceFormOpen(false);
          setEditingMaint(null);
        }}
        onClose={() => {
          setServiceFormOpen(false);
          setEditingMaint(null);
          setMaintPrefill(null);
        }}
      />

      <FuelForm
        isOpen={fuelFormOpen}
        record={editingFuel}
        vehicle={vehicle}
        vehicleId={vehicle.id}
        currentOdometer={vehicle.currentOdometer}
        allRecords={fuel}
        onSave={async (data) => {
          if (editingFuel) await updateFuel(editingFuel.id, data);
          else await addFuel(data);
          setFuelFormOpen(false);
          setEditingFuel(null);
        }}
        onDelete={async () => {
          if (editingFuel) await deleteFuel(editingFuel.id);
          setFuelFormOpen(false);
          setEditingFuel(null);
        }}
        onClose={() => {
          setFuelFormOpen(false);
          setEditingFuel(null);
        }}
      />

      <ReminderActionSheet
        reminder={actionReminder}
        lastShop={actionReminder ? lastShopMap.get(actionReminder.serviceType) : undefined}
        onLogAndReset={handleLogAndReset}
        onSetBaseline={handleSetBaseline}
        onEditRule={(r) => setEditingReminder(r)}
        onClose={() => setActionReminder(null)}
      />

      <ReminderForm
        isOpen={editingReminder != null}
        reminder={editingReminder}
        vehicleId={vehicle.id}
        currentOdometer={vehicle.currentOdometer}
        onSave={async (data) => {
          if (editingReminder) await updateReminder(editingReminder.id, data);
          setEditingReminder(null);
        }}
        onDelete={async () => {
          if (editingReminder) await deleteReminder(editingReminder.id);
          setEditingReminder(null);
        }}
        onClose={() => setEditingReminder(null)}
      />

      {gloveBoxOpen && <GloveBox vehicleId={vehicle.id} onClose={() => setGloveBoxOpen(false)} />}
      <TireSetModal isOpen={tireModalOpen} vehicle={vehicle} onClose={() => setTireModalOpen(false)} />
    </div>
  );
}
