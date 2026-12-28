import { useEffect, useMemo, useState } from 'react';
import { Plus, Droplets } from 'lucide-react';
import { useGarage } from '../../context/GarageContext';
import { useVehicleFormatters } from '../../hooks/useVehicleFormatters';
import { useDashBridge } from '../../hooks/useDashBridge';
import {
  calculateAverageFuelEconomy,
  calculateTotalFuelSpend,
  detectEconomyAnomalies,
} from '../../utils/fuelCalc';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import StatCard from '../../components/ui/StatCard';
import FuelItem from '../../components/features/FuelItem';
import FuelForm from './FuelForm';
import type { FuelRecord } from '../../models';

export default function FuelPage() {
  const { vehicle, fuel: records, addFuel, updateFuel, deleteFuel } = useGarage();
  const fmt = useVehicleFormatters(vehicle);
  const { fuelIntent, clearFuelIntent } = useDashBridge();

  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<FuelRecord | null>(null);

  // Open FuelForm automatically when launched from ep3-s2k-dash deep-link
  useEffect(() => {
    if (fuelIntent && vehicle) {
      setSelected(null);
      setFormOpen(true);
    }
  }, [fuelIntent, vehicle]);

  const avgEconomy = useMemo(() => calculateAverageFuelEconomy(records), [records]);
  const totalSpend = useMemo(() => calculateTotalFuelSpend(records), [records]);
  const anomalyIds = useMemo(() => detectEconomyAnomalies(records), [records]);
  const lastFull = useMemo(
    () => records.find((r) => r.lPer100km != null) ?? null,
    [records],
  );

  const openNew = () => {
    setSelected(null);
    setFormOpen(true);
  };
  const openEdit = (r: FuelRecord) => {
    setSelected(r);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    clearFuelIntent();
  };

  const handleSave = async (data: Parameters<typeof addFuel>[0]) => {
    if (selected) {
      await updateFuel(selected.id, data);
    } else {
      await addFuel(data);
    }
    closeForm();
  };

  const handleDelete = async () => {
    if (selected) await deleteFuel(selected.id);
    closeForm();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Fuel Log"
        subtitle={`${records.length} fill-up${records.length !== 1 ? 's' : ''}`}
        action={
          <Button onClick={openNew} size="sm">
            <Plus size={16} className="mr-1" />
            Add
          </Button>
        }
      />

      {records.length > 0 && (
        <div className="px-4 pt-3 pb-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-shrink-0">
          <StatCard
            label="Weighted Avg"
            value={avgEconomy != null ? fmt.toDisplayEco(avgEconomy).toFixed(1) : '—'}
            subValue={fmt.economyUnit}
            accent="blue"
          />
          <StatCard
            label="Total Spend"
            value={fmt.formatMoney(totalSpend)}
            subValue="all time"
            accent="green"
          />
          <StatCard
            label="Last Tank"
            value={lastFull?.lPer100km != null ? fmt.toDisplayEco(lastFull.lPer100km).toFixed(1) : '—'}
            subValue={fmt.economyUnit}
            accent="blue"
          />
          <StatCard
            label="Last Fill"
            value={fmt.formatMoney(records[0]?.totalCost ?? 0)}
            subValue={records[0]?.litres ? fmt.formatVolume(records[0].litres) : ''}
            accent="green"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto scroll-area px-4 pb-4">
        {records.length === 0 ? (
          <EmptyState
            icon={Droplets}
            title="No fuel records"
            description="Tap Add to log your first fill-up and track economy."
            action={{ label: 'Log Fill-Up', onClick: openNew }}
          />
        ) : (
          <Card padding={false}>
            <div className="divide-y divide-stone-200 dark:divide-[#2a1f16]">
              {records.map((r) => (
                <FuelItem
                  key={r.id}
                  record={r}
                  vehicle={vehicle}
                  onClick={() => openEdit(r)}
                  isAnomaly={anomalyIds.has(r.id)}
                />
              ))}
            </div>
          </Card>
        )}
      </div>

      <FuelForm
        isOpen={formOpen}
        record={selected}
        vehicle={vehicle}
        vehicleId={vehicle?.id ?? ''}
        currentOdometer={vehicle?.currentOdometer ?? 0}
        allRecords={records}
        initialIntent={fuelIntent}
        onSave={handleSave}
        onDelete={handleDelete}
        onClose={closeForm}
      />
    </div>
  );
}
