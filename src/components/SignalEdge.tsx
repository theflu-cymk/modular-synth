import { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  useReactFlow,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { findPort } from '@/graph/modules';
import { PORT_META, type PortType } from '@/graph/ports';
import { parseHandle, useRackStore } from '@/store/useRackStore';

export type SignalEdgeData = { portType?: PortType; suggested?: boolean };
type SignalEdgeType = Edge<SignalEdgeData>;

export function SignalEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  target,
  source,
  targetHandleId,
}: EdgeProps<SignalEdgeType>) {
  const [hovered, setHovered] = useState(false);
  const running = useRackStore((s) => s.running);
  const nodes = useRackStore((s) => s.nodes);
  const { setCenter, getZoom } = useReactFlow();

  const type = data?.portType ?? 'audio';
  const color = PORT_META[type].color;
  const isSelfLoop = source === target;
  const [bezierPath, bezierLabelX, bezierLabelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.35,
  });
  // Self-patches (a module into itself) render as a loop above the panel.
  const path = isSelfLoop
    ? `M ${sourceX} ${sourceY} C ${sourceX + 70} ${sourceY - 70}, ${targetX - 70} ${targetY - 70}, ${targetX} ${targetY}`
    : bezierPath;
  const labelX = isSelfLoop ? (sourceX + targetX) / 2 : bezierLabelX;
  const labelY = isSelfLoop ? Math.min(sourceY, targetY) - 44 : bezierLabelY;

  const targetNode = nodes.find((n) => n.id === target);
  const targetPort = parseHandle(targetHandleId);
  const targetName = targetNode?.data.label ?? 'module';
  const portLabel = targetPort && targetNode && targetNode.type !== 'group'
    ? findPort(targetNode.data.kind, targetPort.port, 'in')?.label
    : 'Audio Out';

  const jump = () => {
    if (!targetNode) return;
    const width = targetNode.measured?.width ?? 220;
    const height = targetNode.measured?.height ?? 180;
    setCenter(targetNode.position.x + width / 2, targetNode.position.y + height / 2, {
      zoom: Math.max(getZoom(), 0.75),
      duration: 500,
    });
  };

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={18}
        style={{
          stroke: color,
          strokeWidth: selected || hovered ? 3 : 1.9,
          opacity: selected ? 1 : hovered ? 0.95 : 0.68,
          filter: `drop-shadow(0 0 ${hovered ? 6 : 3}px ${PORT_META[type].glow})`,
          strokeDasharray: running ? '6 10' : undefined,
          animation: running ? 'edge-dash 0.7s linear infinite' : 'none',
          cursor: 'pointer',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={jump}
      />
      <EdgeLabelRenderer>
        {(hovered || selected) && (
          <div
            className="pointer-events-none absolute z-10 flex items-center gap-1.5 rounded-full border border-white/10 bg-[#080b11]/95 px-2 py-0.5 text-[9px] shadow-lg"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            <span className="size-1.5 rounded-full" style={{ background: color }} />
            <span className="text-slate-300">{targetName}</span>
            <span className="text-slate-500">·</span>
            <span className="uppercase tracking-wide" style={{ color }}>
              {portLabel}
            </span>
            <span className="text-slate-600">· click to jump</span>
          </div>
        )}
      </EdgeLabelRenderer>
      <title>{`${source} → ${targetName} (${PORT_META[type].label})`}</title>
    </>
  );
}
