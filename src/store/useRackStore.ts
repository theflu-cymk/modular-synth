import { create } from 'zustand';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { defaultParams, findPort, moduleDef, panelUI } from '@/graph/modules';
import { GROUP_HEADER, GROUP_PAD, premadeGroup, premadeGroupSize } from '@/graph/premadeGroups';
import { canConnect } from '@/graph/ports';
import { audioEngine } from '@/audio/engine';
import { suggestionsFor, type SuggestionRule } from '@/suggestions/data';

export interface RackNodeData extends Record<string, unknown> {
  kind: string;
  label: string;
  color: string;
  params: Record<string, number>;
  groupId?: string;
  children?: string[];
  /** Group output ports; starts with a summed audio out and can add CV. */
  outputs?: ('audio' | 'cv')[];
}

export type RackNode = Node<RackNodeData, 'synth' | 'group'>;

export const handleId = (dir: 'in' | 'out', portId: string) => `${dir}:${portId}`;

export function parseHandle(id: string | null | undefined): { dir: 'in' | 'out'; port: string } | null {
  if (!id) return null;
  const [dir, ...rest] = id.split(':');
  if (dir !== 'in' && dir !== 'out') return null;
  return { dir, port: rest.join(':') };
}

let counter = 0;
const uid = (prefix = 'n') => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

const NODE_ESTIMATE_HEIGHT = 200;

function nodeRect(node: RackNode) {
  const width = node.measured?.width ?? panelUI(node.data.kind).w;
  const height = node.measured?.height ?? NODE_ESTIMATE_HEIGHT;
  return { x: node.position.x, y: node.position.y, width, height };
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  return a.x < b.x + b.width + 24 && a.x + a.width + 24 > b.x && a.y < b.y + b.height + 24 && a.y + a.height + 24 > b.y;
}

export interface SuggestionState {
  rule: SuggestionRule;
  nodeId: string;
}

interface RackStore {
  nodes: RackNode[];
  edges: Edge[];
  bpm: number;
  running: boolean;
  audioStarted: boolean;
  suggestion: SuggestionState | null;
  lastTechnique: string | null;

  addModule: (kind: string, position: { x: number; y: number }, suggest?: boolean) => string;
  addPremadeGroup: (presetId: string, position: { x: number; y: number }) => void;
  onNodesChange: (changes: NodeChange<RackNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<Edge>[]) => void;
  removeNodes: (ids: string[]) => void;
  connect: (connection: Connection) => void;
  removeEdge: (edgeId: string) => void;
  setParam: (id: string, param: string, value: number) => void;
  nudgeParam: (id: string, param: string, delta: number) => void;
  setLabel: (id: string, label: string) => void;
  setColor: (id: string, color: string) => void;
  groupSelection: (ids: string[]) => void;
  ungroup: (groupId: string) => void;
  addGroupOutput: (groupId: string, type: 'audio' | 'cv') => void;

  dismissSuggestion: () => void;
  applySuggestion: () => void;

  setBpm: (bpm: number) => void;
  toggleTransport: () => void;
  loadStarter: () => void;
  clearRack: () => void;
}

function syncNodeToAudio(node: RackNode) {
  if (node.type === 'group') return;
  audioEngine.addModule(node.id, node.data.kind, node.data.params);
}

function makeNode(
  kind: string,
  position: { x: number; y: number },
  opts: { label?: string; color?: string } = {},
): RackNode {
  const def = moduleDef(kind);
  return {
    id: uid(kind === 'master' ? 'out' : 'n'),
    type: 'synth',
    position,
    dragHandle: '.drag-bar',
    style: { width: panelUI(kind).w },
    data: {
      kind,
      label: opts.label ?? def.name,
      color: opts.color ?? def.color,
      params: defaultParams(kind),
    },
  };
}

function wire(
  source: string,
  sourcePort: string,
  target: string,
  targetPort: string,
): { edge: Edge; ok: boolean } {
  const edge: Edge = {
    id: `e-${source}-${sourcePort}-${target}-${targetPort}`,
    source,
    sourceHandle: handleId('out', sourcePort),
    target,
    targetHandle: handleId('in', targetPort),
    type: 'signal',
    data: { portType: findPortKind(target, targetPort) },
  };
  return { edge, ok: true };
}

function findPortKind(nodeId: string, portId: string) {
  const node = useRackStore.getState().nodes.find((n) => n.id === nodeId);
  if (!node) return 'audio';
  if (node.type === 'group') return 'audio';
  return findPort(node.data.kind, portId, 'in')?.type ?? 'audio';
}

export const useRackStore = create<RackStore>((set, get) => ({
  nodes: [],
  edges: [],
  bpm: 126,
  running: false,
  audioStarted: false,
  suggestion: null,
  lastTechnique: null,

  addModule: (kind, position, suggest = true) => {
    const node = makeNode(kind, position);
    set((state) => ({ nodes: [...state.nodes, node] }));
    syncNodeToAudio(node);
    set({ running: audioEngine.running, audioStarted: !!audioEngine.ctx });

    if (suggest && kind !== 'master') {
      const rules = suggestionsFor(kind);
      if (rules.length) {
        const pick = rules[Math.floor(Math.random() * rules.length)];
        set({ suggestion: { rule: pick, nodeId: node.id }, lastTechnique: pick.technique });
      }
    }
    return node.id;
  },

  addPremadeGroup: (presetId, position) => {
    const preset = premadeGroup(presetId);
    if (!preset) return;
    const size = premadeGroupSize(preset);
    const groupId = uid('g');
    const children: RackNode[] = [];
    const byKey = new Map<string, RackNode>();

    for (const module of preset.modules) {
      const node = makeNode(module.kind, { x: 0, y: 0 }, { label: module.label });
      node.parentId = groupId;
      node.extent = 'parent';
      node.position = { x: GROUP_PAD + module.x, y: GROUP_HEADER + GROUP_PAD + module.y };
      node.data.params = { ...node.data.params, ...(module.params ?? {}) };
      node.data.groupId = groupId;
      byKey.set(module.key, node);
      children.push(node);
    }

    const group: RackNode = {
      id: groupId,
      type: 'group',
      position,
      dragHandle: '.drag-bar',
      style: { width: size.width, height: size.height },
      data: {
        kind: 'group',
        label: preset.name,
        color: preset.color,
        params: {},
        children: children.map((child) => child.id),
        outputs: preset.outputs ?? ['audio'],
      },
    };

    const edges: Edge[] = [];
    for (const link of preset.wires) {
      const source = byKey.get(link.from);
      const target = byKey.get(link.to);
      if (!source || !target) continue;
      const type = findPort(target.data.kind, link.toPort, 'in')?.type;
      if (!type) continue;
      edges.push({
        id: `e-${source.id}-${link.fromPort}-${target.id}-${link.toPort}`,
        source: source.id,
        sourceHandle: handleId('out', link.fromPort),
        target: target.id,
        targetHandle: handleId('in', link.toPort),
        type: 'signal',
        data: { portType: type },
      });
    }

    set((state) => ({ nodes: [...state.nodes, group, ...children], edges: [...state.edges, ...edges] }));

    children.forEach(syncNodeToAudio);
    edges.forEach((edge) => {
      const src = parseHandle(edge.sourceHandle);
      const dst = parseHandle(edge.targetHandle);
      if (!src || !dst) return;
      audioEngine.connect(edge.source, src.port, edge.target, dst.port);
    });
    audioEngine.addGroup(groupId);
    audioEngine.syncGroup(groupId, children.map((child) => child.id));
    set({ audioStarted: !!audioEngine.ctx, running: audioEngine.running });

    // Drop the group straight into the rack out, so a preset makes sound immediately.
    let master = get().nodes.find((node) => node.data.kind === 'master');
    if (!master) {
      const out = makeNode(
        'master',
        { x: position.x + size.width + 120, y: position.y + 40 },
        { label: 'Rack Out', color: '#e2e8f0' },
      );
      master = out;
      set((state) => ({ nodes: [...state.nodes, out] }));
      syncNodeToAudio(out);
    }
    if (master) {
      get().connect({
        source: groupId,
        target: master.id,
        sourceHandle: handleId('out', 'audio'),
        targetHandle: handleId('in', 'in1'),
      });
    }
  },

  onNodesChange: (changes) => {
    const removes = changes.filter((c): c is Extract<NodeChange<RackNode>, { type: 'remove' }> => c.type === 'remove');
    if (removes.length) {
      const ids = new Set(removes.map((c) => c.id));
      // Detach children before their parent group disappears, or they would be orphaned.
      removes.forEach((change) => {
        if (get().nodes.find((n) => n.id === change.id)?.type === 'group') get().ungroup(change.id);
      });
      const removedEdges = get().edges.filter((e) => ids.has(e.source) || ids.has(e.target));
      removedEdges.forEach((edge) => detachEdge(edge));
      set((state) => ({
        nodes: applyNodeChanges(changes, state.nodes),
        edges: state.edges.filter((e) => !ids.has(e.source) && !ids.has(e.target)),
      }));
      ids.forEach((id) => audioEngine.removeModule(id));
      return;
    }
    set((state) => ({ nodes: applyNodeChanges(changes, state.nodes) }));
  },

  onEdgesChange: (changes) => {
    const removes = changes.filter((c) => c.type === 'remove');
    removes.forEach((change) => {
      const edge = get().edges.find((e) => e.id === change.id);
      if (edge) detachEdge(edge);
    });
    set((state) => ({ edges: applyEdgeChanges(changes, state.edges) }));
    if (removes.length) refreshGroupBuses();
  },

  removeNodes: (ids) => {
    get().onNodesChange(ids.map((id) => ({ id, type: 'remove' as const })));
  },

  connect: (connection) => {
    const { source, target, sourceHandle, targetHandle } = connection;
    if (!source || !target || !sourceHandle || !targetHandle) return;
    const nodes = get().nodes;
    const sourceNode = nodes.find((n) => n.id === source);
    const targetNode = nodes.find((n) => n.id === target);
    if (!sourceNode || !targetNode) return;

    const srcPort = parseHandle(sourceHandle);
    const dstPort = parseHandle(targetHandle);
    if (!srcPort || !dstPort) return;

    const sourceType =
      sourceNode.type === 'group'
        ? srcPort.port === 'cv'
          ? 'cv'
          : 'audio'
        : findPort(sourceNode.data.kind, srcPort.port, 'out')?.type;
    const targetType =
      targetNode.type === 'group' ? undefined : findPort(targetNode.data.kind, dstPort.port, 'in')?.type;
    if (!sourceType || !targetType) return;
    if (!canConnect(sourceType, targetType)) return;

    const duplicate = get().edges.some(
      (e) => e.source === source && e.sourceHandle === sourceHandle && e.target === target && e.targetHandle === targetHandle,
    );
    if (duplicate) return;

    const { edge } = wire(source, srcPort.port, target, dstPort.port);
    edge.data = { portType: targetType };
    set((state) => ({ edges: addEdge(edge, state.edges) }));

    if (sourceNode.type === 'group') audioEngine.connectGroup(source, target, dstPort.port);
    else audioEngine.connect(source, srcPort.port, target, dstPort.port);
    refreshGroupBuses();
  },

  removeEdge: (edgeId) => {
    const edge = get().edges.find((e) => e.id === edgeId);
    if (edge) detachEdge(edge);
    set((state) => ({ edges: state.edges.filter((e) => e.id !== edgeId) }));
    refreshGroupBuses();
  },

  setParam: (id, param, value) => {
    const node = get().nodes.find((n) => n.id === id);
    if (!node) return;
    const def = node.type === 'group' ? null : moduleDef(node.data.kind);
    const paramDef = def?.params.find((p) => p.id === param);
    const clamped = paramDef ? Math.min(paramDef.max, Math.max(paramDef.min, value)) : value;
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, params: { ...n.data.params, [param]: clamped } } } : n,
      ),
    }));
    audioEngine.setParam(id, param, clamped);
  },

  nudgeParam: (id, param, delta) => {
    const node = get().nodes.find((n) => n.id === id);
    if (!node) return;
    const current = node.data.params[param] ?? 0;
    get().setParam(id, param, current + delta);
  },

  setLabel: (id, label) => {
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n)),
    }));
  },

  setColor: (id, color) => {
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, color } } : n)),
    }));
  },

  groupSelection: (ids) => {
    const state = get();
    const children = state.nodes.filter(
      (n) => ids.includes(n.id) && n.type === 'synth' && !n.parentId && n.data.kind !== 'master',
    );
    if (!children.length) return;
    const rects = children.map(nodeRect);
    const minX = Math.min(...rects.map((r) => r.x));
    const minY = Math.min(...rects.map((r) => r.y));
    const maxX = Math.max(...rects.map((r) => r.x + r.width));
    const maxY = Math.max(...rects.map((r) => r.y + r.height));
    const pad = 26;
    const header = 54;
    const groupId = uid('g');
    const group: RackNode = {
      id: groupId,
      type: 'group',
      position: { x: minX - pad, y: minY - pad - header },
      dragHandle: '.drag-bar',
      style: { width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 + header },
      data: {
        kind: 'group',
        label: 'New Group',
        color: '#8b5cf6',
        params: {},
        children: children.map((c) => c.id),
        outputs: ['audio'],
      },
    };

    set({
      nodes: [
        group,
        ...state.nodes.map((n) => {
          if (!children.some((c) => c.id === n.id)) return n;
          return {
            ...n,
            parentId: groupId,
            extent: 'parent' as const,
            position: { x: n.position.x - group.position.x, y: n.position.y - group.position.y },
          };
        }),
      ],
    });

    audioEngine.addGroup(groupId);
    audioEngine.syncGroup(groupId, children.map((c) => c.id));
  },

  ungroup: (groupId) => {
    const state = get();
    const group = state.nodes.find((n) => n.id === groupId);
    if (!group) return;
    const groupPos = group.position;
    const removedEdges = state.edges.filter((e) => e.source === groupId || e.target === groupId);
    removedEdges.forEach((e) => detachEdge(e));
    set({
      nodes: state.nodes
        .filter((n) => n.id !== groupId)
        .map((n) =>
          n.parentId === groupId
            ? {
                ...n,
                parentId: undefined,
                extent: undefined,
                position: { x: n.position.x + groupPos.x, y: n.position.y + groupPos.y },
              }
            : n,
        ),
      edges: state.edges.filter((e) => e.source !== groupId && e.target !== groupId),
    });
    audioEngine.removeGroup(groupId);
  },

  addGroupOutput: (groupId, type) => {
    set((state) => ({
      nodes: state.nodes.map((n) => {
        if (n.id !== groupId) return n;
        const outputs = n.data.outputs ?? ['audio'];
        if (outputs.includes(type)) return n;
        return { ...n, data: { ...n.data, outputs: [...outputs, type] } };
      }),
    }));
  },

  dismissSuggestion: () => set({ suggestion: null }),

  applySuggestion: () => {
    const { suggestion, nodes, connect } = get();
    if (!suggestion) return;
    const placed = nodes.find((n) => n.id === suggestion.nodeId);
    if (!placed) return set({ suggestion: null });

    const created: string[] = [];
    const createdNodes: RackNode[] = [];
    let spin = 0;
    for (const kind of suggestion.rule.add) {
      const width = panelUI(kind).w;
      const baseX = placed.position.x + (placed.measured?.width ?? 240) + 90;
      let candidate = { x: baseX, y: placed.position.y + spin * 240 };
      let attempts = 0;
      while (
        nodes.concat(createdNodes).some((n) =>
          overlaps({ ...candidate, width, height: NODE_ESTIMATE_HEIGHT }, nodeRect(n)),
        ) && attempts < 12
      ) {
        spin++;
        attempts++;
        candidate = { x: baseX + (attempts > 6 ? 360 : 0), y: placed.position.y + spin * 210 };
      }
      const node = makeNode(kind, candidate);
      createdNodes.push(node);
      created.push(node.id);
      spin++;
    }

    const allIds = new Map<'placed' | number, string>();
    allIds.set('placed', placed.id);
    created.forEach((id, i) => allIds.set(i, id));

    const edges: Edge[] = [];
    for (const w of suggestion.rule.wires) {
      const fromId = allIds.get(w.from.node);
      const toId = allIds.get(w.to.node);
      if (!fromId || !toId) continue;
      const fromNode = [...nodes, ...createdNodes].find((n) => n.id === fromId);
      const toNode = [...nodes, ...createdNodes].find((n) => n.id === toId);
      if (!fromNode || !toNode) continue;
      const fromType = fromNode.type === 'group' ? 'audio' : findPort(fromNode.data.kind, w.from.port, 'out')?.type;
      const toType = toNode.type === 'group' ? 'audio' : findPort(toNode.data.kind, w.to.port, 'in')?.type;
      if (!fromType || !toType || !canConnect(fromType, toType)) continue;
      const id = `e-sg-${fromId}-${w.from.port}-${toId}-${w.to.port}`;
      edges.push({
        id,
        source: fromId,
        sourceHandle: handleId('out', w.from.port),
        target: toId,
        targetHandle: handleId('in', w.to.port),
        type: 'signal',
        data: { portType: toType, suggested: true },
      });
    }

    set((state) => ({ nodes: [...state.nodes, ...createdNodes], suggestion: null }));

    createdNodes.forEach(syncNodeToAudio);
    set({ audioStarted: !!audioEngine.ctx, running: audioEngine.running });

    // Let connect() create both the React Flow edge and the audio-graph link.
    edges.forEach((e) =>
      connect({
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
        targetHandle: e.targetHandle ?? null,
      }),
    );
  },

  setBpm: (bpm) => {
    set({ bpm });
    audioEngine.setBpm(bpm);
  },

  toggleTransport: () => {
    audioEngine.ensure();
    const running = audioEngine.toggle();
    set({ running, audioStarted: true });
  },

  loadStarter: () => {
    const previous = get();
    previous.edges.forEach(detachEdge);
    previous.nodes.forEach((n) =>
      n.type === 'group' ? audioEngine.removeGroup(n.id) : audioEngine.removeModule(n.id),
    );
    const starter = buildStarterPatch();
    set({ nodes: starter.nodes, edges: starter.edges, running: false, suggestion: null });
    starter.nodes.forEach(syncNodeToAudio);
    starter.edges.forEach((e) => {
      const src = parseHandle(e.sourceHandle);
      const dst = parseHandle(e.targetHandle);
      if (!src || !dst) return;
      audioEngine.connect(e.source, src.port, e.target, dst.port);
    });
    set({ audioStarted: !!audioEngine.ctx });
  },

  clearRack: () => {
    const { nodes, edges } = get();
    edges.forEach(detachEdge);
    nodes.forEach((n) => (n.type === 'group' ? audioEngine.removeGroup(n.id) : audioEngine.removeModule(n.id)));
    set({ nodes: [], edges: [], suggestion: null });
  },
}));

function detachEdge(edge: Edge) {
  const src = parseHandle(edge.sourceHandle);
  const dst = parseHandle(edge.targetHandle);
  if (!src || !dst) return;
  const sourceNode = useRackStore.getState().nodes.find((n) => n.id === edge.source);
  if (sourceNode?.type === 'group') audioEngine.disconnectGroup(edge.source, edge.target, dst.port);
  else audioEngine.disconnect(edge.source, src.port, edge.target, dst.port);
}

function refreshGroupBuses() {
  useRackStore.getState().nodes.forEach((node) => {
    if (node.type === 'group') audioEngine.syncGroup(node.id, node.data.children ?? []);
  });
}

function buildStarterPatch() {
  const nodes: RackNode[] = [];
  const edges: Edge[] = [];

  const clock = makeNode('clock-hub', { x: -520, y: -60 });
  const kick = makeNode('deep-kick', { x: -180, y: -180 });
  const osc = makeNode('classic-four', { x: -520, y: 220 });
  const filter = makeNode('mono-riot', { x: -180, y: 210 });
  const lfo = makeNode('dual-function', { x: -560, y: 560 });
  const mix = makeNode('character-mix', { x: 180, y: -40 });
  const out = makeNode('master', { x: 500, y: -20 }, { label: 'Rack Out', color: '#e2e8f0' });

  lfo.data.params.ch1 = 0.35;
  lfo.data.params.depth = 0.5;
  filter.data.params.cutoff = 1400;
  filter.data.params.reso = 0.55;
  kick.data.params.decay = 0.5;
  clock.data.params.div1 = 0;
  clock.data.params.probability = 1;

  nodes.push(clock, kick, osc, filter, lfo, mix, out);

  const link = (source: RackNode, sourcePort: string, target: RackNode, targetPort: string, portType: string) => {
    edges.push({
      id: `e-${source.id}-${sourcePort}-${target.id}-${targetPort}`,
      source: source.id,
      sourceHandle: handleId('out', sourcePort),
      target: target.id,
      targetHandle: handleId('in', targetPort),
      type: 'signal',
      data: { portType },
    });
  };

  link(clock, 'out1', kick, 'trigger', 'gate');
  link(kick, 'out', mix, 'in1', 'audio');
  link(osc, 'ramp', filter, 'in', 'audio');
  link(filter, 'out', mix, 'in2', 'audio');
  link(lfo, 'ch1', filter, 'freq', 'cv');
  link(mix, 'out', out, 'in1', 'audio');

  return { nodes, edges };
}
