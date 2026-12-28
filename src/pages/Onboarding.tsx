import { useRef, useState } from 'react';
import { Cloud, Database, Gauge, Plus, Upload, Wrench } from 'lucide-react';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { FormField, Input } from '../components/ui/FormField';
import VehicleFormFields from '../components/features/VehicleFormFields';
import { useGarage } from '../context/GarageContext';
import { useSync } from '../context/SyncContext';
import { useVehicleForm } from '../hooks/useVehicleForm';
import { useDisplayMode } from '../context/DisplayModeContext';
import { ep3QuickStartForm, formToVehicleData } from '../utils/vehicleForm';
import { getEp3K20Schedule } from '../utils/recommendedSchedule';
import { db } from '../db/database';
import { parseAndValidateBackup } from '../utils/backupValidation';

interface Props {
  onDone: () => void;
}

type Step = 'menu' | 'ep3' | 'custom' | 'sync';

export default function Onboarding({ onDone }: Props) {
  const { addVehicle, addReminder } = useGarage();
  const { configureSync } = useSync();
  const { isCarMode } = useDisplayMode();
  const {
    form,
    errors,
    setField,
    validate,
    decoding,
    handleDecodeVin,
    lookingUpTank,
    handleLookupTankSize,
  } = useVehicleForm();

  const [step, setStep] = useState<Step>('menu');
  const [ep3Odo, setEp3Odo] = useState('314000');
  const [ep3LoadReminders, setEp3LoadReminders] = useState(true);
  const [syncUrl, setSyncUrl] = useState('');
  const [syncKey, setSyncKey] = useState('');
  const [syncErr, setSyncErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importErr, setImportErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleEp3QuickSetup = async () => {
    const odo = Number(ep3Odo);
    if (!Number.isFinite(odo) || odo < 0) return;
    setBusy(true);
    try {
      const vid = await addVehicle(formToVehicleData(ep3QuickStartForm(Math.round(odo))));
      if (ep3LoadReminders) {
        for (const r of getEp3K20Schedule()) {
          await addReminder({
            vehicleId: vid,
            serviceType: r.serviceType,
            title: r.title,
            mode: r.mode,
            intervalKm: r.intervalKm,
            intervalMonths: r.intervalMonths,
            isActive: true,
            notes: r.notes,
          });
        }
      }
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustom = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) return;
    setBusy(true);
    try {
      await addVehicle(formToVehicleData(form));
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const handleConnectSync = async () => {
    if (!syncUrl.trim() || !syncKey.trim()) {
      setSyncErr('Enter both Sync URL and Sync Key.');
      return;
    }
    setBusy(true);
    setSyncErr(null);
    try {
      const ok = await configureSync(syncUrl, syncKey);
      if (ok) {
        onDone();
      } else {
        setSyncErr('Could not connect — check URL and Sync Key.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErr(null);
    setBusy(true);
    try {
      const parsed = await parseAndValidateBackup(file);
      if (!parsed.vehicles.length) {
        setImportErr('Backup contains no vehicles.');
        return;
      }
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
      onDone();
    } catch {
      setImportErr('Invalid backup JSON file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleDemo = async () => {
    setBusy(true);
    try {
      const { clearAndReseed } = await import('../db/seed');
      await clearAndReseed();
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#070605] text-amber-50 overflow-y-auto scroll-area">
      <div
        className={`min-h-full flex flex-col justify-center mx-auto ${
          isCarMode ? 'max-w-[740px] px-4 py-3' : 'max-w-md px-5 py-8'
        }`}
      >
        <div className={isCarMode ? 'mb-3 flex items-center gap-3' : 'text-center mb-6'}>
          <div className="w-11 h-11 rounded-2xl bg-[#21150b] border border-s2k-amber/60 flex items-center justify-center flex-shrink-0 mx-auto">
            <Gauge size={22} className="text-s2k-amber" />
          </div>
          <div className={isCarMode ? 'flex-1 min-w-0' : 'mt-3'}>
            <h1 className="text-2xl font-mono font-bold tracking-wider text-s2k-bright leading-none">
              MOTOTRACK
            </h1>
            <p className="text-xs font-mono text-stone-400 mt-1">
              Offline-first maintenance &amp; fuel utility · Syncs Car &amp; Phone
            </p>
          </div>
        </div>

        {step === 'menu' && (
          <div className={isCarMode ? 'grid grid-cols-2 gap-2.5' : 'space-y-2.5'}>
            <button
              type="button"
              onClick={() => setStep('ep3')}
              className="w-full text-left p-4 rounded-2xl bg-[#24160a] border border-s2k-amber/70 active:opacity-85 transition-opacity"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-s2k-amber text-[#140d06] flex items-center justify-center flex-shrink-0">
                  <Wrench size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-amber-100">Quick Setup: 2002 Civic SiR</p>
                  <p className="text-[11px] font-mono text-amber-300/80 mt-0.5">
                    EP3 · K20A3 · 50L · 314,000 km
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStep('sync')}
              className="w-full text-left p-4 rounded-2xl bg-[#120e0a] border border-[#302317] hover:border-s2k-amber/50 active:opacity-85"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1a140f] border border-[#3a2b1d] flex items-center justify-center flex-shrink-0">
                  <Cloud size={20} className="text-s2k-amber" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-amber-50">Connect Cloud Sync</p>
                  <p className="text-[11px] font-mono text-stone-400 mt-0.5">
                    Pull data from Phone or Car AI Box
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full text-left p-4 rounded-2xl bg-[#120e0a] border border-[#302317] hover:border-s2k-amber/50 active:opacity-85"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1a140f] border border-[#3a2b1d] flex items-center justify-center flex-shrink-0">
                  <Upload size={20} className="text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-amber-50">Import Backup JSON</p>
                  <p className="text-[11px] font-mono text-stone-400 mt-0.5">
                    Restore an existing MotoTrack file
                  </p>
                </div>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setStep('custom')}>
                <Plus size={16} className="mr-1.5" /> Custom Vehicle
              </Button>
              <Button variant="secondary" fullWidth onClick={handleDemo} loading={busy}>
                <Database size={15} className="mr-1.5" /> Demo Data
              </Button>
            </div>

            {importErr && (
              <p className="text-xs text-ios-red font-mono text-center">{importErr}</p>
            )}
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
          </div>
        )}

        {step === 'ep3' && (
          <Card className="space-y-4">
            <div>
              <p className="text-sm font-mono font-bold text-s2k-bright">
                2002 Honda Civic SiR (EP3)
              </p>
              <p className="text-xs font-mono text-stone-400 mt-0.5">
                K20A3 2.0L · 50 L tank · km / L / CAD
              </p>
            </div>
            <FormField label="Current Odometer (km)" required>
              <Input
                type="number"
                value={ep3Odo}
                onChange={(e) => setEp3Odo(e.target.value)}
                min={0}
              />
            </FormField>
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-300">
              <input
                type="checkbox"
                checked={ep3LoadReminders}
                onChange={(e) => setEp3LoadReminders(e.target.checked)}
                className="mt-0.5 accent-[#ff9d1c] w-4 h-4"
              />
              <span>
                Pre-load K20A3 service reminders (Oil 6,000 km / 6 mo, MTF 40k, Valve Clearance 80k, Brake Fluid 24 mo, Coolant, Plugs, Filters, Tires)
              </span>
            </label>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setStep('menu')}>
                Back
              </Button>
              <Button fullWidth loading={busy} onClick={handleEp3QuickSetup}>
                Create Civic SiR
              </Button>
            </div>
          </Card>
        )}

        {step === 'sync' && (
          <Card className="space-y-3">
            <p className="text-sm font-mono font-bold text-s2k-bright">Connect Cloudflare Sync</p>
            <FormField label="Sync Worker URL" required>
              <Input
                type="url"
                value={syncUrl}
                onChange={(e) => setSyncUrl(e.target.value)}
                placeholder="https://mototrack-sync.yourname.workers.dev"
              />
            </FormField>
            <FormField label="Sync Key" required>
              <Input
                type="password"
                value={syncKey}
                onChange={(e) => setSyncKey(e.target.value)}
                placeholder="Paste your Sync Key"
              />
            </FormField>
            {syncErr && <p className="text-xs font-mono text-ios-red">{syncErr}</p>}
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" onClick={() => setStep('menu')}>
                Back
              </Button>
              <Button fullWidth loading={busy} onClick={handleConnectSync}>
                Connect &amp; Pull Data
              </Button>
            </div>
          </Card>
        )}

        {step === 'custom' && (
          <Card className="space-y-3">
            <p className="text-sm font-mono font-bold text-s2k-bright">Add Custom Vehicle</p>
            <VehicleFormFields
              form={form}
              errors={errors}
              setField={setField}
              decoding={decoding}
              onDecodeVin={handleDecodeVin}
              lookingUpTank={lookingUpTank}
              onLookupTankSize={handleLookupTankSize}
            />
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" onClick={() => setStep('menu')}>
                Back
              </Button>
              <Button fullWidth loading={busy} onClick={handleSaveCustom}>
                Save Vehicle
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
