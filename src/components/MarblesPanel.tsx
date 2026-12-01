import { Handle, Position } from '@xyflow/react';
import { Knob } from '@/components/Knob';
import { Scope } from '@/components/Scope';
import { moduleDef, type ParamDef } from '@/graph/modules';
import { PORT_META, type PortType } from '@/graph/ports';
import { handleId, useRackStore, type RackNodeData } from '@/store/useRackStore';
import { paramHint } from '@/graph/hints';
import { cn } from '@/lib/utils';

const DEF = moduleDef('marbles');
const param = (id: string) => DEF.params.find((p) => p.id === id) as ParamDef;

function Jack({
  id,
  label,
  type,
  dir,
  dark,
}: {
  id: string;
  label: string;
  type: PortType;
  dir: 'in' | 'out';
  dark?: boolean;
}) {
  const meta = PORT_META[type];
  return (
    <div
      className={cn('flex flex-col items-center gap-1', dark ? 'text-zinc-300' : 'text-zinc-600')}
      data-hint={`${label} — ${meta.label} ${dir === 'in' ? 'input' : 'output'}. ${meta.hint}.`}
    >
      <Handle
        id={handleId(dir, id)}
        type={dir === 'in' ? 'target' : 'source'}
        position={dir === 'in' ? Position.Top : Position.Bottom}
        className="!border-0"
        style={{
          position: 'relative',
          left: 'auto',
          right: 'auto',
          top: 'auto',
          bottom: 'auto',
          transform: 'none',
          width: 17,
          height: 17,
          background:
            'radial-gradient(circle at 34% 28%, #101114 0 32%, #d4d4d8 36% 62%, #6b7280 66% 100%)',
          boxShadow: `0 0 0 2px ${meta.color}55, 0 1px 3px rgba(0,0,0,0.55)`,
        }}
      />
      <span className="text-[7.5px] font-semibold uppercase leading-none tracking-[0.06em]">{label}</span>
    </div>
  );
}

function CycleButton({
  label,
  options,
  value,
  onClick,
  hint,
}: {
  label: string;
  options: string[];
  value: number;
  onClick: () => void;
  hint: string;
}) {
  return (
    <button
      onClick={onClick}
      data-hint={hint}
      title={hint}
      className="flex min-w-[46px] flex-col items-center gap-0.5 rounded-md border border-zinc-500/60 bg-zinc-900 px-1 py-1 text-zinc-100 shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition hover:brightness-125 active:scale-[0.97]"
    >
      <span className="size-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]" />
      <span className="text-[7.5px] font-semibold uppercase leading-none tracking-[0.1em]">{label}</span>
      <span className="text-[7px] leading-none text-zinc-400">{options[Math.round(value)] ?? '—'}</span>
    </button>
  );
}

function LedToggle({
  label,
  on,
  onClick,
  hint,
}: {
  label: string;
  on: boolean;
  onClick: () => void;
  hint: string;
}) {
  return (
    <button
      onClick={onClick}
      data-hint={hint}
      title={hint}
      className={cn(
        'flex items-center gap-1 rounded-full border px-1.5 py-0.5 transition active:scale-[0.97]',
        on
          ? 'border-zinc-700 bg-zinc-900 text-zinc-100'
          : 'border-zinc-400 bg-zinc-200/80 text-zinc-500 hover:text-zinc-700',
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          on ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]' : 'bg-zinc-400',
        )}
      />
      <span className="text-[8px] font-semibold uppercase leading-none tracking-[0.08em]">{label}</span>
    </button>
  );
}

export function MarblesPanel({ id, data }: { id: string; data: RackNodeData }) {
  const setParam = useRackStore((s) => s.setParam);
  const p = data.params;
  const set = (pid: string, value: number) => setParam(id, pid, value);
  const cycle = (pid: string, count: number) => set(pid, (Math.round(p[pid] ?? 0) + 1) % count);

  const knob = (pid: string, size: number) => {
    const def = param(pid);
    return (
      <Knob
        key={pid}
        label={def.label}
        value={p[pid] ?? def.default}
        min={def.min}
        max={def.max}
        unit={def.unit}
        color="#18181b"
        tone="light"
        size={size}
        onChange={(value) => set(pid, value)}
        hint={`${paramHint('marbles', def)} Drag or scroll to adjust.`}
      />
    );
  };

  return (
    <div className="px-3 pb-3 pt-2 text-zinc-900">
      <div className="mb-2 flex items-end justify-between border-b border-zinc-500/40 pb-1">
        <span className="text-[15px] font-semibold tracking-[0.22em]">MARBLES</span>
        <span className="text-[8px] uppercase tracking-[0.18em] text-zinc-500">random sampler</span>
      </div>

      <div className="mb-2 overflow-hidden rounded-md border border-zinc-500/50 bg-[#0b0c10] p-[3px] shadow-inner">
        <Scope moduleId={id} kind={data.kind} color="#e2e8f0" params={p} size="small" />
      </div>

      {/* t / deja vu / X */}
      <div className="flex items-start justify-between gap-1">
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <CycleButton
            label="t mode"
            options={['Coin', 'Divide', 'Grids']}
            value={p.tMode ?? 0}
            onClick={() => cycle('tMode', 3)}
            hint="t Mode — Coin routes each pulse to t1 or t3, Divide builds contrasting clock divisions, Grids plays kick/snare patterns."
          />
          <span className="text-[7px] uppercase tracking-[0.14em] text-zinc-500">trigger</span>
        </div>

        <div className="flex flex-col items-center">
          {knob('dejaVu', 62)}
          <div className="mt-1 flex items-center gap-1">
            <LedToggle
              label="t"
              on={(p.tLoop ?? 0) >= 1}
              onClick={() => set('tLoop', (p.tLoop ?? 0) >= 1 ? 0 : 1)}
              hint="t Deja Vu — lock the t1/t3 rhythm decisions into a repeating loop."
            />
            <LedToggle
              label="X"
              on={(p.xLoop ?? 0) >= 1}
              onClick={() => set('xLoop', (p.xLoop ?? 0) >= 1 ? 0 : 1)}
              hint="X Deja Vu — lock the X voltages into a repeating loop."
            />
          </div>
          <div className="mt-1.5">
            <Jack id="dejavu" label="Deja Vu CV" type="cv" dir="in" />
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1">
          <CycleButton
            label="X mode"
            options={['All', 'Opposite', 'Inverse']}
            value={p.xMode ?? 0}
            onClick={() => cycle('xMode', 3)}
            hint="X Mode — All follows the panel, Opposite mirrors X2 on X1/X3, Inverse keeps X2 centred and mirrors X3 on X1."
          />
          <CycleButton
            label="Range"
            options={['0–2V', '0–5V', '±5V']}
            value={p.xRange ?? 0}
            onClick={() => cycle('xRange', 3)}
            hint="Range — output voltage window of the X generator."
          />
          <CycleButton
            label="Ext"
            options={['Int', 'Ext']}
            value={p.extMode ?? 0}
            onClick={() => cycle('extMode', 2)}
            hint="Ext Mode — sample the Spread CV input instead of generating random voltages."
          />
        </div>
      </div>

      <div className="mt-1 flex flex-col items-center">
        {knob('length', 46)}
      </div>

      <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
        <div className="flex flex-col items-center gap-1">
          {knob('rate', 54)}
          <Jack id="rate" label="Rate CV" type="cv" dir="in" />
          <CycleButton
            label="Clock"
            options={['/4', '×1', '×4']}
            value={p.clockRange ?? 1}
            onClick={() => cycle('clockRange', 3)}
            hint="Clock range — divide the internal clock by four, run it straight, or multiply it by four."
          />
        </div>
        <div className="flex flex-col items-center gap-1">
          {knob('spread', 54)}
          <Jack id="spread" label="Spread CV" type="cv" dir="in" />
        </div>

        <div className="flex flex-col items-center gap-1">
          {knob('biasT', 44)}
          <Jack id="biasT" label="t Bias CV" type="cv" dir="in" />
        </div>
        <div className="flex flex-col items-center gap-1">
          {knob('biasX', 44)}
          <Jack id="biasX" label="X Bias CV" type="cv" dir="in" />
        </div>

        <div className="flex flex-col items-center gap-1">
          {knob('jitter', 40)}
          <Jack id="jitter" label="Jitter CV" type="cv" dir="in" />
        </div>
        <div className="flex flex-col items-center gap-1">
          {knob('steps', 40)}
          <Jack id="steps" label="Steps CV" type="cv" dir="in" />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-around gap-2">
        <Jack id="clock" label="Clock" type="gate" dir="in" />
        <Jack id="xclock" label="X Clock" type="gate" dir="in" />
      </div>

      <div className="mt-1.5 rounded-md bg-[#1b1b1f] px-2 pb-2 pt-2 shadow-inner">
        <div className="grid grid-cols-7 gap-0.5">
          <Jack id="t1" label="t1" type="gate" dir="out" dark />
          <Jack id="t2" label="t2" type="gate" dir="out" dark />
          <Jack id="t3" label="t3" type="gate" dir="out" dark />
          <Jack id="y" label="Y" type="cv" dir="out" dark />
          <Jack id="x1" label="X1" type="cv" dir="out" dark />
          <Jack id="x2" label="X2" type="cv" dir="out" dark />
          <Jack id="x3" label="X3" type="cv" dir="out" dark />
        </div>
      </div>
    </div>
  );
}
