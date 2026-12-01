import { useCallback, useEffect, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Panel,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
} from '@xyflow/react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { useRackStore, parseHandle } from '@/store/useRackStore';
import { canConnect } from '@/graph/ports';
import { findPort } from '@/graph/modules';
import { SynthNode, GroupNode } from '@/components/SynthNode';
import { SignalEdge } from '@/components/SignalEdge';
import { Palette } from '@/components/Palette';
import { TopBar } from '@/components/TopBar';
import { SuggestionToast } from '@/components/SuggestionToast';
import { HintBar } from '@/components/HintBar';

const nodeTypes = { synth: SynthNode, group: GroupNode };
const edgeTypes = { signal: SignalEdge };

function ZoomControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <div className="flex items-center gap-0.5 rounded-xl bg-[#0b0e14]/85 p-1 ring-1 ring-white/10 backdrop-blur">
      <button
        onClick={() => zoomOut()}
        className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
        data-hint="Zoom out"
      >
        <Minus className="size-3" />
      </button>
      <button
        onClick={() => fitView({ duration: 400, padding: 0.2 })}
        className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
        data-hint="Fit the whole rack in view"
      >
        <Maximize2 className="size-3" />
      </button>
      <button
        onClick={() => zoomIn()}
        className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
        data-hint="Zoom in"
      >
        <Plus className="size-3" />
      </button>
    </div>
  );
}

export function Canvas() {
  const nodes = useRackStore((s) => s.nodes);
  const edges = useRackStore((s) => s.edges);
  const onNodesChange = useRackStore((s) => s.onNodesChange);
  const onEdgesChange = useRackStore((s) => s.onEdgesChange);
  const connect = useRackStore((s) => s.connect);
  const removeEdge = useRackStore((s) => s.removeEdge);
  const loadStarter = useRackStore((s) => s.loadStarter);
  const toggleTransport = useRackStore((s) => s.toggleTransport);
  const groupSelection = useRackStore((s) => s.groupSelection);
  const { fitView } = useReactFlow();

  useEffect(() => {
    loadStarter();
    const timer = window.setTimeout(() => fitView({ padding: 0.25, duration: 300 }), 120);
    return () => window.clearTimeout(timer);
  }, [fitView, loadStarter]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, [contenteditable="true"]')) return;
      if (event.code === 'Space') {
        event.preventDefault();
        toggleTransport();
      }
      if (event.key.toLowerCase() === 'g') {
        const ids = useRackStore
          .getState()
          .nodes.filter((n) => n.selected && n.type === 'synth')
          .map((n) => n.id);
        if (ids.length) groupSelection(ids);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [groupSelection, toggleTransport]);

  const isValidConnection = useCallback((connection: Connection | Edge) => {
    const sourceNode = useRackStore.getState().nodes.find((n) => n.id === connection.source);
    const targetNode = useRackStore.getState().nodes.find((n) => n.id === connection.target);
    if (!sourceNode || !targetNode) return false;
    const src = parseHandle(connection.sourceHandle);
    const dst = parseHandle(connection.targetHandle);
    if (!src || !dst) return false;
    const sourceType =
      sourceNode.type === 'group'
        ? src.port === 'cv'
          ? 'cv'
          : 'audio'
        : findPort(sourceNode.data.kind, src.port, 'out')?.type;
    const targetType = targetNode.type === 'group' ? undefined : findPort(targetNode.data.kind, dst.port, 'in')?.type;
    if (!sourceType || !targetType) return false;
    return canConnect(sourceType, targetType);
  }, []);

  const handleReconnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, edge: Edge) => {
      const target = event.target as Element | null;
      if (!target?.closest('.react-flow__handle')) removeEdge(edge.id);
    },
    [removeEdge],
  );

  const defaultEdgeOptions = useMemo(() => ({ type: 'signal' as const }), []);

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={connect}
        isValidConnection={isValidConnection}
        onReconnectEnd={handleReconnectEnd}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        minZoom={0.18}
        maxZoom={1.8}
        nodeDragThreshold={2}
        selectionKeyCode="Shift"
        multiSelectionKeyCode="Shift"
        deleteKeyCode={['Backspace', 'Delete']}
        panOnScroll
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
        className="bg-transparent"
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1.15} color="#232b3a" />
        <Panel position="bottom-center" className="!mb-11">
          <ZoomControls />
        </Panel>
        {nodes.length === 0 && (
          <Panel position="top-center" className="!mt-20">
            <div className="glass rounded-xl px-4 py-3 text-center">
              <div className="text-[12px] font-semibold text-slate-200">Empty rack</div>
              <div className="mt-1 text-[10px] text-slate-500">Pick a module on the left, or hit Starter.</div>
            </div>
          </Panel>
        )}
      </ReactFlow>
      <TopBar />
      <Palette />
      <SuggestionToast />
      <HintBar />
    </div>
  );
}
