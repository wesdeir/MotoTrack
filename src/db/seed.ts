import { subDays, subMonths } from 'date-fns';
import { db } from './database';
import type { Vehicle, MaintenanceRecord, FuelRecord, Reminder, TireSet } from '../models';

const VEHICLE_ID = 'civic-sir-2002';

export function buildDemoData() {
  const now = new Date();
  const odoNow = 314_250;

  const vehicle: Vehicle = {
    id: VEHICLE_ID,
    nickname: 'Civic SiR',
    year: 2002,
    make: 'Honda',
    model: 'Civic',
    trim: 'SiR (EP3)',
    engine: '2.0L DOHC i-VTEC (K20A3)',
    vin: '',
    currentOdometer: odoNow,
    manualOdometer: odoNow,
    tankSizeLitres: 50,
    units: 'km',
    fuelUnits: 'litres',
    currency: 'CAD',
    createdAt: subMonths(now, 14),
    updatedAt: now,
  };

  const maintenance: MaintenanceRecord[] = [
    {
      id: 'm01',
      vehicleId: VEHICLE_ID,
      category: 'oil-change',
      expenseType: 'maintenance',
      title: 'Engine Oil & Filter – 5W-30 Synthetic',
      date: subMonths(now, 7),
      odometer: 306_800,
      laborCost: 0,
      partsCost: 58,
      tax: 7.54,
      totalCost: 65.54,
      notes: 'DIY oil change. Honda OEM filter 15400-PLM-A02.',
      parts: [{ name: 'Honda OEM Oil Filter', partNumber: '15400-PLM-A02', cost: 14 }, { name: 'Pennzoil Platinum 5W-30 5L', cost: 44 }],
      createdAt: subMonths(now, 7),
      updatedAt: subMonths(now, 7),
    },
    {
      id: 'm02',
      vehicleId: VEHICLE_ID,
      category: 'brakes',
      expenseType: 'repair',
      title: 'Rear Brake Pads & Caliper Slider Lube',
      date: subMonths(now, 5),
      odometer: 308_900,
      laborCost: 120,
      partsCost: 85,
      tax: 26.65,
      totalCost: 231.65,
      shop: "AJ's Auto Service",
      notes: 'Cleaned slide pins, replaced rear pads.',
      parts: [{ name: 'Akebono ProACT Rear Pads', partNumber: 'ACT537', cost: 85 }],
      createdAt: subMonths(now, 5),
      updatedAt: subMonths(now, 5),
    },
    {
      id: 'm03',
      vehicleId: VEHICLE_ID,
      category: 'other',
      expenseType: 'mod',
      title: 'Yonaka Cat-Back Exhaust',
      date: subMonths(now, 4),
      odometer: 310_200,
      laborCost: 0,
      partsCost: 420,
      tax: 54.6,
      totalCost: 474.6,
      notes: 'Bolted on with fresh gaskets and stainless hardware.',
      parts: [{ name: 'Yonaka Cat-Back Exhaust EP3', partNumber: 'YMCE006', cost: 420 }],
      createdAt: subMonths(now, 4),
      updatedAt: subMonths(now, 4),
    },
    {
      id: 'm04',
      vehicleId: VEHICLE_ID,
      category: 'transmission-fluid',
      expenseType: 'maintenance',
      title: 'Honda MTF Change (5-Speed)',
      date: subMonths(now, 3),
      odometer: 311_400,
      laborCost: 0,
      partsCost: 44,
      tax: 5.72,
      totalCost: 49.72,
      notes: 'Used 2 quarts genuine Honda MTF. Shifts noticeably smoother.',
      parts: [{ name: 'Honda Manual Transmission Fluid (x2)', partNumber: '08798-9031', cost: 44 }],
      createdAt: subMonths(now, 3),
      updatedAt: subMonths(now, 3),
    },
    {
      id: 'm05',
      vehicleId: VEHICLE_ID,
      category: 'oil-change',
      expenseType: 'maintenance',
      title: 'Engine Oil & Filter – 5W-30 Synthetic',
      date: subDays(now, 32),
      odometer: 312_950,
      laborCost: 0,
      partsCost: 59,
      tax: 7.67,
      totalCost: 66.67,
      notes: 'Checked knock sensor wiring (P0325 watch).',
      parts: [{ name: 'Honda OEM Oil Filter', partNumber: '15400-PLM-A02', cost: 14 }, { name: 'Castrol Edge 5W-30 5L', cost: 45 }],
      createdAt: subDays(now, 32),
      updatedAt: subDays(now, 32),
    },
    {
      id: 'm06',
      vehicleId: VEHICLE_ID,
      category: 'tires',
      expenseType: 'maintenance',
      title: 'Tire Swap (Summer -> Winter Blizzak WS90)',
      date: subDays(now, 18),
      odometer: 313_500,
      laborCost: 0,
      partsCost: 0,
      tax: 0,
      totalCost: 0,
      notes: 'Torqued lug nuts to 80 ft-lb. Re-check after 100 km.',
      createdAt: subDays(now, 18),
      updatedAt: subDays(now, 18),
    },
  ];

  const fuel: FuelRecord[] = [
    { id: 'f01', vehicleId: VEHICLE_ID, date: subDays(now, 58), odometer: 311_900, litres: 42.1, totalCost: 65.26, pricePerLitre: 1.55, fuelGrade: 'regular', fullTank: true, createdAt: subDays(now, 58), updatedAt: subDays(now, 58) },
    { id: 'f02', vehicleId: VEHICLE_ID, date: subDays(now, 46), odometer: 312_390, litres: 41.2, totalCost: 63.45, pricePerLitre: 1.54, fuelGrade: 'regular', fullTank: true, createdAt: subDays(now, 46), updatedAt: subDays(now, 46) },
    { id: 'f03', vehicleId: VEHICLE_ID, date: subDays(now, 34), odometer: 312_880, litres: 40.8, totalCost: 62.02, pricePerLitre: 1.52, fuelGrade: 'regular', fullTank: true, createdAt: subDays(now, 34), updatedAt: subDays(now, 34) },
    { id: 'f04', vehicleId: VEHICLE_ID, date: subDays(now, 21), odometer: 313_360, litres: 41.9, totalCost: 65.78, pricePerLitre: 1.57, fuelGrade: 'regular', fullTank: true, createdAt: subDays(now, 21), updatedAt: subDays(now, 21) },
    { id: 'f05', vehicleId: VEHICLE_ID, date: subDays(now, 11), odometer: 313_810, litres: 40.4, totalCost: 64.24, pricePerLitre: 1.59, fuelGrade: 'regular', fullTank: true, createdAt: subDays(now, 11), updatedAt: subDays(now, 11) },
    { id: 'f06', vehicleId: VEHICLE_ID, date: subDays(now, 3), odometer: odoNow, litres: 39.2, totalCost: 61.94, pricePerLitre: 1.58, fuelGrade: 'regular', fullTank: true, notes: 'Nepean Petro-Canada', createdAt: subDays(now, 3), updatedAt: subDays(now, 3) },
  ];

  const reminders: Reminder[] = [
    {
      id: 'r01',
      vehicleId: VEHICLE_ID,
      serviceType: 'oil-change',
      title: 'Engine Oil & Filter (5W-30)',
      mode: 'both',
      intervalKm: 6_000,
      intervalMonths: 6,
      lastServiceOdometer: 312_950,
      lastServiceDate: subDays(now, 32),
      isActive: true,
      createdAt: subMonths(now, 12),
      updatedAt: now,
    },
    {
      id: 'r02',
      vehicleId: VEHICLE_ID,
      serviceType: 'brake-fluid',
      title: 'Brake Fluid Flush (DOT 3/4)',
      mode: 'months',
      intervalMonths: 24,
      lastServiceDate: subMonths(now, 25), // deliberately overdue to demo alert
      isActive: true,
      notes: 'Every 2 years regardless of mileage.',
      createdAt: subMonths(now, 12),
      updatedAt: now,
    },
    {
      id: 'r03',
      vehicleId: VEHICLE_ID,
      serviceType: 'transmission-fluid',
      title: 'Honda MTF Change (5-Speed)',
      mode: 'both',
      intervalKm: 40_000,
      intervalMonths: 36,
      lastServiceOdometer: 311_400,
      lastServiceDate: subMonths(now, 3),
      isActive: true,
      createdAt: subMonths(now, 12),
      updatedAt: now,
    },
    {
      id: 'r04',
      vehicleId: VEHICLE_ID,
      serviceType: 'filter',
      title: 'Cabin Air Filter',
      mode: 'months',
      intervalMonths: 12,
      lastServiceDate: subMonths(now, 11), // due soon
      isActive: true,
      createdAt: subMonths(now, 12),
      updatedAt: now,
    },
    {
      id: 'r05',
      vehicleId: VEHICLE_ID,
      serviceType: 'inspection',
      title: 'Valve Clearance Adjustment',
      mode: 'km',
      intervalKm: 80_000,
      isActive: true, // needs-baseline example
      notes: 'Cold check: Intake 0.21-0.25mm, Exhaust 0.28-0.32mm.',
      createdAt: subMonths(now, 12),
      updatedAt: now,
    },
  ];

  const tireSets: TireSet[] = [
    {
      id: 't01',
      vehicleId: VEHICLE_ID,
      name: 'Summer — Continental ECS02',
      season: 'summer',
      size: '205/55R16',
      mounted: false,
      accumulatedKm: 18_400,
      treadMm: 6.5,
      createdAt: subMonths(now, 14),
      updatedAt: subDays(now, 18),
    },
    {
      id: 't02',
      vehicleId: VEHICLE_ID,
      name: 'Winter — Blizzak WS90',
      season: 'winter',
      size: '195/65R15',
      mounted: true,
      mountedAtOdometer: 313_500,
      accumulatedKm: 11_200,
      treadMm: 7.8,
      createdAt: subMonths(now, 14),
      updatedAt: subDays(now, 18),
    },
  ];

  return { vehicle, maintenance, fuel, reminders, tireSets };
}

export async function clearAllTables(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.vehicles,
      db.maintenanceRecords,
      db.fuelRecords,
      db.reminders,
      db.documents,
      db.tireSets,
      db.recallAcks,
    ],
    async () => {
      await Promise.all([
        db.vehicles.clear(),
        db.maintenanceRecords.clear(),
        db.fuelRecords.clear(),
        db.reminders.clear(),
        db.documents.clear(),
        db.tireSets.clear(),
        db.recallAcks.clear(),
      ]);
    },
  );
}

export async function seedDemoData(): Promise<void> {
  const { vehicle, maintenance, fuel, reminders, tireSets } = buildDemoData();
  await db.transaction(
    'rw',
    [db.vehicles, db.maintenanceRecords, db.fuelRecords, db.reminders, db.tireSets],
    async () => {
      await db.vehicles.put(vehicle);
      await db.maintenanceRecords.bulkPut(maintenance);
      await db.fuelRecords.bulkPut(fuel);
      await db.reminders.bulkPut(reminders);
      await db.tireSets.bulkPut(tireSets);
    },
  );
  try {
    localStorage.setItem('mototrack_active_vehicle', VEHICLE_ID);
  } catch {
    // noop
  }
}

export async function clearAndReseed(): Promise<void> {
  await clearAllTables();
  await seedDemoData();
}
