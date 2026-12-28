import { useGarage } from '../context/GarageContext';

export function useFuel(_vehicleId?: string) {
  const g = useGarage();
  return {
    records: g.fuel,
    addRecord: g.addFuel,
    updateRecord: g.updateFuel,
    deleteRecord: g.deleteFuel,
  };
}
