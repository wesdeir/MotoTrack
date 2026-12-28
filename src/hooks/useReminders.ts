import { useGarage } from '../context/GarageContext';

export function useReminders(
  _vehicleId?: string,
  _currentOdometer?: number,
  _avgKmPerDay?: number | null,
) {
  const g = useGarage();
  return {
    reminders: g.reminders,
    urgentCount: g.urgentCount,
    addReminder: g.addReminder,
    updateReminder: g.updateReminder,
    deleteReminder: g.deleteReminder,
  };
}
