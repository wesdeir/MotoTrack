import { useGarage } from '../context/GarageContext';

export function useMaintenance(_vehicleId?: string) {
  const g = useGarage();
  return {
    records: g.maintenance,
    addRecord: g.addMaintenance,
    updateRecord: g.updateMaintenance,
    deleteRecord: g.deleteMaintenance,
  };
}
