Create a node-based modular software synthesizer on an infinite canvas, inspired by chaiNNer’s typed node connections and real-world modular synth racks.

The interface uses an infinite canvas where users place and connect virtual modules. Modules have strictly typed ports (Audio, Control/CV, Gate/Trigger, MIDI). Connections are type-safe. Users freely wire modules to build patches in real time.

Interaction and organization features:
- Group modules by shift-click or drag-select. Groups have their own outputs (starting with a summed Audio Out, expandable to other signal types) while still allowing external connections. Wires are colored by destination type, show destination on hover, are clickable to jump to the target module, and can be deleted by dragging them to empty space.
- Every module and group supports custom names and custom colors.
- Only the top and bottom bars of a module are used for dragging; the interior is exclusively for parameter editing.
- UI and components are built with Kokonut UI and Framer Motion.

Suggestion feature:
When a user places a new module on the canvas, show a toast message (visible for 1 minute or until dismissed) suggesting a complementary module and routing based on advanced modulation techniques. Clicking the toast auto-creates the suggested module, wires the connections, and places it in the nearest available space. See routing_techniques.md for the full set of techniques and specific combinations.

Module library (grouped by function, with clever names):

Filters
- Stereo Riot: Stereo aggressive low-pass with independent cutoff offset (Stereo Space) for width and movement.
- Mono Riot: Mono MS-20-style OTA low-pass with wild, screaming resonance.
- Twin Belgrade: Dual multimode filter with complex routing and strong character.
- Eight Phase: Multimode filter that can also act as an 8-phase oscillator.
- Spectral Bank: Dual-bank spectral filter with deep per-band modulation.

Oscillators
- Classic Four: AS3340/CEM3340 with simultaneous square, triangle, ramp, and sine, plus sync and linear FM.
- Macro Voice: Multi-model oscillator (VA, FM, wavetable, physical, noise, percussion) with internal LPG and AUX by-product.
- Sixteen Choir: Polyphonic oscillator (up to 16 voices) with scales, phase distortion, wavefolding, and cross-modulation.

Drums & Percussion
- Deep Kick: Classic 808-style bass drum with pitch, tone, and decay.
- Skin Liquid Metal: Six-oscillator digital percussion synth with Skin/Liquid/Metal modes and infinifolder.

Modulation & Function Generators
- Dual Function: Twin function generators that can be envelopes, LFOs, oscillators, or slews, with SUM/INV/OR logic.
- Clean Slew: Precision slew limiter and function generator.
- Twin Drive: Dual VCA with flexible response curves and character.

Clocks, Sequencing & Utilities
- Moon Divisions: Binary clock divider (/2 to /64) with illuminated moon-phase outputs.
- Clock Hub: Master BPM clock with 8 fully editable outputs (Euclidean, waveforms, probability, cross-modulation).
- Stage Performer: Performance multitrack sequencer with deep stage controls and live mutation.
- Looping Random: Random/looping CV and gate generator for generative patterns.
- Track Route: Sends any signal to a chosen sequencer track or keyboard zone.

Samplers & Granular
- Tape Genes: Stereo tape/microsound sampler with splices, Gene Size, Morph, Vari-Speed, and independent record/playback.
- Eight Grains: 8-channel stereo morphing granular sampler with scene crossfading.

Effects
- Color Repeats: Stereo multi-zone audio repeater (ms to phrase length) with Halo, Color, Skew, and Rate Out.
- Tiny Multi: Compact high-quality multi-effects in a small footprint.
- Circuit Bend: Digital glitch and corruption processor.
- Stereo Chain: Stereo multi-effect chain (delay, reverb, filter, distortion) with re-orderable routing.

Multifunction
- Swiss Knife: Algorithm-based multifunction module (oscillators, effects, utilities, samplers, quantizers, etc.).

Mixers
- Character Mix: Stereo mixer with distinctive sound and strong ergonomics.

Each module retains authentic control sets, signal types, and defining sonic character of its hardware counterpart.
