import { describe, expect, it } from 'vitest';
import type { Reminder } from '../../models';
import { getReminderWithStatus, sortRemindersByUrgency } from '../reminderLogic';

function makeReminder(overrides: Partial<Reminder>): Reminder {
  const now = new Date('2026-06-15T12:00:00');
  return {
    id: 'r1',
    vehicleId: 'ep3',
    serviceType: 'oil-change',
    title: 'Oil Change',
    mode: 'both',
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('reminderLogic', () => {
  const today = new Date('2026-06-15T12:00:00');

  it('returns needs-baseline when no last service info exists', () => {
    const r = makeReminder({ mode: 'both', intervalKm: 6000, intervalMonths: 6 });
    const status = getReminderWithStatus(r, 314_000, today, 40);
    expect(status.status).toBe('needs-baseline');
  });

  it('uses whichever comes first in mode=both (time triggers overdue even if km ok)', () => {
    const r = makeReminder({
      mode: 'both',
      intervalKm: 6000,
      intervalMonths: 6,
      lastServiceOdometer: 313_000, // only 1,000 km driven
      lastServiceDate: new Date('2025-11-01T12:00:00'), // > 7 months ago
    });
    const status = getReminderWithStatus(r, 314_000, today, 40);
    expect(status.status).toBe('overdue');
    expect(status.limitingFactor).toBe('months');
    expect(status.kmUntilDue).toBe(5000);
    expect(status.daysUntilDue).toBeLessThan(0);
  });

  it('clamps progressPercent between 0 and 100', () => {
    const r = makeReminder({
      mode: 'km',
      intervalKm: 5000,
      lastServiceOdometer: 315_000, // future baseline
    });
    const status = getReminderWithStatus(r, 314_000, today, 40);
    expect(status.progressPercent).toBe(0);
  });

  it('sorts reminders by normalized urgency (days remaining equivalent)', () => {
    const kmSoon = getReminderWithStatus(
      makeReminder({ id: 'km', mode: 'km', intervalKm: 6000, lastServiceOdometer: 308_400 }), // 400 km left = 10 days @ 40 km/d
      314_000,
      today,
      40,
    );
    const moLater = getReminderWithStatus(
      makeReminder({ id: 'mo', mode: 'months', intervalMonths: 6, lastServiceDate: new Date('2026-01-15T12:00:00') }), // 30 days left
      314_000,
      today,
      40,
    );
    const sorted = sortRemindersByUrgency([moLater, kmSoon], 40);
    expect(sorted[0].id).toBe('km');
  });
});
