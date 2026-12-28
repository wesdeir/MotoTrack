import { addMonths, differenceInDays, addDays } from 'date-fns';
import type { Reminder, ReminderWithStatus, ReminderStatus } from '../models';

const DUE_SOON_KM_FRACTION = 0.10; // within 10% of interval
const DUE_NOW_KM_FRACTION = 0.03; // within 3% of interval
const DUE_SOON_DAYS = 45;
const DUE_NOW_DAYS = 14;
const DEFAULT_KM_PER_DAY = 40;

const STATUS_SEVERITY: Record<ReminderStatus, number> = {
  overdue: 4,
  'due-now': 3,
  'due-soon': 2,
  'needs-baseline': 1,
  ok: 0,
};

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function evaluateKm(
  intervalKm: number,
  lastServiceOdometer: number,
  currentOdometer: number,
  today: Date,
  avgKmPerDay: number | null,
): {
  status: ReminderStatus;
  kmUntilDue: number;
  progressPercent: number;
  estimatedDueDate?: Date;
} {
  const dueKm = lastServiceOdometer + intervalKm;
  const kmUntilDue = dueKm - currentOdometer;
  const dueSoonThreshold = intervalKm * DUE_SOON_KM_FRACTION;
  const dueNowThreshold = intervalKm * DUE_NOW_KM_FRACTION;
  const progressPercent = clampPercent(((currentOdometer - lastServiceOdometer) / intervalKm) * 100);

  let status: ReminderStatus = 'ok';
  if (kmUntilDue <= 0) status = 'overdue';
  else if (kmUntilDue <= dueNowThreshold) status = 'due-now';
  else if (kmUntilDue <= dueSoonThreshold) status = 'due-soon';

  let estimatedDueDate: Date | undefined;
  if (avgKmPerDay != null && avgKmPerDay > 0) {
    estimatedDueDate = addDays(today, Math.round(kmUntilDue / avgKmPerDay));
  }

  return { status, kmUntilDue, progressPercent, estimatedDueDate };
}

function evaluateMonths(
  intervalMonths: number,
  lastServiceDate: Date | string,
  today: Date,
): {
  status: ReminderStatus;
  daysUntilDue: number;
  progressPercent: number;
  estimatedDueDate: Date;
} {
  const start = new Date(lastServiceDate);
  const dueDate = addMonths(start, intervalMonths);
  const daysUntilDue = differenceInDays(dueDate, today);
  const totalDays = Math.max(1, differenceInDays(dueDate, start));
  const elapsed = differenceInDays(today, start);
  const progressPercent = clampPercent((elapsed / totalDays) * 100);

  let status: ReminderStatus = 'ok';
  if (daysUntilDue <= 0) status = 'overdue';
  else if (daysUntilDue <= DUE_NOW_DAYS) status = 'due-now';
  else if (daysUntilDue <= DUE_SOON_DAYS) status = 'due-soon';

  return { status, daysUntilDue, progressPercent, estimatedDueDate: dueDate };
}

export function getReminderWithStatus(
  reminder: Reminder,
  currentOdometer: number,
  today: Date,
  avgKmPerDay: number | null,
): ReminderWithStatus {
  const result: ReminderWithStatus = { ...reminder, status: 'ok' };

  if (!reminder.isActive) {
    result.status = 'ok';
    return result;
  }

  if (reminder.mode === 'km') {
    if (reminder.intervalKm == null || reminder.intervalKm <= 0 || reminder.lastServiceOdometer == null) {
      result.status = 'needs-baseline';
      return result;
    }
    const km = evaluateKm(reminder.intervalKm, reminder.lastServiceOdometer, currentOdometer, today, avgKmPerDay);
    result.status = km.status;
    result.kmUntilDue = km.kmUntilDue;
    result.progressPercent = km.progressPercent;
    result.estimatedDueDate = km.estimatedDueDate;
    result.limitingFactor = 'km';
    return result;
  }

  if (reminder.mode === 'months') {
    if (reminder.intervalMonths == null || reminder.intervalMonths <= 0 || reminder.lastServiceDate == null) {
      result.status = 'needs-baseline';
      return result;
    }
    const mo = evaluateMonths(reminder.intervalMonths, reminder.lastServiceDate, today);
    result.status = mo.status;
    result.daysUntilDue = mo.daysUntilDue;
    result.progressPercent = mo.progressPercent;
    result.estimatedDueDate = mo.estimatedDueDate;
    result.limitingFactor = 'months';
    return result;
  }

  if (reminder.mode === 'both') {
    const hasKm = reminder.intervalKm != null && reminder.intervalKm > 0 && reminder.lastServiceOdometer != null;
    const hasMonths = reminder.intervalMonths != null && reminder.intervalMonths > 0 && reminder.lastServiceDate != null;

    if (!hasKm && !hasMonths) {
      result.status = 'needs-baseline';
      return result;
    }

    const kmEval = hasKm
      ? evaluateKm(reminder.intervalKm!, reminder.lastServiceOdometer!, currentOdometer, today, avgKmPerDay)
      : null;
    const moEval = hasMonths
      ? evaluateMonths(reminder.intervalMonths!, reminder.lastServiceDate!, today)
      : null;

    if (kmEval) {
      result.kmUntilDue = kmEval.kmUntilDue;
    }
    if (moEval) {
      result.daysUntilDue = moEval.daysUntilDue;
    }

    if (kmEval && moEval) {
      const kmSev = STATUS_SEVERITY[kmEval.status];
      const moSev = STATUS_SEVERITY[moEval.status];
      if (kmSev > moSev || (kmSev === moSev && kmEval.progressPercent >= moEval.progressPercent)) {
        result.status = kmEval.status;
        result.progressPercent = kmEval.progressPercent;
        result.estimatedDueDate = kmEval.estimatedDueDate ?? moEval.estimatedDueDate;
        result.limitingFactor = 'km';
      } else {
        result.status = moEval.status;
        result.progressPercent = moEval.progressPercent;
        result.estimatedDueDate = moEval.estimatedDueDate;
        result.limitingFactor = 'months';
      }
    } else if (kmEval) {
      result.status = kmEval.status;
      result.progressPercent = kmEval.progressPercent;
      result.estimatedDueDate = kmEval.estimatedDueDate;
      result.limitingFactor = 'km';
    } else if (moEval) {
      result.status = moEval.status;
      result.progressPercent = moEval.progressPercent;
      result.estimatedDueDate = moEval.estimatedDueDate;
      result.limitingFactor = 'months';
    }
    return result;
  }

  if (reminder.mode === 'date') {
    if (reminder.dueDate == null) {
      result.status = 'needs-baseline';
      return result;
    }
    const dueDate = new Date(reminder.dueDate);
    const daysUntilDue = differenceInDays(dueDate, today);
    result.daysUntilDue = daysUntilDue;
    result.estimatedDueDate = dueDate;
    result.limitingFactor = 'months';

    if (daysUntilDue <= 0) result.status = 'overdue';
    else if (daysUntilDue <= DUE_NOW_DAYS) result.status = 'due-now';
    else if (daysUntilDue <= DUE_SOON_DAYS) result.status = 'due-soon';
    else result.status = 'ok';
    return result;
  }

  return result;
}

function estimatedDaysRemaining(r: ReminderWithStatus, avgKmPerDay: number | null): number {
  const pace = avgKmPerDay != null && avgKmPerDay > 0 ? avgKmPerDay : DEFAULT_KM_PER_DAY;
  const fromKm = r.kmUntilDue != null ? r.kmUntilDue / pace : null;
  const fromDays = r.daysUntilDue != null ? r.daysUntilDue : null;
  if (fromKm != null && fromDays != null) return Math.min(fromKm, fromDays);
  if (fromDays != null) return fromDays;
  if (fromKm != null) return fromKm;
  return 999_999;
}

export function sortRemindersByUrgency(
  reminders: ReminderWithStatus[],
  avgKmPerDay: number | null = null,
): ReminderWithStatus[] {
  const order: Record<ReminderStatus, number> = {
    overdue: 0,
    'due-now': 1,
    'due-soon': 2,
    'needs-baseline': 3,
    ok: 4,
  };
  return [...reminders].sort((a, b) => {
    const diff = order[a.status] - order[b.status];
    if (diff !== 0) return diff;
    return estimatedDaysRemaining(a, avgKmPerDay) - estimatedDaysRemaining(b, avgKmPerDay);
  });
}

export function getUrgentReminders(reminders: ReminderWithStatus[]): ReminderWithStatus[] {
  return reminders.filter(
    (r) => r.status === 'overdue' || r.status === 'due-now' || r.status === 'due-soon',
  );
}
