import { defaultParams, moduleDef, type ModuleDef } from '@/graph/modules';

type Param = Record<string, number>;

export interface ModuleInstance {
  id: string;
  def: ModuleDef;
  params: Param;
  ins: Record<string, GainNode>;
  outs: Record<string, GainNode>;
  gateIns: Record<string, () => void>;
  gateOuts: Record<string, Set<() => void>>;
  setParam: (id: string, value: number) => void;
  tick?: (step: number) => void;
  dispose: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function makeCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * Float32Array.BYTES_PER_ELEMENT));
  const k = 1 + clamp(amount, 0, 1) * 40;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}

function noiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function impulseResponse(ctx: AudioContext, seconds = 1.8, decay = 2.6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

function sawBuffer(ctx: AudioContext, seconds = 2, freq = 110): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const phase = (i * freq) / ctx.sampleRate;
    data[i] = (2 * (phase % 1) - 1) * 0.6;
  }
  return buffer;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  limiter: DynamicsCompressorNode | null = null;
  bpm = 126;
  running = false;
  private modules = new Map<string, ModuleInstance>();
  private scopes = new Map<string, AnalyserNode>();
  private groups = new Map<string, { bus: GainNode; children: Set<string> }>();
  /** Every module-to-module patch, used to keep a group's summed out free of dry duplicates. */
  private links: { fromId: string; fromPort: string; toId: string; toPort: string }[] = [];
  private timer: number | null = null;
  private step = 0;
  private noise: AudioBuffer | null = null;
  private saw: AudioBuffer | null = null;
  private listeners = new Set<() => void>();

  onChange(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  ensure(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const master = ctx.createGain();
    master.gain.value = 0.85;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    master.connect(limiter).connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.limiter = limiter;
    this.noise = noiseBuffer(ctx, 2);
    this.saw = sawBuffer(ctx, 2, 110);
    this.emit();
    return ctx;
  }

  get isReady() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setBpm(bpm: number) {
    this.bpm = clamp(bpm, 30, 260);
    if (this.running) this.restartClock();
  }

  start() {
    this.ensure();
    this.running = true;
    this.restartClock();
    this.emit();
  }

  stop() {
    this.running = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.step = 0;
    this.emit();
  }

  toggle() {
    if (this.running) this.stop();
    else this.start();
    return this.running;
  }

  private restartClock() {
    if (this.timer !== null) window.clearInterval(this.timer);
    const interval = 60_000 / this.bpm / 4;
    this.timer = window.setInterval(() => {
      const step = this.step++;
      this.modules.forEach((m) => m.tick?.(step));
    }, interval);
  }

  private build(id: string, kind: string, params: Param): ModuleInstance {
    const ctx = this.ensure();
    const def = moduleDef(kind);
    const ins: Record<string, GainNode> = {};
    const outs: Record<string, GainNode> = {};
    const gateIns: Record<string, () => void> = {};
    const gateOuts: Record<string, Set<() => void>> = {};

    for (const port of def.ins) ins[port.id] = ctx.createGain();
    for (const port of def.outs) {
      if (port.type === 'gate') gateOuts[port.id] = new Set();
      else outs[port.id] = ctx.createGain();
    }

    const owned: AudioNode[] = [];
    const own = <T extends AudioNode>(node: T): T => {
      owned.push(node);
      return node;
    };
    const emitGate = (portId: string) => gateOuts[portId]?.forEach((fn) => fn());
    const timers: number[] = [];

    /** Taps a CV signal so a gate-driven module can read its current value. */
    const tapCv = (node: AudioNode) => {
      const analyser = own(ctx.createAnalyser());
      analyser.fftSize = 32;
      const sink = own(ctx.createGain());
      sink.gain.value = 0;
      node.connect(analyser);
      analyser.connect(sink).connect(this.master!);
      const buffer = new Float32Array(new ArrayBuffer(analyser.fftSize * Float32Array.BYTES_PER_ELEMENT));
      return () => {
        analyser.getFloatTimeDomainData(buffer);
        return buffer[buffer.length - 1] ?? 0;
      };
    };

    let applyParam: (pid: string, value: number) => void = () => {};
    let tick: ((step: number) => void) | undefined;

    switch (kind) {
      case 'master': {
        const sum = own(ctx.createGain());
        sum.connect(this.master!);
        ins.in1.connect(sum);
        ins.in2.connect(sum);
        applyParam = (pid, v) => {
          if (pid === 'level') sum.gain.value = v;
        };
        applyParam('level', params.level ?? 0.85);
        break;
      }

      case 'classic-four': {
        const oscs: OscillatorNode[] = [];
        const shapes: OscillatorType[] = ['sine', 'triangle', 'sawtooth', 'square'];
        def.outs.forEach((port, i) => {
          const osc = own(ctx.createOscillator());
          osc.type = shapes[i] ?? 'sine';
          osc.frequency.value = 110;
          const level = own(ctx.createGain());
          level.gain.value = 0.2;
          osc.connect(level).connect(outs[port.id]);
          osc.start();
          oscs.push(osc);
        });
        const fm = own(ctx.createGain());
        fm.gain.value = 800;
        ins.fm.connect(fm);
        oscs.forEach((o) => fm.connect(o.frequency));
        const pitch = own(ctx.createGain());
        pitch.gain.value = 1200;
        ins.pitch.connect(pitch);
        oscs.forEach((o) => pitch.connect(o.detune));
        const pulseWave = (duty: number) => {
          const harmonics = 64;
          const real = new Float32Array(new ArrayBuffer((harmonics + 1) * Float32Array.BYTES_PER_ELEMENT));
          const imag = new Float32Array(new ArrayBuffer((harmonics + 1) * Float32Array.BYTES_PER_ELEMENT));
          for (let k = 1; k <= harmonics; k++) {
            imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * clamp(duty, 0.05, 0.95));
          }
          return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
        };
        const squareOsc = oscs[3];
        if (squareOsc) squareOsc.setPeriodicWave(pulseWave((params.pw ?? 50) / 100));
        applyParam = (pid) => {
          if (pid === 'tune' || pid === 'fine') {
            const cents = (params.tune ?? 0) * 100 + (params.fine ?? 0);
            oscs.forEach((o) => (o.detune.value = cents));
          }
          if (pid === 'pw' && squareOsc) squareOsc.setPeriodicWave(pulseWave((params.pw ?? 50) / 100));
        };
        break;
      }

      case 'macro-voice': {
        const osc = own(ctx.createOscillator());
        osc.type = 'sawtooth';
        osc.frequency.value = 110;
        const shaper = own(ctx.createWaveShaper());
        shaper.curve = makeCurve(0.25);
        const lpg = own(ctx.createGain());
        lpg.gain.value = 0;
        osc.connect(shaper).connect(lpg).connect(outs.out);
        osc.start();
        const auxFilter = own(ctx.createBiquadFilter());
        auxFilter.type = 'highpass';
        auxFilter.frequency.value = 3200;
        lpg.connect(auxFilter).connect(outs.aux);
        const noise = own(ctx.createBufferSource());
        noise.buffer = this.noise;
        noise.loop = true;
        const noiseGain = own(ctx.createGain());
        noiseGain.gain.value = 0;
        noise.connect(noiseGain);
        noiseGain.connect(outs.out);
        noiseGain.connect(auxFilter);
        noise.start();
        const fm = own(ctx.createGain());
        fm.gain.value = 1200;
        ins.fm.connect(fm).connect(osc.frequency);
        const pitch = own(ctx.createGain());
        pitch.gain.value = 1200;
        ins.pitch.connect(pitch).connect(osc.detune);
        let modelCv: GainNode | null = null;
        gateIns.gate = () => {
          const t = ctx.currentTime;
          const decay = clamp(params.decay ?? 0.4, 0.02, 3);
          lpg.gain.cancelScheduledValues(t);
          lpg.gain.setValueAtTime(Math.max(0.0001, lpg.gain.value), t);
          lpg.gain.linearRampToValueAtTime(0.8, t + 0.006);
          lpg.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        };
        applyParam = (pid, v) => {
          if (pid === 'model') {
            const types: OscillatorType[] = ['sawtooth', 'sine', 'square', 'triangle'];
            osc.type = types[Math.round(v)] ?? 'sawtooth';
            shaper.curve = makeCurve(v === 5 ? 0.95 : 0.25);
            noiseGain.gain.value = v === 4 ? 0.2 : 0;
            if (!modelCv) {
              modelCv = own(ctx.createGain());
              modelCv.gain.value = 0;
              ins.model.connect(modelCv);
            }
          }
          if (pid === 'timbre') shaper.curve = makeCurve(0.05 + v * 0.95);
          if (pid === 'lpg') lpg.gain.value = 0.15 + v * 0.85;
        };
        applyParam('model', params.model);
        applyParam('timbre', params.timbre);
        applyParam('lpg', params.lpg);
        break;
      }

      case 'sixteen-choir': {
        const oscs: OscillatorNode[] = [];
        const bus = own(ctx.createGain());
        bus.gain.value = 0.22;
        for (let i = 0; i < 6; i++) {
          const osc = own(ctx.createOscillator());
          osc.type = 'sawtooth';
          osc.frequency.value = 110;
          osc.detune.value = (i - 2.5) * 8;
          osc.connect(bus);
          osc.start();
          oscs.push(osc);
        }
        const fold = own(ctx.createWaveShaper());
        fold.curve = makeCurve(0.1);
        bus.connect(fold).connect(outs.out);
        const width = own(ctx.createGain());
        width.gain.value = 0.5;
        bus.connect(width).connect(outs.spread);
        const pitch = own(ctx.createGain());
        pitch.gain.value = 1200;
        ins.pitch.connect(pitch);
        oscs.forEach((o) => pitch.connect(o.detune));
        const cross = own(ctx.createGain());
        cross.gain.value = 600;
        ins.cross.connect(cross);
        oscs.forEach((o) => cross.connect(o.frequency));
        const applyDetune = () => {
          const spread = params.detune ?? 12;
          const semis = [0, 2, 3, 5, 7, 9, 11][Math.round(params.scale ?? 0)] ?? 0;
          oscs.forEach((o, i) => {
            o.detune.value = (i - (oscs.length - 1) / 2) * spread * 1.6 + semis * 100;
          });
        };
        applyParam = (pid, v) => {
          if (pid === 'detune' || pid === 'scale') applyDetune();
          if (pid === 'fold') fold.curve = makeCurve(v);
          if (pid === 'voices') bus.gain.value = clamp(0.22 * Math.sqrt(4 / Math.max(1, Math.round(v))), 0.06, 0.3);
        };
        applyParam('detune', params.detune);
        break;
      }

      case 'stereo-riot':
      case 'mono-riot': {
        const stereo = kind === 'stereo-riot';
        const drive = own(ctx.createWaveShaper());
        drive.curve = makeCurve(0.5);
        const mk = () => {
          const f = own(ctx.createBiquadFilter());
          f.type = 'lowpass';
          f.frequency.value = 900;
          f.Q.value = 6;
          return f;
        };
        const filterL = mk();
        const filterR = mk();
        ins.in.connect(drive);
        if (stereo) {
          const split = own(ctx.createChannelSplitter(2));
          const merge = own(ctx.createChannelMerger(2));
          drive.connect(split);
          split.connect(filterL, 0);
          split.connect(filterR, 1);
          filterL.connect(merge, 0, 0);
          filterR.connect(merge, 0, 1);
          merge.connect(outs.out);
        } else {
          drive.connect(filterL).connect(outs.out);
        }
        const freqCv = own(ctx.createGain());
        freqCv.gain.value = 2200;
        ins.freq.connect(freqCv);
        freqCv.connect(filterL.frequency);
        freqCv.connect(filterR.frequency);
        applyParam = (pid, v) => {
          const base = clamp(params.cutoff ?? 900, 20, 16000);
          const space = stereo ? (params.space ?? 0) * 0.7 : 0;
          if (pid === 'cutoff' || pid === 'space') {
            filterL.frequency.setTargetAtTime(clamp(base * (1 - space), 20, 18000), ctx.currentTime, 0.01);
            filterR.frequency.setTargetAtTime(clamp(base * (1 + space), 20, 18000), ctx.currentTime, 0.01);
          }
          if (pid === 'reso') {
            filterL.Q.value = 0.0001 + v * 22;
            filterR.Q.value = 0.0001 + v * 22;
          }
          if (pid === 'drive') drive.curve = makeCurve(v);
        };
        applyParam('cutoff', params.cutoff);
        applyParam('space', params.space);
        applyParam('reso', params.reso);
        applyParam('drive', params.drive);
        break;
      }

      case 'twin-belgrade':
      case 'eight-phase':
      case 'spectral-bank': {
        const isSpectral = kind === 'spectral-bank';
        const bands: BiquadFilterNode[] = [];
        const bus = own(ctx.createGain());
        bus.gain.value = 0.7;
        const specs: { type: BiquadFilterType; out?: string }[] = isSpectral
          ? [
              { type: 'lowpass', out: 'low' },
              { type: 'bandpass', out: 'mid' },
              { type: 'highpass', out: 'high' },
              { type: 'bandpass', out: 'air' },
            ]
          : [
              { type: 'lowpass', out: 'lp' },
              { type: 'bandpass', out: 'bp' },
              { type: 'highpass', out: 'hp' },
            ];
        specs.forEach((spec) => {
          const filter = own(ctx.createBiquadFilter());
          filter.type = spec.type;
          filter.Q.value = 2;
          ins.in.connect(filter);
          filter.connect(bus);
          if (spec.out && outs[spec.out]) filter.connect(outs[spec.out]);
          bands.push(filter);
        });
        bus.connect(outs.mix ?? outs.out ?? outs.phases ?? bus);
        const cv = own(ctx.createGain());
        cv.gain.value = 4000;
        ins.freq.connect(cv);
        bands.forEach((b) => cv.connect(b.frequency));
        applyParam = (pid, v) => {
          const center = clamp(params.center ?? params.cutoff ?? 1200, 20, 16000);
          const multiplier = isSpectral ? params.spread ?? 1.6 : 1 + (params.spread ?? 900) / 2400;
          bands.forEach((band, i) => {
            if (pid === 'reso') band.Q.value = 0.4 + v * 20;
            const ratio = Math.pow(multiplier, i - (bands.length - 1) / 2);
            if (['center', 'cutoff', 'spread'].includes(pid)) {
              band.frequency.setTargetAtTime(clamp(center * ratio, 20, 18000), ctx.currentTime, 0.01);
            }
          });
        };
        applyParam('cutoff', params.cutoff ?? params.center);
        applyParam('spread', params.spread);
        applyParam('reso', params.reso);
        if (kind === 'eight-phase' && outs.phases) {
          const osc = own(ctx.createOscillator());
          osc.type = 'sine';
          osc.frequency.value = params.cutoff ?? 1400;
          const level = own(ctx.createGain());
          level.gain.value = 0.25;
          osc.connect(level).connect(outs.phases);
          osc.start();
          const baseApply = applyParam;
          applyParam = (pid, v) => {
            baseApply(pid, v);
            osc.frequency.setTargetAtTime(
              clamp((params.cutoff ?? 1400) * (1 + (params.phase ?? 0) / 4), 20, 12000),
              ctx.currentTime,
              0.02,
            );
            if (pid === 'mode') level.gain.value = Math.round(v) === 0 ? 0 : 0.25;
          };
          applyParam('mode', params.mode);
        }
        break;
      }

      case 'deep-kick': {
        outs.out.gain.value = 0.9;
        const drive = own(ctx.createWaveShaper());
        drive.curve = makeCurve(params.drive ?? 0.2);
        drive.connect(outs.out);
        const trigger = () => {
          const t = ctx.currentTime;
          const pitch = clamp(params.pitch ?? 52, 20, 200);
          const decay = clamp(params.decay ?? 0.7, 0.05, 3);
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(pitch * 4.2, t);
          osc.frequency.exponentialRampToValueAtTime(pitch, t + 0.09);
          const env = ctx.createGain();
          env.gain.setValueAtTime(0, t);
          env.gain.linearRampToValueAtTime(1, t + 0.005);
          env.gain.exponentialRampToValueAtTime(0.0005, t + decay);
          osc.connect(env).connect(drive);
          osc.start(t);
          osc.stop(t + decay + 0.08);
          const click = ctx.createBufferSource();
          click.buffer = this.noise;
          const clickGain = ctx.createGain();
          clickGain.gain.setValueAtTime(0.3 * (params.tone ?? 0.35), t);
          clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 1400;
          click.connect(hp).connect(clickGain).connect(drive);
          click.start(t);
          click.stop(t + 0.05);
        };
        gateIns.trigger = trigger;
        applyParam = (pid, v) => {
          if (pid === 'drive') drive.curve = makeCurve(v);
        };
        break;
      }

      case 'skin-liquid-metal': {
        gateIns.trigger = () => {
          const t = ctx.currentTime;
          const mode = Math.round(params.mode ?? 0);
          const decay = clamp(params.decay ?? 0.22, 0.02, 2);
          const src = ctx.createBufferSource();
          src.buffer = this.noise;
          const filter = ctx.createBiquadFilter();
          filter.type = mode === 0 ? 'bandpass' : mode === 1 ? 'lowpass' : 'highpass';
          filter.frequency.value = clamp(params.tone ?? 2200, 60, 14000);
          filter.Q.value = mode === 2 ? 14 : 2 + (params.folder ?? 0) * 6;
          const env = ctx.createGain();
          env.gain.setValueAtTime(0, t);
          env.gain.linearRampToValueAtTime(0.85, t + 0.002);
          env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
          src.connect(filter).connect(env).connect(outs.out);
          src.start(t);
          src.stop(t + decay + 0.05);
          if (mode !== 2) {
            const sub = ctx.createOscillator();
            sub.type = 'sine';
            const base = 180 + (params.tone ?? 2200) / 40;
            sub.frequency.setValueAtTime(base, t);
            sub.frequency.exponentialRampToValueAtTime(base * 0.45, t + decay);
            const senv = ctx.createGain();
            senv.gain.setValueAtTime(0.35, t);
            senv.gain.exponentialRampToValueAtTime(0.0001, t + decay);
            sub.connect(senv).connect(outs.out);
            sub.start(t);
            sub.stop(t + decay + 0.05);
          }
        };
        break;
      }

      case 'dual-function': {
        const channels = (['ch1', 'ch2'] as const).map((chanId, idx) => {
          const osc = own(ctx.createOscillator());
          osc.type = 'sine';
          osc.frequency.value = idx === 0 ? 0.6 : 0.23;
          const depth = own(ctx.createGain());
          depth.gain.value = 0.8;
          osc.connect(depth).connect(outs[chanId]);
          osc.start();
          const rateCv = own(ctx.createGain());
          rateCv.gain.value = 25;
          ins[idx === 0 ? 'rate1' : 'rate2'].connect(rateCv).connect(osc.frequency);
          return { osc, depth };
        });
        const sumBus = own(ctx.createGain());
        sumBus.gain.value = 0.5;
        outs.ch1.connect(sumBus);
        outs.ch2.connect(sumBus);
        sumBus.connect(outs.sum);
        const inv = own(ctx.createGain());
        inv.gain.value = -1;
        outs.ch1.connect(inv).connect(outs.inv);
        const shapes: OscillatorType[] = ['sine', 'triangle', 'sawtooth', 'square'];
        const trig = (index: number) => () => {
          const { osc } = channels[index];
          const t = ctx.currentTime;
          osc.frequency.cancelScheduledValues(t);
          osc.frequency.setValueAtTime(6, t);
          osc.frequency.exponentialRampToValueAtTime(index === 0 ? 0.6 : 0.23, t + 0.25);
          emitGate('or');
        };
        gateIns.trig1 = trig(0);
        gateIns.trig2 = trig(1);
        applyParam = (pid, v) => {
          if (pid === 'shape1') channels[0].osc.type = shapes[Math.round(v)] ?? 'triangle';
          if (pid === 'shape2') channels[1].osc.type = shapes[Math.round(v)] ?? 'triangle';
          if (pid === 'rate1') channels[0].osc.frequency.setTargetAtTime(0.05 + v * 4, ctx.currentTime, 0.05);
          if (pid === 'rate2') channels[1].osc.frequency.setTargetAtTime(0.05 + v * 4, ctx.currentTime, 0.05);
          if (pid === 'depth') channels.forEach((c) => (c.depth.gain.value = v));
        };
        applyParam('rate1', params.rate1);
        applyParam('rate2', params.rate2);
        applyParam('shape1', params.shape1);
        applyParam('shape2', params.shape2);
        applyParam('depth', params.depth);
        break;
      }

      case 'clean-slew': {
        const slew = own(ctx.createBiquadFilter());
        slew.type = 'lowpass';
        slew.frequency.value = 10;
        slew.Q.value = 0.4;
        ins.in.connect(slew).connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'rise' || pid === 'fall') {
            const rise = pid === 'rise' ? v : params.rise ?? 0;
            const fall = pid === 'fall' ? v : params.fall ?? 0;
            const tau = clamp(0.004 + Math.max(rise, fall) * 0.7, 0.004, 1);
            slew.frequency.setTargetAtTime(clamp(1 / (2 * Math.PI * tau), 0.4, 80), ctx.currentTime, 0.05);
          }
        };
        applyParam('rise', params.rise);
        break;
      }

      case 'twin-drive': {
        const shapers: WaveShaperNode[] = [];
        const make = (i: number) => {
          const vca = own(ctx.createGain());
          vca.gain.value = 0;
          ins[`in${i}`].connect(vca);
          const cv = own(ctx.createGain());
          cv.gain.value = 1;
          ins[`cv${i}`].connect(cv).connect(vca.gain);
          const shaper = own(ctx.createWaveShaper());
          shaper.curve = makeCurve(0.001);
          vca.connect(shaper).connect(outs[`out${i}`]);
          shapers.push(shaper);
          return vca;
        };
        const a = make(1);
        const b = make(2);
        const mix = own(ctx.createGain());
        mix.gain.value = 0.5;
        a.connect(mix);
        b.connect(mix);
        mix.connect(outs.mix);
        const applyCurve = () => {
          const curve = Math.round(params.curve ?? 1);
          const amount = curve === 0 ? 0.001 : curve === 1 ? 0.55 : 0.15;
          shapers.forEach((shaper) => (shaper.curve = makeCurve(amount)));
        };
        applyParam = (pid, v) => {
          if (pid === 'drive1') a.gain.value = v;
          if (pid === 'drive2') b.gain.value = v;
          if (pid === 'curve') applyCurve();
        };
        applyParam('drive1', params.drive1);
        applyParam('drive2', params.drive2);
        applyParam('curve', params.curve ?? 1);
        break;
      }

      case 'moon-divisions': {
        let count = 0;
        gateIns.clock = () => {
          count++;
          [2, 4, 8, 16, 32, 64].forEach((div) => {
            if (count % div === 0) emitGate(`d${div}`);
          });
        };
        gateIns.reset = () => {
          count = 0;
        };
        break;
      }

      case 'clock-hub': {
        const divisions = [4, 2, 1, 8 / 3, 3, 5];
        tick = (step) => {
          for (let i = 0; i < 4; i++) {
            const div = divisions[Math.round(params[`div${i + 1}`] ?? 2)] ?? 1;
            if (step % Math.round(div) !== 0) continue;
            const swing = params.swing ?? 0;
            if (swing > 0 && step % 2 === 1 && Math.random() < swing * 0.3) continue;
            if (Math.random() > (params.probability ?? 0.85)) continue;
            emitGate(`out${i + 1}`);
          }
        };
        gateIns.reset = () => {
          this.step = 0;
        };
        applyParam = (pid, v) => {
          if (pid === 'bpm') this.setBpm(v);
        };
        break;
      }

      case 'stage-performer': {
        let step = 0;
        const cv = own(ctx.createConstantSource());
        cv.offset.value = 0;
        cv.start();
        cv.connect(outs.cv);
        const accent = own(ctx.createConstantSource());
        accent.offset.value = 0.5;
        accent.start();
        accent.connect(outs.accent);
        gateIns.clock = () => {
          const steps = Math.max(1, Math.round(params.steps ?? 8));
          step = (step + 1) % steps;
          if (Math.random() > (params.probability ?? 0.8)) return;
          emitGate('gate');
          const mutate = clamp(params.mutate ?? 0.1, 0, 1);
          const base = ((step * 5) % 12) / 12;
          const note = Math.random() < mutate ? Math.round(Math.random() * 12) / 12 : base;
          cv.offset.setTargetAtTime(note * (params.scale ?? 0.6), ctx.currentTime, 0.01);
          accent.offset.setTargetAtTime(0.5 + Math.random() * 0.5, ctx.currentTime, 0.01);
        };
        gateIns.reset = () => {
          step = 0;
        };
        break;
      }

      case 'looping-random': {
        const cv = own(ctx.createConstantSource());
        cv.offset.value = 0.5;
        cv.start();
        cv.connect(outs.cv);
        let count = 0;
        gateIns.clock = () => {
          count++;
          const divisions = [4, 2, 1, 3, 5, 7];
          const div = divisions[Math.round(params.rate ?? 1)] ?? 2;
          if (count % div !== 0) return;
          if (Math.random() > (params.probability ?? 0.5)) return;
          const loop = Math.max(2, Math.round(params.loop ?? 8));
          const value = ((count % loop) / loop + Math.random() * 0.15) % 1;
          const tau = clamp(0.004 + (params.smooth ?? 0.2) * 0.5, 0.004, 0.6);
          cv.offset.setTargetAtTime(value, ctx.currentTime, tau);
          emitGate('gate');
        };
        break;
      }

      case 'track-route': {
        const gain = own(ctx.createGain());
        gain.gain.value = params.level ?? 1;
        ins.in.connect(gain).connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'level') gain.gain.value = v;
        };
        break;
      }

      case 'tape-genes':
      case 'eight-grains': {
        const isTape = kind === 'tape-genes';
        gateIns.trigger = () => {
          const t = ctx.currentTime;
          const sizeMs = isTape ? params.gene ?? 30 : params.size ?? 60;
          const size = clamp(sizeMs / 1000, 0.005, 0.5);
          const grains = isTape ? 3 : clamp(Math.round(params.grains ?? 4), 1, 8);
          for (let i = 0; i < grains; i++) {
            const offset = t + i * (size * 0.35);
            const src = ctx.createBufferSource();
            src.buffer = this.saw;
            src.playbackRate.value = clamp(1 + (params.variSpeed ?? 0) + (Math.random() - 0.5) * 0.3, 0.2, 4);
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            const morph = isTape ? params.morph ?? 0.3 : params.morph ?? 0.2;
            filter.frequency.value = 200 + Math.random() * 5000 * (morph + 0.2);
            filter.Q.value = 1 + (isTape ? 1 : (params.spread ?? 0.4) * 6);
            const env = ctx.createGain();
            env.gain.setValueAtTime(0, offset);
            env.gain.linearRampToValueAtTime(0.3, offset + 0.004);
            env.gain.exponentialRampToValueAtTime(0.0001, offset + size);
            src.connect(filter).connect(env).connect(outs.out);
            src.start(offset, (params.splice ?? 0) * 0.03 + Math.random() * 0.2);
            src.stop(offset + size + 0.02);
          }
        };
        if (outs.rate) {
          const lfo = own(ctx.createOscillator());
          lfo.frequency.value = 0.4 + Math.abs(params.variSpeed ?? 0);
          const depth = own(ctx.createGain());
          depth.gain.value = 0.5;
          lfo.connect(depth).connect(outs.rate);
          lfo.start();
          applyParam = (pid, v) => {
            if (pid === 'variSpeed') lfo.frequency.value = 0.4 + Math.abs(v);
          };
        }
        break;
      }

      case 'color-repeats': {
        const delay = own(ctx.createDelay(2));
        delay.delayTime.value = clamp((params.time ?? 320) / 1000, 0.005, 2);
        const feedback = own(ctx.createGain());
        feedback.gain.value = clamp(params.feedback ?? 0.35, 0, 0.94);
        const tone = own(ctx.createBiquadFilter());
        tone.type = 'lowpass';
        tone.frequency.value = 1200 + (params.color ?? 0.4) * 9000;
        const wet = own(ctx.createGain());
        wet.gain.value = params.mix ?? 0.35;
        const panner = own(ctx.createStereoPanner());
        panner.pan.value = clamp(params.skew ?? 0, -1, 1);
        ins.in.connect(outs.out);
        ins.in.connect(delay);
        delay.connect(tone);
        tone.connect(feedback).connect(delay);
        tone.connect(wet).connect(panner).connect(outs.out);
        const lfo = own(ctx.createOscillator());
        lfo.frequency.value = 0.35;
        const lfoDepth = own(ctx.createGain());
        lfoDepth.gain.value = 0.5;
        lfo.connect(lfoDepth).connect(outs.rateOut);
        lfo.start();
        const colorCv = own(ctx.createGain());
        colorCv.gain.value = 4000;
        ins.color.connect(colorCv).connect(tone.frequency);
        const rateCv = own(ctx.createGain());
        rateCv.gain.value = 1;
        ins.rate.connect(rateCv).connect(lfo.frequency);
        applyParam = (pid, v) => {
          if (pid === 'time') delay.delayTime.setTargetAtTime(clamp(v / 1000, 0.005, 2), ctx.currentTime, 0.06);
          if (pid === 'color') tone.frequency.setTargetAtTime(1200 + v * 9000, ctx.currentTime, 0.05);
          if (pid === 'feedback') feedback.gain.value = clamp(v, 0, 0.94);
          if (pid === 'mix') wet.gain.value = v;
          if (pid === 'skew') panner.pan.setTargetAtTime(clamp(v, -1, 1), ctx.currentTime, 0.03);
        };
        applyParam('skew', params.skew);
        applyParam('time', params.time);
        break;
      }

      case 'tiny-multi': {
        const filter = own(ctx.createBiquadFilter());
        filter.type = 'lowpass';
        filter.frequency.value = 4000;
        const delay = own(ctx.createDelay(0.5));
        delay.delayTime.value = 0.02;
        const wet = own(ctx.createGain());
        wet.gain.value = params.mix ?? 0.5;
        ins.in.connect(filter).connect(delay).connect(wet).connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'mode') filter.type = v === 2 ? 'lowpass' : v === 1 ? 'highpass' : v === 3 ? 'bandpass' : 'lowpass';
          if (pid === 'tone') filter.frequency.setTargetAtTime(v, ctx.currentTime, 0.03);
          if (pid === 'amount') delay.delayTime.setTargetAtTime(0.004 + v * 0.05, ctx.currentTime, 0.03);
          if (pid === 'mix') wet.gain.value = v;
        };
        applyParam('amount', params.amount);
        applyParam('tone', params.tone);
        applyParam('mix', params.mix);
        break;
      }

      case 'circuit-bend': {
        const shaper = own(ctx.createWaveShaper());
        shaper.curve = makeCurve(0.6);
        const crush = own(ctx.createWaveShaper());
        const buildCrush = (steps: number): Float32Array<ArrayBuffer> => {
          const c = new Float32Array(new ArrayBuffer(1024 * Float32Array.BYTES_PER_ELEMENT));
          for (let i = 0; i < 1024; i++) {
            const x = (i * 2) / 1024 - 1;
            c[i] = Math.round(x * steps) / steps;
          }
          return c;
        };
        crush.curve = buildCrush(6);
        const wet = own(ctx.createGain());
        wet.gain.value = params.mix ?? 0.6;
        const trem = own(ctx.createOscillator());
        trem.type = 'square';
        trem.frequency.value = 10;
        const tremDepth = own(ctx.createGain());
        tremDepth.gain.value = 0;
        trem.connect(tremDepth).connect(wet.gain);
        trem.start();
        ins.in.connect(outs.out);
        ins.in.connect(shaper).connect(crush).connect(wet).connect(outs.out);
        const bendCv = own(ctx.createGain());
        bendCv.gain.value = 0.6;
        ins.bend.connect(bendCv);
        applyParam = (pid, v) => {
          if (pid === 'bend') shaper.curve = makeCurve(v);
          if (pid === 'crush') crush.curve = buildCrush(Math.max(1, Math.round(v)));
          if (pid === 'mix') wet.gain.value = v;
          if (pid === 'stutter') {
            tremDepth.gain.value = v * 0.5;
            trem.frequency.value = 6 + v * 18;
          }
        };
        applyParam('stutter', params.stutter);
        applyParam('bend', params.bend);
        applyParam('mix', params.mix);
        break;
      }

      case 'stereo-chain': {
        const delay = own(ctx.createDelay(1));
        delay.delayTime.value = clamp((params.delayTime ?? 220) / 1000, 0.005, 1);
        const feedback = own(ctx.createGain());
        feedback.gain.value = 0.3;
        const filter = own(ctx.createBiquadFilter());
        filter.type = 'lowpass';
        filter.frequency.value = params.filter ?? 5200;
        const drive = own(ctx.createWaveShaper());
        drive.curve = makeCurve(0.15);
        const wet = own(ctx.createGain());
        wet.gain.value = params.mix ?? 0.5;
        const convolver = own(ctx.createConvolver());
        convolver.buffer = impulseResponse(ctx);
        const reverbGain = own(ctx.createGain());
        reverbGain.gain.value = params.reverb ?? 0.3;
        ins.in.connect(outs.out);
        ins.in.connect(drive).connect(filter).connect(delay);
        delay.connect(wet).connect(outs.out);
        delay.connect(feedback).connect(filter);
        filter.connect(convolver).connect(reverbGain).connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'delayTime') delay.delayTime.setTargetAtTime(clamp(v / 1000, 0.005, 1), ctx.currentTime, 0.06);
          if (pid === 'filter') filter.frequency.setTargetAtTime(v, ctx.currentTime, 0.04);
          if (pid === 'drive') drive.curve = makeCurve(v);
          if (pid === 'mix') wet.gain.value = v;
          if (pid === 'reverb') reverbGain.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
        };
        applyParam('delayTime', params.delayTime);
        applyParam('mix', params.mix);
        break;
      }

      case 'marbles': {
        const makeCv = (portId: string) => {
          const source = own(ctx.createConstantSource());
          source.offset.value = 0;
          source.start();
          source.connect(outs[portId]);
          return source;
        };
        const xOut = [makeCv('x1'), makeCv('x2'), makeCv('x3')];
        const yOut = makeCv('y');
        const read = {
          rate: tapCv(ins.rate),
          deja: tapCv(ins.dejavu),
          biasT: tapCv(ins.biasT),
          jitter: tapCv(ins.jitter),
          spread: tapCv(ins.spread),
          biasX: tapCv(ins.biasX),
          steps: tapCv(ins.steps),
        };
        const loopState = () => ({ values: [] as number[], index: 0 });
        const xLoops = [loopState(), loopState(), loopState()];
        const tLoopState = loopState();
        const voltages = [0, 0, 0];
        let lastClock = 0;
        let lastXClock = 0;
        let acc = 0;
        let tCount = 0;
        let gridIndex = 0;
        let yCount = 0;

        const loopLength = () => clamp(Math.round(params.length ?? 8), 1, 16);
        const dejaAmount = () => clamp((params.dejaVu ?? 0) + read.deja() * 0.5, 0, 1);
        const pick = (state: { values: number[]; index: number }, enabled: boolean, generate: () => number) => {
          const length = loopLength();
          while (state.values.length < length) state.values.push(generate());
          if (state.values.length > length) state.values.length = length;
          const deja = dejaAmount();
          if (!enabled || deja < 0.02) {
            const value = generate();
            state.values[state.index % length] = value;
            state.index = (state.index + 1) % length;
            return value;
          }
          if (deja < 0.5) {
            let value: number;
            if (Math.random() < deja * 2) {
              value = state.values[state.index] ?? generate();
            } else {
              value = generate();
              state.values[state.index] = value;
            }
            state.index = (state.index + 1) % length;
            return value;
          }
          if (Math.random() < (deja - 0.5) * 2) state.index = Math.floor(Math.random() * length);
          const value = state.values[state.index] ?? 0;
          state.index = (state.index + 1) % length;
          return value;
        };

        const rangePair = () => {
          const range = Math.round(params.xRange ?? 0);
          return range === 0 ? ([0, 2] as const) : range === 1 ? ([0, 5] as const) : ([-5, 5] as const);
        };
        const stepAmount = () => clamp((params.steps ?? 0.5) + read.steps() * 0.5, 0, 1);
        const randomUnit = () => {
          const spread = clamp((params.spread ?? 0.5) + read.spread() * 0.5, 0, 1);
          const bias = clamp((params.biasX ?? 0.5) + read.biasX() * 0.5, 0, 1);
          let unit = Math.random();
          if (spread < 0.5) {
            const bell = (unit + Math.random() + Math.random()) / 3;
            unit = 0.5 + (bell - 0.5) * (spread * 2);
          } else if (spread > 0.74) {
            const binary = (spread - 0.74) / 0.26;
            unit = Math.random() < 0.5 ? unit * (1 - binary * 0.85) : 1 - (1 - unit) * (1 - binary * 0.85);
          }
          const gamma = Math.pow(2, (0.5 - bias) * 4);
          return clamp(Math.pow(clamp(unit, 0, 1), gamma), 0, 1);
        };
        const voltageFor = (unit: number) => {
          const [lo, hi] = rangePair();
          let value = lo + clamp(unit, 0, 1) * (hi - lo);
          const steps = stepAmount();
          if (steps > 0.5) {
            const amount = (steps - 0.5) * 2;
            const quant = Math.round(value * 12) / 12;
            value = value * (1 - amount) + quant * amount;
            if (amount > 0.93) value = Math.round(value);
          }
          return value;
        };
        const glide = () => (stepAmount() < 0.5 ? 0.02 + (0.5 - stepAmount()) * 1.4 : 0.003);
        const diversity = (channel: number, value: number) => {
          const mode = Math.round(params.xMode ?? 0);
          const [lo, hi] = rangePair();
          const middle = (lo + hi) / 2;
          if (mode === 1 && channel !== 1) return middle * 2 - voltages[1];
          if (mode === 2) {
            if (channel === 1) return middle;
            if (channel === 0) return middle * 2 - voltages[2];
          }
          return value;
        };
        const sampleChannel = (channel: number) => {
          let unit: number;
          if ((params.extMode ?? 0) >= 1) {
            const [lo, hi] = rangePair();
            unit = clamp((read.spread() - lo) / (hi - lo), 0, 1);
          } else {
            unit = pick(xLoops[channel], (params.xLoop ?? 0) >= 1, randomUnit);
          }
          const value = diversity(channel, voltageFor(unit));
          voltages[channel] = value;
          xOut[channel].offset.setTargetAtTime(value, ctx.currentTime, glide());
        };
        const sampleY = () => {
          yOut.offset.setTargetAtTime((Math.random() * 2 - 1) * 5, ctx.currentTime, 0.2);
        };

        const gateDecision = () => {
          const bias = clamp((params.biasT ?? 0.5) + read.biasT() * 0.5, 0, 1);
          const mode = Math.round(params.tMode ?? 0);
          if (mode === 0) {
            const chance = clamp(0.5 + (bias - 0.5) * 0.9, 0.05, 0.95);
            const route = pick(tLoopState, (params.tLoop ?? 0) >= 1, () => Math.random()) < chance;
            return { a: route, b: !route };
          }
          tCount++;
          if (mode === 1) {
            const divA = Math.max(1, Math.round(1 + (1 - bias) * 6));
            const divB = Math.max(1, Math.round(1 + bias * 6));
            return { a: tCount % divA === 0, b: tCount % divB === 0 };
          }
          gridIndex = (gridIndex + 1) % 8;
          const kicks = [1, 0, 0, 1, 0, 0, 1, 0];
          const snares = [0, 0, 1, 0, 0, 1, 0, 1];
          return { a: kicks[gridIndex] === 1, b: snares[gridIndex] === 1 };
        };

        const fireMaster = () => {
          const externalX = performance.now() - lastXClock < 1200;
          const jitterAmount = clamp((params.jitter ?? 0) + Math.abs(read.jitter()) * 0.4, 0, 1);
          const interval = 60_000 / Math.max(20, this.bpm) / 2;
          const fireGate = (port: string) => {
            const delay = jitterAmount > 0.02 ? Math.random() * jitterAmount * interval * 0.3 : 0;
            if (delay < 1) emitGate(port);
            else timers.push(window.setTimeout(() => emitGate(port), delay));
          };
          fireGate('t2');
          const { a, b } = gateDecision();
          if (a) fireGate('t1');
          if (b) fireGate('t3');
          if (!externalX) {
            sampleChannel(1);
            if (a) sampleChannel(0);
            if (b) sampleChannel(2);
          }
          yCount++;
          if (yCount % 16 === 0) sampleY();
        };

        tick = () => {
          if (performance.now() - lastClock < 1400) return;
          const range = [0.25, 1, 4][clamp(Math.round(params.clockRange ?? 1), 0, 2)] ?? 1;
          const knob = Math.pow(2, ((params.rate ?? 0.5) - 0.5) * 6);
          const rate = range * knob * Math.pow(2, clamp(read.rate(), -1, 1));
          acc += clamp(rate, 0.02, 16) * 0.5;
          let guard = 0;
          while (acc >= 1 && guard++ < 8) {
            acc -= 1;
            fireMaster();
          }
        };

        gateIns.clock = () => {
          lastClock = performance.now();
          acc = 0;
          fireMaster();
        };
        gateIns.xclock = () => {
          lastXClock = performance.now();
          sampleChannel(1);
          sampleChannel(0);
          sampleChannel(2);
        };
        break;
      }

      case 'split-join': {
        const a = own(ctx.createGain());
        const b = own(ctx.createGain());
        const master = own(ctx.createGain());
        ins.in1.connect(a).connect(master);
        ins.in2.connect(b).connect(master);
        ['out1', 'out2', 'out3', 'out4'].forEach((id) => master.connect(outs[id]));
        applyParam = (pid, v) => {
          if (pid === 'level1') a.gain.value = v;
          if (pid === 'level2') b.gain.value = v;
          if (pid === 'master') master.gain.value = v;
        };
        applyParam('level1', params.level1);
        applyParam('level2', params.level2);
        applyParam('master', params.master);
        break;
      }

      case 'stereo-gain': {
        const inL = own(ctx.createGain());
        const inR = own(ctx.createGain());
        ins.inL.connect(inL);
        ins.inR.connect(inR);
        const mid = own(ctx.createGain());
        mid.gain.value = 0.5;
        inL.connect(mid);
        inR.connect(mid);
        const sidePos = own(ctx.createGain());
        sidePos.gain.value = 0.5;
        const sideNeg = own(ctx.createGain());
        sideNeg.gain.value = -0.5;
        const side = own(ctx.createGain());
        inL.connect(sidePos).connect(side);
        inR.connect(sideNeg).connect(side);
        const sideL = own(ctx.createGain());
        const sideR = own(ctx.createGain());
        side.connect(sideL).connect(outs.outL);
        side.connect(sideR).connect(outs.outR);
        mid.connect(outs.outL);
        mid.connect(outs.outR);
        mid.connect(outs.mono);
        const updateGain = () => {
          const master = Math.pow(10, clamp(params.gain ?? 0, -24, 12) / 20);
          const balance = clamp(params.balance ?? 0, -1, 1);
          inL.gain.setTargetAtTime(master * (balance > 0 ? 1 - balance : 1), ctx.currentTime, 0.01);
          inR.gain.setTargetAtTime(master * (balance < 0 ? 1 + balance : 1), ctx.currentTime, 0.01);
        };
        const updateWidth = () => {
          const width = clamp(params.width ?? 1, 0, 2);
          sideL.gain.setTargetAtTime(width, ctx.currentTime, 0.01);
          sideR.gain.setTargetAtTime(-width, ctx.currentTime, 0.01);
        };
        applyParam = (pid) => {
          if (pid === 'gain' || pid === 'balance') updateGain();
          if (pid === 'width') updateWidth();
        };
        updateGain();
        updateWidth();
        break;
      }

      case 'attenuvert': {
        const gain = own(ctx.createGain());
        const offset = own(ctx.createConstantSource());
        ins.in.connect(gain).connect(outs.out);
        offset.start();
        offset.connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'amount') gain.gain.value = v;
          if (pid === 'offset') offset.offset.setTargetAtTime(v, ctx.currentTime, 0.01);
        };
        applyParam('amount', params.amount);
        applyParam('offset', params.offset);
        break;
      }

      case 'sample-hold': {
        const held = own(ctx.createConstantSource());
        held.start();
        held.connect(outs.out);
        const sample = tapCv(ins.in);
        gateIns.trig = () => {
          if (Math.random() > (params.chance ?? 1)) return;
          const value = sample();
          const slew = clamp(params.slew ?? 0.02, 0.001, 0.5);
          held.offset.setTargetAtTime(value, ctx.currentTime, slew / 3);
        };
        applyParam = (pid, v) => {
          if (pid === 'chance') params.chance = v;
        };
        break;
      }

      case 'note-repeater': {
        const pitchOut = own(ctx.createConstantSource());
        pitchOut.offset.value = 0;
        pitchOut.start();
        pitchOut.connect(outs.cv);
        const readPitch = tapCv(ins.cv);
        const fire = (base: number, step: number) => {
          if (step > 0 && Math.random() > (params.chance ?? 0.85)) return;
          pitchOut.offset.setTargetAtTime(base + (step * (params.pitch ?? 0)) / 12, ctx.currentTime, 0.002);
          emitGate('gate');
        };
        gateIns.gate = () => {
          const base = readPitch();
          const repeats = clamp(Math.round(params.repeats ?? 3), 1, 8);
          const spacing = clamp(params.spacing ?? 0.125, 0.03, 0.6);
          fire(base, 0);
          for (let i = 1; i < repeats; i++) {
            timers.push(window.setTimeout(() => fire(base, i), i * spacing * 1000));
          }
        };
        break;
      }

      case 'note-gate': {
        const pitchOut = own(ctx.createConstantSource());
        pitchOut.offset.value = 0;
        pitchOut.start();
        pitchOut.connect(outs.cv);
        const readPitch = tapCv(ins.cv);
        gateIns.gate = () => {
          if (Math.random() > (params.chance ?? 1)) return;
          const value = readPitch();
          const mode = Math.round(params.mode ?? 0);
          const low = params.low ?? -0.5;
          const high = params.high ?? 0.5;
          const pass = mode === 0 ? value >= low && value <= high : mode === 1 ? value >= low : value <= high;
          if (!pass) return;
          pitchOut.offset.setTargetAtTime(value, ctx.currentTime, 0.002);
          emitGate('gate');
        };
        break;
      }

      case 'note-arp': {
        const pitchOut = own(ctx.createConstantSource());
        pitchOut.offset.value = 0;
        pitchOut.start();
        pitchOut.connect(outs.cv);
        const readPitch = tapCv(ins.cv);
        let index = 0;
        const chord = [0, 4, 7, 11];
        const sequence = () => {
          const octaves = clamp(Math.round(params.octaves ?? 1), 1, 3);
          const list: number[] = [];
          for (let octave = 0; octave < octaves; octave++) {
            chord.forEach((interval) => list.push(interval + octave * 12));
          }
          const pattern = Math.round(params.pattern ?? 0);
          if (pattern === 1) return [...list].reverse();
          if (pattern === 2) return [...list, ...[...list].reverse().slice(1, -1)];
          return list;
        };
        gateIns.clock = () => {
          if (Math.random() > (params.chance ?? 1)) return;
          const list = sequence();
          const pattern = Math.round(params.pattern ?? 0);
          const root = readPitch();
          if (pattern === 3) index = Math.floor(Math.random() * list.length);
          else index = (index + 1) % list.length;
          const offset = list[index] ?? 0;
          pitchOut.offset.setTargetAtTime(root + offset / 12, ctx.currentTime, 0.002);
          emitGate('gate');
        };
        gateIns.reset = () => {
          index = 0;
        };
        break;
      }

      case 'clean-sum': {
        const sum = own(ctx.createGain());
        const master = own(ctx.createGain());
        sum.connect(master).connect(outs.out);
        const levels: Record<string, GainNode> = {};
        for (let i = 1; i <= 4; i++) {
          const level = own(ctx.createGain());
          level.gain.value = params[`level${i}`] ?? 0.75;
          ins[`in${i}`].connect(level).connect(sum);
          levels[`level${i}`] = level;
        }
        master.gain.value = params.master ?? 0.9;
        applyParam = (pid, v) => {
          if (levels[pid]) levels[pid].gain.value = v;
          if (pid === 'master') master.gain.value = v;
        };
        break;
      }

      case 'swiss-knife': {
        const filter = own(ctx.createBiquadFilter());
        filter.type = 'lowpass';
        filter.frequency.value = 2400;
        const delay = own(ctx.createDelay(0.6));
        delay.delayTime.value = 0.18;
        const wet = own(ctx.createGain());
        wet.gain.value = params.mix ?? 0.6;
        ins.in1.connect(outs.out);
        ins.in1.connect(filter).connect(delay).connect(wet).connect(outs.out);
        applyParam = (pid, v) => {
          if (pid === 'algorithm') filter.type = 'lowpass';
          if (pid === 'a') filter.frequency.setTargetAtTime(200 + v * 9000, ctx.currentTime, 0.03);
          if (pid === 'b') delay.delayTime.setTargetAtTime(0.02 + v * 0.4, ctx.currentTime, 0.03);
          if (pid === 'mix') wet.gain.value = v;
        };
        applyParam('a', params.a);
        applyParam('b', params.b);
        applyParam('mix', params.mix);
        break;
      }

      case 'character-mix': {
        const sum = own(ctx.createGain());
        const tone = own(ctx.createBiquadFilter());
        tone.type = 'lowpass';
        tone.frequency.value = params.tone ?? 9000;
        const driveShaper = own(ctx.createWaveShaper());
        driveShaper.curve = makeCurve(params.drive ?? 0.15);
        sum.connect(tone).connect(driveShaper).connect(outs.out);
        const levels: Record<string, GainNode> = {};
        for (let i = 1; i <= 4; i++) {
          const level = own(ctx.createGain());
          level.gain.value = params[`level${i}`] ?? 0.8;
          ins[`in${i}`].connect(level).connect(sum);
          levels[`level${i}`] = level;
        }
        applyParam = (pid, v) => {
          if (levels[pid]) levels[pid].gain.value = v;
          if (pid === 'tone') tone.frequency.setTargetAtTime(v, ctx.currentTime, 0.03);
          if (pid === 'drive') driveShaper.curve = makeCurve(v);
        };
        for (let i = 1; i <= 4; i++) applyParam(`level${i}`, params[`level${i}`] ?? 0.8);
        applyParam('drive', params.drive ?? 0.15);
        break;
      }

      default: {
        const pass = own(ctx.createGain());
        const firstIn = def.ins[0]?.id;
        const firstOut = def.outs.find((p) => p.type !== 'gate')?.id;
        if (firstIn && firstOut && outs[firstOut]) ins[firstIn].connect(pass).connect(outs[firstOut]);
      }
    }

    const instance: ModuleInstance = {
      id,
      def,
      params,
      ins,
      outs,
      gateIns,
      gateOuts,
      setParam: (pid, value) => {
        params[pid] = value;
        applyParam(pid, value);
      },
      tick,
      dispose: () => {
        timers.forEach((timer) => window.clearTimeout(timer));
        owned.forEach((node) => {
          try {
            node.disconnect();
          } catch {
            /* already disconnected */
          }
        });
      },
    };
    return instance;
  }

  addModule(id: string, kind: string, params: Param = {}) {
    if (this.modules.has(id)) return this.modules.get(id)!;
    const merged = { ...defaultParams(kind), ...params };
    const instance = this.build(id, kind, merged);
    this.modules.set(id, instance);
    return instance;
  }

  removeModule(id: string) {
    const instance = this.modules.get(id);
    if (!instance) return;
    instance.dispose();
    this.modules.delete(id);
    this.links = this.links.filter((link) => link.fromId !== id && link.toId !== id);
    const scope = this.scopes.get(id);
    if (scope) {
      try {
        scope.disconnect();
      } catch {
        /* noop */
      }
      this.scopes.delete(id);
    }
  }

  getModule(id: string) {
    return this.modules.get(id) ?? null;
  }

  setParam(id: string, paramId: string, value: number) {
    this.modules.get(id)?.setParam(paramId, value);
  }

  connect(fromId: string, fromPort: string, toId: string, toPort: string) {
    const source = this.modules.get(fromId);
    const target = this.modules.get(toId);
    if (!source || !target) return;
    const srcPort = source.def.outs.find((p) => p.id === fromPort);
    const dstPort = target.def.ins.find((p) => p.id === toPort);
    if (!srcPort || !dstPort) return;
    if (!this.links.some((l) => l.fromId === fromId && l.fromPort === fromPort && l.toId === toId && l.toPort === toPort)) {
      this.links.push({ fromId, fromPort, toId, toPort });
    }
    if (srcPort.type === 'gate' || dstPort.type === 'gate') {
      const handler = target.gateIns[toPort];
      if (handler) source.gateOuts[fromPort]?.add(handler);
      return;
    }
    const out = source.outs[fromPort];
    const inNode = target.ins[toPort];
    if (out && inNode) out.connect(inNode);
  }

  disconnect(fromId: string, fromPort: string, toId: string, toPort: string) {
    const source = this.modules.get(fromId);
    const target = this.modules.get(toId);
    if (!source || !target) return;
    const srcPort = source.def.outs.find((p) => p.id === fromPort);
    if (!srcPort) return;
    this.links = this.links.filter(
      (l) => !(l.fromId === fromId && l.fromPort === fromPort && l.toId === toId && l.toPort === toPort),
    );
    if (srcPort.type === 'gate') {
      const handler = target.gateIns[toPort];
      if (handler) source.gateOuts[fromPort]?.delete(handler);
      return;
    }
    const out = source.outs[fromPort];
    const inNode = target.ins[toPort];
    if (!out || !inNode) return;
    try {
      out.disconnect(inNode);
    } catch {
      /* not connected */
    }
  }

  // ── Group buses ───────────────────────────────────────────────────────────
  addGroup(id: string): GainNode | null {
    if (!this.ctx) return null;
    if (this.groups.has(id)) return this.groups.get(id)!.bus;
    const bus = this.ctx.createGain();
    bus.gain.value = 0.5;
    this.groups.set(id, { bus, children: new Set() });
    return bus;
  }

  /** The output that best represents a module when it is summed into a group bus. */
  private primaryOut(instance: ModuleInstance): string | null {
    const order = ['out', 'mix', 'lp', 'low', 'ch1', 'sine', 'out1'];
    const hit = order.find((id) => instance.outs[id]);
    return hit ?? Object.keys(instance.outs)[0] ?? null;
  }

  /**
   * Rebuilds which child outputs feed a group's summed Audio Out. Each child contributes
   * one primary output, and only if that output is not already patched somewhere else —
   * so an effect chain inside a group does not leak its dry inputs past the chain.
   */
  syncGroup(id: string, childIds: string[]) {
    if (!this.ctx) return;
    const bus = this.addGroup(id);
    if (!bus) return;
    const entry = this.groups.get(id)!;
    for (const childId of entry.children) {
      const child = this.modules.get(childId);
      if (!child) continue;
      Object.values(child.outs).forEach((out) => {
        try {
          out.disconnect(bus);
        } catch {
          /* not connected */
        }
      });
    }
    entry.children = new Set(childIds);
    for (const childId of childIds) {
      const child = this.modules.get(childId);
      if (!child) continue;
      const port = this.primaryOut(child);
      if (!port) continue;
      const patched = this.links.some((l) => l.fromId === childId && l.fromPort === port);
      if (patched) continue;
      child.outs[port]?.connect(bus);
    }
  }

  removeGroup(id: string) {
    const entry = this.groups.get(id);
    if (!entry) return;
    try {
      entry.bus.disconnect();
    } catch {
      /* noop */
    }
    this.groups.delete(id);
  }

  connectGroup(id: string, toId: string, toPort: string) {
    const entry = this.groups.get(id);
    const target = this.modules.get(toId);
    const inNode = target?.ins[toPort];
    if (entry && inNode) entry.bus.connect(inNode);
  }

  disconnectGroup(id: string, toId: string, toPort: string) {
    const entry = this.groups.get(id);
    const target = this.modules.get(toId);
    const inNode = target?.ins[toPort];
    if (entry && inNode) {
      try {
        entry.bus.disconnect(inNode);
      } catch {
        /* noop */
      }
    }
  }

  /** Lazily taps a module's most representative output for its scope screen. */
  getScope(id: string): AnalyserNode | null {
    if (!this.ctx) return null;
    const cached = this.scopes.get(id);
    if (cached) return cached;
    const instance = this.modules.get(id);
    if (!instance) return null;
    const out =
      instance.outs.out ??
      instance.outs.mix ??
      instance.outs.lp ??
      instance.outs.low ??
      instance.outs.ch1 ??
      instance.outs.sine ??
      Object.values(instance.outs)[0];
    if (!out) return null;
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    out.connect(analyser);
    this.scopes.set(id, analyser);
    return analyser;
  }
}

export const audioEngine = new AudioEngine();
