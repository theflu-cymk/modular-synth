import { memo, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { GripHorizontal, GripVertical, Maximize2, Minus, Palette, Trash2, Ungroup } from 'lucide-react';
import { moduleDef, panelUI, type ParamDef } from '@/graph/modules';
import { paramHint } from '@/graph/hints';
import { PORT_META, type PortType } from '@/graph/ports';
import { useRackStore, handleId, type RackNodeData } from '@/store/useRackStore';
import { Knob, Selector } from '@/components/Knob';
import { Scope } from '@/components/Scope';
import { ModuleIcon } from '@/components/ModuleIcon';
import { MarblesPanel } from '@/components/MarblesPanel';
import { cn } from '@/lib/utils';

const SWATCHES = ['#22d3ee', '#818cf8', '#a78bfa', '#f472b6', '#fb7185', '#fbbf24', '#34d399', '#e2e8f0'];

function PortRow({
  id,
  label,
  type,
  dir,
  color,
}: {
  id: string;
  label: string;
  type: PortType;
  dir: 'in' | 'out';
  color: string;
}) {
  const meta = PORT_META[type];
  const isIn = dir === 'in';
  return (
    <div
      className={cn('flex min-w-0 items-center gap-1.5', isIn ? '' : 'flex-row-reverse')}
      title={`${meta.label} · ${meta.hint}`}
      data-hint={`${label} — ${meta.label} ${isIn ? 'input' : 'output'}. ${meta.hint}.`}
    >
      <Handle
        id={handleId(dir, id)}
        type={isIn ? 'target' : 'source'}
        position={isIn ? Position.Left : Position.Right}
        className="!border-0"
        style={{
          position: 'relative',
          left: 'auto',
          right: 'auto',
          top: 'auto',
          bottom: 'auto',
          transform: 'none',
          width: 11,
          height: 11,
          background: meta.color,
          boxShadow: `0 0 0 2.5px ${color}26, 0 0 9px ${meta.glow}`,
        }}
      />
      <span className={cn('truncate text-[9.5px] leading-tight', isIn ? 'text-slate-300/90' : 'text-right text-slate-400')}>
        {label}
      </span>
    </div>
  );
}

function ParamControl({
  param,
  kind,
  value,
  color,
  onChange,
}: {
  param: ParamDef;
  kind: string;
  value: number;
  color: string;
  onChange: (value: number) => void;
}) {
  const stepped = param.options && param.options.length > 0 && param.step === undefined;
  const hint = paramHint(kind, param);
  if (stepped) {
    return (
      <Selector
        label={param.label}
        options={param.options!}
        value={value}
        color={color}
        onChange={onChange}
        hint={`${hint} Click an option to switch.`}
      />
    );
  }
  return (
    <Knob
      label={param.label}
      value={value}
      min={param.min}
      max={param.max}
      unit={param.unit}
      color={color}
      onChange={onChange}
      size={param.step ? 36 : 40}
      hint={`${hint} Drag or scroll to adjust; double-click to centre.`}
    />
  );
}

function SynthNodeComponent({ id, data, selected }: NodeProps & { data: RackNodeData }) {
  const def = moduleDef(data.kind);
  const ui = panelUI(data.kind);
  const setParam = useRackStore((s) => s.setParam);
  const setLabel = useRackStore((s) => s.setLabel);
  const setColor = useRackStore((s) => s.setColor);
  const removeNodes = useRackStore((s) => s.removeNodes);
  const [editing, setEditing] = useState(false);
  const [swatches, setSwatches] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const values = data.params;
  const color = data.color;
  const lightPanel = data.kind === 'marbles';
  const selectors = def.params.filter((p) => p.options && p.step === undefined);
  const knobs = def.params.filter((p) => !(p.options && p.step === undefined));
  const maxRows = Math.max(def.ins.length, def.outs.length);

  return (
    <div
      className={cn(
        'group',
        lightPanel ? 'panel-marbles' : 'panel-shell',
        `shape-${ui.shape}`,
        selected && 'ring-1 ring-indigo-300/40',
      )}
      style={{ borderColor: `${color}33` }}
      data-hint={`${def.name} — ${def.blurb}`}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{ background: `linear-gradient(90deg, ${color}, ${color}33 60%, transparent)` }}
      />

      {/* top drag bar */}
      <div
        className="drag-bar flex min-h-[48px] select-none items-center gap-2 px-3 py-2.5"
        style={{
          background: lightPanel
            ? 'linear-gradient(180deg, rgba(24,24,27,0.1), transparent)'
            : `linear-gradient(180deg, ${color}1f, transparent)`,
        }}
        data-hint={`${data.label} — drag this header to move the module`}
      >
        <GripHorizontal className={cn('size-3.5 shrink-0', lightPanel ? 'text-zinc-400' : 'text-slate-600')} />
        <div
          className="flex size-5 shrink-0 items-center justify-center rounded-md"
          style={{ background: `${color}22`, boxShadow: `inset 0 0 0 1px ${color}44` }}
        >
          <ModuleIcon category={def.category} className="size-3" style={{ color }} />
        </div>
        {editing ? (
          <input
            ref={inputRef}
            autoFocus
            defaultValue={data.label}
            onBlur={(event) => {
              const value = event.currentTarget.value.trim();
              if (value) setLabel(id, value);
              setEditing(false);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') setEditing(false);
            }}
            className="nodrag w-full min-w-0 rounded bg-black/40 px-1.5 py-0.5 text-[11px] font-semibold text-white outline-none ring-1 ring-white/20"
          />
        ) : (
          <button
            className={cn(
              'nodrag min-w-0 flex-1 truncate text-left text-[11px] font-semibold tracking-wide',
              lightPanel ? 'text-zinc-900' : 'text-slate-100',
            )}
            onDoubleClick={() => setEditing(true)}
            title="Double-click to rename"
            data-hint="Rename module — double-click the name to edit it"
          >
            {data.label}
          </button>
        )}
        {!collapsed && (
          <button
            className={cn(
              'nodrag rounded p-1 opacity-0 transition group-hover:opacity-100',
              lightPanel
                ? 'text-zinc-500 hover:bg-black/10 hover:text-zinc-800'
                : 'text-slate-500 hover:bg-white/5 hover:text-slate-200',
            )}
            onClick={() => setSwatches((v) => !v)}
            title="Panel colour"
            data-hint="Panel colour — choose a colour for this module"
          >
            <Palette className="size-3" />
          </button>
        )}
        <button
          className={cn(
            'nodrag rounded p-1 transition',
            lightPanel ? 'text-zinc-500 hover:bg-black/10 hover:text-zinc-900' : 'text-slate-400 hover:bg-white/10 hover:text-white',
          )}
          onClick={() => {
            setSwatches(false);
            setCollapsed((value) => !value);
          }}
          title={collapsed ? 'Expand module' : 'Minimise module'}
          aria-expanded={!collapsed}
          data-hint={
            collapsed
              ? 'Expand module — show its controls again'
              : 'Minimise module — collapse to just the scope and ports'
          }
        >
          {collapsed ? <Maximize2 className="size-3" /> : <Minus className="size-3" />}
        </button>
        {!collapsed && (
          <button
            className={cn(
              'nodrag rounded p-1 transition',
              lightPanel
                ? 'text-zinc-500 hover:bg-rose-500/15 hover:text-rose-600'
                : 'text-slate-500 hover:bg-rose-500/15 hover:text-rose-300',
            )}
            onClick={() => removeNodes([id])}
            title="Delete module"
            data-hint="Delete module — remove it and its cables"
          >
            <Trash2 className="size-3" />
          </button>
        )}
      </div>

      {!collapsed && swatches && (
        <div className="nodrag absolute right-2 top-11 z-20 grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-[#0b0e14] p-1.5 shadow-xl">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              className="size-3.5 rounded-full ring-1 ring-black/60 transition hover:scale-110"
              style={{ background: swatch }}
              onClick={() => {
                setColor(id, swatch);
                setSwatches(false);
              }}
              data-hint={`Panel colour — set to ${swatch}`}
            />
          ))}
          <label
            className="col-span-4 mt-1 flex cursor-pointer items-center justify-center gap-1 rounded bg-white/5 py-0.5 text-[8px] uppercase tracking-wider text-slate-400 hover:text-white"
            title="Custom colour"
            data-hint="Custom panel colour — open the colour picker"
          >
            custom
            <input
              type="color"
              value={color}
              onChange={(event) => setColor(id, event.target.value)}
              className="h-3 w-4 cursor-pointer border-0 bg-transparent p-0"
            />
          </label>
        </div>
      )}

      {data.kind === 'marbles' && !collapsed ? (
        <MarblesPanel id={id} data={data} />
      ) : (
        <>
          <div className="px-3 pb-1" data-hint="Live scope — the waveform this module is outputting right now">
            <Scope moduleId={id} kind={data.kind} color={color} params={values} size={ui.scope} />
          </div>

          {/* ports */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-[3px] px-3 pb-1 pt-1">
            <div className="flex flex-col gap-[3px]">
              {def.ins.map((port) => (
                <PortRow key={port.id} id={port.id} label={port.label} type={port.type} dir="in" color={color} />
              ))}
              {def.ins.length === 0 && <span className="text-[9px] text-slate-600">no inputs</span>}
            </div>
            <div className="flex flex-col items-end gap-[3px]">
              {def.outs.map((port) => (
                <PortRow key={port.id} id={port.id} label={port.label} type={port.type} dir="out" color={color} />
              ))}
              {def.outs.length === 0 && <span className="text-[9px] text-slate-600">—</span>}
            </div>
          </div>
          <span className="sr-only">{maxRows} ports</span>

          {!collapsed && (
            <>
              {selectors.length > 0 && (
                <div className="flex flex-col gap-1.5 px-3 pt-1">
                  {selectors.map((param) => (
                    <ParamControl
                      key={param.id}
                      param={param}
                      kind={data.kind}
                      value={values[param.id] ?? param.default}
                      color={color}
                      onChange={(value) => setParam(id, param.id, value)}
                    />
                  ))}
                </div>
              )}

              {knobs.length > 0 && (
                <div
                  className={cn(
                    'nodrag grid gap-y-1.5 px-2 pb-2 pt-2',
                    ui.w < 190 ? 'grid-cols-3' : ui.w < 250 ? 'grid-cols-3' : 'grid-cols-4',
                  )}
                >
                  {knobs.map((param) => (
                    <ParamControl
                      key={param.id}
                      param={param}
                      kind={data.kind}
                      value={values[param.id] ?? param.default}
                      color={color}
                      onChange={(value) => setParam(id, param.id, value)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* bottom drag bar */}
      {!collapsed && (
        <div
          className={cn(
            'drag-bar etched flex items-center justify-between border-t px-3 py-1',
            lightPanel ? 'border-black/10' : 'border-white/5',
          )}
        >
          <span className={cn('text-[8px] uppercase tracking-[0.16em]', lightPanel ? 'text-zinc-500' : 'text-slate-500')}>
            {def.category}
          </span>
          <GripVertical className={cn('size-3', lightPanel ? 'text-zinc-400' : 'text-slate-600')} />
        </div>
      )}
    </div>
  );
}

export const SynthNode = memo(SynthNodeComponent);

function GroupNodeComponent({ id, data, selected }: NodeProps & { data: RackNodeData }) {
  const setLabel = useRackStore((s) => s.setLabel);
  const setColor = useRackStore((s) => s.setColor);
  const ungroup = useRackStore((s) => s.ungroup);
  const addGroupOutput = useRackStore((s) => s.addGroupOutput);
  const [editing, setEditing] = useState(false);
  const color = data.color;
  const outputs = data.outputs ?? ['audio'];

  return (
    <div
      className={cn(
        'relative h-full w-full rounded-2xl border border-dashed',
        selected && 'ring-1 ring-indigo-300/40',
      )}
      style={{
        borderColor: `${color}88`,
        background: `linear-gradient(180deg, ${color}12, rgba(8,10,15,0.35))`,
        boxShadow: `inset 0 0 60px -30px ${color}`,
      }}
    >
      <div
        className="drag-bar flex h-[46px] items-center gap-2 rounded-t-2xl border-b px-3"
        style={{ borderColor: `${color}33`, background: `linear-gradient(90deg, ${color}26, transparent)` }}
        data-hint={`${data.label} — group of ${data.children?.length ?? 0} modules. Drag this header to move the whole group.`}
      >
        <span className="size-2 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
        {editing ? (
          <input
            autoFocus
            defaultValue={data.label}
            onBlur={(event) => {
              const value = event.currentTarget.value.trim();
              if (value) setLabel(id, value);
              setEditing(false);
            }}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            className="nodrag w-40 rounded bg-black/40 px-1.5 py-0.5 text-[12px] font-semibold text-white outline-none ring-1 ring-white/20"
          />
        ) : (
          <button
            className="nodrag text-[12px] font-semibold text-slate-100"
            onDoubleClick={() => setEditing(true)}
            data-hint="Rename group — double-click the name to edit it"
          >
            {data.label}
          </button>
        )}
        <span className="rounded bg-black/30 px-1.5 py-0.5 text-[8px] uppercase tracking-widest text-slate-400">
          group · {data.children?.length ?? 0}
        </span>
        <div className="nodrag ml-auto flex items-center gap-1">
          {['#8b5cf6', '#22d3ee', '#f472b6', '#fbbf24'].map((swatch) => (
            <button
              key={swatch}
              onClick={() => setColor(id, swatch)}
              className="size-2.5 rounded-full ring-1 ring-black/50"
              style={{ background: swatch }}
              data-hint={`Group colour — set to ${swatch}`}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(event) => setColor(id, event.target.value)}
            className="size-3.5 cursor-pointer rounded-full border-0 bg-transparent p-0"
            title="Custom group colour"
            data-hint="Custom group colour — open the colour picker"
          />
          <button
            onClick={() => ungroup(id)}
            className="ml-1 rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
            title="Ungroup"
            data-hint="Ungroup — release the modules and remove the group frame"
          >
            <Ungroup className="size-3" />
          </button>
        </div>
      </div>

      <div className="drag-bar absolute inset-x-0 bottom-0 flex h-3 items-center justify-center">
        <span className="h-[3px] w-10 rounded-full bg-white/10" />
      </div>

      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-end gap-2">
        {outputs.map((output) => (
          <div key={output} className="flex items-center gap-1.5">
            <span className="text-[9px] uppercase tracking-[0.12em] text-slate-400">
              {output === 'audio' ? 'audio out' : 'cv out'}
            </span>
            <Handle
              id={handleId('out', output)}
              type="source"
              position={Position.Right}
              style={{
                position: 'relative',
                transform: 'none',
                width: 12,
                height: 12,
                background: PORT_META[output].color,
                boxShadow: `0 0 0 3px ${color}33, 0 0 10px ${PORT_META[output].glow}`,
              }}
              data-hint={
                output === 'audio'
                  ? 'Group audio out — the summed output of every module inside'
                  : 'Group CV out — the control signal from this group'
              }
            />
          </div>
        ))}
        {!outputs.includes('cv') && (
          <button
            onClick={() => addGroupOutput(id, 'cv')}
            className="nodrag rounded border border-dashed border-white/20 px-1 py-0.5 text-[8px] uppercase tracking-wider text-slate-500 transition hover:border-indigo-300/50 hover:text-indigo-200"
            title="Add a CV output for this group"
            data-hint="Add a CV output so this group can modulate other modules"
          >
            + cv out
          </button>
        )}
      </div>
    </div>
  );
}

export const GroupNode = memo(GroupNodeComponent);
