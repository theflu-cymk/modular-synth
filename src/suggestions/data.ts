/**
 * Structured form of routing_techniques.md.
 * Every wire is validated with canConnect() before it is patched, so a rule can
 * never create an illegal (audio→cv, gate→audio, …) connection.
 */
export type WireEnd = { node: 'placed' | number; port: string };

export interface SuggestionRule {
  id: string;
  technique: string;
  trigger: string[];
  title: string;
  detail: string;
  add: string[];
  wires: { from: WireEnd; to: WireEnd }[];
  /** Always explain what the patch does in one line. */
  outcome: string;
}

export const TECHNIQUES = [
  'Audio-Rate Modulation',
  'Cross-Modulation & Feedback',
  'Nested / Hierarchical Modulation',
  'Logic & Mathematical Combination',
  'Clocked & Euclidean Modulation',
  'Morphing & Interpolation',
  'Probability & Generative',
  'Spectral & Multi-Band',
  'Sidechain & Dynamic',
  'Meta-Modulation & Self-Patching',
] as const;

const FILTERS = ['mono-riot', 'stereo-riot', 'twin-belgrade', 'eight-phase', 'spectral-bank'];
const SAMPLERS = ['tape-genes', 'eight-grains'];

export const SUGGESTIONS: SuggestionRule[] = [
  // 1. Audio-rate modulation
  {
    id: 'fm-macro',
    technique: 'Audio-Rate Modulation',
    trigger: ['classic-four'],
    title: 'FM into Macro Voice?',
    detail: 'Classic Four’s sine at audio rate is the cleanest FM modulator in the rack.',
    add: ['macro-voice'],
    wires: [{ from: { node: 'placed', port: 'sine' }, to: { node: 0, port: 'fm' } }],
    outcome: 'Adds a Macro Voice and patches sine → FM for metallic, sideband-rich tones.',
  },
  {
    id: 'pwm-macro',
    technique: 'Audio-Rate Modulation',
    trigger: ['macro-voice'],
    title: 'Audio-rate PWM from Classic Four?',
    detail: 'A square wave into the FM bus gives stepped, pulse-width-like movement.',
    add: ['classic-four'],
    wires: [{ from: { node: 0, port: 'square' }, to: { node: 'placed', port: 'fm' } }],
    outcome: 'Adds a Classic Four and feeds its square into Macro Voice FM.',
  },
  {
    id: 'choir-cross',
    technique: 'Audio-Rate Modulation',
    trigger: ['sixteen-choir'],
    title: 'Cross-modulate voices with another Choir?',
    detail: 'Two Choirs patched into each other’s cross-mod input drift and tear beautifully.',
    add: ['sixteen-choir'],
    wires: [{ from: { node: 'placed', port: 'out' }, to: { node: 0, port: 'cross' } }],
    outcome: 'Second Choir, cross-modulated from the first for chorused intermodulation.',
  },

  // 2. Cross-modulation & feedback
  {
    id: 'df-cross',
    technique: 'Cross-Modulation & Feedback',
    trigger: ['dual-function'],
    title: 'Cross-modulate the two channels?',
    detail: 'CH1 rate into CH2 and back again produces chaotic, alive modulation.',
    add: [],
    wires: [
      { from: { node: 'placed', port: 'ch1' }, to: { node: 'placed', port: 'rate2' } },
      { from: { node: 'placed', port: 'ch2' }, to: { node: 'placed', port: 'rate1' } },
    ],
    outcome: 'Self-patches both function channels into each other’s rate inputs.',
  },
  {
    id: 'riot-feedback',
    technique: 'Cross-Modulation & Feedback',
    trigger: ['mono-riot', 'eight-phase', 'twin-belgrade'],
    title: 'Self-resonant feedback loop?',
    detail: 'Twin Drive in the return path lets you dial the loop to the edge of screaming.',
    add: ['twin-drive'],
    wires: [
      { from: { node: 'placed', port: 'out' }, to: { node: 0, port: 'in1' } },
      { from: { node: 0, port: 'out1' }, to: { node: 'placed', port: 'in' } },
    ],
    outcome: 'Creates a filter → VCA → filter loop; Drive 1 sets howl depth.',
  },
  {
    id: 'repeats-color',
    technique: 'Cross-Modulation & Feedback',
    trigger: ['color-repeats'],
    title: 'Feedback its own Rate Out into Color?',
    detail: 'Slow LFO sweeps darken and brighten every repeat tail.',
    add: [],
    wires: [{ from: { node: 'placed', port: 'rateOut' }, to: { node: 'placed', port: 'color' } }],
    outcome: 'Rate Out modulates Color, giving chorused tape-like repeats.',
  },

  // 3. Nested / hierarchical
  {
    id: 'nested-lfo',
    technique: 'Nested / Hierarchical Modulation',
    trigger: ['dual-function'],
    title: 'Slow LFO controlling a faster one?',
    detail: 'One function drives the other’s rate — the classic nested modulation move.',
    add: ['dual-function'],
    wires: [
      { from: { node: 'placed', port: 'ch1' }, to: { node: 0, port: 'rate1' } },
      { from: { node: 0, port: 'ch1' }, to: { node: 'placed', port: 'rate2' } },
    ],
    outcome: 'Two functions rate-modulate each other for evolving, non-repeating shapes.',
  },
  {
    id: 'euclid-stage',
    technique: 'Clocked & Euclidean Modulation',
    trigger: ['clock-hub'],
    title: 'Drive Stage Performer from Clock Hub?',
    detail: 'Clock Hub out 1 is the master pulse; Stage Performer locks to it.',
    add: ['stage-performer'],
    wires: [{ from: { node: 'placed', port: 'out1' }, to: { node: 0, port: 'clock' } }],
    outcome: 'Adds a Stage Performer clocked from the hub’s first output.',
  },

  // 4. Logic
  {
    id: 'logic-sum',
    technique: 'Logic & Mathematical Combination',
    trigger: ['dual-function'],
    title: 'Build a complex shape with SUM?',
    detail: 'Two functions at different rates summed make a compound envelope/LFO.',
    add: ['dual-function'],
    wires: [
      { from: { node: 'placed', port: 'ch1' }, to: { node: 0, port: 'rate1' } },
      { from: { node: 0, port: 'ch2' }, to: { node: 'placed', port: 'rate2' } },
    ],
    outcome: 'Pairs two function generators; use either SUM output for the compound shape.',
  },
  {
    id: 'random-slew',
    technique: 'Logic & Mathematical Combination',
    trigger: ['looping-random'],
    title: 'Slew the random into shapes?',
    detail: 'Clean Slew turns stepped random into glides, or sharpens it into hits.',
    add: ['clean-slew'],
    wires: [{ from: { node: 'placed', port: 'cv' }, to: { node: 0, port: 'in' } }],
    outcome: 'Random CV → Clean Slew, then on to whichever parameter needs movement.',
  },

  // 5. Clocked
  {
    id: 'moon-lfo',
    technique: 'Clocked & Euclidean Modulation',
    trigger: ['moon-divisions'],
    title: 'Sync a Dual Function to a division?',
    detail: 'Reset the function from /4 so the LFO breathes with the bar.',
    add: ['dual-function'],
    wires: [{ from: { node: 'placed', port: 'd4' }, to: { node: 0, port: 'trig1' } }],
    outcome: 'Adds a Dual Function retriggered every four clocks.',
  },
  {
    id: 'hub-random',
    technique: 'Probability & Generative',
    trigger: ['looping-random'],
    title: 'Clock the random walk from Clock Hub?',
    detail: 'The hub’s probability control is what makes generative patches feel intentional.',
    add: ['clock-hub'],
    wires: [{ from: { node: 0, port: 'out2' }, to: { node: 'placed', port: 'clock' } }],
    outcome: 'Adds a Clock Hub driving Looping Random at eighth notes.',
  },
  {
    id: 'random-stage',
    technique: 'Probability & Generative',
    trigger: ['stage-performer'],
    title: 'Add generative probability from Looping Random?',
    detail: 'Random CV into Prob makes the sequence thin out and refill on its own.',
    add: ['looping-random'],
    wires: [
      { from: { node: 0, port: 'cv' }, to: { node: 'placed', port: 'prob' } },
      { from: { node: 0, port: 'gate' }, to: { node: 'placed', port: 'clock' } },
    ],
    outcome: 'Looping Random clocks the sequencer and modulates its probability.',
  },

  // 6. Morphing
  {
    id: 'filter-env-sweep',
    technique: 'Morphing & Interpolation',
    trigger: FILTERS,
    title: 'Sweep the cutoff from a function?',
    detail: 'A slow triangle through the cutoff CV is instant movement without a keyboard.',
    add: ['dual-function'],
    wires: [{ from: { node: 0, port: 'ch1' }, to: { node: 'placed', port: 'freq' } }],
    outcome: 'Adds a Dual Function LFO patched into the filter’s cutoff CV.',
  },
  {
    id: 'macro-model',
    technique: 'Morphing & Interpolation',
    trigger: ['macro-voice'],
    title: 'Morph its model with an envelope?',
    detail: 'Model CV walks the voice across VA, FM and wavetable territory.',
    add: ['dual-function'],
    wires: [{ from: { node: 0, port: 'ch1' }, to: { node: 'placed', port: 'model' } }],
    outcome: 'Adds a Dual Function patched to Macro Voice’s Model CV.',
  },
  {
    id: 'tape-morph',
    technique: 'Morphing & Interpolation',
    trigger: SAMPLERS,
    title: 'Morph the sampler with an LFO?',
    detail: 'Morph CV between grain sizes is the core of the microsound palette.',
    add: ['dual-function'],
    wires: [{ from: { node: 0, port: 'ch1' }, to: { node: 'placed', port: 'morph' } }],
    outcome: 'Adds a Dual Function LFO to the sampler’s Morph input.',
  },

  // 7. Spectral
  {
    id: 'bank-sweep',
    technique: 'Spectral & Multi-Band',
    trigger: ['spectral-bank', 'eight-phase'],
    title: 'Move the bands with one modulator?',
    detail: 'One CV into the bank input moves every band in parallel.',
    add: ['dual-function'],
    wires: [{ from: { node: 0, port: 'ch1' }, to: { node: 'placed', port: 'freq' } }],
    outcome: 'Adds a Dual Function to sweep the spectral bank.',
  },

  // 9. Sidechain
  {
    id: 'kick-drive',
    technique: 'Sidechain & Dynamic',
    trigger: ['deep-kick', 'skin-liquid-metal'],
    title: 'Bus the drum through Twin Drive?',
    detail: 'Twin Drive’s CV inputs are where a sidechain follower would land next.',
    add: ['twin-drive'],
    wires: [{ from: { node: 'placed', port: 'out' }, to: { node: 0, port: 'in1' } }],
    outcome: 'Adds a Twin Drive and patches the drum into VCA 1.',
  },
  {
    id: 'chain-duck',
    technique: 'Sidechain & Dynamic',
    trigger: ['stereo-chain', 'color-repeats'],
    title: 'Insert a filter in front of the repeats?',
    detail: 'Twin Belgrade lets you keep the repeats bright but the source dark.',
    add: ['twin-belgrade'],
    wires: [{ from: { node: 0, port: 'lp' }, to: { node: 'placed', port: 'in' } }],
    outcome: 'Adds Twin Belgrade feeding the effect’s input from its low-pass.',
  },

  // 10. Meta
  {
    id: 'osc-self',
    technique: 'Meta-Modulation & Self-Patching',
    trigger: ['macro-voice'],
    title: 'Self-patch through Twin Drive?',
    detail: 'Route the voice’s own output back into itself — mind Drive 1.',
    add: ['twin-drive'],
    wires: [
      { from: { node: 'placed', port: 'out' }, to: { node: 0, port: 'in1' } },
      { from: { node: 0, port: 'out1' }, to: { node: 'placed', port: 'fm' } },
    ],
    outcome: 'Oscillator → VCA → its own FM input, for unstable audio-rate feedback.',
  },
  {
    id: 'classic-self',
    technique: 'Meta-Modulation & Self-Patching',
    trigger: ['classic-four'],
    title: 'Self-patch through Twin Drive?',
    detail: 'Route the ramp back into the linear FM input — mind Drive 1.',
    add: ['twin-drive'],
    wires: [
      { from: { node: 'placed', port: 'ramp' }, to: { node: 0, port: 'in1' } },
      { from: { node: 0, port: 'out1' }, to: { node: 'placed', port: 'fm' } },
    ],
    outcome: 'Ramp → VCA → the oscillator’s own linear FM for screaming feedback.',
  },
  {
    id: 'slew-self',
    technique: 'Meta-Modulation & Self-Patching',
    trigger: ['dual-function'],
    title: 'Self-cycle with its own output?',
    detail: 'Dual Function can patrol its own rate for endless drifting loops.',
    add: ['clean-slew'],
    wires: [{ from: { node: 'placed', port: 'sum' }, to: { node: 0, port: 'in' } }],
    outcome: 'Rounds the function’s SUM output before sending it anywhere else.',
  },
];

export function suggestionsFor(kind: string): SuggestionRule[] {
  return SUGGESTIONS.filter((rule) => rule.trigger.includes(kind));
}
