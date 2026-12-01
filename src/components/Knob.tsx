import { useCallback, useRef, useState } from 'react';
import { cn, formatParam } from '@/lib/utils';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  color: string;
  onChange: (value: number) => void;
  size?: number;
  hint?: string;
  /** Light styling for aluminium-faced panels. */
  tone?: 'dark' | 'light';
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const TAU = Math.PI * 2;

export function Knob({ label, value, min, max, unit, color, onChange, size = 42, hint, tone = 'dark' }: KnobProps) {
  const light = tone === 'light';
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ y: 0, value: 0 });
  const t = (value - min) / (max - min || 1);
  const angle = -135 + t * 270;
  const radius = 42;
  const circumference = TAU * radius;
  const arc = circumference * 0.75;

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    event.preventDefault();
    event.stopPropagation();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    drag.current = { y: event.clientY, value };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    event.stopPropagation();
    const dy = drag.current.y - event.clientY;
    const scale = event.shiftKey ? 0.0015 : 0.006;
    onChange(clamp(drag.current.value + dy * (max - min) * scale, min, max));
  };

  const end = (event: React.PointerEvent<SVGSVGElement>) => {
    event.stopPropagation();
    setDragging(false);
  };

  const onWheel = useCallback(
    (event: React.WheelEvent<SVGSVGElement>) => {
      event.stopPropagation();
      const dir = event.deltaY > 0 ? -1 : 1;
      const step = (max - min) / (event.shiftKey ? 400 : 60);
      onChange(clamp(value + dir * step, min, max));
    },
    [max, min, onChange, value],
  );

  return (
    <div className="flex flex-col items-center gap-0.5 select-none" data-hint={hint}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onChange((min + max) / 2);
        }}
        onWheel={onWheel}
        className={cn('cursor-ns-resize touch-none transition-transform', dragging && 'scale-105')}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={light ? 'rgba(24,24,27,0.18)' : 'rgba(148,163,184,0.16)'}
          strokeWidth="9"
          strokeDasharray={`${arc} ${circumference}`}
          strokeLinecap="round"
          transform="rotate(135 50 50)"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeDasharray={`${arc * t} ${circumference}`}
          strokeLinecap="round"
          transform="rotate(135 50 50)"
          style={{ filter: `drop-shadow(0 0 5px ${color}66)` }}
        />
        <circle
          cx="50"
          cy="50"
          r="26"
          fill={light ? 'rgba(250,250,249,0.94)' : 'rgba(9,11,16,0.9)'}
          stroke={light ? 'rgba(24,24,27,0.24)' : 'rgba(148,163,184,0.22)'}
          strokeWidth="1.5"
        />
        <line
          x1="50"
          y1="50"
          x2="50"
          y2="30"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          transform={`rotate(${angle} 50 50)`}
        />
        <circle cx="50" cy="50" r="3.5" fill={color} />
      </svg>
      <span
        className={cn(
          'text-[9px] uppercase tracking-[0.08em]',
          light ? 'text-zinc-500' : 'text-slate-400/90',
        )}
      >
        {label}
      </span>
      <span className={cn('knob-label text-[10px] font-medium', light ? 'text-zinc-900' : 'text-slate-100/90')}>
        {formatParam(value, unit, max - min > 100 ? 0 : 2)}
      </span>
    </div>
  );
}

interface SelectorProps {
  label: string;
  options: string[];
  value: number;
  color: string;
  onChange: (value: number) => void;
  hint?: string;
}

export function Selector({ label, options, value, color, onChange, hint }: SelectorProps) {
  return (
    <div className="flex flex-col gap-1" data-hint={hint}>
      <span className="text-[9px] uppercase tracking-[0.08em] text-slate-400/90">{label}</span>
      <div className="flex flex-wrap gap-0.5 rounded-md bg-black/30 p-0.5 ring-1 ring-white/5">
        {options.map((option, index) => {
          const active = Math.round(value) === index;
          return (
            <button
              key={option}
              onClick={(event) => {
                event.stopPropagation();
                onChange(index);
              }}
              className={cn(
                'rounded px-1.5 py-[3px] text-[9px] font-medium tracking-wide transition-colors',
                active ? 'text-slate-950' : 'text-slate-400 hover:text-slate-200',
              )}
              style={active ? { background: color } : undefined}
              data-hint={`${label} — set to ${option}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
