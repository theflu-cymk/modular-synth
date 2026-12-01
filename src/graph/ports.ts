export type PortType = 'audio' | 'cv' | 'gate' | 'midi';

export interface PortMeta {
  label: string;
  color: string;
  glow: string;
  hint: string;
}

export const PORT_META: Record<PortType, PortMeta> = {
  audio: { label: 'Audio', color: '#22d3ee', glow: 'rgba(34,211,238,.55)', hint: 'Bipolar audio-rate signal' },
  cv: { label: 'CV', color: '#a78bfa', glow: 'rgba(167,139,250,.55)', hint: 'Control voltage (0–1 / ±5V)' },
  gate: { label: 'Gate', color: '#fbbf24', glow: 'rgba(251,191,36,.55)', hint: 'Gate / trigger events' },
  midi: { label: 'MIDI', color: '#f472b6', glow: 'rgba(244,114,182,.55)', hint: 'MIDI note & CC stream' },
};

/** Ports are strictly typed: only identical signal types may be patched together. */
export function canConnect(source: PortType, target: PortType): boolean {
  return source === target;
}

export function connectionError(source: PortType, target: PortType): string | null {
  if (canConnect(source, target)) return null;
  return `${PORT_META[source].label} cannot drive ${PORT_META[target].label}`;
}
