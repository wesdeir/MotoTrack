import { CheckCircle2, Edit3, Wrench } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { StatusBadge } from '../ui/Badge';
import type { ReminderWithStatus } from '../../models';

interface Props {
  reminder: ReminderWithStatus | null;
  lastShop?: string;
  onLogAndReset: (reminder: ReminderWithStatus) => void;
  onSetBaseline: (reminder: ReminderWithStatus) => void;
  onEditRule: (reminder: ReminderWithStatus) => void;
  onClose: () => void;
}

export default function ReminderActionSheet({
  reminder,
  lastShop,
  onLogAndReset,
  onSetBaseline,
  onEditRule,
  onClose,
}: Props) {
  if (!reminder) return null;
  const needsBaseline = reminder.status === 'needs-baseline';

  return (
    <Modal isOpen={reminder != null} onClose={onClose} title={reminder.title}>
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200 dark:border-[#302317]">
          <span className="text-xs font-mono text-stone-500 dark:text-stone-400">
            {reminder.mode === 'both'
              ? `${reminder.intervalKm?.toLocaleString() ?? 0} km or ${reminder.intervalMonths ?? 0} mo`
              : reminder.mode === 'km'
              ? `Every ${reminder.intervalKm?.toLocaleString() ?? 0} km`
              : reminder.mode === 'months'
              ? `Every ${reminder.intervalMonths ?? 0} mo`
              : 'Target date'}
            {lastShop ? ` · Last: ${lastShop}` : ''}
          </span>
          <StatusBadge status={reminder.status} />
        </div>

        <Button
          fullWidth
          size="lg"
          onClick={() => {
            onClose();
            onLogAndReset(reminder);
          }}
        >
          <Wrench size={17} className="mr-2" />
          Log Service &amp; Reset Reminder
        </Button>

        {needsBaseline && (
          <Button
            fullWidth
            size="md"
            variant="secondary"
            onClick={() => {
              onClose();
              onSetBaseline(reminder);
            }}
          >
            <CheckCircle2 size={16} className="mr-2 text-ios-blue" />
            Mark Done Today (Set Baseline)
          </Button>
        )}

        <Button
          fullWidth
          size="md"
          variant="secondary"
          onClick={() => {
            onClose();
            onEditRule(reminder);
          }}
        >
          <Edit3 size={16} className="mr-2" />
          Edit Reminder Rule
        </Button>
      </div>
    </Modal>
  );
}
