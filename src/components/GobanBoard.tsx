import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BoardSize,
  DrawingPoint,
  DrawingStroke,
  MarkerData,
  PointKey,
  StoneColor,
  ToolMode,
} from '../types/goban';
import {
  COL_LETTERS,
  createId,
  getHoshiPoints,
  pointKey,
} from '../lib/goEngine';

interface GobanBoardProps {
  size: BoardSize;
  board: (StoneColor | null)[];
  lastMove: { x: number; y: number; color: StoneColor } | null;
  markers?: Record<PointKey, MarkerData>;
  childVariations: Array<{ nodeId: string; x: number; y: number; color: StoneColor; label: string }>;
  activeTool: ToolMode;
  nextAutoColor: StoneColor;
  showCoords: boolean;
  drawings: DrawingStroke[];
  inkColor: string;
  inkWidth: number;
  onIntersectionClick: (x: number, y: number, button: 'left' | 'right') => void;
  onMoveStone: (fromX: number, fromY: number, toX: number, toY: number) => boolean;
  onAddDrawingStroke: (stroke: DrawingStroke) => void;
}

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

interface PulseRing {
  id: string;
  x: number;
  y: number;
  t: number;
}

interface DragStoneState {
  fromX: number;
  fromY: number;
  color: StoneColor;
  startClientX: number;
  startClientY: number;
  isDragging: boolean;
  svgX: number;
  svgY: number;
  targetGrid: { x: number; y: number } | null;
}

function buildSmoothPath(points: DrawingPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${(points[0].x + 0.1).toFixed(1)} ${(points[0].y + 0.1).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const GobanBoard: React.FC<GobanBoardProps> = ({
  size,
  board,
  lastMove,
  markers,
  childVariations,
  activeTool,
  nextAutoColor,
  showCoords,
  drawings,
  inkColor,
  inkWidth,
  onIntersectionClick,
  onMoveStone,
  onAddDrawingStroke,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const activeStrokeRef = useRef<DrawingStroke | null>(null);

  // Drag-to-move stone state
  const [dragState, setDragState] = useState<DragStoneState | null>(null);
  const dragStateRef = useRef<DragStoneState | null>(null);

  // Laser pointer state
  const [pointerPos, setPointerPos] = useState<DrawingPoint | null>(null);
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const [pulses, setPulses] = useState<PulseRing[]>([]);

  const margin = showCoords ? (size === 9 ? 74 : size === 13 ? 62 : 54) : 32;
  const gridSpan = 1000 - margin * 2;
  const step = gridSpan / (size - 1);
  const stoneRadius = step * 0.47;
  const coordEdgeCenter = Math.max(13, (margin - stoneRadius) / 2);

  const hoshiPoints = useMemo(() => getHoshiPoints(size), [size]);

  const isStoneTool =
    activeTool === 'auto-black' ||
    activeTool === 'auto-white' ||
    activeTool === 'place-black' ||
    activeTool === 'place-white';

  // Animate laser pointer trail & click pulse decay
  useEffect(() => {
    if (activeTool !== 'pointer') {
      setPointerPos(null);
      setTrail([]);
      setPulses([]);
      return;
    }

    let rafId: number;
    const tick = () => {
      const now = performance.now();
      setTrail((prev) => {
        const filtered = prev.filter((p) => now - p.t < 420);
        return filtered.length === prev.length ? prev : filtered;
      });
      setPulses((prev) => {
        const filtered = prev.filter((p) => now - p.t < 550);
        return filtered.length === prev.length ? prev : filtered;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTool]);

  // Clear drag state if tool changes mid-drag
  useEffect(() => {
    dragStateRef.current = null;
    setDragState(null);
  }, [activeTool, size]);

  // Exact browser pixel -> SVG viewBox (0..1000) coordinate transform
  const clientToSvgPoint = useCallback((clientX: number, clientY: number): DrawingPoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return { x: transformed.x, y: transformed.y };
    }

    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 1000,
      y: ((clientY - rect.top) / rect.height) * 1000,
    };
  }, []);

  const svgPointToGrid = useCallback(
    (pt: DrawingPoint): { x: number; y: number } | null => {
      const gx = Math.round((pt.x - margin) / step);
      const gy = Math.round((pt.y - margin) / step);
      if (gx < 0 || gx >= size || gy < 0 || gy >= size) return null;
      const cx = margin + gx * step;
      const cy = margin + gy * step;
      if (Math.abs(pt.x - cx) > step * 0.5 || Math.abs(pt.y - cy) > step * 0.5) {
        return null;
      }
      return { x: gx, y: gy };
    },
    [margin, step, size]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'pen') {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const clamped: DrawingPoint = {
        x: Math.max(0, Math.min(1000, pt.x)),
        y: Math.max(0, Math.min(1000, pt.y)),
      };
      const stroke: DrawingStroke = {
        id: createId('ink'),
        color: inkColor,
        width: inkWidth,
        points: [clamped],
      };
      activeStrokeRef.current = stroke;
      setActiveStroke(stroke);
      return;
    }

    if (activeTool === 'pointer') {
      setPointerPos({
        x: Math.max(0, Math.min(1000, pt.x)),
        y: Math.max(0, Math.min(1000, pt.y)),
      });
      setPulses((prev) => [
        ...prev,
        {
          id: createId('pulse'),
          x: Math.max(0, Math.min(1000, pt.x)),
          y: Math.max(0, Math.min(1000, pt.y)),
          t: performance.now(),
        },
      ]);
      return;
    }

    if (e.button !== 0 && e.button !== 2) return;
    const grid = svgPointToGrid(pt);
    if (!grid) return;

    // Left-click on an existing stone with a stone tool initiates drag-to-move (or click on release)
    const existingStone = board[grid.y * size + grid.x];
    if (e.button === 0 && isStoneTool && existingStone !== null) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const initialDrag: DragStoneState = {
        fromX: grid.x,
        fromY: grid.y,
        color: existingStone,
        startClientX: e.clientX,
        startClientY: e.clientY,
        isDragging: false,
        svgX: pt.x,
        svgY: pt.y,
        targetGrid: grid,
      };
      dragStateRef.current = initialDrag;
      setDragState(initialDrag);
      return;
    }

    onIntersectionClick(grid.x, grid.y, e.button === 2 ? 'right' : 'left');
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'pen') {
      if (!activeStrokeRef.current) return;
      const clamped: DrawingPoint = {
        x: Math.max(0, Math.min(1000, pt.x)),
        y: Math.max(0, Math.min(1000, pt.y)),
      };
      const pts = activeStrokeRef.current.points;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(clamped.x - last.x, clamped.y - last.y) >= 2.2) {
        const updated: DrawingStroke = {
          ...activeStrokeRef.current,
          points: [...pts, clamped],
        };
        activeStrokeRef.current = updated;
        setActiveStroke(updated);
      }
      return;
    }

    if (activeTool === 'pointer') {
      const clamped: DrawingPoint = {
        x: Math.max(0, Math.min(1000, pt.x)),
        y: Math.max(0, Math.min(1000, pt.y)),
      };
      setPointerPos(clamped);
      setTrail((prev) => [...prev.slice(-22), { x: clamped.x, y: clamped.y, t: performance.now() }]);
      return;
    }

    if (dragStateRef.current) {
      const prev = dragStateRef.current;
      const distPx = Math.hypot(e.clientX - prev.startClientX, e.clientY - prev.startClientY);
      const isDragging = prev.isDragging || distPx >= 4;
      const targetGrid = svgPointToGrid(pt);
      const nextDrag: DragStoneState = {
        ...prev,
        isDragging,
        svgX: pt.x,
        svgY: pt.y,
        targetGrid,
      };
      dragStateRef.current = nextDrag;
      setDragState(nextDrag);
      setHoverPoint(null);
      return;
    }

    const grid = svgPointToGrid(pt);
    setHoverPoint(grid);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeTool === 'pen' && activeStrokeRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setActiveStroke(null);
      if (finished.points.length > 0) {
        onAddDrawingStroke(finished);
      }
      return;
    }

    if (dragStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      const drag = dragStateRef.current;
      dragStateRef.current = null;
      setDragState(null);

      if (!drag.isDragging) {
        // User clicked without dragging -> run standard left-click action
        onIntersectionClick(drag.fromX, drag.fromY, 'left');
        return;
      }

      const pt = clientToSvgPoint(e.clientX, e.clientY);
      const target = pt ? svgPointToGrid(pt) : drag.targetGrid;
      if (
        target &&
        (target.x !== drag.fromX || target.y !== drag.fromY) &&
        board[target.y * size + target.x] === null
      ) {
        onMoveStone(drag.fromX, drag.fromY, target.x, target.y);
      }
      // If invalid (occupied or out of bounds), clearing dragState returns stone to original position
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragStateRef.current = null;
      setDragState(null);
    }
  };

  const handlePointerLeave = () => {
    setHoverPoint(null);
    if (activeTool === 'pointer') {
      setPointerPos(null);
    }
  };

  const renderMarker = (
    cx: number,
    cy: number,
    marker: MarkerData,
    stone: StoneColor | null
  ) => {
    const strokeColor = stone === 'B' ? '#FFFFFF' : '#1C1B18';
    const r = stoneRadius * 0.56;
    const sw = Math.max(2, stoneRadius * 0.13);

    if (marker.type === 'TR') {
      const h = r * 0.95;
      const pts = `${cx},${cy - h} ${cx - h * 0.866},${cy + h * 0.55} ${cx + h * 0.866},${cy + h * 0.55}`;
      return (
        <polygon
          points={pts}
          fill="none"
          stroke={strokeColor}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    if (marker.type === 'CR') {
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.85}
          fill="none"
          stroke={strokeColor}
          strokeWidth={sw}
        />
      );
    }
    if (marker.type === 'SQ') {
      const s = r * 1.45;
      return (
        <rect
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          fill="none"
          stroke={strokeColor}
          strokeWidth={sw}
        />
      );
    }
    if (marker.type === 'MA') {
      const d = r * 0.72;
      return (
        <g stroke={strokeColor} strokeWidth={sw * 1.05} strokeLinecap="round">
          <line x1={cx - d} y1={cy - d} x2={cx + d} y2={cy + d} />
          <line x1={cx + d} y1={cy - d} x2={cx - d} y2={cy + d} />
        </g>
      );
    }
    if (marker.type === 'TB') {
      const s = r * 1.15;
      return (
        <rect
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          rx={2}
          fill="#1C1B18"
          stroke={stone === 'B' ? '#FFFFFF' : '#0B0B0A'}
          strokeWidth={1.6}
        />
      );
    }
    if (marker.type === 'TW') {
      const s = r * 1.15;
      return (
        <rect
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          rx={2}
          fill="#FFFFFF"
          stroke="#2B2114"
          strokeWidth={1.6}
        />
      );
    }
    if (marker.type === 'TN') {
      const s = r * 1.15;
      return (
        <rect
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          rx={2}
          fill="#22C55E"
          stroke="#15803D"
          strokeWidth={1.6}
        />
      );
    }
    if (marker.type === 'LB') {
      const text = marker.label ?? '';
      const fontSize =
        text.length >= 3
          ? stoneRadius * 0.78
          : text.length === 2
          ? stoneRadius * 0.92
          : stoneRadius * 1.08;
      return (
        <g>
          {!stone && (
            <circle cx={cx} cy={cy} r={stoneRadius * 0.68} fill="#DCB26B" />
          )}
          <text
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="central"
            fill={strokeColor}
            fontSize={fontSize}
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {text}
          </text>
        </g>
      );
    }
    return null;
  };

  // Ghost preview color on hover (when not actively dragging)
  const getHoverPreviewStone = (): StoneColor | null => {
    if (dragState?.isDragging || !hoverPoint) return null;
    const idx = hoverPoint.y * size + hoverPoint.x;
    if (board[idx] !== null) return null;
    if (activeTool === 'auto-black' || activeTool === 'auto-white') return nextAutoColor;
    if (activeTool === 'place-black') return 'B';
    if (activeTool === 'place-white') return 'W';
    return null;
  };

  const hoverStone = getHoverPreviewStone();
  const hoverOccupiedStone =
    !dragState?.isDragging && hoverPoint && isStoneTool
      ? board[hoverPoint.y * size + hoverPoint.x]
      : null;

  const coordFontSize = size === 19 ? 16 : size === 13 ? 19 : 22;

  const cursorClass =
    dragState?.isDragging
      ? 'cursor-grabbing'
      : activeTool === 'pen'
      ? 'cursor-crosshair'
      : activeTool === 'pointer'
      ? 'cursor-none'
      : hoverOccupiedStone !== null
      ? 'cursor-grab'
      : 'cursor-crosshair';

  const activeDrag = dragState?.isDragging ? dragState : null;
  const dragTarget = activeDrag?.targetGrid ?? null;
  const isDragTargetOrigin =
    dragTarget !== null &&
    activeDrag !== null &&
    dragTarget.x === activeDrag.fromX &&
    dragTarget.y === activeDrag.fromY;
  const isDragTargetValid =
    dragTarget !== null &&
    activeDrag !== null &&
    !isDragTargetOrigin &&
    board[dragTarget.y * size + dragTarget.x] === null;
  const isDragTargetOccupied =
    dragTarget !== null &&
    activeDrag !== null &&
    !isDragTargetOrigin &&
    board[dragTarget.y * size + dragTarget.x] !== null;

  return (
    <div
      className="relative flex items-center justify-center w-full h-[min(94vw,680px)] lg:h-full"
      style={{ containerType: 'size' }}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 1000 1000"
        style={{
          width: 'min(100cqw, 100cqh)',
          height: 'min(100cqw, 100cqh)',
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        className={`goban-surface rounded-lg shadow-[0_12px_32px_rgba(28,27,24,0.16),0_2px_6px_rgba(28,27,24,0.1)] border border-[#B88B44] ${cursorClass}`}
      >
        <defs>
          {/* Kaya Wood Board Gradient */}
          <linearGradient id="kayaWood" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E6C27D" />
            <stop offset="50%" stopColor="#DEB46A" />
            <stop offset="100%" stopColor="#D3A456" />
          </linearGradient>

          {/* Realistic Slate Black Stone */}
          <radialGradient id="blackStoneGrad" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#575550" />
            <stop offset="35%" stopColor="#262522" />
            <stop offset="100%" stopColor="#0D0C0B" />
          </radialGradient>

          {/* Realistic Clam-Shell White Stone */}
          <radialGradient id="whiteStoneGrad" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#F5F3EC" />
            <stop offset="100%" stopColor="#D8D3C5" />
          </radialGradient>

          {/* Subtle Stone Drop Shadow */}
          <filter id="stoneShadow" x="-18%" y="-18%" width="142%" height="142%">
            <feDropShadow dx="1.5" dy="2.5" stdDeviation="2.2" floodColor="#1C1B18" floodOpacity="0.34" />
          </filter>

          {/* Elevated Shadow for Lifted Dragged Stone */}
          <filter id="liftedStoneShadow" x="-35%" y="-35%" width="180%" height="180%">
            <feDropShadow dx="3" dy="8" stdDeviation="5.5" floodColor="#1C1B18" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Kaya Wood Base */}
        <rect x="0" y="0" width="1000" height="1000" fill="url(#kayaWood)" />

        {/* Subtle longitudinal wood grain lines */}
        <g opacity="0.065" stroke="#7A4F17" strokeWidth="1.2" fill="none" pointerEvents="none">
          {Array.from({ length: 28 }).map((_, i) => {
            const x = i * 37 + 12;
            const curve = (i % 3 === 0 ? 1 : -1) * 14;
            return (
              <path
                key={i}
                d={`M ${x} 0 Q ${x + curve} 500 ${x - curve * 0.5} 1000`}
              />
            );
          })}
        </g>

        {/* Grid Lines */}
        <g stroke="#2B2114" pointerEvents="none">
          {Array.from({ length: size }).map((_, i) => {
            const pos = margin + i * step;
            const isEdge = i === 0 || i === size - 1;
            const sw = isEdge ? 2.4 : 1.35;
            return (
              <React.Fragment key={i}>
                <line
                  x1={margin}
                  y1={pos}
                  x2={1000 - margin}
                  y2={pos}
                  strokeWidth={sw}
                  strokeLinecap="square"
                />
                <line
                  x1={pos}
                  y1={margin}
                  x2={pos}
                  y2={1000 - margin}
                  strokeWidth={sw}
                  strokeLinecap="square"
                />
              </React.Fragment>
            );
          })}
        </g>

        {/* Star Points (Hoshi) */}
        <g fill="#2B2114" pointerEvents="none">
          {hoshiPoints.map((pt) => (
            <circle
              key={`${pt.x},${pt.y}`}
              cx={margin + pt.x * step}
              cy={margin + pt.y * step}
              r={size === 9 ? 5.6 : size === 13 ? 4.8 : 4.2}
            />
          ))}
        </g>

        {/* Board Coordinates (A-T skipping I, 1-19) */}
        {showCoords && (
          <g
            fill="#4A3921"
            fontSize={coordFontSize}
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
            pointerEvents="none"
          >
            {Array.from({ length: size }).map((_, i) => {
              const pos = margin + i * step;
              const colLabel = COL_LETTERS[i];
              const rowLabel = String(size - i);
              return (
                <React.Fragment key={`c_${i}`}>
                  <text
                    x={pos}
                    y={coordEdgeCenter}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {colLabel}
                  </text>
                  <text
                    x={pos}
                    y={1000 - coordEdgeCenter}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {colLabel}
                  </text>
                  <text
                    x={coordEdgeCenter}
                    y={pos}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {rowLabel}
                  </text>
                  <text
                    x={1000 - coordEdgeCenter}
                    y={pos}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {rowLabel}
                  </text>
                </React.Fragment>
              );
            })}
          </g>
        )}

        {/* Variation Child Indicators (when node has branches) */}
        <g pointerEvents="none">
          {childVariations.map((v) => {
            const idx = v.y * size + v.x;
            if (board[idx] !== null) return null;
            const cx = margin + v.x * step;
            const cy = margin + v.y * step;
            return (
              <g key={v.nodeId}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={stoneRadius * 0.78}
                  fill={v.color === 'B' ? 'rgba(28,27,24,0.16)' : 'rgba(255,255,255,0.55)'}
                  stroke="#1E40AF"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
                <text
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#1E40AF"
                  fontSize={stoneRadius * 0.95}
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {v.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* Hover Ghost Preview on Empty Intersection */}
        {hoverPoint && hoverStone && (
          <g pointerEvents="none">
            <circle
              cx={margin + hoverPoint.x * step}
              cy={margin + hoverPoint.y * step}
              r={stoneRadius}
              fill={hoverStone === 'B' ? '#1C1B18' : '#FFFFFF'}
              opacity={0.44}
            />
            <circle
              cx={margin + hoverPoint.x * step}
              cy={margin + hoverPoint.y * step}
              r={stoneRadius}
              fill="none"
              stroke="#1E40AF"
              strokeWidth={1.6}
              opacity={0.55}
            />
          </g>
        )}

        {/* Hover Marker Preview */}
        {hoverPoint && activeTool.startsWith('marker-') && (
          <circle
            cx={margin + hoverPoint.x * step}
            cy={margin + hoverPoint.y * step}
            r={stoneRadius * 0.72}
            fill="none"
            stroke="#1E40AF"
            strokeWidth={2}
            opacity={0.55}
            pointerEvents="none"
          />
        )}

        {/* Placed Stones */}
        <g pointerEvents="none">
          {board.map((stone, idx) => {
            if (!stone) return null;
            const x = idx % size;
            const y = Math.floor(idx / size);
            const cx = margin + x * step;
            const cy = margin + y * step;
            const isLast = lastMove && lastMove.x === x && lastMove.y === y;
            const key = pointKey(x, y);
            const hasMarker = Boolean(markers?.[key]);

            const isBeingDragged =
              activeDrag !== null && activeDrag.fromX === x && activeDrag.fromY === y;
            const isHoveredForDrag =
              !activeDrag &&
              hoverPoint !== null &&
              isStoneTool &&
              hoverPoint.x === x &&
              hoverPoint.y === y;

            if (isBeingDragged) {
              // Origin placeholder ring showing where stone was lifted from
              return (
                <g key={key}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={stoneRadius * 0.88}
                    fill={stone === 'B' ? '#1C1B18' : '#FFFFFF'}
                    opacity={0.2}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={stoneRadius * 0.88}
                    fill="none"
                    stroke="#1E40AF"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    opacity={0.75}
                  />
                </g>
              );
            }

            return (
              <g key={key}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={stoneRadius}
                  fill={stone === 'B' ? 'url(#blackStoneGrad)' : 'url(#whiteStoneGrad)'}
                  stroke={stone === 'W' ? '#C7C1B2' : '#0B0B0A'}
                  strokeWidth={0.9}
                  filter="url(#stoneShadow)"
                />
                {isHoveredForDrag && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={stoneRadius + 2.5}
                    fill="none"
                    stroke="#1E40AF"
                    strokeWidth={2}
                    opacity={0.8}
                  />
                )}
                {isLast && !hasMarker && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={stoneRadius * 0.44}
                    fill="none"
                    stroke={stone === 'B' ? '#FFFFFF' : '#1C1B18'}
                    strokeWidth={Math.max(2, stoneRadius * 0.13)}
                    opacity={0.92}
                  />
                )}
                {isLast && hasMarker && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={stoneRadius * 0.82}
                    fill="none"
                    stroke="#C83E2B"
                    strokeWidth={2}
                    opacity={0.9}
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Board Markers (TR, CR, SQ, MA, LB) */}
        <g pointerEvents="none">
          {markers &&
            Object.entries(markers).map(([k, m]) => {
              const [xStr, yStr] = k.split(',');
              const x = Number(xStr);
              const y = Number(yStr);
              if (x < 0 || x >= size || y < 0 || y >= size) return null;
              const cx = margin + x * step;
              const cy = margin + y * step;
              const stone = board[y * size + x];
              return <g key={k}>{renderMarker(cx, cy, m, stone)}</g>;
            })}
        </g>

        {/* Drag-to-Move Ghost Preview & Lifted Stone */}
        {activeDrag && (
          <g pointerEvents="none">
            {/* Ghost preview on nearest valid empty intersection */}
            {isDragTargetValid && dragTarget && (
              <g>
                <circle
                  cx={margin + dragTarget.x * step}
                  cy={margin + dragTarget.y * step}
                  r={stoneRadius}
                  fill={activeDrag.color === 'B' ? '#1C1B18' : '#FFFFFF'}
                  opacity={0.46}
                />
                <circle
                  cx={margin + dragTarget.x * step}
                  cy={margin + dragTarget.y * step}
                  r={stoneRadius}
                  fill="none"
                  stroke="#1E40AF"
                  strokeWidth={2.4}
                />
              </g>
            )}

            {/* Invalid occupied target highlight */}
            {isDragTargetOccupied && dragTarget && (
              <circle
                cx={margin + dragTarget.x * step}
                cy={margin + dragTarget.y * step}
                r={stoneRadius * 1.06}
                fill="none"
                stroke="#DC2626"
                strokeWidth={2.6}
                opacity={0.9}
              />
            )}

            {/* Lifted Stone following cursor/finger smoothly */}
            <g>
              <circle
                cx={activeDrag.svgX}
                cy={activeDrag.svgY}
                r={stoneRadius * 1.12}
                fill={activeDrag.color === 'B' ? 'url(#blackStoneGrad)' : 'url(#whiteStoneGrad)'}
                stroke="#1E40AF"
                strokeWidth={2.4}
                filter="url(#liftedStoneShadow)"
              />
            </g>
          </g>
        )}

        {/* Freehand Teaching Ink Strokes */}
        <g pointerEvents="none">
          {drawings.map((stroke) => (
            <path
              key={stroke.id}
              d={buildSmoothPath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.92}
            />
          ))}
          {activeStroke && (
            <path
              d={buildSmoothPath(activeStroke.points)}
              fill="none"
              stroke={activeStroke.color}
              strokeWidth={activeStroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.92}
            />
          )}
        </g>

        {/* Laser Pointer Trail & Glow */}
        {activeTool === 'pointer' && (
          <g pointerEvents="none">
            {trail.length > 1 &&
              trail.map((pt, idx) => {
                if (idx === 0) return null;
                const prev = trail[idx - 1];
                const ratio = idx / trail.length;
                return (
                  <line
                    key={`${pt.t}_${idx}`}
                    x1={prev.x}
                    y1={prev.y}
                    x2={pt.x}
                    y2={pt.y}
                    stroke="#EF4444"
                    strokeWidth={ratio * 9}
                    strokeLinecap="round"
                    opacity={ratio * 0.55}
                  />
                );
              })}

            {pulses.map((p) => {
              const age = Math.min(1, (performance.now() - p.t) / 550);
              return (
                <circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={10 + age * 36}
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth={3 * (1 - age)}
                  opacity={1 - age}
                />
              );
            })}

            {pointerPos && (
              <g>
                <circle
                  cx={pointerPos.x}
                  cy={pointerPos.y}
                  r={16}
                  fill="#EF4444"
                  opacity={0.28}
                />
                <circle
                  cx={pointerPos.x}
                  cy={pointerPos.y}
                  r={7}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
