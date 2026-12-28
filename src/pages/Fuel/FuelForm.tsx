import { useState, useEffect, useMemo, useRef } from 'react';
import { AlertTriangle, Gauge, Info } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { FormField, Input, Select } from '../../components/ui/FormField';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ScanReceiptButton from '../../components/ui/ScanReceiptButton';
import { FUEL_GRADES, type FuelRecord, type FuelGrade, type Vehicle } from '../../models';
import { formatInputDate, formatEconomy, parseFormDate } from '../../utils/formatters';
import { useDisplayMode } from '../../context/DisplayModeContext';
import type { ParsedReceipt } from '../../utils/ocr';
import type { FuelDeepLinkIntent } from '../../hooks/useDashBridge';

interface Props {
  isOpen: boolean;
  record: FuelRecord | null;
  vehicle: Vehicle | null | undefined;
  vehicleId: string;
  currentOdometer: number;
  allRecords?: FuelRecord[];
  initialIntent?: FuelDeepLinkIntent | null;
  onSave: (
    data: Omit<
      FuelRecord,
      'id' | 'createdAt' | 'updatedAt' | 'kmTravelled' | 'lPer100km' | 'kmPerL' | 'costPerKm' | 'intervalLitres' | 'intervalCost'
    >,
  ) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

interface FormState {
  vehicleId: string;
  date: string;
  odometer: number | '';
  litres: number | '';
  totalCost: number | '';
  pricePerLitre: number | '';
  fuelGrade: FuelGrade;
  fullTank: boolean;
  missedPreviousFill: boolean;
  notes: string;
}

function emptyForm(
  vehicleId: string,
  odo: number,
  defaultGrade: FuelGrade,
  intent?: FuelDeepLinkIntent | null,
): FormState {
  const litres = intent?.litres ?? '';
  const price = intent?.pricePerLitre ?? '';
  const totalCost =
    litres !== '' && price !== '' ? Math.round(litres * price * 100) / 100 : '';

  return {
    vehicleId,
    date: formatInputDate(new Date()),
    odometer: intent?.odometer ?? (odo || ''),
    litres,
    totalCost,
    pricePerLitre: price,
    fuelGrade: defaultGrade,
    fullTank: intent?.fullTank ?? true,
    missedPreviousFill: false,
    notes: '',
  };
}

export default function FuelForm({
  isOpen,
  record,
  vehicle,
  vehicleId,
  currentOdometer,
  allRecords,
  initialIntent,
  onSave,
  onDelete,
  onClose,
}: Props) {
  const { isCarMode } = useDisplayMode();
  const units = vehicle?.units ?? 'km';
  const fuelUnits = vehicle?.fuelUnits ?? 'litres';
  const currency = vehicle?.currency ?? 'CAD';

  const defaultGrade: FuelGrade = allRecords?.[0]?.fuelGrade ?? 'regular';

  const [form, setForm] = useState<FormState>(() =>
    emptyForm(vehicleId, currentOdometer, defaultGrade, initialIntent),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);

  const touchedRef = useRef<Set<keyof FormState>>(new Set());
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;

    touchedRef.current.clear();
    setOcrNotice(null);
    if (record) {
      setForm({
        vehicleId: record.vehicleId,
        date: formatInputDate(record.date),
        odometer: record.odometer,
        litres: record.litres,
        totalCost: record.totalCost,
        pricePerLitre: record.pricePerLitre ?? '',
        fuelGrade: record.fuelGrade ?? defaultGrade,
        fullTank: record.fullTank,
        missedPreviousFill: record.missedPreviousFill ?? false,
        notes: record.notes ?? '',
      });
    } else {
      setForm(emptyForm(vehicleId, currentOdometer, defaultGrade, initialIntent));
    }
    setErrors({});
  }, [isOpen, record, vehicleId, currentOdometer, defaultGrade, initialIntent]);

  const set = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    touchedRef.current.add(key);
    setForm((p) => {
      const next = { ...p, [key]: val };
      if (key === 'litres' || key === 'totalCost') {
        const L = Number(key === 'litres' ? val : next.litres);
        const total = Number(key === 'totalCost' ? val : next.totalCost);
        if (L > 0 && total > 0) {
          next.pricePerLitre = Math.round((total / L) * 1000) / 1000;
        }
      }
      if (key === 'pricePerLitre') {
        const L = Number(next.litres);
        const ppl = Number(val);
        if (L > 0 && ppl > 0) {
          next.totalCost = Math.round(ppl * L * 100) / 100;
        }
      }
      return next;
    });
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const applyParsedReceipt = (parsed: ParsedReceipt) => {
    const filled: string[] = [];
    setForm((prev) => {
      const next = { ...prev };
      if (parsed.date && !touchedRef.current.has('date')) {
        next.date = parsed.date;
        filled.push('date');
      }
      if (parsed.odometer != null && !touchedRef.current.has('odometer')) {
        next.odometer = parsed.odometer;
        filled.push('odometer');
      }
      if (parsed.litres != null && !touchedRef.current.has('litres') && (prev.litres === '' || prev.litres === 0)) {
        next.litres = parsed.litres;
        filled.push('litres');
      }
      if (parsed.amount != null && !touchedRef.current.has('totalCost') && (prev.totalCost === '' || prev.totalCost === 0)) {
        next.totalCost = parsed.amount;
        filled.push('total');
      }
      if (parsed.pricePerLitre != null && !touchedRef.current.has('pricePerLitre') && (prev.pricePerLitre === '' || prev.pricePerLitre === 0)) {
        next.pricePerLitre = parsed.pricePerLitre;
        filled.push('price/L');
      }
      // Reconcile pricePerLitre / totalCost after OCR fill
      const L = Number(next.litres);
      const total = Number(next.totalCost);
      const ppl = Number(next.pricePerLitre);
      if (L > 0 && total > 0 && (!ppl || ppl <= 0)) {
        next.pricePerLitre = Math.round((total / L) * 1000) / 1000;
      } else if (L > 0 && ppl > 0 && (!total || total <= 0)) {
        next.totalCost = Math.round(ppl * L * 100) / 100;
      }
      return next;
    });
    if (filled.length > 0) {
      setOcrNotice(`OCR filled ${filled.join(', ')} — please review before saving.`);
    } else {
      setOcrNotice('No fields detected on receipt — enter manually.');
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.date) errs.date = 'Date is required';
    if (!form.odometer || Number(form.odometer) <= 0) errs.odometer = 'Enter a valid odometer';
    if (!form.litres || Number(form.litres) <= 0) errs.litres = 'Enter volume';
    if (!form.totalCost || Number(form.totalCost) <= 0) errs.totalCost = 'Enter total cost';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const economyContext = useMemo(() => {
    if (!allRecords || allRecords.length === 0 || form.missedPreviousFill) return null;
    const odoNum = Number(form.odometer);
    if (!Number.isFinite(odoNum) || odoNum <= 0) return null;
    const editingId = record?.id ?? null;

    const candidates = allRecords
      .filter((r) => r.id !== editingId && r.odometer < odoNum)
      .sort((a, b) => a.odometer - b.odometer);
    if (candidates.length === 0) return null;

    let prevFullIdx = -1;
    for (let i = candidates.length - 1; i >= 0; i--) {
      if (candidates[i].fullTank) {
        prevFullIdx = i;
        break;
      }
      if (candidates[i].missedPreviousFill) break;
    }
    if (prevFullIdx < 0) return null;

    const prevFull = candidates[prevFullIdx];
    const litresBetween = candidates
      .slice(prevFullIdx + 1)
      .reduce((s, r) => s + r.litres, 0);

    return { prevFullOdometer: prevFull.odometer, litresBetween };
  }, [allRecords, form.odometer, form.missedPreviousFill, record?.id]);

  const previewLPer100km = useMemo(() => {
    if (!form.fullTank || form.missedPreviousFill || !economyContext) return null;
    const odoNum = Number(form.odometer);
    const litresNum = Number(form.litres);
    if (!odoNum || !litresNum) return null;
    const km = odoNum - economyContext.prevFullOdometer;
    const totalLitres = economyContext.litresBetween + litresNum;
    if (km <= 0 || totalLitres <= 0) return null;
    return (totalLitres / km) * 100;
  }, [form.fullTank, form.missedPreviousFill, form.odometer, form.litres, economyContext]);

  const odometerWarning = useMemo<string | null>(() => {
    const odoNum = Number(form.odometer);
    if (!odoNum || odoNum <= 0) return null;
    const editingId = record?.id ?? null;
    const priors = (allRecords ?? []).filter((r) => r.id !== editingId);
    const highestPriorOdo = priors.reduce((max, r) => Math.max(max, r.odometer), 0);
    if (highestPriorOdo > 0 && odoNum < highestPriorOdo) {
      return `Lower than previous fill-up (${highestPriorOdo.toLocaleString()} km).`;
    }
    if (currentOdometer > 0 && odoNum < currentOdometer) {
      return `Lower than saved vehicle odometer (${currentOdometer.toLocaleString()} km).`;
    }
    return null;
  }, [form.odometer, allRecords, currentOdometer, record?.id]);

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await onSave({
        vehicleId: form.vehicleId,
        date: parseFormDate(form.date, record?.date),
        odometer: Number(form.odometer),
        litres: Number(form.litres),
        totalCost: Number(form.totalCost),
        pricePerLitre: form.pricePerLitre !== '' ? Number(form.pricePerLitre) : undefined,
        fuelGrade: form.fuelGrade,
        fullTank: form.fullTank,
        missedPreviousFill: form.missedPreviousFill,
        notes: form.notes.trim() || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={record ? 'Edit Fill-Up' : 'Log Fill-Up'}
        subtitle={
          !record && initialIntent?.fromDash
            ? 'Synced odometer from EP3 S2K Dash'
            : undefined
        }
      >
        <div className={isCarMode ? 'p-3.5 space-y-2.5' : 'px-5 py-4 space-y-3 pb-6'}>
          {!record && !isCarMode && <ScanReceiptButton onParsed={applyParsedReceipt} />}

          {ocrNotice && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-ios-blue/10 border border-ios-blue/30 text-xs font-mono text-amber-900 dark:text-amber-200">
              <Info size={14} className="text-ios-blue flex-shrink-0 mt-0.5" />
              <span>{ocrNotice}</span>
            </div>
          )}

          <div className={`grid gap-2.5 ${isCarMode ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div className={isCarMode ? '' : 'col-span-2'}>
              <FormField label="Odometer (km)" error={errors.odometer} required>
                <Input
                  type="number"
                  value={form.odometer}
                  onChange={(e) => set('odometer', e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="314250"
                  min={0}
                />
              </FormField>
            </div>
            <FormField label="Litres (L)" error={errors.litres} required>
              <Input
                type="number"
                value={form.litres}
                onChange={(e) => set('litres', e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="42.0"
                min={0}
                step={0.01}
              />
            </FormField>
            <FormField label={`Total (${currency})`} error={errors.totalCost} required>
              <Input
                type="number"
                value={form.totalCost}
                onChange={(e) => set('totalCost', e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="65.00"
                min={0}
                step={0.01}
              />
            </FormField>
          </div>

          {odometerWarning && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-ios-orange">
              <AlertTriangle size={12} className="flex-shrink-0" />
              <span>{odometerWarning}</span>
            </div>
          )}

          {previewLPer100km != null && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-ios-blue/10 border border-ios-blue/25">
              <Gauge size={15} className="text-ios-blue flex-shrink-0" />
              <span className="text-xs font-mono">
                <strong className="text-stone-900 dark:text-s2k-bright">
                  {formatEconomy(previewLPer100km, units, fuelUnits)}
                </strong>{' '}
                <span className="text-stone-500 dark:text-stone-400">
                  anchored to last full tank
                </span>
              </span>
            </div>
          )}

          <div className={`grid gap-2.5 ${isCarMode ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <FormField label="Price / L">
              <Input
                type="number"
                value={form.pricePerLitre}
                onChange={(e) => set('pricePerLitre', e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="1.559"
                min={0}
                step={0.001}
              />
            </FormField>
            <FormField label="Fuel Grade">
              <Select
                value={form.fuelGrade}
                onChange={(e) => set('fuelGrade', e.target.value as FuelGrade)}
                options={FUEL_GRADES}
              />
            </FormField>
            {isCarMode && (
              <FormField label="Date" error={errors.date} required>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => set('date', e.target.value)}
                />
              </FormField>
            )}
          </div>

          <div className={`grid gap-2.5 ${isCarMode ? 'grid-cols-2 items-center' : 'grid-cols-1'}`}>
            <div className="flex gap-1 p-1 bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#302317] rounded-xl">
              {([true, false] as const).map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => set('fullTank', val)}
                  className={`flex-1 py-2 text-xs font-mono font-bold uppercase rounded-lg transition-colors ${
                    form.fullTank === val
                      ? 'bg-ios-blue text-[#140d06]'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {val ? 'Full Tank' : 'Partial'}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#302317] cursor-pointer">
              <input
                type="checkbox"
                checked={form.missedPreviousFill}
                onChange={(e) => set('missedPreviousFill', e.target.checked)}
                className="accent-[#ff9d1c] w-4 h-4 flex-shrink-0"
              />
              <span className="text-xs text-stone-700 dark:text-stone-300 leading-tight">
                Missed previous fill-up <span className="text-stone-500">(resets economy anchor)</span>
              </span>
            </label>
          </div>

          {!isCarMode && (
            <FormField label="Date" error={errors.date} required>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => set('date', e.target.value)}
              />
            </FormField>
          )}

          <FormField label="Notes">
            <Input
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Station, trip notes..."
            />
          </FormField>

          <div className="flex items-center gap-2 pt-1 pb-2">
            {record && (
              <Button onClick={() => setConfirmDelete(true)} variant="danger" size="lg" className="flex-shrink-0">
                Delete
              </Button>
            )}
            <Button onClick={handleSubmit} fullWidth loading={saving} size="lg">
              {record ? 'Save Changes' : 'Save Fill-Up'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete Fill-Up?"
        message="This record will be removed and synced across your devices."
        confirmLabel="Delete"
        onConfirm={async () => {
          setConfirmDelete(false);
          await onDelete();
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
