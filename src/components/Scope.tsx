import { useEffect, useRef } from 'react';
import { audioEngine } from '@/audio/engine';

interface ScopeProps {
  moduleId: string;
  kind: string;
  color: string;
  params: Record<string, number>;
  size: 'large' | 'small' | 'clock';
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A parameter-driven preview so the screen reads as "this module" even when silent. */
function preview(kind: string, p: Record<string, number>, phase: number, x: number): number {
  const pi = Math.PI * 2;
  switch (kind) {
    case 'classic-four': {
      const cycles = 1 + Math.abs((p.tune ?? 0) + 8) / 6;
      const a = Math.sin(pi * x * cycles + phase);
      return a * 0.8;
    }
    case 'macro-voice': {
      const cycles = 1 + (p.timbre ?? 0) * 6;
      return Math.sin(pi * x * cycles + phase) * (0.4 + (p.lpg ?? 0.5) * 0.5) + Math.sin(pi * x * cycles * 2.3) * 0.18;
    }
    case 'sixteen-choir': {
      const cycles = 2 + (p.detune ?? 12) / 8;
      return (Math.sin(pi * x * cycles + phase) + Math.sin(pi * x * (cycles + 0.3) - phase)) * 0.45;
    }
    case 'stereo-riot':
    case 'mono-riot':
    case 'twin-belgrade':
    case 'eight-phase':
    case 'spectral-bank': {
      const cycles = clamp(Math.log2((p.cutoff ?? p.center ?? 900) / 60) * 2, 1, 26);
      const saw = ((x * cycles + phase * 0.2) % 1) * 2 - 1;
      return (Math.sin(pi * x * cycles * 2) * 0.6 + saw * 0.35) * (0.5 + (p.reso ?? 0.4) * 0.5);
    }
    case 'deep-kick': {
      const decay = clamp(p.decay ?? 0.7, 0.05, 3);
      return Math.sin(pi * x * 6 * Math.exp(-x * 3)) * Math.exp(-x / (decay * 0.7)) * 1.1;
    }
    case 'skin-liquid-metal': {
      const decay = clamp(p.decay ?? 0.22, 0.02, 2);
      return (Math.sin(pi * x * 18 + phase) * 0.5 + (Math.random() - 0.5) * 0.4) * Math.exp(-x / (decay * 1.6));
    }
    case 'dual-function':
    case 'clean-slew': {
      const rate = p.rate1 ?? p.rise ?? 0.5;
      return Math.sin(pi * x * (2 + rate * 8) + phase * rate * 4) * (p.depth ?? 0.8);
    }
    case 'clock-hub':
    case 'moon-divisions':
    case 'stage-performer': {
      const steps = 8;
      const pos = (x * steps + phase * 0.4) % steps;
      const divisions = [4, 2, 1, 3, 5, 6];
      const div = divisions[Math.round(p.div1 ?? 2)] ?? 1;
      const amp = kind === 'moon-divisions' ? 0.35 + (p.phase ?? 0.6) * 0.65 : 1;
      return (Math.floor(pos / div) % 2 === 0 ? 0.7 : -0.2) * amp;
    }
    case 'looping-random': {
      const loop = Math.max(2, Math.round(p.loop ?? 8));
      const idx = Math.floor((x * loop + phase * 0.5) % loop);
      return Math.sin(idx * 12.9898) * 0.7;
    }
    case 'split-join':
    case 'clean-sum':
    case 'stereo-gain': {
      return (Math.sin(pi * x * 3 + phase) * 0.6 + Math.sin(pi * x * 6.2 - phase * 0.7) * 0.25) * 0.8;
    }
    case 'attenuvert': {
      return Math.sin(pi * x * 2 + phase) * (p.amount ?? 1) * 0.7 + (p.offset ?? 0) * 0.4;
    }
    case 'sample-hold': {
      const cell = Math.floor((x * 8 + phase * 0.3) % 8);
      return Math.sin(cell * 12.9898) * 0.6;
    }
    case 'note-repeater': {
      const repeats = Math.max(1, Math.round(p.repeats ?? 3));
      const cell = (x * repeats * 2 + phase * 0.2) % 1;
      return Math.exp(-cell * 8) * Math.sin(pi * x * 24) * 0.75;
    }
    case 'note-gate': {
      const gate = Math.sin(pi * x * 4 + phase * 0.6);
      return gate > (p.low ?? -0.5) ? gate * 0.6 : 0;
    }
    case 'note-arp': {
      const step = Math.floor(((x * 8 + phase * 0.25) % 8) / 2 + 0.001);
      return [0.15, 0.45, 0.7, 1, 0.7, 0.45, 0.25, 0.1][step] ?? 0.4;
    }
    case 'marbles': {
      const cell = Math.floor((x * 10 + phase * 0.35) % 10);
      const raw = Math.sin(cell * 78.233 + 1.7) * 0.55;
      const smooth = (p.steps ?? 0.5) < 0.5 ? raw * 0.75 : Math.round(raw * 6) / 6;
      return smooth * 0.8;
    }
    case 'color-repeats': {
      const time = clamp((p.time ?? 320) / 2000, 0.02, 1);
      const repeats = Math.max(1, Math.round(1 / time));
      return Math.exp(-((x * repeats) % 1) * 5) * Math.sin(pi * x * 26) * 0.8;
    }
    case 'tape-genes':
    case 'eight-grains': {
      const grains = Math.max(1, Math.round(p.grains ?? 4));
      return Math.exp(-((x * grains) % 1) * 6) * Math.sin(pi * x * 40 + phase) * 0.8;
    }
    default: {
      return Math.sin(pi * x * 4 + phase) * Math.exp(-x * 1.5) * 0.7;
    }
  }
}

export function Scope({ moduleId, kind, color, params, size }: ScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const buffer = new Float32Array(2048);
    const started = performance.now();

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // phosphor grid
      ctx.strokeStyle = 'rgba(148,163,184,0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 12; gx < width; gx += 16) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, height);
      }
      for (let gy = 8; gy < height; gy += 12) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(width, gy + 0.5);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, height / 2 + 0.5);
      ctx.lineTo(width, height / 2 + 0.5);
      ctx.stroke();

      const time = (performance.now() - started) / 1000;
      const analyser = audioEngine.getScope(moduleId);
      let live = false;
      if (analyser) {
        const data = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
        if (peak > 0.004) {
          live = true;
          buffer.set(data);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          const step = Math.max(1, Math.floor(data.length / width));
          for (let i = 0; i < data.length; i += step) {
            const px = (i / data.length) * width;
            const py = height / 2 - data[i] * (height * 0.44) * 1.6;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      if (!live) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        const steps = Math.max(48, Math.floor(width / 1.5));
        for (let i = 0; i <= steps; i++) {
          const x = i / steps;
          const value = preview(kind, paramsRef.current, time * 2.2, x);
          const px = x * width;
          const py = height / 2 - clamp(value, -1.4, 1.4) * (height * 0.36);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      }

      // scanline
      const scan = (time * 90) % (width + 60) - 30;
      const gradient = ctx.createLinearGradient(scan - 30, 0, scan + 30, 0);
      gradient.addColorStop(0, 'rgba(255,255,255,0)');
      gradient.addColorStop(0.5, 'rgba(255,255,255,0.045)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(scan - 30, 0, 60, height);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [color, kind, moduleId]);

  const height = size === 'large' ? 54 : size === 'clock' ? 34 : 30;

  return (
    <div
      className="relative overflow-hidden rounded-md border border-white/10 bg-[#04060a] shadow-[inset_0_0_18px_rgba(0,0,0,0.9)]"
      style={{ height }}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <span
        className="pointer-events-none absolute right-1.5 top-1 text-[7px] font-semibold uppercase tracking-[0.18em] opacity-60"
        style={{ color }}
      >
        {size === 'clock' ? 'clock' : 'scope'}
      </span>
    </div>
  );
}
