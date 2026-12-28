import { useMemo, useState } from 'react';
import { Check, Wrench } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import {
  getRecommendedReminders,
  isEp3Civic,
  type RecommendedReminder,
} from '../../utils/recommendedSchedule';
import type { Reminder, Vehicle } from '../../models';

interface Props {
  isOpen: boolean;
  vehicle: Vehicle;
  existingTitles?: Set<string>;
  onAdd: (reminders: Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  onClose: () => void;
}

export default function RecommendedRemindersModal({
  isOpen,
  vehicle,
  existingTitles,
  onAdd,
  onClose,
}: Props) {
  const recommendations = useMemo(
    () =>
      getRecommendedReminders(vehicle).filter(
        (r) => !existingTitles || !existingTitles.has(r.title.toLowerCase()),
      ),
    [vehicle, existingTitles],
  );

  const [selected, setSelected] = useState<Set<string>>(() => {
    const s = new Set<string>();
    recommendations.forEach((r) => {
      if (r.defaultSelected) s.add(r.title);
    });
    return s;
  });
  const [saving, setSaving] = useState(false);

  const toggle = (title: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  };

  const handleAdd = async () => {
    const toCreate = recommendations
      .filter((r) => selected.has(r.title))
      .map((r) => ({
        vehicleId: vehicle.id,
        serviceType: r.serviceType,
        title: r.title,
        mode: r.mode,
        intervalKm: r.intervalKm,
        intervalMonths: r.intervalMonths,
        isActive: true,
        notes: r.notes,
      }));
    if (toCreate.length === 0) return;
    setSaving(true);
    try {
      await onAdd(toCreate);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEp3Civic(vehicle) ? 'EP3 K20A3 Schedule' : 'Recommended Schedule'}>
      <div className="p-4 space-y-3">
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-ios-blue/10 border border-ios-blue/25">
          <Wrench size={16} className="text-ios-blue mt-0.5 flex-shrink-0" />
          <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
            {isEp3Civic(vehicle)
              ? 'Intervals tuned for your 2002 Civic SiR (K20A3, 5MT, EPS). Reminders start in "Set Baseline" until you log each service.'
              : `Typical intervals for your ${vehicle.year} ${vehicle.make}. Toggle any item before adding.`}
          </p>
        </div>

        {recommendations.length === 0 ? (
          <p className="text-sm text-stone-500 text-center py-6">
            All recommended reminders are already added.
          </p>
        ) : (
          <div className="space-y-2">
            {recommendations.map((r) => {
              const isSelected = selected.has(r.title);
              return (
                <button
                  key={r.title}
                  type="button"
                  onClick={() => toggle(r.title)}
                  className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-amber-50/70 dark:bg-[#21150b] border-ios-blue/50'
                      : 'bg-white dark:bg-[#1a140f] border-stone-200 dark:border-[#302317]'
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-5 h-5 rounded-md flex items-center justify-center mt-0.5 ${
                      isSelected
                        ? 'bg-ios-blue text-[#140d06]'
                        : 'border border-stone-400 dark:border-stone-600'
                    }`}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">{r.title}</p>
                    <p className="text-[11px] font-mono text-ios-blue mt-0.5">{formatInterval(r)}</p>
                    {r.notes && (
                      <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">{r.notes}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Button onClick={onClose} variant="secondary">
            Cancel
          </Button>
          {recommendations.length > 0 && (
            <Button onClick={handleAdd} fullWidth loading={saving} disabled={selected.size === 0}>
              Add {selected.size} Reminder{selected.size === 1 ? '' : 's'}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function formatInterval(r: RecommendedReminder): string {
  const parts: string[] = [];
  if (r.intervalKm) parts.push(`${r.intervalKm.toLocaleString()} km`);
  if (r.intervalMonths) parts.push(`${r.intervalMonths} mo`);
  if (r.mode === 'both') return `${parts.join(' or ')} (whichever first)`;
  return `Every ${parts.join(' / ')}`;
}
