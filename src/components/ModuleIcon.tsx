import {
  Activity,
  AudioWaveform,
  Clock,
  Combine,
  Disc3,
  Drum,
  Filter,
  SlidersHorizontal,
  Sparkles,
  Waves,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '@/graph/modules';
import type { CSSProperties } from 'react';

const ICONS: Record<Category, LucideIcon> = {
  Oscillators: AudioWaveform,
  Filters: Filter,
  Drums: Drum,
  Modulation: Activity,
  'Clocks & Sequencing': Clock,
  Samplers: Disc3,
  Effects: Sparkles,
  Utilities: Wrench,
  Multifunction: Combine,
  Mixers: SlidersHorizontal,
};

export function ModuleIcon({
  category,
  className,
  style,
}: {
  category: Category;
  className?: string;
  style?: CSSProperties;
}) {
  const Icon = ICONS[category] ?? Waves;
  return <Icon className={className} style={style} />;
}
