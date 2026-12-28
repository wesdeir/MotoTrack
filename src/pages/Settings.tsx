import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sun, Moon, Monitor, Download, Upload, RefreshCw,
  ChevronRight, Check, Plus, PencilLine, FileText, Cloud, Copy, Smartphone, Car,
} from 'lucide-react';
import { useGarage } from '../context/GarageContext';
import { useSync } from '../context/SyncContext';
import { useVehicleForm } from '../hooks/useVehicleForm';
import { useTheme } from '../context/ThemeContext';
import { useColorTheme, COLOR_THEMES } from '../context/ColorThemeContext';
import { useDisplayMode, type DisplayModePreference } from '../context/DisplayModeContext';
import { db } from '../db/database';
import { buildPairingLink, testSyncConnection } from '../services/syncEngine';
import { parseAndValidateBackup } from '../utils/backupValidation';
import type { Vehicle } from '../models';
import { vehicleToForm, formToVehicleData } from '../utils/vehicleForm';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormField';
import VehicleFormFields from '../components/features/VehicleFormFields';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { formatInputDate } from '../utils/formatters';
import { exportServiceHistoryPDF } from '../utils/pdfExport';
import { exportFuelCsv, exportMaintenanceCsv } from '../utils/csvExport';

export default function SettingsPage() {
  const {
    vehicle,
    allVehicles,
    activeId,
    switchVehicle,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    maintenance,
    fuel,
    tireSets,
  } = useGarage();
  const { config, status: syncStatus, lastSyncedAt, error: syncError, syncNow, configureSync, disconnectSync } = useSync();
  const { theme, setTheme } = useTheme();
  const { colorTheme, setColorTheme } = useColorTheme();
  const { modePreference, setModePreference } = useDisplayMode();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    form,
    errors: formErrors,
    setField,
    setErrors: setFormErrors,
    validate: runValidation,
    reset: resetForm,
    decoding,
    handleDecodeVin,
    lookingUpTank,
    handleLookupTankSize,
  } = useVehicleForm();

  const [editId, setEditId] = useState<'new' | string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReseed, setConfirmReseed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync form state
  const [syncUrl, setSyncUrl] = useState(config?.endpointUrl ?? '');
  const [syncKey, setSyncKey] = useState(config?.syncKey ?? '');
  const [syncBusy, setSyncBusy] = useState(false);
  const [pairPrompt, setPairPrompt] = useState<{ syncUrl: string; syncKey: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  // Detect pairing link query params (#/settings?syncUrl=...&syncKey=...)
  useEffect(() => {
    if (!location.search) return;
    const params = new URLSearchParams(location.search);
    const url = params.get('syncUrl');
    const key = params.get('syncKey');
    if (url && key) {
      setPairPrompt({ syncUrl: url, syncKey: key });
      navigate('/settings', { replace: true });
    }
  }, [location.search, navigate]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  };

  const openAdd = () => {
    resetForm();
    setEditId('new');
  };
  const openEdit = (v: Vehicle) => {
    resetForm(vehicleToForm(v));
    setEditId(v.id);
  };
  const closeForm = () => {
    setEditId(null);
    setFormErrors({});
  };

  const handleSaveVehicle = async () => {
    const errs = runValidation();
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    try {
      const data = formToVehicleData(form);
      if (editId === 'new') {
        await addVehicle(data);
        showToast('Vehicle added');
      } else if (editId) {
        await updateVehicle(editId, data);
        showToast('Vehicle updated');
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    setConfirmDeleteId(null);
    await deleteVehicle(id);
    closeForm();
    showToast('Vehicle deleted');
  };

  const onDecodeVin = async () => {
    const decoded = await handleDecodeVin();
    showToast(decoded ? 'Vehicle details filled from VIN' : 'VIN not found — fill manually');
  };

  const handleTestAndSaveSync = async () => {
    if (!syncUrl.trim() || !syncKey.trim()) {
      showToast('Enter Sync URL and Sync Key');
      return;
    }
    setSyncBusy(true);
    try {
      const check = await testSyncConnection(syncUrl, syncKey);
      if (!check.ok) {
        showToast(check.error ?? 'Connection failed');
        return;
      }
      const ok = await configureSync(syncUrl, syncKey);
      showToast(ok ? 'Cloud Sync connected & synced' : 'Saved, sync will retry');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCopyPairingLink = async () => {
    if (!config) return;
    try {
      await navigator.clipboard.writeText(buildPairingLink(config));
      showToast('Pairing link copied — open on Phone or Car');
    } catch {
      showToast('Clipboard unavailable');
    }
  };

  const handleExportJSON = async () => {
    const [vehicles, maintenanceRecords, fuelRecords, reminders, documents, allTires, recallAcks] =
      await Promise.all([
        db.vehicles.toArray(),
        db.maintenanceRecords.toArray(),
        db.fuelRecords.toArray(),
        db.reminders.toArray(),
        db.documents.toArray(),
        db.tireSets.toArray(),
        db.recallAcks.toArray(),
      ]);
    const data = JSON.stringify(
      {
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        vehicles,
        maintenanceRecords,
        fuelRecords,
        reminders,
        documents,
        tireSets: allTires,
        recallAcks,
      },
      null,
      2,
    );
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mototrack-backup-${formatInputDate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup downloaded');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseAndValidateBackup(file);
      await db.transaction(
        'rw',
        [
          db.vehicles,
          db.maintenanceRecords,
          db.fuelRecords,
          db.reminders,
          db.documents,
          db.tireSets,
          db.recallAcks,
        ],
        async () => {
          if (parsed.vehicles?.length) await db.vehicles.bulkPut(parsed.vehicles);
          if (parsed.maintenanceRecords?.length) await db.maintenanceRecords.bulkPut(parsed.maintenanceRecords);
          if (parsed.fuelRecords?.length) await db.fuelRecords.bulkPut(parsed.fuelRecords);
          if (parsed.reminders?.length) await db.reminders.bulkPut(parsed.reminders);
          if (parsed.documents?.length) await db.documents.bulkPut(parsed.documents);
          if (parsed.tireSets?.length) await db.tireSets.bulkPut(parsed.tireSets);
          if (parsed.recallAcks?.length) await db.recallAcks.bulkPut(parsed.recallAcks);
        },
      );
      showToast('Backup imported successfully');
    } catch {
      showToast('Import failed — invalid JSON');
    }
    e.target.value = '';
  };

  const handleReseed = async () => {
    const { clearAndReseed } = await import('../db/seed');
    await clearAndReseed();
    setConfirmReseed(false);
    navigate('/');
    showToast('Demo data loaded');
  };

  const handleClearAll = async () => {
    const { clearAllTables } = await import('../db/seed');
    await clearAllTables();
    try {
      localStorage.removeItem('mototrack-onboarding-seen');
    } catch {
      // noop
    }
    window.dispatchEvent(new Event('mototrack:reset-onboarding'));
    setConfirmClear(false);
  };

  const MODE_OPTIONS: { value: DisplayModePreference; label: string; icon: typeof Monitor }[] = [
    { value: 'auto', label: 'Auto', icon: Monitor },
    { value: 'car', label: 'Car (800×436)', icon: Car },
    { value: 'phone', label: 'Phone', icon: Smartphone },
  ];

  const THEME_OPTIONS = [
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'system', label: 'System', icon: Monitor },
  ] as const;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader title="Settings" />

      <div className="flex-1 overflow-y-auto scroll-area px-4 pt-3 pb-8 space-y-5">
        {/* Cloud Sync */}
        <section>
          <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider px-1 mb-2">
            Cloud Sync (Car ↔ Phone)
          </p>
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cloud size={17} className="text-ios-blue" />
                <span className="text-sm font-bold text-stone-900 dark:text-amber-50">
                  Cloudflare Worker Sync
                </span>
              </div>
              <span className="text-[11px] font-mono uppercase font-bold text-stone-500 dark:text-stone-400">
                {syncStatus}
              </span>
            </div>

            {lastSyncedAt && (
              <p className="text-[11px] font-mono text-stone-500">
                Last synced: {new Date(lastSyncedAt).toLocaleString()}
              </p>
            )}
            {syncError && <p className="text-xs font-mono text-ios-red">{syncError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FormField label="Worker URL">
                <Input
                  type="url"
                  value={syncUrl}
                  onChange={(e) => setSyncUrl(e.target.value)}
                  placeholder="https://mototrack-sync.yourname.workers.dev"
                />
              </FormField>
              <FormField label="Sync Key">
                <Input
                  type="password"
                  value={syncKey}
                  onChange={(e) => setSyncKey(e.target.value)}
                  placeholder="Personal Sync Key"
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleTestAndSaveSync} loading={syncBusy}>
                Test &amp; Save
              </Button>
              {config && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => void syncNow()}>
                    <RefreshCw size={13} className="mr-1" /> Sync Now
                  </Button>
                  <Button size="sm" variant="secondary" onClick={handleCopyPairingLink}>
                    <Copy size={13} className="mr-1" /> Pairing Link
                  </Button>
                  <Button size="sm" variant="ghost" onClick={disconnectSync}>
                    Disconnect
                  </Button>
                </>
              )}
            </div>
          </Card>
        </section>

        {/* Vehicles */}
        <section>
          <div className="flex items-center justify-between px-1 mb-2">
            <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider">
              My Vehicles
            </p>
            {editId === null && (
              <button
                type="button"
                onClick={openAdd}
                className="text-ios-blue text-xs font-mono font-bold flex items-center gap-1"
              >
                <Plus size={14} /> Add
              </button>
            )}
          </div>

          {editId !== null ? (
            <Card className="space-y-3">
              <p className="text-sm font-mono font-bold text-s2k-bright">
                {editId === 'new' ? 'Add Vehicle' : 'Edit Vehicle'}
              </p>
              <VehicleFormFields
                form={form}
                errors={formErrors}
                setField={setField}
                decoding={decoding}
                onDecodeVin={onDecodeVin}
                lookingUpTank={lookingUpTank}
                onLookupTankSize={handleLookupTankSize}
              />
              <div className="flex gap-2 pt-1">
                {allVehicles.length > 0 && (
                  <Button onClick={closeForm} variant="secondary" fullWidth>
                    Cancel
                  </Button>
                )}
                <Button onClick={handleSaveVehicle} loading={saving} fullWidth>
                  {editId === 'new' ? 'Add Vehicle' : 'Save Changes'}
                </Button>
              </div>
              {editId !== 'new' && (
                <Button onClick={() => setConfirmDeleteId(editId)} variant="danger" fullWidth>
                  Delete Vehicle
                </Button>
              )}
            </Card>
          ) : (
            <Card padding={false}>
              <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
                {allVehicles.map((v) => (
                  <div key={v.id} className="flex items-center gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => switchVehicle(v.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center ${
                          v.id === activeId
                            ? 'bg-ios-blue text-[#140d06]'
                            : 'border-2 border-stone-400 dark:border-stone-600'
                        }`}
                      >
                        {v.id === activeId && <Check size={13} strokeWidth={3} />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-stone-900 dark:text-amber-50 truncate">
                          {v.nickname}
                        </p>
                        <p className="text-xs font-mono text-stone-500 truncate">
                          {v.year} {v.make} {v.model}{v.trim ? ` ${v.trim}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(v)}
                      className="p-2 text-stone-400 hover:text-ios-blue flex-shrink-0"
                      aria-label={`Edit ${v.nickname}`}
                    >
                      <PencilLine size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>

        {/* Display Mode */}
        <section>
          <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider px-1 mb-2">
            Display Mode
          </p>
          <Card padding={false}>
            <div className="flex divide-x divide-stone-200 dark:divide-[#2a1f16]">
              {MODE_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setModePreference(value)}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-mono font-bold ${
                    modePreference === value ? 'text-ios-blue bg-ios-blue/10' : 'text-stone-500'
                  }`}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </Card>
        </section>

        {/* Appearance */}
        <section>
          <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider px-1 mb-2">
            Appearance
          </p>
          <Card padding={false}>
            <div className="flex border-b border-stone-200 dark:border-[#2a1f16]">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-mono font-bold ${
                    theme === value ? 'text-ios-blue' : 'text-stone-500'
                  }`}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-mono text-stone-500 uppercase mb-2.5">Accent Theme</p>
              <div className="flex flex-wrap gap-4 sm:gap-6">
                {COLOR_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setColorTheme(t.id)}
                    className="flex flex-col items-center gap-1"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        colorTheme === t.id ? 'ring-2 ring-white scale-105' : 'opacity-70'
                      }`}
                      style={{ background: t.previewGradient }}
                    >
                      {colorTheme === t.id && <Check size={15} className="text-white" strokeWidth={3} />}
                    </div>
                    <span className={`text-[10px] font-mono ${colorTheme === t.id ? 'text-ios-blue font-bold' : 'text-stone-500'}`}>
                      {t.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </section>

        {/* Data & Exports */}
        <section>
          <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider px-1 mb-2">
            Exports &amp; Backups
          </p>
          <Card padding={false}>
            <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
              <button
                type="button"
                disabled={!vehicle}
                onClick={() => vehicle && void exportServiceHistoryPDF(vehicle, maintenance, tireSets)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left disabled:opacity-40"
              >
                <FileText size={18} className="text-ios-blue" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">Resale Service Dossier (PDF)</p>
                  <p className="text-xs text-stone-500">Full specs, parts, part numbers &amp; receipts</p>
                </div>
                <ChevronRight size={15} className="text-stone-500" />
              </button>

              <button
                type="button"
                disabled={!vehicle}
                onClick={() => {
                  if (!vehicle) return;
                  exportMaintenanceCsv(vehicle, maintenance);
                  exportFuelCsv(vehicle, fuel);
                  showToast('CSV files downloaded');
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-left disabled:opacity-40"
              >
                <Download size={18} className="text-ios-green" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">Export CSV Logs</p>
                  <p className="text-xs text-stone-500">Maintenance &amp; fuel spreadsheets</p>
                </div>
                <ChevronRight size={15} className="text-stone-500" />
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                <Download size={18} className="text-ios-blue" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">Export JSON Backup</p>
                  <p className="text-xs text-stone-500">All v7 tables including tires &amp; recalls</p>
                </div>
                <ChevronRight size={15} className="text-stone-500" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                <Upload size={18} className="text-emerald-400" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">Import JSON Backup</p>
                  <p className="text-xs text-stone-500">Compatible with v1.4 &amp; v2.0 backups</p>
                </div>
                <ChevronRight size={15} className="text-stone-500" />
              </button>
              <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportJSON} />

              <button
                type="button"
                onClick={() => setConfirmReseed(true)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                <RefreshCw size={18} className="text-ios-orange" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">Load EP3 Demo Data</p>
                  <p className="text-xs text-stone-500">Replace with fresh 2002 Civic SiR dataset</p>
                </div>
                <ChevronRight size={15} className="text-stone-500" />
              </button>
            </div>
          </Card>
        </section>

        {/* Danger Zone */}
        <section>
          <p className="text-[11px] font-mono font-bold text-stone-500 uppercase tracking-wider px-1 mb-2">
            Danger Zone
          </p>
          <Button onClick={() => setConfirmClear(true)} variant="danger" fullWidth>
            Clear All Local Data
          </Button>
        </section>

        {/* About */}
        <section>
          <Card>
            <p className="text-sm font-mono font-bold text-stone-900 dark:text-s2k-bright">
              MotoTrack v{__APP_VERSION__}
            </p>
            <p className="text-xs text-stone-500 mt-1">
              Offline-first maintenance &amp; fuel utility for your phone and Kenwood Android AI Box.
            </p>
          </Card>
        </section>
      </div>

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#1a140f] border border-s2k-amber/50 text-amber-100 rounded-xl text-xs font-mono font-bold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      <ConfirmDialog
        isOpen={pairPrompt !== null}
        title="Connect Cloud Sync?"
        message={`Connect this device to ${pairPrompt?.syncUrl ?? ''}?`}
        confirmLabel="Connect"
        destructive={false}
        onConfirm={async () => {
          if (!pairPrompt) return;
          setSyncUrl(pairPrompt.syncUrl);
          setSyncKey(pairPrompt.syncKey);
          const ok = await configureSync(pairPrompt.syncUrl, pairPrompt.syncKey);
          setPairPrompt(null);
          showToast(ok ? 'Paired & synced!' : 'Could not reach sync server');
        }}
        onCancel={() => setPairPrompt(null)}
      />

      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        title="Delete Vehicle?"
        message="This soft-deletes the vehicle and its records across synced devices."
        confirmLabel="Delete"
        onConfirm={() => confirmDeleteId && handleDeleteVehicle(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <ConfirmDialog
        isOpen={confirmReseed}
        title="Load EP3 Demo Data?"
        message="Replaces ALL local data with the sample 2002 Civic SiR dataset."
        confirmLabel="Load Demo"
        destructive={false}
        onConfirm={handleReseed}
        onCancel={() => setConfirmReseed(false)}
      />

      <ConfirmDialog
        isOpen={confirmClear}
        title="Clear All Local Data?"
        message="Deletes all vehicles, service logs, fuel logs, reminders, documents, and tire sets on this device."
        confirmLabel="Clear Everything"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
