import { useMemo } from 'react';
import { Boxes, Layers, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { useRackStore } from '@/store/useRackStore';
import { GlowButton } from '@/components/kokonut/GlowButton';
import { cn } from '@/lib/utils';

export function TopBar() {
  const nodes = useRackStore((s) => s.nodes);
  const edges = useRackStore((s) => s.edges);
  const running = useRackStore((s) => s.running);
  const bpm = useRackStore((s) => s.bpm);
  const setBpm = useRackStore((s) => s.setBpm);
  const toggleTransport = useRackStore((s) => s.toggleTransport);
  const groupSelection = useRackStore((s) => s.groupSelection);
  const clearRack = useRackStore((s) => s.clearRack);
  const loadStarter = useRackStore((s) => s.loadStarter);

  const selected = useMemo(() => nodes.filter((n) => n.selected && n.type === 'synth').map((n) => n.id), [nodes]);
  const groupCount = nodes.filter((n) => n.type === 'group').length;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-[54px] items-center gap-3 px-4">
      <div className="pointer-events-auto flex items-center gap-2.5" data-hint="Riot Rack — a modular synth on an infinite canvas">
        <div className="relative flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-500 shadow-[0_0_24px_-4px_rgba(139,92,246,0.9)]">
          <Boxes className="size-4 text-white" />
        </div>
        <div className="leading-none">
          <div className="text-[13px] font-bold tracking-[0.22em] text-white">RIOT RACK</div>
          <div className="mt-1 text-[8.5px] uppercase tracking-[0.2em] text-slate-500">
            modular synth canvas
          </div>
        </div>
      </div>

      <div className="pointer-events-auto ml-2 flex items-center gap-1.5 rounded-xl bg-white/[0.03] px-1.5 py-1 ring-1 ring-white/10 backdrop-blur">
        <GlowButton
          variant={running ? 'danger' : 'success'}
          onClick={toggleTransport}
          icon={running ? <Pause className="size-3" /> : <Play className="size-3" />}
          className="min-w-[58px]"
          data-hint={running ? 'Stop the transport clock (Space)' : 'Start the transport clock (Space)'}
        >
          {running ? 'Stop' : 'Play'}
        </GlowButton>
        <span
          className={cn('size-1.5 rounded-full transition-colors', running ? 'bg-emerald-400' : 'bg-slate-600')}
          style={running ? { animation: `pulse-ring 1s ${60 / Math.max(40, bpm)}s infinite` } : undefined}
        />
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button
          onClick={() => setBpm(bpm - 1)}
          className="rounded p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          data-hint="Decrease the tempo by 1 BPM"
        >
          <Minus className="size-3" />
        </button>
        <div className="flex w-14 flex-col items-center" data-hint="Master tempo — the rack clock runs from this BPM">
          <span className="text-[13px] font-semibold tabular-nums leading-none text-white">{bpm}</span>
          <span className="text-[7px] uppercase tracking-[0.2em] text-slate-500">bpm</span>
        </div>
        <button
          onClick={() => setBpm(bpm + 1)}
          className="rounded p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          data-hint="Increase the tempo by 1 BPM"
        >
          <Plus className="size-3" />
        </button>
      </div>

      <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
        <div className="mr-2 hidden items-center gap-3 text-[9px] uppercase tracking-[0.16em] text-slate-500 lg:flex">
          <span>{nodes.filter((n) => n.type !== 'group').length} modules</span>
          <span>{edges.length} patches</span>
          <span>{groupCount} groups</span>
        </div>
        <GlowButton
          variant="ghost"
          onClick={() => groupSelection(selected)}
          disabled={selected.length === 0}
          icon={<Layers className="size-3" />}
          data-hint="Group the selected modules into one collapsible frame (G)"
        >
          Group{selected.length ? ` (${selected.length})` : ''}
        </GlowButton>
        <GlowButton
          variant="ghost"
          onClick={loadStarter}
          icon={<RotateCcw className="size-3" />}
          data-hint="Starter — reload the demo patch that came with the rack"
        >
          Starter
        </GlowButton>
        <GlowButton
          variant="danger"
          onClick={clearRack}
          data-hint="Clear — remove every module and cable from the canvas"
        >
          Clear
        </GlowButton>
      </div>
    </header>
  );
}
