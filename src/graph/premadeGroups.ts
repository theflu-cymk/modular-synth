import { panelUI } from './modules';

export type GroupRole = 'Bass' | 'Lead' | 'Drums' | 'Arp';

export interface PremadeModule {
  /** Local key used by the wiring list. */
  key: string;
  kind: string;
  /** Position inside the group, before the header/padding offset. */
  x: number;
  y: number;
  label?: string;
  params?: Record<string, number>;
}

export interface PremadeWire {
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

export interface PremadeGroup {
  id: string;
  name: string;
  role: GroupRole;
  blurb: string;
  color: string;
  modules: PremadeModule[];
  wires: PremadeWire[];
  outputs?: ('audio' | 'cv')[];
}

export const GROUP_PAD = 30;
export const GROUP_HEADER = 54;
const MODULE_H = 350;

/** Size of the group frame for a preset, in flow coordinates. */
export function premadeGroupSize(preset: PremadeGroup) {
  let w = 0;
  let h = 0;
  for (const module of preset.modules) {
    w = Math.max(w, module.x + panelUI(module.kind).w);
    h = Math.max(h, module.y + MODULE_H);
  }
  return { width: w + GROUP_PAD * 2, height: h + GROUP_PAD * 2 + GROUP_HEADER };
}

export const PREMADE_GROUPS: PremadeGroup[] = [
  {
    id: 'bass',
    name: 'Basement',
    role: 'Bass',
    blurb: 'Rumbling 8-step bassline: VA voice, OTA low-pass and a drifting cutoff LFO. Patch the audio out.',
    color: '#f97316',
    modules: [
      { key: 'clock', kind: 'clock-hub', x: 0, y: 0, label: 'Bass Clock', params: { div1: 2, probability: 1, swing: 0.04 } },
      { key: 'seq', kind: 'stage-performer', x: 300, y: 0, label: 'Bassline', params: { steps: 8, scale: 0.35, probability: 1, mutate: 0.06 } },
      { key: 'voice', kind: 'macro-voice', x: 590, y: 0, label: 'Sub Core', params: { model: 0, timbre: 0.3, lpg: 0.55, decay: 0.3 } },
      { key: 'filter', kind: 'mono-riot', x: 860, y: 20, label: 'Sub Filter', params: { cutoff: 380, reso: 0.42, drive: 0.6 } },
      { key: 'lfo', kind: 'dual-function', x: 590, y: 300, label: 'Cutoff Drift', params: { rate1: 0.14, shape1: 1, depth: 0.3 } },
    ],
    wires: [
      { from: 'clock', fromPort: 'out1', to: 'seq', toPort: 'clock' },
      { from: 'seq', fromPort: 'gate', to: 'voice', toPort: 'gate' },
      { from: 'seq', fromPort: 'cv', to: 'voice', toPort: 'pitch' },
      { from: 'voice', fromPort: 'out', to: 'filter', toPort: 'in' },
      { from: 'lfo', fromPort: 'ch1', to: 'filter', toPort: 'freq' },
    ],
  },
  {
    id: 'lead',
    name: 'Skyline',
    role: 'Lead',
    blurb: 'Wide detuned lead with a 16-step melody, stereo filter and echoing Color Repeats tail.',
    color: '#22d3ee',
    modules: [
      { key: 'clock', kind: 'clock-hub', x: 0, y: 0, label: 'Lead Clock', params: { div1: 2, probability: 0.95, swing: 0.05 } },
      { key: 'seq', kind: 'stage-performer', x: 290, y: 0, label: 'Hook', params: { steps: 16, scale: 0.75, probability: 0.92, mutate: 0.3 } },
      { key: 'voice', kind: 'sixteen-choir', x: 570, y: 0, label: 'Choir Stack', params: { voices: 4, detune: 16, fold: 0.2, scale: 2 } },
      { key: 'filter', kind: 'stereo-riot', x: 860, y: 10, label: 'Air Filter', params: { cutoff: 2600, reso: 0.32, drive: 0.22, space: 0.6 } },
      { key: 'echo', kind: 'color-repeats', x: 1160, y: 20, label: 'Trails', params: { time: 340, color: 0.5, skew: 0.18, feedback: 0.42, mix: 0.38 } },
      { key: 'lfo', kind: 'dual-function', x: 570, y: 300, label: 'Sweep', params: { rate1: 0.22, shape1: 1, depth: 0.25 } },
    ],
    wires: [
      { from: 'clock', fromPort: 'out1', to: 'seq', toPort: 'clock' },
      { from: 'seq', fromPort: 'cv', to: 'voice', toPort: 'pitch' },
      { from: 'voice', fromPort: 'mix', to: 'filter', toPort: 'in' },
      { from: 'filter', fromPort: 'out', to: 'echo', toPort: 'in' },
      { from: 'lfo', fromPort: 'ch1', to: 'filter', toPort: 'freq' },
    ],
  },
  {
    id: 'drums',
    name: 'Iron Kit',
    role: 'Drums',
    blurb: 'Three-piece kit on one clock: 808 kick on the beat, metal hats off the eighths, snare via /2.',
    color: '#fb7185',
    modules: [
      { key: 'clock', kind: 'clock-hub', x: 0, y: 0, label: 'Kit Clock', params: { div1: 0, div2: 1, probability: 1, swing: 0.05 } },
      { key: 'kick', kind: 'deep-kick', x: 280, y: 10, label: 'Low Kick', params: { pitch: 48, tone: 0.4, decay: 0.5, drive: 0.3 } },
      { key: 'hats', kind: 'skin-liquid-metal', x: 540, y: 0, label: 'Metal Hats', params: { mode: 2, tone: 6400, decay: 0.09, folder: 0.05 } },
      { key: 'snare', kind: 'skin-liquid-metal', x: 540, y: 290, label: 'Skin Snare', params: { mode: 0, tone: 1800, decay: 0.2, folder: 0.1 } },
      { key: 'divider', kind: 'moon-divisions', x: 280, y: 300, label: 'Half Time', params: { phase: 0.6 } },
    ],
    wires: [
      { from: 'clock', fromPort: 'out1', to: 'kick', toPort: 'trigger' },
      { from: 'clock', fromPort: 'out2', to: 'hats', toPort: 'trigger' },
      { from: 'clock', fromPort: 'out2', to: 'divider', toPort: 'clock' },
      { from: 'divider', fromPort: 'd2', to: 'snare', toPort: 'trigger' },
    ],
  },
  {
    id: 'arp',
    name: 'Staircase',
    role: 'Arp',
    blurb: 'FM pluck arpeggio: 16-step CV, resonant low-pass, cutoff modulation and a short echo.',
    color: '#a78bfa',
    modules: [
      { key: 'clock', kind: 'clock-hub', x: 0, y: 0, label: 'Arp Clock', params: { div1: 2, probability: 1, swing: 0.02 } },
      { key: 'seq', kind: 'stage-performer', x: 280, y: 0, label: 'Steps', params: { steps: 16, scale: 0.9, probability: 0.95, mutate: 0.4 } },
      { key: 'voice', kind: 'macro-voice', x: 560, y: 0, label: 'FM Pluck', params: { model: 1, timbre: 0.6, lpg: 0.6, decay: 0.2 } },
      { key: 'filter', kind: 'mono-riot', x: 830, y: 10, label: 'Reso Filter', params: { cutoff: 3000, reso: 0.48, drive: 0.35 } },
      { key: 'echo', kind: 'color-repeats', x: 1090, y: 0, label: 'Bounce', params: { time: 180, color: 0.65, skew: -0.12, feedback: 0.45, mix: 0.3 } },
      { key: 'lfo', kind: 'dual-function', x: 560, y: 300, label: 'Wobble', params: { rate1: 0.55, shape1: 1, depth: 0.4 } },
    ],
    wires: [
      { from: 'clock', fromPort: 'out1', to: 'seq', toPort: 'clock' },
      { from: 'seq', fromPort: 'cv', to: 'voice', toPort: 'pitch' },
      { from: 'seq', fromPort: 'gate', to: 'voice', toPort: 'gate' },
      { from: 'voice', fromPort: 'out', to: 'filter', toPort: 'in' },
      { from: 'filter', fromPort: 'out', to: 'echo', toPort: 'in' },
      { from: 'lfo', fromPort: 'ch1', to: 'filter', toPort: 'freq' },
    ],
  },
];

export function premadeGroup(id: string): PremadeGroup | undefined {
  return PREMADE_GROUPS.find((preset) => preset.id === id);
}
