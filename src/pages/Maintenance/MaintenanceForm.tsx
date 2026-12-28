import { useState, useEffect, useMemo, useRef } from 'react';
import { Trash2, Plus, AlertTriangle, Info, Search } from 'lucide-react';
import { formatInputDate, parseFormDate } from '../../utils/formatters';
import type { ParsedReceipt } from '../../utils/ocr';
import { useDisplayMode } from '../../context/DisplayModeContext';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { FormField, Input, Textarea } from '../../components/ui/FormField';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ReceiptUpload from '../../components/ui/ReceiptUpload';
import {
  EXPENSE_TYPES,
  type ExpenseType,
  type MaintenanceRecord,
  type MaintenanceCategory,
  type PartUsed,
  type ReminderWithStatus,
  type Vehicle,
} from '../../models';

interface ServicePreset {
  label: string;
  title: string;
  category: MaintenanceCategory;
  expenseType?: ExpenseType;
}

const SERVICE_PRESETS: ServicePreset[] = [
  { label: 'Oil & Filter',     title: 'Engine Oil & Filter Change',        category: 'oil-change' },
  { label: 'Honda MTF',        title: 'Manual Transmission Fluid Change',  category: 'transmission-fluid' },
  { label: 'Brake Pads',       title: 'Brake Pad Replacement',             category: 'brakes' },
  { label: 'Brake Fluid',      title: 'Brake Fluid Flush',                 category: 'brake-fluid' },
  { label: 'Tire Swap',        title: 'Seasonal Tire Swap / Rotation',     category: 'tires' },
  { label: 'Coolant Flush',    title: 'Coolant Flush & Fill',              category: 'coolant' },
  { label: 'Air Filter',       title: 'Engine Air Filter Replacement',     category: 'filter' },
  { label: 'Cabin Filter',     title: 'Cabin Air Filter Replacement',      category: 'filter' },
  { label: 'Fuel Filter',      title: 'Fuel Filter Replacement',           category: 'filter' },
  { label: 'PCV Valve',        title: 'PCV Valve Replacement',             category: 'filter' },
  { label: 'Spark Plugs',      title: 'Spark Plug Replacement',            category: 'spark-plugs' },
  { label: 'Brake Rotors',     title: 'Brake Rotor Replacement',           category: 'brakes' },
  { label: 'Brake Caliper',    title: 'Brake Caliper Service',             category: 'brakes' },
  { label: 'New Tires',        title: 'New Tires',                         category: 'tires' },
  { label: 'Alignment',        title: 'Four-Wheel Alignment',              category: 'tires' },
  { label: 'Wheel Balance',    title: 'Wheel Balance',                     category: 'tires' },
  { label: 'Wheel Bearing',    title: 'Wheel Bearing Replacement',         category: 'wheel-bearing' },
  { label: 'Valve Clearance',  title: 'Valve Clearance Adjustment',        category: 'inspection' },
  { label: 'Timing Chain',     title: 'Timing Chain Inspection',           category: 'inspection' },
  { label: 'Knock Sensor',     title: 'Knock Sensor (P0325) Service',      category: 'other', expenseType: 'repair' },
  { label: 'Throttle Body',    title: 'Throttle Body Cleaning',            category: 'other' },
  { label: 'VTC Solenoid',     title: 'VTC Solenoid Service',              category: 'other' },
  { label: 'Clutch',           title: 'Clutch Replacement',                category: 'other', expenseType: 'repair' },
  { label: 'Battery',          title: 'Battery Replacement',               category: 'other', expenseType: 'repair' },
  { label: 'Wiper Blades',     title: 'Wiper Blade Replacement',           category: 'other' },
  { label: 'Inspection',       title: 'General Vehicle Inspection',        category: 'inspection' },
];

export interface MaintenancePrefill {
  category?: MaintenanceCategory;
  title?: string;
  shop?: string;
  odometer?: number;
  resetReminderId?: string;
}

interface Props {
  isOpen: boolean;
  record: MaintenanceRecord | null;
  vehicle?: Vehicle | null;
  vehicleId: string;
  currentOdometer: number;
  historyRecords?: MaintenanceRecord[];
  reminders?: ReminderWithStatus[];
  prefill?: MaintenancePrefill | null;
  onSave: (
    data: Omit<MaintenanceRecord, 'id' | 'createdAt' | 'updatedAt'>,
    reminderAction?: { reminderId: string; resetOdometer: number; resetDate: Date },
  ) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

interface FormState {
  vehicleId: string;
  category: MaintenanceCategory;
  expenseType: ExpenseType;
  title: string;
  date: string;
  odometer: number | '';
  notes: string;
  laborCost: number | '';
  partsCost: number | '';
  tax: number | '';
  totalCost: number;
  shop: string;
  receiptImage: string | undefined;
  receiptFileName: string | undefined;
  parts: PartUsed[];
}

function emptyForm(vehicleId: string, odo: number, prefill?: MaintenancePrefill | null): FormState {
  return {
    vehicleId,
    category: prefill?.category ?? 'oil-change',
    expenseType: 'maintenance',
    title: prefill?.title ?? '',
    date: formatInputDate(new Date()),
    odometer: prefill?.odometer ?? (odo || ''),
    notes: '',
    laborCost: '',
    partsCost: '',
    tax: '',
    totalCost: 0,
    shop: prefill?.shop ?? '',
    receiptImage: undefined,
    receiptFileName: undefined,
    parts: [],
  };
}

function calcTotal(labor: number | '', parts: number | '', tax: number | ''): number {
  return Math.round(((Number(labor) || 0) + (Number(parts) || 0) + (Number(tax) || 0)) * 100) / 100;
}

export default function MaintenanceForm({
  isOpen,
  record,
  vehicle,
  vehicleId,
  currentOdometer,
  historyRecords = [],
  reminders = [],
  prefill,
  onSave,
  onDelete,
  onClose,
}: Props) {
  const { isCarMode } = useDisplayMode();
  const currency = vehicle?.currency ?? 'CAD';

  const [form, setForm] = useState<FormState>(() => emptyForm(vehicleId, currentOdometer, prefill));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [presetQuery, setPresetQuery] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [resetReminderId, setResetReminderId] = useState<string>('');
  const [updateReminderChecked, setUpdateReminderChecked] = useState(true);

  const touchedRef = useRef<Set<keyof FormState>>(new Set());
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;

    touchedRef.current.clear();
    setOcrNotice(null);
    setPresetQuery('');
    setShowPicker(false);

    if (record) {
      setForm({
        vehicleId: record.vehicleId,
        category: record.category,
        expenseType: record.expenseType ?? 'maintenance',
        title: record.title,
        date: formatInputDate(record.date),
        odometer: record.odometer,
        notes: record.notes ?? '',
        laborCost: record.laborCost || '',
        partsCost: record.partsCost || '',
        tax: record.tax || '',
        totalCost: record.totalCost,
        shop: record.shop ?? '',
        receiptImage: record.receiptImage,
        receiptFileName: record.receiptFileName,
        parts: record.parts ?? [],
      });
      setResetReminderId('');
      setUpdateReminderChecked(false);
    } else {
      const next = emptyForm(vehicleId, currentOdometer, prefill);
      setForm(next);
      setResetReminderId(prefill?.resetReminderId ?? '');
      setUpdateReminderChecked(true);
    }
    setErrors({});
  }, [isOpen, record, vehicleId, currentOdometer, prefill]);

  const matchingReminder = useMemo(() => {
    if (record) return null;
    if (resetReminderId) {
      return reminders.find((r) => r.id === resetReminderId) ?? null;
    }
    return reminders.find((r) => r.isActive && r.serviceType === form.category) ?? null;
  }, [record, resetReminderId, reminders, form.category]);

  const pastShops = useMemo(() => {
    const set = new Set<string>();
    for (const r of historyRecords) {
      if (r.shop?.trim()) set.add(r.shop.trim());
    }
    return Array.from(set);
  }, [historyRecords]);

  const pastParts = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const r of historyRecords) {
      for (const p of r.parts ?? []) {
        if (p.name.trim() && !map.has(p.name.trim())) {
          map.set(p.name.trim(), p.partNumber);
        }
      }
    }
    return Array.from(map.entries()).map(([name, partNumber]) => ({ name, partNumber }));
  }, [historyRecords]);

  const filteredPresets = useMemo(() => {
    const q = presetQuery.trim().toLowerCase();
    if (!q) return SERVICE_PRESETS;
    return SERVICE_PRESETS.filter(
      (p) => p.label.toLowerCase().includes(q) || p.title.toLowerCase().includes(q),
    );
  }, [presetQuery]);

  const selectPreset = (preset: ServicePreset) => {
    setForm((p) => ({
      ...p,
      category: preset.category,
      expenseType: preset.expenseType ?? p.expenseType,
      title: preset.title,
    }));
    setErrors((e) => ({ ...e, title: '' }));
    setShowPicker(false);
    setPresetQuery('');
  };

  const set = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    touchedRef.current.add(key);
    setForm((p) => ({ ...p, [key]: val }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const handleCost = (field: 'laborCost' | 'partsCost' | 'tax', raw: string) => {
    touchedRef.current.add(field);
    const val = raw === '' ? '' : Number(raw);
    setForm((p) => {
      const next = { ...p, [field]: val };
      next.totalCost = calcTotal(next.laborCost, next.partsCost, next.tax);
      return next;
    });
  };

  const applyParts = (p: FormState, parts: PartUsed[]) => {
    const partsCost = parts.reduce((s, pt) => s + pt.cost, 0);
    return { ...p, parts, partsCost, totalCost: calcTotal(p.laborCost, partsCost, p.tax) };
  };

  const addPart = () => setForm((p) => applyParts(p, [...p.parts, { name: '', cost: 0 }]));
  const removePart = (i: number) => setForm((p) => applyParts(p, p.parts.filter((_, idx) => idx !== i)));
  const updatePart = (i: number, field: keyof PartUsed, value: string | number) =>
    setForm((p) =>
      applyParts(
        p,
        p.parts.map((pt, idx) =>
          idx === i ? { ...pt, [field]: field === 'cost' ? Number(value) || 0 : value } : pt,
        ),
      ),
    );

  const odometerWarning = useMemo<string | null>(() => {
    const odoNum = Number(form.odometer);
    if (!odoNum || odoNum <= 0) return null;
    if (currentOdometer > 0 && odoNum < currentOdometer) {
      return `Lower than saved odometer (${currentOdometer.toLocaleString()} km) — ok if back-filling.`;
    }
    return null;
  }, [form.odometer, currentOdometer]);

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
      if (
        parsed.amount != null &&
        Number(prev.laborCost || 0) === 0 &&
        Number(prev.partsCost || 0) === 0 &&
        Number(prev.tax || 0) === 0
      ) {
        next.laborCost = parsed.amount;
        next.totalCost = calcTotal(next.laborCost, next.partsCost, next.tax);
        filled.push('total');
      }
      return next;
    });
    if (filled.length > 0) {
      setOcrNotice(`OCR filled ${filled.join(', ')} — please review before saving.`);
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Title is required';
    if (!form.date) errs.date = 'Date is required';
    if (!form.odometer || Number(form.odometer) <= 0) errs.odometer = 'Enter a valid odometer';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const savedDate = parseFormDate(form.date, record?.date);
      const savedOdo = Number(form.odometer);
      await onSave(
        {
          vehicleId: form.vehicleId,
          category: form.category,
          expenseType: form.expenseType,
          title: form.title.trim(),
          date: savedDate,
          odometer: savedOdo,
          notes: form.notes.trim() || undefined,
          parts: form.parts.filter((p) => p.name.trim()),
          laborCost: Number(form.laborCost) || 0,
          partsCost: Number(form.partsCost) || 0,
          tax: Number(form.tax) || 0,
          totalCost: calcTotal(form.laborCost, form.partsCost, form.tax),
          shop: form.shop.trim() || undefined,
          receiptImage: form.receiptImage,
          receiptFileName: form.receiptFileName,
        },
        !record && matchingReminder && updateReminderChecked
          ? { reminderId: matchingReminder.id, resetOdometer: savedOdo, resetDate: savedDate }
          : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={record ? 'Edit Service' : 'Log Service'}
        subtitle={prefill?.resetReminderId ? 'Resets reminder on save' : undefined}
      >
        <div className={isCarMode ? 'p-3.5 space-y-2.5' : 'px-5 py-4 space-y-3.5 pb-8'}>
          {/* Compact quick-picks + searchable service picker */}
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {SERVICE_PRESETS.slice(0, 6).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors border ${
                    form.title === preset.title
                      ? 'bg-ios-blue text-[#140d06] border-ios-blue'
                      : 'bg-stone-100 dark:bg-[#1a140f] border-stone-200 dark:border-[#302317] text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowPicker((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border border-ios-blue/40 text-ios-blue bg-ios-blue/10 flex items-center gap-1"
              >
                <Search size={12} /> More
              </button>
            </div>

            {showPicker && (
              <div className="mb-2 p-2 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#3a2b1d] space-y-2">
                <Input
                  value={presetQuery}
                  onChange={(e) => setPresetQuery(e.target.value)}
                  placeholder="Search services (e.g. valve, knock, bearing)..."
                  className="!py-2 text-sm"
                />
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {filteredPresets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => selectPreset(preset)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#120e0a] border border-stone-200 dark:border-[#302317] text-stone-800 dark:text-amber-50"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {ocrNotice && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-ios-blue/10 border border-ios-blue/30 text-xs font-mono text-amber-900 dark:text-amber-200">
              <Info size={14} className="text-ios-blue flex-shrink-0 mt-0.5" />
              <span>{ocrNotice}</span>
            </div>
          )}

          <div className={`grid gap-2.5 ${isCarMode ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <FormField label="Title" error={errors.title} required>
              <Input
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
                placeholder="Describe the service..."
              />
            </FormField>

            <div className="space-y-1">
              <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                Type
              </label>
              <div className="flex gap-1 p-1 bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#302317] rounded-xl">
                {EXPENSE_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => set('expenseType', t.value)}
                    className={`flex-1 py-2 rounded-lg text-xs font-mono font-bold uppercase transition-colors ${
                      form.expenseType === t.value
                        ? 'bg-ios-blue text-[#140d06]'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`grid gap-2.5 ${isCarMode ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <FormField label="Date" error={errors.date} required>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => set('date', e.target.value)}
              />
            </FormField>
            <FormField label="Odometer (km)" error={errors.odometer} required>
              <Input
                type="number"
                value={form.odometer}
                onChange={(e) => set('odometer', e.target.value === '' ? '' : Number(e.target.value))}
                min={0}
              />
            </FormField>
            {isCarMode && (
              <FormField label="Shop / DIY">
                <Input
                  list="mototrack-shops"
                  value={form.shop}
                  onChange={(e) => set('shop', e.target.value)}
                  placeholder="DIY / Shop name"
                />
              </FormField>
            )}
          </div>

          {odometerWarning && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-ios-orange">
              <AlertTriangle size={12} className="flex-shrink-0" />
              <span>{odometerWarning}</span>
            </div>
          )}

          {!isCarMode && (
            <FormField label="Shop / Vendor">
              <Input
                list="mototrack-shops"
                value={form.shop}
                onChange={(e) => set('shop', e.target.value)}
                placeholder="e.g. AJ's Auto Service (leave blank for DIY)"
              />
            </FormField>
          )}
          <datalist id="mototrack-shops">
            {pastShops.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-start">
            <FormField label={`Labour`}>
              <Input
                type="number"
                value={form.laborCost}
                onChange={(e) => handleCost('laborCost', e.target.value)}
                placeholder="0"
                min={0}
                step={0.01}
              />
            </FormField>
            <FormField label={form.parts.length > 0 ? 'Parts (sum)' : 'Parts'}>
              <Input
                type="number"
                value={form.partsCost}
                onChange={(e) => handleCost('partsCost', e.target.value)}
                placeholder="0"
                min={0}
                step={0.01}
                disabled={form.parts.length > 0}
              />
            </FormField>
            <FormField label="Tax">
              <Input
                type="number"
                value={form.tax}
                onChange={(e) => handleCost('tax', e.target.value)}
                placeholder="0"
                min={0}
                step={0.01}
              />
            </FormField>
            <div className="space-y-1 min-w-0">
              <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                Total ({currency})
              </label>
              <div className="car-touch px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#302317] flex items-center justify-end min-h-[46px]">
                <p className="text-sm font-mono font-bold text-stone-900 dark:text-s2k-bright tabular-nums">
                  ${form.totalCost.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Parts list */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400">
                Parts Used ({form.parts.length})
              </p>
              <button
                type="button"
                onClick={addPart}
                className="flex items-center gap-1 text-xs font-mono font-bold text-ios-blue"
              >
                <Plus size={13} /> Add Part
              </button>
            </div>
            {form.parts.length > 0 && (
              <div className="space-y-2">
                {form.parts.map((part, i) => (
                  <div
                    key={i}
                    className="p-2 sm:p-0 rounded-xl sm:rounded-none bg-stone-100/70 dark:bg-[#1a140f]/60 sm:bg-transparent sm:dark:bg-transparent grid grid-cols-12 gap-1.5 items-center"
                  >
                    <Input
                      list="mototrack-parts"
                      value={part.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        updatePart(i, 'name', val);
                        const match = pastParts.find((p) => p.name === val);
                        if (match?.partNumber && !part.partNumber) {
                          updatePart(i, 'partNumber', match.partNumber);
                        }
                      }}
                      placeholder="Part name"
                      className="col-span-12 sm:col-span-5 !py-2 text-xs"
                    />
                    <Input
                      value={part.partNumber ?? ''}
                      onChange={(e) => updatePart(i, 'partNumber', e.target.value)}
                      placeholder="Part #"
                      className="col-span-6 sm:col-span-3 !py-2 text-xs"
                    />
                    <Input
                      type="number"
                      value={part.cost || ''}
                      onChange={(e) => updatePart(i, 'cost', e.target.value)}
                      placeholder="$0"
                      className="col-span-4 sm:col-span-3 !py-2 text-xs"
                      min={0}
                      step={0.01}
                    />
                    <button
                      type="button"
                      onClick={() => removePart(i)}
                      className="col-span-2 sm:col-span-1 p-2 text-ios-red flex justify-center rounded-lg hover:bg-ios-red/10"
                      aria-label="Remove part"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <datalist id="mototrack-parts">
              {pastParts.map((p) => (
                <option key={p.name} value={p.name} />
              ))}
            </datalist>
          </div>

          <FormField label="Notes">
            <Textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Torque specs, oil brand, observations..."
            />
          </FormField>

          {!isCarMode && (
            <FormField label="Receipt">
              <ReceiptUpload
                value={form.receiptImage}
                fileName={form.receiptFileName}
                onChange={(dataUrl, name) =>
                  setForm((p) => ({ ...p, receiptImage: dataUrl, receiptFileName: name }))
                }
                onRemove={() =>
                  setForm((p) => ({ ...p, receiptImage: undefined, receiptFileName: undefined }))
                }
                onScanned={applyParsedReceipt}
              />
            </FormField>
          )}

          {!record && matchingReminder && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-ios-blue/10 border border-ios-blue/30 cursor-pointer">
              <input
                type="checkbox"
                checked={updateReminderChecked}
                onChange={(e) => setUpdateReminderChecked(e.target.checked)}
                className="accent-[#ff9d1c] w-4 h-4 flex-shrink-0"
              />
              <span className="text-xs font-mono text-stone-800 dark:text-amber-100">
                Reset reminder <strong>&ldquo;{matchingReminder.title}&rdquo;</strong> to this service date &amp; odometer
              </span>
            </label>
          )}

          <div className="flex items-center gap-2 pt-1 pb-2">
            {record && (
              <Button onClick={() => setConfirmDelete(true)} variant="danger" size="lg" className="flex-shrink-0">
                Delete
              </Button>
            )}
            <Button onClick={handleSubmit} fullWidth loading={saving} size="lg">
              {record ? 'Save Changes' : 'Save Record'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete Service Record?"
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
