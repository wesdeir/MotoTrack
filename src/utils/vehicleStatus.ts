import { differenceInDays } from 'date-fns';
import type { ReminderWithStatus, VehicleDocument } from '../models';
import type { Recall } from './recalls';

export type ReadinessLevel = 'critical' | 'attention' | 'ok';

export interface StatusAlert {
  id: string;
  severity: 'critical' | 'attention';
  label: string;
  detail: string;
  target: 'recalls' | 'reminders' | 'glovebox';
}

export interface VehicleStatusSummary {
  level: ReadinessLevel;
  criticalRecallCount: number;
  recallCount: number;
  overdueCount: number;
  dueNowCount: number;
  dueSoonCount: number;
  needsBaselineCount: number;
  expiredDocsCount: number;
  expiringDocsCount: number;
  alerts: StatusAlert[];
}

export function computeVehicleStatus(
  reminders: ReminderWithStatus[],
  documents: VehicleDocument[],
  unacknowledgedRecalls: Recall[],
  today: Date = new Date(),
): VehicleStatusSummary {
  const activeReminders = reminders.filter((r) => r.isActive);
  const overdueCount = activeReminders.filter((r) => r.status === 'overdue').length;
  const dueNowCount = activeReminders.filter((r) => r.status === 'due-now').length;
  const dueSoonCount = activeReminders.filter((r) => r.status === 'due-soon').length;
  const needsBaselineCount = activeReminders.filter((r) => r.status === 'needs-baseline').length;

  const criticalRecallCount = unacknowledgedRecalls.filter((r) => r.parkIt).length;
  const recallCount = unacknowledgedRecalls.length;

  let expiredDocsCount = 0;
  let expiringDocsCount = 0;
  for (const d of documents) {
    if (!d.expiresAt) continue;
    const days = differenceInDays(new Date(d.expiresAt), today);
    if (days < 0) expiredDocsCount++;
    else if (days <= 30) expiringDocsCount++;
  }

  const alerts: StatusAlert[] = [];

  if (criticalRecallCount > 0) {
    alerts.push({
      id: 'recall-critical',
      severity: 'critical',
      label: 'Do-Not-Drive Recall',
      detail: `${criticalRecallCount} critical recall${criticalRecallCount === 1 ? '' : 's'}`,
      target: 'recalls',
    });
  } else if (recallCount > 0) {
    alerts.push({
      id: 'recall-open',
      severity: 'attention',
      label: 'Open Recall',
      detail: `${recallCount} active NHTSA recall${recallCount === 1 ? '' : 's'}`,
      target: 'recalls',
    });
  }

  if (expiredDocsCount > 0) {
    alerts.push({
      id: 'doc-expired',
      severity: 'critical',
      label: 'Expired Document',
      detail: `${expiredDocsCount} document${expiredDocsCount === 1 ? '' : 's'} past expiry`,
      target: 'glovebox',
    });
  } else if (expiringDocsCount > 0) {
    alerts.push({
      id: 'doc-expiring',
      severity: 'attention',
      label: 'Document Expiring',
      detail: `${expiringDocsCount} expiring within 30 days`,
      target: 'glovebox',
    });
  }

  if (overdueCount > 0) {
    alerts.push({
      id: 'reminder-overdue',
      severity: 'critical',
      label: 'Overdue Service',
      detail: `${overdueCount} reminder${overdueCount === 1 ? '' : 's'} overdue`,
      target: 'reminders',
    });
  }
  if (dueNowCount > 0) {
    alerts.push({
      id: 'reminder-due-now',
      severity: 'attention',
      label: 'Service Due Now',
      detail: `${dueNowCount} reminder${dueNowCount === 1 ? '' : 's'} due now`,
      target: 'reminders',
    });
  }

  let level: ReadinessLevel = 'ok';
  if (criticalRecallCount > 0 || overdueCount > 0 || expiredDocsCount > 0) {
    level = 'critical';
  } else if (recallCount > 0 || dueNowCount > 0 || dueSoonCount > 0 || expiringDocsCount > 0) {
    level = 'attention';
  }

  return {
    level,
    criticalRecallCount,
    recallCount,
    overdueCount,
    dueNowCount,
    dueSoonCount,
    needsBaselineCount,
    expiredDocsCount,
    expiringDocsCount,
    alerts,
  };
}
