import {
  Droplets,
  Disc,
  CircleDot,
  Circle,
  Thermometer,
  Cog,
  Gauge,
  Compass,
  Zap,
  Wind,
  ClipboardCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { MaintenanceCategory } from '../models';

export const CATEGORY_ICON: Record<MaintenanceCategory, LucideIcon> = {
  'oil-change': Droplets,
  brakes: Disc,
  'wheel-bearing': CircleDot,
  tires: Circle,
  coolant: Thermometer,
  'transmission-fluid': Cog,
  'brake-fluid': Gauge,
  'power-steering-fluid': Compass,
  'spark-plugs': Zap,
  filter: Wind,
  inspection: ClipboardCheck,
  other: Wrench,
};

export function CategoryIcon({
  category,
  size = 18,
  className = '',
}: {
  category: MaintenanceCategory;
  size?: number;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category] ?? Wrench;
  return <Icon size={size} className={className} />;
}
