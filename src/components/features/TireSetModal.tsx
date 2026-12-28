import { useState } from 'react';
import { Check, Circle, Plus, Snowflake, Sun, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { FormField, Input, Select, Textarea } from '../ui/FormField';
import ConfirmDialog from '../ui/ConfirmDialog';
import { useGarage } from '../../context/GarageContext';
import { useVehicleFormatters } from '../../hooks/useVehicleFormatters';
import { TIRE_SEASONS, type TireSeason, type TireSet, type Vehicle } from '../../models';

interface Props {
  isOpen: boolean;
  vehicle: Vehicle;
  onClose: () => void;
}

export function getTireSetTotalKm(set: TireSet, currentOdometer: number): number {
  const stint =
    set.mounted && set.mountedAtOdometer != null
      ? Math.max(0, currentOdometer - set.mountedAtOdometer)
      : 0;
  return set.accumulatedKm + stint;
}

function SeasonIcon({ season }: { season: TireSeason }) {
  if (season === 'winter') return <Snowflake size={16} className="text-s2k-cold" />;
  if (season === 'summer') return <Sun size={16} className="text-s2k-amber" />;
  return <Circle size={16} className="text-emerald-400" />;
}

export default function TireSetModal({ isOpen, vehicle, onClose }: Props) {
  const { tireSets, addTireSet, updateTireSet, deleteTireSet, swapTireSet } = useGarage();
  const fmt = useVehicleFormatters(vehicle);

  const [editing, setEditing] = useState<TireSet | 'new' | null>(null);
  const [name, setName] = useState('');
  const [season, setSeason] = useState<TireSeason>('winter');
  const [size, setSize] = useState('');
  const [accumulatedKm, setAccumulatedKm] = useState('0');
  const [treadMm, setTreadMm] = useState('');
  const [notes, setNotes] = useState('');
  const [swapOdo, setSwapOdo] = useState(String(vehicle.currentOdometer));
  const [logMaint, setLogMaint] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setName('');
    setSeason(tireSets.some((s) => s.season === 'winter') ? 'summer' : 'winter');
    setSize('');
    setAccumulatedKm('0');
    setTreadMm('');
    setNotes('');
    setEditing('new');
  };

  const openEdit = (set: TireSet) => {
    setName(set.name);
    setSeason(set.season);
    setSize(set.size ?? '');
    setAccumulatedKm(String(set.accumulatedKm));
    setTreadMm(set.treadMm != null ? String(set.treadMm) : '');
    setNotes(set.notes ?? '');
    setEditing(set);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        season,
        size: size.trim() || undefined,
        accumulatedKm: Math.max(0, Number(accumulatedKm) || 0),
        treadMm: treadMm !== '' ? Number(treadMm) : undefined,
        notes: notes.trim() || undefined,
      };
      if (editing === 'new') {
        await addTireSet({
          vehicleId: vehicle.id,
          ...payload,
          mounted: tireSets.length === 0,
          mountedAtOdometer: tireSets.length === 0 ? vehicle.currentOdometer : undefined,
        });
      } else if (editing) {
        await updateTireSet(editing.id, payload);
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSwap = async (targetId: string) => {
    const odo = Number(swapOdo);
    if (!Number.isFinite(odo) || odo < 0) return;
    setSaving(true);
    try {
      await swapTireSet(targetId, Math.round(odo), logMaint);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Tire Sets"
        subtitle={`Odometer: ${fmt.formatOdo(vehicle.currentOdometer)}`}
      >
        <div className="p-4 space-y-3">
          {editing ? (
            <div className="space-y-3">
              <FormField label="Set Name" required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Winter — Blizzak WS90"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Season">
                  <Select
                    value={season}
                    onChange={(e) => setSeason(e.target.value as TireSeason)}
                    options={TIRE_SEASONS}
                  />
                </FormField>
                <FormField label="Tire Size">
                  <Input
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="205/55R16"
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Prior km on set">
                  <Input
                    type="number"
                    value={accumulatedKm}
                    onChange={(e) => setAccumulatedKm(e.target.value)}
                    min={0}
                  />
                </FormField>
                <FormField label="Tread Depth (mm)">
                  <Input
                    type="number"
                    step={0.1}
                    value={treadMm}
                    onChange={(e) => setTreadMm(e.target.value)}
                    placeholder="7.5"
                    min={0}
                  />
                </FormField>
              </div>
              <FormField label="Notes">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Wheel specs, torque 80 ft-lb, storage location..."
                />
              </FormField>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button fullWidth loading={saving} onClick={handleSave}>
                  {editing === 'new' ? 'Add Tire Set' : 'Save Changes'}
                </Button>
              </div>
              {editing !== 'new' && (
                <Button
                  variant="danger"
                  fullWidth
                  onClick={() => setConfirmDeleteId(editing.id)}
                >
                  <Trash2 size={15} className="mr-1.5" /> Delete Tire Set
                </Button>
              )}
            </div>
          ) : (
            <>
              {tireSets.length > 0 && (
                <div className="p-3 rounded-xl bg-stone-100 dark:bg-[#1a140f] border border-stone-200 dark:border-[#302317] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono uppercase text-stone-500">Swap Odo:</span>
                    <input
                      type="number"
                      value={swapOdo}
                      onChange={(e) => setSwapOdo(e.target.value)}
                      className="w-28 px-2 py-1 rounded-lg bg-white dark:bg-[#120e0a] border border-stone-300 dark:border-[#3a2b1d] text-sm font-mono font-bold tabular-nums text-stone-900 dark:text-s2k-bright"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logMaint}
                      onChange={(e) => setLogMaint(e.target.checked)}
                      className="accent-[#ff9d1c] w-4 h-4"
                    />
                    Log service entry
                  </label>
                </div>
              )}

              {tireSets.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-6">
                  Track your Summer &amp; Winter wheel sets to record exact distance on each set.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {tireSets.map((set) => {
                    const totalKm = getTireSetTotalKm(set, vehicle.currentOdometer);
                    return (
                      <div
                        key={set.id}
                        className={`p-3 rounded-xl border ${
                          set.mounted
                            ? 'bg-amber-50/70 border-ios-blue/50 dark:bg-[#21150b] dark:border-s2k-amber/60'
                            : 'bg-white border-stone-200 dark:bg-[#1a140f] dark:border-[#302317]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="mt-0.5">
                              <SeasonIcon season={set.season} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-stone-900 dark:text-amber-50 truncate">
                                {set.name}
                              </p>
                              <p className="text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums mt-0.5 leading-snug">
                                <span className="whitespace-nowrap">{fmt.formatOdo(totalKm)}</span>
                                {set.size && <span className="whitespace-nowrap"> · {set.size}</span>}
                                {set.treadMm != null && <span className="whitespace-nowrap"> · {set.treadMm} mm</span>}
                              </p>
                            </div>
                          </div>
                          {set.mounted && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-ios-blue text-[#140d06] flex-shrink-0">
                              <Check size={11} strokeWidth={3} /> Mounted
                            </span>
                          )}
                        </div>

                        <div className="flex gap-2 mt-2.5">
                          {!set.mounted && (
                            <Button
                              size="sm"
                              onClick={() => handleSwap(set.id)}
                              loading={saving}
                            >
                              Swap to This Set
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" onClick={() => openEdit(set)}>
                            Edit
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <Button variant="secondary" fullWidth onClick={openAdd}>
                <Plus size={16} className="mr-1.5" /> Add Tire Set
              </Button>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        title="Delete Tire Set?"
        message="This removes the tire set from your tracker."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (confirmDeleteId) {
            await deleteTireSet(confirmDeleteId);
            setEditing(null);
          }
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </>
  );
}
