import type { PortType } from './ports';

export interface Port {
  id: string;
  label: string;
  type: PortType;
  /** For CV inputs that drive a single parameter, the range applied at full CV. */
  spread?: number;
}

export interface ParamDef {
  id: string;
  label: string;
  min: number;
  max: number;
  default: number;
  unit?: string;
  step?: number;
  /** Continuous (knob) vs stepped (selector). */
  options?: string[];
}

export type PanelShape = 'pill' | 'notch' | 'round' | 'rect' | 'tab' | 'chamfer' | 'beam' | 'console';

export interface ModuleDef {
  kind: string;
  name: string;
  category: Category;
  blurb: string;
  color: string;
  ins: Port[];
  outs: Port[];
  params: ParamDef[];
  accent?: string;
  /** Built-in device that should not appear in the palette (e.g. Rack Out). */
  hidden?: boolean;
}

export interface PanelUI {
  w: number;
  shape: PanelShape;
  /** Big scope screens on these; small status line on others. */
  scope: 'large' | 'small' | 'clock';
}

export type Category =
  | 'Filters'
  | 'Oscillators'
  | 'Drums'
  | 'Modulation'
  | 'Clocks & Sequencing'
  | 'Samplers'
  | 'Effects'
  | 'Utilities'
  | 'Multifunction'
  | 'Mixers';

export const CATEGORY_ORDER: Category[] = [
  'Oscillators',
  'Filters',
  'Drums',
  'Modulation',
  'Clocks & Sequencing',
  'Samplers',
  'Effects',
  'Utilities',
  'Multifunction',
  'Mixers',
];

export const CATEGORY_COLOR: Record<Category, string> = {
  Oscillators: '#22d3ee',
  Filters: '#818cf8',
  Drums: '#fb7185',
  Modulation: '#a78bfa',
  'Clocks & Sequencing': '#fbbf24',
  Samplers: '#34d399',
  Effects: '#f472b6',
  Utilities: '#94a3b8',
  Multifunction: '#e879f9',
  Mixers: '#facc15',
};

const p = (id: string, label: string, min: number, max: number, def: number, unit?: string): ParamDef => ({
  id,
  label,
  min,
  max,
  default: def,
  unit,
});

const io = (id: string, label: string, type: PortType): Port => ({ id, label, type });

export const MODULES: ModuleDef[] = [
  // ── Oscillators ────────────────────────────────────────────────────────────
  {
    kind: 'classic-four',
    name: 'Classic Four',
    category: 'Oscillators',
    blurb: 'AS3340/CEM3340 core: square, triangle, ramp and sine at once, with sync and lin FM.',
    color: '#22d3ee',
    ins: [io('pitch', 'V/Oct', 'cv'), io('fm', 'Lin FM', 'audio'), io('sync', 'Sync', 'gate')],
    outs: [io('sine', 'Sine', 'audio'), io('tri', 'Tri', 'audio'), io('ramp', 'Ramp', 'audio'), io('square', 'Square', 'audio')],
    params: [p('tune', 'Tune', -24, 24, 0, 'st'), p('fine', 'Fine', -50, 50, 0, 'ct'), p('pw', 'Pulse', 5, 95, 50, '%')],
  },
  {
    kind: 'macro-voice',
    name: 'Macro Voice',
    category: 'Oscillators',
    blurb: 'Multi-model voice — VA, FM, wavetable, physical, noise, percussion — with internal LPG.',
    color: '#2dd4bf',
    ins: [io('pitch', 'V/Oct', 'cv'), io('fm', 'FM', 'audio'), io('model', 'Model', 'cv'), io('gate', 'Gate', 'gate')],
    outs: [io('out', 'Out', 'audio'), io('aux', 'AUX', 'audio')],
    params: [
      { id: 'model', label: 'Model', min: 0, max: 5, default: 1, options: ['VA', 'FM', 'WT', 'Phys', 'Noise', 'Perc'] },
      p('timbre', 'Timbre', 0, 1, 0.45),
      p('lpg', 'LPG', 0, 1, 0.5),
      p('decay', 'Decay', 0.02, 2, 0.4, 's'),
    ],
  },
  {
    kind: 'sixteen-choir',
    name: 'Sixteen Choir',
    category: 'Oscillators',
    blurb: 'Polyphonic oscillator up to 16 voices with scales, phase distortion, wavefolding, cross-mod.',
    color: '#38bdf8',
    ins: [io('pitch', 'V/Oct', 'cv'), io('cross', 'Cross-Mod', 'audio')],
    outs: [io('out', 'Mix', 'audio'), io('spread', 'Spread', 'audio')],
    params: [
      { id: 'voices', label: 'Voices', min: 1, max: 16, default: 4, step: 1 },
      p('detune', 'Detune', 0, 50, 12, 'ct'),
      p('fold', 'Fold', 0, 1, 0.15),
      p('scale', 'Scale', 0, 6, 0),
    ],
  },

  // ── Filters ───────────────────────────────────────────────────────────────
  {
    kind: 'stereo-riot',
    name: 'Stereo Riot',
    category: 'Filters',
    blurb: 'Stereo aggressive low-pass with independent cutoff offset for width and movement.',
    color: '#818cf8',
    ins: [io('in', 'In', 'audio'), io('freq', 'Cutoff CV', 'cv')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('cutoff', 'Cutoff', 20, 16000, 900, 'Hz'), p('reso', 'Reso', 0, 1, 0.35), p('drive', 'Drive', 0, 1, 0.4), p('space', 'Stereo Space', 0, 1, 0.35)],
  },
  {
    kind: 'mono-riot',
    name: 'Mono Riot',
    category: 'Filters',
    blurb: 'Mono MS-20-style OTA low-pass with wild, screaming resonance.',
    color: '#6366f1',
    ins: [io('in', 'In', 'audio'), io('freq', 'Cutoff CV', 'cv')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('cutoff', 'Cutoff', 20, 16000, 700, 'Hz'), p('reso', 'Reso', 0, 1, 0.7), p('drive', 'Drive', 0, 1, 0.55)],
  },
  {
    kind: 'twin-belgrade',
    name: 'Twin Belgrade',
    category: 'Filters',
    blurb: 'Dual multimode filter with complex routing and strong character.',
    color: '#7c3aed',
    ins: [io('in', 'In', 'audio'), io('freq', 'Cutoff CV', 'cv')],
    outs: [io('lp', 'Low', 'audio'), io('bp', 'Band', 'audio'), io('hp', 'High', 'audio'), io('mix', 'Mix', 'audio')],
    params: [p('cutoff', 'Cutoff', 20, 16000, 1200, 'Hz'), p('reso', 'Reso', 0, 1, 0.5), p('spread', 'Spread', 0, 5400, 900, 'Hz')],
  },
  {
    kind: 'eight-phase',
    name: 'Eight Phase',
    category: 'Filters',
    blurb: 'Multimode filter that doubles as an 8-phase oscillator.',
    color: '#8b5cf6',
    ins: [io('in', 'In', 'audio'), io('freq', 'Phase CV', 'cv')],
    outs: [io('lp', 'Low', 'audio'), io('bp', 'Band', 'audio'), io('hp', 'High', 'audio'), io('phases', 'Phases', 'audio')],
    params: [
      { id: 'mode', label: 'Mode', min: 0, max: 2, default: 0, options: ['Filter', 'Osc', 'Both'] },
      p('cutoff', 'Cutoff', 20, 16000, 1400, 'Hz'),
      p('reso', 'Reso', 0, 1, 0.45),
      p('phase', 'Phase', 0, 8, 0),
    ],
  },
  {
    kind: 'spectral-bank',
    name: 'Spectral Bank',
    category: 'Filters',
    blurb: 'Dual-bank spectral filter with deep per-band modulation.',
    color: '#a855f7',
    ins: [io('in', 'In', 'audio'), io('freq', 'Bank CV', 'cv')],
    outs: [io('low', 'Low', 'audio'), io('mid', 'Mid', 'audio'), io('high', 'High', 'audio'), io('air', 'Air', 'audio')],
    params: [p('center', 'Center', 60, 8000, 1200, 'Hz'), p('spread', 'Spread', 0.2, 4, 1.6), p('reso', 'Reso', 0, 1, 0.6)],
  },

  // ── Drums ─────────────────────────────────────────────────────────────────
  {
    kind: 'deep-kick',
    name: 'Deep Kick',
    category: 'Drums',
    blurb: '808-style bass drum with pitch, tone and decay.',
    color: '#fb7185',
    ins: [io('trigger', 'Trigger', 'gate')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('pitch', 'Pitch', 30, 120, 52, 'Hz'), p('tone', 'Tone', 0, 1, 0.35), p('decay', 'Decay', 0.05, 2.5, 0.7, 's'), p('drive', 'Drive', 0, 1, 0.2)],
  },
  {
    kind: 'skin-liquid-metal',
    name: 'Skin Liquid Metal',
    category: 'Drums',
    blurb: 'Six-oscillator digital percussion with Skin / Liquid / Metal modes and infinifolder.',
    color: '#f43f5e',
    ins: [io('trigger', 'Trigger', 'gate'), io('pitch', 'Pitch CV', 'cv')],
    outs: [io('out', 'Out', 'audio')],
    params: [
      { id: 'mode', label: 'Mode', min: 0, max: 2, default: 0, options: ['Skin', 'Liquid', 'Metal'] },
      p('tone', 'Tone', 100, 9000, 2200, 'Hz'),
      p('decay', 'Decay', 0.02, 1.5, 0.22, 's'),
      p('folder', 'Infinifold', 0, 1, 0.15),
    ],
  },

  // ── Modulation ────────────────────────────────────────────────────────────
  {
    kind: 'dual-function',
    name: 'Dual Function',
    category: 'Modulation',
    blurb: 'Twin function generators — envelopes, LFOs, oscillators or slews — with SUM/INV/OR logic.',
    color: '#a78bfa',
    ins: [io('trig1', 'CH1 Trig', 'gate'), io('trig2', 'CH2 Trig', 'gate'), io('rate1', 'CH1 Rate', 'cv'), io('rate2', 'CH2 Rate', 'cv')],
    outs: [io('ch1', 'CH1', 'cv'), io('ch2', 'CH2', 'cv'), io('sum', 'SUM', 'cv'), io('inv', 'INV', 'cv'), io('or', 'OR', 'gate')],
    params: [
      p('rate1', 'CH1 Rate', 0.01, 20, 0.6, 'Hz'),
      p('rate2', 'CH2 Rate', 0.01, 20, 0.23, 'Hz'),
      { id: 'shape1', label: 'CH1 Shape', min: 0, max: 3, default: 1, options: ['Sin', 'Tri', 'Saw', 'Sq'] },
      { id: 'shape2', label: 'CH2 Shape', min: 0, max: 3, default: 1, options: ['Sin', 'Tri', 'Saw', 'Sq'] },
      p('depth', 'Depth', 0, 1, 0.8),
    ],
  },
  {
    kind: 'clean-slew',
    name: 'Clean Slew',
    category: 'Modulation',
    blurb: 'Precision slew limiter and function generator.',
    color: '#c4b5fd',
    ins: [io('in', 'In', 'cv'), io('trig', 'Trigger', 'gate')],
    outs: [io('out', 'Out', 'cv')],
    params: [p('rise', 'Rise', 0, 1, 0.2, 's'), p('fall', 'Fall', 0, 1, 0.2, 's')],
  },
  {
    kind: 'twin-drive',
    name: 'Twin Drive',
    category: 'Modulation',
    blurb: 'Dual VCA with flexible response curves and character.',
    color: '#8b5cf6',
    ins: [io('in1', 'In 1', 'audio'), io('in2', 'In 2', 'audio'), io('cv1', 'CV 1', 'cv'), io('cv2', 'CV 2', 'cv')],
    outs: [io('out1', 'Out 1', 'audio'), io('out2', 'Out 2', 'audio'), io('mix', 'Mix', 'audio')],
    params: [p('drive1', 'Drive 1', 0, 1, 0.5), p('drive2', 'Drive 2', 0, 1, 0.5), { id: 'curve', label: 'Curve', min: 0, max: 2, default: 1, options: ['Lin', 'Exp', 'Log'] }],
  },

  // ── Clocks & Sequencing ───────────────────────────────────────────────────
  {
    kind: 'moon-divisions',
    name: 'Moon Divisions',
    category: 'Clocks & Sequencing',
    blurb: 'Binary clock divider (/2 to /64) with illuminated moon-phase outputs.',
    color: '#fbbf24',
    ins: [io('clock', 'Clock', 'gate'), io('reset', 'Reset', 'gate')],
    outs: [io('d2', '/2', 'gate'), io('d4', '/4', 'gate'), io('d8', '/8', 'gate'), io('d16', '/16', 'gate'), io('d32', '/32', 'gate'), io('d64', '/64', 'gate')],
    params: [p('phase', 'Illumination', 0, 1, 0.6)],
  },
  {
    kind: 'clock-hub',
    name: 'Clock Hub',
    category: 'Clocks & Sequencing',
    blurb: 'Master BPM clock with 8 editable outputs — Euclidean, waveforms, probability, cross-mod.',
    color: '#f59e0b',
    ins: [io('reset', 'Reset', 'gate')],
    outs: [io('out1', 'Out 1', 'gate'), io('out2', 'Out 2', 'gate'), io('out3', 'Out 3', 'gate'), io('out4', 'Out 4', 'gate')],
    params: [
      p('bpm', 'BPM', 40, 220, 126),
      { id: 'div1', label: 'Div 1', min: 0, max: 5, default: 0, options: ['1/4', '1/8', '1/16', '1/8T', '/3', '/5'] },
      { id: 'div2', label: 'Div 2', min: 0, max: 5, default: 1, options: ['1/4', '1/8', '1/16', '1/8T', '/3', '/5'] },
      p('probability', 'Probability', 0, 1, 0.85),
      p('swing', 'Swing', 0, 0.6, 0),
    ],
  },
  {
    kind: 'marbles',
    name: 'Marbles',
    category: 'Clocks & Sequencing',
    blurb: 'Random sampler: jittery clocks, complementary t gates, loopable X voltages and a smooth Y source.',
    color: '#cbd5e1',
    ins: [
      io('clock', 'Clock', 'gate'),
      io('xclock', 'X Clock', 'gate'),
      io('rate', 'Rate CV', 'cv'),
      io('dejavu', 'Deja Vu CV', 'cv'),
      io('biasT', 't Bias CV', 'cv'),
      io('jitter', 'Jitter CV', 'cv'),
      io('spread', 'Spread CV', 'cv'),
      io('biasX', 'X Bias CV', 'cv'),
      io('steps', 'Steps CV', 'cv'),
    ],
    outs: [
      io('t1', 't1', 'gate'),
      io('t2', 't2', 'gate'),
      io('t3', 't3', 'gate'),
      io('y', 'Y', 'cv'),
      io('x1', 'X1', 'cv'),
      io('x2', 'X2', 'cv'),
      io('x3', 'X3', 'cv'),
    ],
    params: [
      p('rate', 'Rate', 0, 1, 0.5),
      p('spread', 'Spread', 0, 1, 0.5),
      { id: 'length', label: 'Length', min: 1, max: 16, default: 8, step: 1 },
      p('dejaVu', 'Deja Vu', 0, 1, 0),
      p('jitter', 'Jitter', 0, 1, 0.08),
      p('biasT', 't Bias', 0, 1, 0.5),
      p('steps', 'Steps', 0, 1, 0.5),
      p('biasX', 'X Bias', 0, 1, 0.5),
      { id: 'tMode', label: 't Mode', min: 0, max: 2, default: 0, options: ['Coin', 'Divide', 'Grids'] },
      { id: 'xMode', label: 'X Mode', min: 0, max: 2, default: 0, options: ['All', 'Opposite', 'Inverse'] },
      { id: 'xRange', label: 'Range', min: 0, max: 2, default: 0, options: ['0–2V', '0–5V', '±5V'] },
      { id: 'clockRange', label: 'Clock', min: 0, max: 2, default: 1, options: ['/4', '×1', '×4'] },
      { id: 'tLoop', label: 't Deja Vu', min: 0, max: 1, default: 0, options: ['Off', 'On'] },
      { id: 'xLoop', label: 'X Deja Vu', min: 0, max: 1, default: 0, options: ['Off', 'On'] },
      { id: 'extMode', label: 'Ext Mode', min: 0, max: 1, default: 0, options: ['Internal', 'External'] },
    ],
  },
  {
    kind: 'stage-performer',
    name: 'Stage Performer',
    category: 'Clocks & Sequencing',
    blurb: 'Performance multitrack sequencer with deep stage controls and live mutation.',
    color: '#eab308',
    ins: [io('clock', 'Clock', 'gate'), io('reset', 'Reset', 'gate'), io('prob', 'Prob CV', 'cv')],
    outs: [io('gate', 'Gate', 'gate'), io('cv', 'CV', 'cv'), io('accent', 'Accent', 'cv')],
    params: [
      { id: 'steps', label: 'Steps', min: 1, max: 16, default: 8, step: 1 },
      p('scale', 'Scale', 0, 1, 0.6),
      p('probability', 'Probability', 0, 1, 0.8),
      p('mutate', 'Mutate', 0, 1, 0.1),
    ],
  },
  {
    kind: 'looping-random',
    name: 'Looping Random',
    category: 'Clocks & Sequencing',
    blurb: 'Random / looping CV and gate generator for generative patterns.',
    color: '#facc15',
    ins: [io('clock', 'Clock', 'gate'), io('prob', 'Prob CV', 'cv')],
    outs: [io('cv', 'CV', 'cv'), io('gate', 'Gate', 'gate')],
    params: [
      { id: 'rate', label: 'Rate', min: 0, max: 5, default: 1, options: ['1/4', '1/8', '1/16', '/3', '/5', '/7'] },
      p('smooth', 'Smooth', 0, 1, 0.2),
      p('probability', 'Probability', 0, 1, 0.5),
      { id: 'loop', label: 'Loop', min: 2, max: 16, default: 8, step: 1 },
    ],
  },
  {
    kind: 'track-route',
    name: 'Track Route',
    category: 'Clocks & Sequencing',
    blurb: 'Sends any signal to a chosen sequencer track or keyboard zone.',
    color: '#d97706',
    ins: [io('in', 'In', 'audio'), io('zone', 'Zone CV', 'cv')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('track', 'Track', 1, 8, 1, 'trk'), p('zone', 'Zone', 0, 7, 0), p('level', 'Level', 0, 1, 1)],
  },

  // ── Samplers ──────────────────────────────────────────────────────────────
  {
    kind: 'tape-genes',
    name: 'Tape Genes',
    category: 'Samplers',
    blurb: 'Stereo tape/microsound sampler — splices, Gene Size, Morph, Vari-Speed, split rec/play.',
    color: '#34d399',
    ins: [io('trigger', 'Trigger', 'gate'), io('pitch', 'Pitch', 'cv'), io('morph', 'Morph', 'cv')],
    outs: [io('out', 'Out', 'audio'), io('rate', 'Rate Out', 'cv')],
    params: [p('gene', 'Gene Size', 1, 250, 30, 'ms'), p('morph', 'Morph', 0, 1, 0.3), p('variSpeed', 'Vari-Speed', -2, 2, 0), p('splice', 'Splice', 0, 16, 3, 'st')],
  },
  {
    kind: 'eight-grains',
    name: 'Eight Grains',
    category: 'Samplers',
    blurb: '8-channel stereo morphing granular sampler with scene crossfading.',
    color: '#10b981',
    ins: [io('in', 'In', 'audio'), io('morph', 'Morph', 'cv'), io('trigger', 'Trigger', 'gate')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('grains', 'Grains', 1, 8, 4, 'gr'), p('size', 'Size', 5, 300, 60, 'ms'), p('morph', 'Morph', 0, 1, 0.2), p('spread', 'Spread', 0, 1, 0.4)],
  },

  // ── Effects ───────────────────────────────────────────────────────────────
  {
    kind: 'color-repeats',
    name: 'Color Repeats',
    category: 'Effects',
    blurb: 'Stereo multi-zone audio repeater — ms to phrase length — with Halo, Color, Skew, Rate Out.',
    color: '#f472b6',
    ins: [io('in', 'In', 'audio'), io('color', 'Color CV', 'cv'), io('rate', 'Rate CV', 'cv')],
    outs: [io('out', 'Out', 'audio'), io('rateOut', 'Rate Out', 'cv')],
    params: [p('time', 'Time', 20, 2000, 320, 'ms'), p('color', 'Color', 0, 1, 0.4), p('skew', 'Skew', -1, 1, 0), p('feedback', 'Halo', 0, 0.92, 0.35), p('mix', 'Mix', 0, 1, 0.35)],
  },
  {
    kind: 'tiny-multi',
    name: 'Tiny Multi',
    category: 'Effects',
    blurb: 'Compact high-quality multi-effects in a small footprint.',
    color: '#ec4899',
    ins: [io('in', 'In', 'audio')],
    outs: [io('out', 'Out', 'audio')],
    params: [{ id: 'mode', label: 'Mode', min: 0, max: 3, default: 0, options: ['Chorus', 'Drive', 'Filter', 'Trem'] }, p('amount', 'Amount', 0, 1, 0.4), p('tone', 'Tone', 200, 12000, 4000, 'Hz'), p('mix', 'Mix', 0, 1, 0.5)],
  },
  {
    kind: 'circuit-bend',
    name: 'Circuit Bend',
    category: 'Effects',
    blurb: 'Digital glitch and corruption processor.',
    color: '#db2777',
    ins: [io('in', 'In', 'audio'), io('bend', 'Bend CV', 'cv')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('bend', 'Bend', 0, 1, 0.35), p('crush', 'Crush', 1, 16, 5, 'bit'), p('stutter', 'Stutter', 0, 1, 0.2), p('mix', 'Mix', 0, 1, 0.6)],
  },
  {
    kind: 'stereo-chain',
    name: 'Stereo Chain',
    category: 'Effects',
    blurb: 'Stereo multi-effect chain — delay, reverb, filter, distortion — re-orderable.',
    color: '#d946ef',
    ins: [io('in', 'In', 'audio')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('delayTime', 'Delay', 10, 900, 220, 'ms'), p('reverb', 'Reverb', 0, 1, 0.3), p('filter', 'Filter', 200, 12000, 5200, 'Hz'), p('drive', 'Drive', 0, 1, 0.15), p('mix', 'Mix', 0, 1, 0.5)],
  },

  // ── Multifunction & Mixers ────────────────────────────────────────────────
  // ── Utilities ─────────────────────────────────────────────────────────────
  {
    kind: 'split-join',
    name: 'Split Junction',
    category: 'Utilities',
    blurb: 'Buffered 1→4 multiple that doubles as a 2→1 join: every output carries the summed inputs.',
    color: '#94a3b8',
    ins: [io('in1', 'In A', 'audio'), io('in2', 'In B', 'audio')],
    outs: [io('out1', 'Out 1', 'audio'), io('out2', 'Out 2', 'audio'), io('out3', 'Out 3', 'audio'), io('out4', 'Out 4', 'audio')],
    params: [p('level1', 'In A', 0, 1, 1), p('level2', 'In B', 0, 1, 1), p('master', 'Master', 0, 1, 1)],
  },
  {
    kind: 'stereo-gain',
    name: 'Stereo Gain',
    category: 'Utilities',
    blurb: 'Stereo output stage: gain in dB, balance and mid/side width, plus a mono fold-down.',
    color: '#38bdf8',
    ins: [io('inL', 'In L', 'audio'), io('inR', 'In R', 'audio')],
    outs: [io('outL', 'Out L', 'audio'), io('outR', 'Out R', 'audio'), io('mono', 'Mono', 'audio')],
    params: [p('gain', 'Gain', -24, 12, 0, 'dB'), p('balance', 'Balance', -1, 1, 0), p('width', 'Width', 0, 2, 1)],
  },
  {
    kind: 'attenuvert',
    name: 'Attenuvert',
    category: 'Utilities',
    blurb: 'Attenuverter and offset for CV: scale from −1 to +1, then add a constant bias.',
    color: '#cbd5e1',
    ins: [io('in', 'In', 'cv')],
    outs: [io('out', 'Out', 'cv')],
    params: [p('amount', 'Amount', -1, 1, 1), p('offset', 'Offset', -1, 1, 0)],
  },
  {
    kind: 'sample-hold',
    name: 'Sample Hold',
    category: 'Utilities',
    blurb: 'Samples its CV input on every trigger and holds it, with optional slew and chance.',
    color: '#a3b8cc',
    ins: [io('trig', 'Trig', 'gate'), io('in', 'CV In', 'cv')],
    outs: [io('out', 'CV Out', 'cv')],
    params: [p('slew', 'Slew', 0, 0.5, 0.02, 's'), p('chance', 'Chance', 0, 1, 1)],
  },
  {
    kind: 'note-repeater',
    name: 'Note Repeater',
    category: 'Utilities',
    blurb: 'Echoes each note as a burst of retriggers, with per-repeat pitch interval and probability.',
    color: '#c084fc',
    ins: [io('gate', 'Trig', 'gate'), io('cv', 'Pitch', 'cv')],
    outs: [io('gate', 'Gate', 'gate'), io('cv', 'Pitch', 'cv')],
    params: [
      { id: 'repeats', label: 'Repeats', min: 1, max: 8, default: 3, step: 1 },
      p('spacing', 'Spacing', 0.03, 0.6, 0.125, 's'),
      { id: 'pitch', label: 'Pitch', min: -12, max: 12, default: 0, step: 1, unit: 'st' },
      p('chance', 'Chance', 0, 1, 0.85),
    ],
  },
  {
    kind: 'note-gate',
    name: 'Note Gate',
    category: 'Utilities',
    blurb: 'Only lets a note through when its pitch sits inside, above or below the thresholds.',
    color: '#a78bfa',
    ins: [io('gate', 'Trig', 'gate'), io('cv', 'Pitch', 'cv')],
    outs: [io('gate', 'Gate', 'gate'), io('cv', 'Pitch', 'cv')],
    params: [
      { id: 'mode', label: 'Mode', min: 0, max: 2, default: 0, options: ['Inside', 'Above', 'Below'] },
      p('low', 'Low', -2, 2, -0.5, 'V'),
      p('high', 'High', -2, 2, 0.5, 'V'),
      p('chance', 'Chance', 0, 1, 1),
    ],
  },
  {
    kind: 'note-arp',
    name: 'Note Arp',
    category: 'Utilities',
    blurb: 'Arpeggiates the incoming pitch CV through a chord shape on every clock, with octave range.',
    color: '#818cf8',
    ins: [io('clock', 'Clock', 'gate'), io('reset', 'Reset', 'gate'), io('cv', 'Root', 'cv')],
    outs: [io('gate', 'Gate', 'gate'), io('cv', 'Pitch', 'cv')],
    params: [
      { id: 'pattern', label: 'Pattern', min: 0, max: 3, default: 0, options: ['Up', 'Down', 'Up-Down', 'Random'] },
      { id: 'octaves', label: 'Octaves', min: 1, max: 3, default: 1, step: 1 },
      p('chance', 'Chance', 0, 1, 1),
    ],
  },

  {
    kind: 'swiss-knife',
    name: 'Swiss Knife',
    category: 'Multifunction',
    blurb: 'Algorithm-based multifunction module — oscillators, effects, utilities, samplers, quantizers.',
    color: '#e879f9',
    ins: [io('in1', 'In 1', 'audio'), io('in2', 'In 2', 'audio')],
    outs: [io('out', 'Out', 'audio')],
    params: [{ id: 'algorithm', label: 'Algorithm', min: 0, max: 5, default: 0, options: ['Osc', 'Filter', 'Delay', 'Quantize', 'S&H', 'Drive'] }, p('a', 'A', 0, 1, 0.4), p('b', 'B', 0, 1, 0.5), p('mix', 'Mix', 0, 1, 0.6)],
  },
  {
    kind: 'clean-sum',
    name: 'Clean Sum',
    category: 'Mixers',
    blurb: 'Straight 4-channel utility mixer: per-channel levels and a clean master gain.',
    color: '#fde047',
    ins: [io('in1', 'Ch 1', 'audio'), io('in2', 'Ch 2', 'audio'), io('in3', 'Ch 3', 'audio'), io('in4', 'Ch 4', 'audio')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('level1', 'Ch 1', 0, 1, 0.75), p('level2', 'Ch 2', 0, 1, 0.75), p('level3', 'Ch 3', 0, 1, 0.75), p('level4', 'Ch 4', 0, 1, 0.75), p('master', 'Master', 0, 1, 0.9)],
  },
  {
    kind: 'character-mix',
    name: 'Character Mix',
    category: 'Mixers',
    blurb: 'Stereo mixer with distinctive sound and strong ergonomics.',
    color: '#facc15',
    ins: [io('in1', 'Ch 1', 'audio'), io('in2', 'Ch 2', 'audio'), io('in3', 'Ch 3', 'audio'), io('in4', 'Ch 4', 'audio')],
    outs: [io('out', 'Out', 'audio')],
    params: [p('level1', 'Ch 1', 0, 1, 0.8), p('level2', 'Ch 2', 0, 1, 0.8), p('level3', 'Ch 3', 0, 1, 0.8), p('level4', 'Ch 4', 0, 1, 0.8), p('tone', 'Tone', 500, 16000, 9000, 'Hz'), p('drive', 'Drive', 0, 1, 0.15)],
  },
];

export const MASTER_MODULE: ModuleDef = {
  kind: 'master',
  name: 'Rack Out',
  category: 'Mixers',
  blurb: 'The rack’s speakers. Patch anything here to hear it.',
  color: '#f8fafc',
  hidden: true,
  ins: [io('in1', 'In L', 'audio'), io('in2', 'In R', 'audio')],
  outs: [],
  params: [p('level', 'Level', 0, 1, 0.85)],
};

export const MODULE_MAP: Record<string, ModuleDef> = Object.fromEntries([...MODULES, MASTER_MODULE].map((m) => [m.kind, m]));

/** Per-module geometry, so each family reads at a glance. */
export const MODULE_UI: Record<string, PanelUI> = {
  'classic-four': { w: 236, shape: 'pill', scope: 'large' },
  'macro-voice': { w: 232, shape: 'pill', scope: 'large' },
  'sixteen-choir': { w: 244, shape: 'pill', scope: 'large' },
  'stereo-riot': { w: 276, shape: 'notch', scope: 'large' },
  'mono-riot': { w: 214, shape: 'notch', scope: 'large' },
  'twin-belgrade': { w: 286, shape: 'notch', scope: 'large' },
  'eight-phase': { w: 272, shape: 'notch', scope: 'large' },
  'spectral-bank': { w: 296, shape: 'notch', scope: 'large' },
  'deep-kick': { w: 188, shape: 'round', scope: 'large' },
  'skin-liquid-metal': { w: 214, shape: 'round', scope: 'large' },
  'dual-function': { w: 262, shape: 'rect', scope: 'small' },
  'clean-slew': { w: 176, shape: 'rect', scope: 'small' },
  'twin-drive': { w: 208, shape: 'rect', scope: 'small' },
  'moon-divisions': { w: 210, shape: 'tab', scope: 'clock' },
  'clock-hub': { w: 234, shape: 'tab', scope: 'clock' },
  'stage-performer': { w: 258, shape: 'tab', scope: 'clock' },
  marbles: { w: 384, shape: 'console', scope: 'small' },
  'looping-random': { w: 204, shape: 'tab', scope: 'clock' },
  'track-route': { w: 196, shape: 'tab', scope: 'small' },
  'tape-genes': { w: 248, shape: 'chamfer', scope: 'large' },
  'eight-grains': { w: 252, shape: 'chamfer', scope: 'large' },
  'color-repeats': { w: 252, shape: 'beam', scope: 'small' },
  'tiny-multi': { w: 184, shape: 'beam', scope: 'small' },
  'circuit-bend': { w: 200, shape: 'beam', scope: 'small' },
  'stereo-chain': { w: 254, shape: 'beam', scope: 'small' },
  'split-join': { w: 176, shape: 'rect', scope: 'small' },
  'stereo-gain': { w: 200, shape: 'beam', scope: 'small' },
  attenuvert: { w: 168, shape: 'rect', scope: 'small' },
  'sample-hold': { w: 176, shape: 'rect', scope: 'small' },
  'note-repeater': { w: 216, shape: 'tab', scope: 'small' },
  'note-gate': { w: 214, shape: 'tab', scope: 'small' },
  'note-arp': { w: 232, shape: 'tab', scope: 'small' },
  'swiss-knife': { w: 226, shape: 'beam', scope: 'small' },
  'clean-sum': { w: 238, shape: 'console', scope: 'small' },
  'character-mix': { w: 246, shape: 'console', scope: 'small' },
  master: { w: 184, shape: 'console', scope: 'small' },
};

export function panelUI(kind: string): PanelUI {
  return MODULE_UI[kind] ?? { w: 220, shape: 'rect', scope: 'small' };
}

export function moduleDef(kind: string): ModuleDef {
  const def = MODULE_MAP[kind];
  if (!def) throw new Error(`Unknown module kind: ${kind}`);
  return def;
}

export function defaultParams(kind: string): Record<string, number> {
  return Object.fromEntries(moduleDef(kind).params.map((param) => [param.id, param.default]));
}

export function findPort(kind: string, portId: string, dir: 'in' | 'out'): Port | undefined {
  const def = moduleDef(kind);
  return (dir === 'in' ? def.ins : def.outs).find((port) => port.id === portId);
}
