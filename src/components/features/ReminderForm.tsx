import { useState, useEffect, useRef } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { FormField, Input, Select, Textarea } from '../ui/FormField';
import ConfirmDialog from '../ui/ConfirmDialog';
import {
  CATEGORY_LIST,
  CATEGORY_LABELS,
  type MaintenanceCategory,
  type ReminderMode,
  type Reminder,
  type ReminderWithStatus,
} from '../../models';
import { formatInputDate, parseLocalDate } from '../../utils/formatters';

const MODE_LABELS: { value: ReminderMode; label: string }[] = [
  { value: 'both', label: 'km + Time' },
  { value: 'km', label: 'Mileage' },
  { value: 'months', label: 'Months' },
  { value: 'date', label: 'Date' },
];

interface Props {
  isOpen: boolean;
  reminder: ReminderWithStatus | null;
  vehicleId: string;
  currentOdometer: number;
  onSave: (data: Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

interface FormState {
  vehicleId: string;
  serviceType: MaintenanceCategory;
  title: string;
  mode: ReminderMode;
  intervalKm: number | '';
  intervalMonths: number | '';
  dueDate: string;
  lastServiceOdometer: number | '';
  lastServiceDate: string;
  isActive: boolean;
  notes: string;
}

function emptyForm(vehicleId: string, odo: number): FormState {
  return {
    vehicleId,
    serviceType: 'oil-change',
    title: CATEGORY_LABELS['oil-change'],
    mode: 'both',
    intervalKm: 6000,
    intervalMonths: 6,
    dueDate: '',
    lastServiceOdometer: odo || '',
    lastServiceDate: formatInputDate(new Date()),
    isActive: true,
    notes: '',
  };
}

export default function ReminderForm({
  isOpen,
  reminder,
  vehicleId,
  currentOdometer,
  onSave,
  onDelete,
  onClose,
}: Props) {
  const [form, setForm] = useState<FormState>(() => emptyForm(vehicleId, currentOdometer));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const prevOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;

    if (reminder) {
      setForm({
        vehicleId: reminder.vehicleId,
        serviceType: reminder.serviceType,
        title: reminder.title,
        mode: reminder.mode,
        intervalKm: reminder.intervalKm ?? '',
        intervalMonths: reminder.intervalMonths ?? '',
        dueDate: reminder.dueDate ? formatInputDate(reminder.dueDate) : '',
        lastServiceOdometer: reminder.lastServiceOdometer ?? currentOdometer,
        lastServiceDate: reminder.lastServiceDate
          ? formatInputDate(reminder.lastServiceDate)
          : formatInputDate(new Date()),
        isActive: reminder.isActive,
        notes: reminder.notes ?? '',
      });
    } else {
      setForm(emptyForm(vehicleId, currentOdometer));
    }
    setErrors({});
  }, [isOpen, reminder, vehicleId, currentOdometer]);

  const set = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    setForm((p) => ({ ...p, [key]: val }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Title is required';
    if (form.mode === 'km' || form.mode === 'both') {
      if (!form.intervalKm || Number(form.intervalKm) <= 0) errs.intervalKm = 'Enter km interval';
    }
    if (form.mode === 'months' || form.mode === 'both') {
      if (!form.intervalMonths || Number(form.intervalMonths) <= 0) errs.intervalMonths = 'Enter months';
    }
    if (form.mode === 'date' && !form.dueDate) errs.dueDate = 'Enter due date';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await onSave({
        vehicleId: form.vehicleId,
        serviceType: form.serviceType,
        title: form.title.trim(),
        mode: form.mode,
        intervalKm:
          (form.mode === 'km' || form.mode === 'both') && form.intervalKm !== ''
            ? Number(form.intervalKm)
            : undefined,
        intervalMonths:
          (form.mode === 'months' || form.mode === 'both') && form.intervalMonths !== ''
            ? Number(form.intervalMonths)
            : undefined,
        dueDate: form.mode === 'date' && form.dueDate ? parseLocalDate(form.dueDate) : undefined,
        lastServiceOdometer:
          form.lastServiceOdometer !== '' ? Number(form.lastServiceOdometer) : undefined,
        lastServiceDate: form.lastServiceDate ? parseLocalDate(form.lastServiceDate) : undefined,
        isActive: form.isActive,
        notes: form.notes.trim() || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title={reminder ? 'Edit Reminder' : 'Add Reminder'}>
        <div className="p-4 space-y-3 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <Select
                value={form.serviceType}
                onChange={(e) => {
                  const cat = e.target.value as MaintenanceCategory;
                  setForm((p) => ({
                    ...p,
                    serviceType: cat,
                    title: p.title === CATEGORY_LABELS[p.serviceType] ? CATEGORY_LABELS[cat] : p.title,
                  }));
                }}
                options={CATEGORY_LIST}
              />
            </FormField>
            <FormField label="Track By">
              <Select
                value={form.mode}
                onChange={(e) => set('mode', e.target.value as ReminderMode)}
                options={MODE_LABELS}
              />
            </FormField>
          </div>

          <FormField label="Title" error={errors.title} required>
            <Input
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Reminder name..."
            />
          </FormField>

          {(form.mode === 'km' || form.mode === 'both') && (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Interval (km)" error={errors.intervalKm} required>
                <Input
                  type="number"
                  value={form.intervalKm}
                  onChange={(e) => set('intervalKm', e.target.value === '' ? '' : Number(e.target.value))}
                  min={1}
                />
              </FormField>
              <FormField label="Last Service (km)">
                <Input
                  type="number"
                  value={form.lastServiceOdometer}
                  onChange={(e) =>
                    set('lastServiceOdometer', e.target.value === '' ? '' : Number(e.target.value))
                  }
                  min={0}
                />
              </FormField>
            </div>
          )}

          {(form.mode === 'months' || form.mode === 'both') && (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Interval (months)" error={errors.intervalMonths} required>
                <Input
                  type="number"
                  value={form.intervalMonths}
                  onChange={(e) =>
                    set('intervalMonths', e.target.value === '' ? '' : Number(e.target.value))
                  }
                  min={1}
                />
              </FormField>
              <FormField label="Last Service Date">
                <Input
                  type="date"
                  value={form.lastServiceDate}
                  onChange={(e) => set('lastServiceDate', e.target.value)}
                />
              </FormField>
            </div>
          )}

          {form.mode === 'date' && (
            <FormField label="Due Date" error={errors.dueDate} required>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
              />
            </FormField>
          )}

          {form.mode === 'both' && (
            <p className="text-[11px] font-mono text-ios-blue">
              Triggers whichever comes first — mileage OR time.
            </p>
          )}

          <FormField label="Notes">
            <Textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Oil weight, part number, specs..."
            />
          </FormField>

          <div className="flex gap-2 pt-1">
            {reminder && (
              <Button onClick={() => setConfirmDelete(true)} variant="danger" size="lg">
                Delete
              </Button>
            )}
            <Button onClick={handleSubmit} fullWidth loading={saving} size="lg">
              {reminder ? 'Save Changes' : 'Add Reminder'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete Reminder?"
        message="This removes the reminder from your schedule."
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
