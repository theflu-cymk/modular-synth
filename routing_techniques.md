# Advanced Modulation Routing Techniques

Reference file for the suggestion toast feature.  
When a user places a module, suggest one of the combinations below.  
Toast lasts 1 minute or until dismissed. Click = auto-create module(s), wire connections, place in nearest free space.

## 1. Audio-Rate Modulation (AM / FM / RM)
- Classic Four placed → “FM into Macro Voice?” → create Macro Voice, wire Classic Four sine → Macro Voice FM.
- Macro Voice placed → “Audio-rate PWM from Classic Four?” → create Classic Four, wire square → Macro Voice timbre/PWM.
- Sixteen Choir placed → “Cross-modulate voices with another Choir?” → create second Sixteen Choir, wire mix out → cross-mod input.

## 2. Cross-Modulation & Feedback Loops
- Dual Function placed → “Cross-modulate Rise/Fall between channels?” → auto-wire CH1 out → CH2 Rise CV and CH2 out → CH1 Fall CV.
- Mono Riot or Eight Phase placed → “Self-resonant feedback loop?” → create Twin Drive in feedback path, wire filter out → VCA → filter resonance/freq CV.
- Color Repeats placed → “Feedback Color from its own Rate Out?” → wire Rate Out → Color CV.

## 3. Nested / Hierarchical Modulation
- Dual Function (or LFO) placed → “Slow LFO controlling a faster one?” → create second Dual Function, wire first → rate/depth of second.
- Clock Hub placed → “Euclidean pattern modulating Stage Performer probability?” → create Stage Performer, wire Clock Hub output → probability CV.
- Envelope placed → “Fade-in vibrato?” → create Dual Function as LFO, wire envelope → LFO depth.

## 4. Logic & Mathematical Combination
- Dual Function placed → “Build a complex shape with SUM/OR?” → create second Dual Function, wire both into SUM or OR.
- Two modulators near each other → “Min/Max or S&H them?” → create utility node and route both into it.
- Looping Random placed → “Gate it with a comparator?” → create Clean Slew or comparator, wire random CV through it.

## 5. Clocked & Euclidean Modulation
- Moon Divisions or Clock Hub placed → “Sync a Dual Function LFO to a division?” → create Dual Function in cycle mode, wire division → trigger/reset.
- Stage Performer placed → “Drive it from Clock Hub Euclidean?” → create Clock Hub, wire Euclidean output → Stage Performer clock.
- Clock Hub placed → “Cross-modulate two of its own outputs?” → configure one output to multiply or mask another.

## 6. Morphing & Interpolation Routing
- Tape Genes or Eight Grains placed → “Morph between two modulation paths?” → create two Dual Functions + crossfade, wire Morph CV between them.
- Macro Voice placed → “Morph its model with an envelope?” → create Dual Function, wire → Macro Voice Model CV.
- Any filter placed → “Morph cutoff between two envelopes?” → create two Dual Functions + crossfade → filter frequency.

## 7. Probability, Conditional & Generative Routing
- Looping Random placed → “Probability-gate it with Clock Hub?” → create Clock Hub, wire probability output → Looping Random clock/enable.
- Stage Performer placed → “Add generative probability from Looping Random?” → create Looping Random → Stage Performer probability.
- Clock Hub placed → “Make one output a random walk?” → configure output as smooth random with low change probability.

## 8. Spectral & Multi-Band Modulation
- Spectral Bank or Eight Phase placed → “Use band outputs as separate modulators?” → create envelope followers or Dual Functions per band → pitch/cutoff/resonance.
- Spectral Bank placed → “Envelope-follow each bank?” → create followers per band routed to chosen parameters.
- Oscillator near Spectral Bank → “Modulate only the high bands?” → wire oscillator → high-band inputs only.

## 9. Sidechain & Dynamic Routing
- Deep Kick (or any drum) placed → “Sidechain a filter or VCA?” → create Twin Drive or filter + envelope follower, wire drum → follower → CV.
- Color Repeats or Stereo Chain placed → “Duck the repeats with a kick?” → create/use Deep Kick + follower → feedback or mix CV.
- Sustained voice placed → “Inverse sidechain?” → create envelope follower, wire inverted → modulation depth.

## 10. Meta-Modulation & Self-Patching
- Oscillator or filter placed → “Self-modulate (FM/PWM/resonance)?” → create Twin Drive in feedback path, wire own output → CV input.
- Group created → “Add internal feedback output?” → expose group-level feedback port pre-wired to an internal parameter.
- Dual Function placed → “Self-cycle with its own EOR/EOC?” → wire EOR/EOC → own trigger or cycle input.
