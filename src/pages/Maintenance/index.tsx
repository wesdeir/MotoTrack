import { useEffect, useMemo, useState } from 'react';
import { Plus, Wrench, Search, X, Circle, ListChecks } from 'lucide-react';
import ReceiptViewer from '../../components/ui/ReceiptViewer';
import { useGarage } from '../../context/GarageContext';
import { useDashBridge } from '../../hooks/useDashBridge';
import { buildLastShopMap } from '../../utils/maintenanceCalc';
import {
  CATEGORY_LIST,
  type FuelRecord,
  type MaintenanceCategory,
  type MaintenanceRecord,
  type ReminderWithStatus,
} from '../../models';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import MaintenanceItem from '../../components/features/MaintenanceItem';
import ReminderCard from '../../components/features/ReminderCard';
import ReminderActionSheet from '../../components/features/ReminderActionSheet';
import ReminderForm from '../../components/features/ReminderForm';
import RecommendedRemindersModal from '../../components/features/RecommendedRemindersModal';
import TireSetModal from '../../components/features/TireSetModal';
import MaintenanceForm, { type MaintenancePrefill } from './MaintenanceForm';
import FuelForm from '../Fuel/FuelForm';
import TimelineView from './TimelineView';

export default function MaintenancePage() {
  const {
    vehicle,
    maintenance: records,
    fuel,
    reminders,
    addMaintenance,
    updateMaintenance,
    deleteMaintenance,
    updateFuel,
    deleteFuel,
    addReminder,
    updateReminder,
    deleteReminder,
  } = useGarage();

  const { maintenanceIntent, clearMaintenanceIntent } = useDashBridge();

  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<MaintenanceRecord | null>(null);
  const [prefill, setPrefill] = useState<MaintenancePrefill | null>(null);
  const [editingFuel, setEditingFuel] = useState<FuelRecord | null>(null);
  const [filter, setFilter] = useState<MaintenanceCategory | 'all'>('all');
  const [tab, setTab] = useState<'log' | 'timeline' | 'reminders'>('log');
  const [viewingReceipt, setViewingReceipt] = useState<MaintenanceRecord | null>(null);
  const [search, setSearch] = useState('');
  const [reminderFormOpen, setReminderFormOpen] = useState(false);
  const [recommendedOpen, setRecommendedOpen] = useState(false);
  const [tireModalOpen, setTireModalOpen] = useState(false);
  const [actionReminder, setActionReminder] = useState<ReminderWithStatus | null>(null);
  const [selectedReminder, setSelectedReminder] = useState<ReminderWithStatus | null>(null);

  useEffect(() => {
    if (maintenanceIntent && vehicle) {
      setSelected(null);
      setPrefill({
        category: maintenanceIntent.category,
        title: maintenanceIntent.title,
        odometer: maintenanceIntent.odometer,
      });
      setFormOpen(true);
      clearMaintenanceIntent();
    }
  }, [maintenanceIntent, vehicle, clearMaintenanceIntent]);

  const searched = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.shop?.toLowerCase().includes(q) ||
        r.notes?.toLowerCase().includes(q) ||
        (r.parts ?? []).some(
          (p) => p.name.toLowerCase().includes(q) || p.partNumber?.toLowerCase().includes(q),
        ),
    );
  }, [records, search]);

  const filtered = useMemo(
    () => (filter === 'all' ? searched : searched.filter((r) => r.category === filter)),
    [searched, filter],
  );

  const lastShopMap = useMemo(() => buildLastShopMap(records), [records]);
  const usedCategories = useMemo(
    () => CATEGORY_LIST.filter((c) => records.some((r) => r.category === c.value)),
    [records],
  );
  const existingReminderTitles = useMemo(
    () => new Set(reminders.map((r) => r.title.toLowerCase())),
    [reminders],
  );

  const openNew = () => {
    setSelected(null);
    setPrefill(null);
    setFormOpen(true);
  };
  const openEdit = (r: MaintenanceRecord) => {
    setSelected(r);
    setPrefill(null);
    setFormOpen(true);
  };
  const openNewReminder = () => {
    setSelectedReminder(null);
    setReminderFormOpen(true);
  };
  const openEditReminder = (r: ReminderWithStatus) => {
    setSelectedReminder(r);
    setReminderFormOpen(true);
  };

  const handleLogAndReset = (r: ReminderWithStatus) => {
    setSelected(null);
    setPrefill({
      category: r.serviceType,
      title: r.title,
      shop: lastShopMap.get(r.serviceType),
      odometer: vehicle?.currentOdometer,
      resetReminderId: r.id,
    });
    setFormOpen(true);
  };

  const handleSetBaseline = async (r: ReminderWithStatus) => {
    if (!vehicle) return;
    await updateReminder(r.id, {
      lastServiceOdometer: vehicle.currentOdometer,
      lastServiceDate: new Date(),
    });
  };

  const handleSave = async (
    data: Parameters<typeof addMaintenance>[0],
    reminderAction?: { reminderId: string; resetOdometer: number; resetDate: Date },
  ) => {
    if (selected) {
      await updateMaintenance(selected.id, data);
    } else {
      await addMaintenance(data);
      if (reminderAction) {
        await updateReminder(reminderAction.reminderId, {
          lastServiceOdometer: reminderAction.resetOdometer,
          lastServiceDate: reminderAction.resetDate,
        });
      }
    }
    setFormOpen(false);
    setPrefill(null);
  };

  const handleDelete = async () => {
    if (selected) await deleteMaintenance(selected.id);
    setFormOpen(false);
  };

  const handleSaveReminder = async (data: Parameters<typeof addReminder>[0]) => {
    if (selectedReminder) await updateReminder(selectedReminder.id, data);
    else await addReminder(data);
    setReminderFormOpen(false);
  };

  const handleDeleteReminder = async () => {
    if (selectedReminder) await deleteReminder(selectedReminder.id);
    setReminderFormOpen(false);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Service"
        subtitle={
          tab === 'timeline'
            ? `${records.length + fuel.length} events (${records.length} svc · ${fuel.length} fuel)`
            : `${records.length} service record${records.length !== 1 ? 's' : ''}`
        }
        action={
          <div className="flex items-center gap-2">
            {vehicle && (
              <Button variant="secondary" size="sm" onClick={() => setTireModalOpen(true)}>
                <Circle size={14} className="mr-1" /> Tires
              </Button>
            )}
            <Button onClick={tab === 'reminders' ? openNewReminder : openNew} size="sm">
              <Plus size={16} className="mr-1" />
              Add
            </Button>
          </div>
        }
      />

      <div className="px-4 pt-2 pb-2 flex items-center gap-2 flex-shrink-0">
        {(
          [
            { value: 'log', label: 'Log' },
            { value: 'timeline', label: 'Timeline' },
            { value: 'reminders', label: `Reminders${reminders.length ? ` (${reminders.length})` : ''}` },
          ] as const
        ).map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-mono font-bold uppercase tracking-wide transition-colors border ${
              tab === value
                ? 'bg-ios-blue text-[#140d06] border-ios-blue'
                : 'bg-white dark:bg-[#120e0a] border-stone-200 dark:border-[#302317] text-stone-600 dark:text-stone-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'timeline' ? (
        <div className="flex-1 overflow-y-auto scroll-area px-4 pb-4">
          <TimelineView
            vehicle={vehicle}
            maintenanceRecords={records}
            fuelRecords={fuel}
            onEditMaintenance={openEdit}
            onEditFuel={(r) => setEditingFuel(r)}
            onViewReceipt={(r) => setViewingReceipt(r)}
          />
        </div>
      ) : tab === 'log' ? (
        <>
          <div className="px-4 pb-2 flex gap-2 items-center">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search services, shops, part numbers..."
                className="w-full pl-9 pr-8 py-2 bg-white dark:bg-[#120e0a] border border-stone-200 dark:border-[#302317] rounded-xl text-stone-900 dark:text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-ios-blue text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {usedCategories.length > 1 && (
            <div className="px-4 pb-2 relative">
              <div className="flex gap-1.5 overflow-x-auto pb-1 pr-6" style={{ scrollbarWidth: 'none' }}>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`flex-shrink-0 px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                    filter === 'all'
                      ? 'bg-ios-blue text-[#140d06] border-ios-blue'
                      : 'bg-white dark:bg-[#120e0a] border-stone-200 dark:border-[#302317] text-stone-500'
                  }`}
                >
                  All
                </button>
                {usedCategories.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setFilter(c.value)}
                    className={`flex-shrink-0 px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                      filter === c.value
                        ? 'bg-ios-blue text-[#140d06] border-ios-blue'
                        : 'bg-white dark:bg-[#120e0a] border-stone-200 dark:border-[#302317] text-stone-500'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="pointer-events-none absolute right-4 top-0 bottom-1 w-8 bg-gradient-to-l from-[#f4f2ee] dark:from-[#070605] to-transparent" />
            </div>
          )}

          <div className="flex-1 overflow-y-auto scroll-area px-4 pb-4">
            {filtered.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title={search ? 'No matching records' : 'No service records'}
                description={search ? 'Try a different search term.' : 'Tap Add to log your first maintenance entry.'}
                action={search ? undefined : { label: 'Log Service', onClick: openNew }}
              />
            ) : (
              <Card padding={false}>
                <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
                  {filtered.map((r) => (
                    <MaintenanceItem
                      key={r.id}
                      record={r}
                      vehicle={vehicle}
                      onClick={() => openEdit(r)}
                      onViewReceipt={() => setViewingReceipt(r)}
                    />
                  ))}
                </div>
              </Card>
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto scroll-area px-4 pb-4">
          {reminders.length === 0 ? (
            <div className="min-h-full flex flex-col items-center justify-center py-10 px-6 text-center">
              <Wrench size={32} className="text-ios-blue mb-3" />
              <h3 className="text-base font-bold text-stone-900 dark:text-amber-50 mb-1">No reminders</h3>
              <p className="text-xs text-stone-500 mb-5 max-w-xs">
                Import a recommended schedule (with km OR months intervals) or add one manually.
              </p>
              <div className="flex flex-col gap-2 w-full max-w-xs">
                {vehicle && (
                  <Button onClick={() => setRecommendedOpen(true)} fullWidth>
                    Import Recommended Schedule
                  </Button>
                )}
                <Button onClick={openNewReminder} variant="secondary" fullWidth>
                  Add Reminder Manually
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {vehicle && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setRecommendedOpen(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold border border-ios-blue/40 text-ios-blue bg-ios-blue/10 flex items-center gap-1.5"
                  >
                    <ListChecks size={14} /> Import Recommended Schedule
                  </button>
                </div>
              )}
              <Card padding={false}>
                <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
                  {reminders.map((r) => (
                    <ReminderCard
                      key={r.id}
                      reminder={r}
                      units={vehicle?.units ?? 'km'}
                      onClick={() => setActionReminder(r)}
                      lastServiceShop={lastShopMap.get(r.serviceType)}
                    />
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      <MaintenanceForm
        isOpen={formOpen}
        record={selected}
        vehicle={vehicle}
        vehicleId={vehicle?.id ?? ''}
        currentOdometer={vehicle?.currentOdometer ?? 0}
        historyRecords={records}
        reminders={reminders}
        prefill={prefill}
        onSave={handleSave}
        onDelete={handleDelete}
        onClose={() => {
          setFormOpen(false);
          setPrefill(null);
        }}
      />

      {editingFuel && (
        <FuelForm
          isOpen={editingFuel != null}
          record={editingFuel}
          vehicle={vehicle}
          vehicleId={vehicle?.id ?? ''}
          currentOdometer={vehicle?.currentOdometer ?? 0}
          allRecords={fuel}
          onSave={async (data) => {
            await updateFuel(editingFuel.id, data);
            setEditingFuel(null);
          }}
          onDelete={async () => {
            await deleteFuel(editingFuel.id);
            setEditingFuel(null);
          }}
          onClose={() => setEditingFuel(null)}
        />
      )}

      <ReminderActionSheet
        reminder={actionReminder}
        lastShop={actionReminder ? lastShopMap.get(actionReminder.serviceType) : undefined}
        onLogAndReset={handleLogAndReset}
        onSetBaseline={handleSetBaseline}
        onEditRule={openEditReminder}
        onClose={() => setActionReminder(null)}
      />

      <ReminderForm
        isOpen={reminderFormOpen}
        reminder={selectedReminder}
        vehicleId={vehicle?.id ?? ''}
        currentOdometer={vehicle?.currentOdometer ?? 0}
        onSave={handleSaveReminder}
        onDelete={handleDeleteReminder}
        onClose={() => setReminderFormOpen(false)}
      />

      {recommendedOpen && vehicle && (
        <RecommendedRemindersModal
          isOpen={recommendedOpen}
          vehicle={vehicle}
          existingTitles={existingReminderTitles}
          onAdd={async (drafts) => {
            for (const d of drafts) await addReminder(d);
          }}
          onClose={() => setRecommendedOpen(false)}
        />
      )}

      {tireModalOpen && vehicle && (
        <TireSetModal
          isOpen={tireModalOpen}
          vehicle={vehicle}
          onClose={() => setTireModalOpen(false)}
        />
      )}

      {viewingReceipt?.receiptImage && (
        <ReceiptViewer
          dataUrl={viewingReceipt.receiptImage}
          fileName={viewingReceipt.receiptFileName}
          onClose={() => setViewingReceipt(null)}
        />
      )}
    </div>
  );
}
