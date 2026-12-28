import { useMemo } from 'react';
import type { Vehicle } from '../models';
import {
  economyUnitLabel,
  formatCurrency,
  formatDistance,
  formatEconomy,
  formatFuelPrice,
  formatFuelVolume,
  formatOdometer,
  displayOdoToKm,
  kmToDisplayOdo,
  displayVolumeToLitres,
  litresToDisplayVolume,
  toDisplayEconomy,
} from '../utils/formatters';

export function useVehicleFormatters(vehicle: Vehicle | null | undefined) {
  const units = vehicle?.units ?? 'km';
  const fuelUnits = vehicle?.fuelUnits ?? 'litres';
  const currency = vehicle?.currency ?? 'CAD';

  return useMemo(
    () => ({
      units,
      fuelUnits,
      currency,
      distanceSuffix: units === 'miles' ? 'mi' : 'km',
      volumeSuffix: fuelUnits === 'gallons' ? 'gal' : 'L',
      economyUnit: economyUnitLabel(units, fuelUnits),
      priceUnit: fuelUnits === 'gallons' ? '$/gal' : '$/L',
      formatMoney: (amount: number) => formatCurrency(amount, currency),
      formatOdo: (km: number) => formatOdometer(km, units),
      formatDist: (km: number | undefined | null) => formatDistance(km, units),
      formatVolume: (litres: number) => formatFuelVolume(litres, fuelUnits),
      formatEco: (lPer100km: number | undefined | null) => formatEconomy(lPer100km, units, fuelUnits),
      formatPrice: (pricePerLitre: number | undefined | null) =>
        formatFuelPrice(pricePerLitre, fuelUnits, currency),
      toDisplayEco: (lPer100km: number) => toDisplayEconomy(lPer100km, units, fuelUnits),
      odoToKm: (val: number) => displayOdoToKm(val, units),
      kmToOdo: (km: number) => kmToDisplayOdo(km, units),
      volToLitres: (val: number) => displayVolumeToLitres(val, fuelUnits),
      litresToVol: (litres: number) => litresToDisplayVolume(litres, fuelUnits),
    }),
    [units, fuelUnits, currency],
  );
}
