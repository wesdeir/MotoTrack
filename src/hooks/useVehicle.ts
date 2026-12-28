import { useGarage } from '../context/GarageContext';

export function useVehicle() {
  const g = useGarage();
  return {
    vehicle: g.vehicle,
    allVehicles: g.allVehicles,
    activeId: g.activeId,
    switchVehicle: g.switchVehicle,
    addVehicle: g.addVehicle,
    updateVehicle: g.updateVehicle,
    deleteVehicle: g.deleteVehicle,
    setManualOdometer: g.setManualOdometer,
  };
}
