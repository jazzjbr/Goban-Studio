import React from 'react';
import {
  Circle,
  Square,
  Triangle,
  X,
  Eraser,
  PenTool,
  Pointer,
  Undo2,
  Trash2,
} from 'lucide-react';
import { StoneColor, ToolMode } from '../types/goban';

export const INK_COLORS = [
  { name: 'Vermilion Red', value: '#DC2626' },
  { name: 'Cobalt Blue', value: '#2563EB' },
  { name: 'Emerald Green', value: '#059669' },
  { name: 'Amber Gold', value: '#D97706' },
  { name: 'Sumi Black', value: '#1C1B18' },
  { name: 'Chalk White', value: '#FFFFFF' },
];

interface ToolPaletteProps {
  activeTool: ToolMode;
  onSelectTool: (tool: ToolMode) => void;
  nextAutoBlackColor: StoneColor;
  nextAutoWhiteColor: StoneColor;
  inkColor: string;
  onChangeInkColor: (color: string) => void;
  inkWidth: number;
  onChangeInkWidth: (width: number) => void;
  hasInkOnNode: boolean;
  onUndoInk: () => void;
  onClearInk: () => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
}

export const ToolPalette: React.FC<ToolPaletteProps> = ({
  activeTool,
  onSelectTool,
  nextAutoBlackColor,
  nextAutoWhiteColor,
  inkColor,
  onChangeInkColor,
  inkWidth,
  onChangeInkWidth,
  hasInkOnNode,
  onUndoInk,
  onClearInk,
  panelRef,
}) => {
  const btnBase =
    'flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF]';

  const getBtnClass = (isActive: boolean) =>
    `${btnBase} ${
      isActive
        ? 'bg-[#1E40AF] text-white shadow-xs'
        : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
    }`;

  return (
    <div
      ref={panelRef}
      className="bg-white border border-[#E4E2DC] rounded-xl p-3 flex flex-col gap-4 w-full lg:w-[208px] shrink-0 overflow-y-auto studio-scroll"
    >
      {/* Stone & Auto Play Tools */}
      <div className="flex flex-col gap-1">
        <div className="px-1.5 pb-1 text-[11px] font-semibold text-[#767268] tracking-wide">
          Play &amp; Stones
        </div>

        <button
          type="button"
          onClick={() => onSelectTool('auto-black')}
          className={getBtnClass(activeTool === 'auto-black')}
          title={`Alternating play starting with Black (Next: ${
            nextAutoBlackColor === 'B' ? 'Black' : 'White'
          })`}
        >
          <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
            <span className="w-3.5 h-3.5 rounded-full bg-[#1C1B18] border border-black/40" />
          </span>
          <span className="truncate">Auto Black</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('auto-white')}
          className={getBtnClass(activeTool === 'auto-white')}
          title={`Alternating play starting with White (Next: ${
            nextAutoWhiteColor === 'W' ? 'White' : 'Black'
          })`}
        >
          <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
            <span className="w-3.5 h-3.5 rounded-full bg-white border border-[#767268]" />
          </span>
          <span className="truncate">Auto White</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('place-black')}
          className={getBtnClass(activeTool === 'place-black')}
          title="Left-click places/removes Black stone; Right-click places/removes White stone"
        >
          <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
            <span className="w-3.5 h-3.5 rounded-full bg-[#1C1B18] border border-black/40" />
          </span>
          <span className="truncate">Place Black</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('place-white')}
          className={getBtnClass(activeTool === 'place-white')}
          title="Left-click places/removes White stone; Right-click places/removes Black stone"
        >
          <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
            <span className="w-3.5 h-3.5 rounded-full bg-white border border-[#767268]" />
          </span>
          <span className="truncate">Place White</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('eraser')}
          className={getBtnClass(activeTool === 'eraser')}
          title="Remove stone or marker on intersection"
        >
          <Eraser className="w-4 h-4 shrink-0" />
          <span className="truncate">Erase Stone / Mark</span>
        </button>
      </div>

      <div className="h-px bg-[#ECEAE4]" />

      {/* Board Markers */}
      <div className="flex flex-col gap-1.5">
        <div className="px-1.5 text-[11px] font-semibold text-[#767268] tracking-wide">
          Board Markers
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectTool('marker-tr')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-tr'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Triangle Marker (TR)"
          >
            <Triangle className="w-3.5 h-3.5 shrink-0" />
            <span>Triangle</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-cr')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-cr'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Circle Marker (CR)"
          >
            <Circle className="w-3.5 h-3.5 shrink-0" />
            <span>Circle</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-sq')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-sq'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Square Marker (SQ)"
          >
            <Square className="w-3.5 h-3.5 shrink-0" />
            <span>Square</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-ma')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-ma'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Cross Marker (MA)"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Cross</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-num')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-num'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Sequential Number Labels (1, 2, 3...)"
          >
            <span className="font-mono text-[11px] font-semibold w-4 text-center shrink-0">
              123
            </span>
            <span>Number</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-abc')}
            className={`${btnBase} justify-start ${
              activeTool === 'marker-abc'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Sequential Letter Labels (A, B, C...)"
          >
            <span className="font-mono text-[11px] font-semibold w-4 text-center shrink-0">
              ABC
            </span>
            <span>ABC</span>
          </button>
        </div>

        {/* Territory Markers */}
        <div className="flex flex-col gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => onSelectTool('marker-tb')}
            className={getBtnClass(activeTool === 'marker-tb')}
            title="Black Territory Marker (TB)"
          >
            <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
              <span className="w-3 h-3 rounded-[2px] bg-[#1C1B18] border border-black/40" />
            </span>
            <span className="truncate">B.Territory</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-tw')}
            className={getBtnClass(activeTool === 'marker-tw')}
            title="White Territory Marker (TW)"
          >
            <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
              <span className="w-3 h-3 rounded-[2px] bg-white border border-[#767268]" />
            </span>
            <span className="truncate">W.Territory</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-tn')}
            className={getBtnClass(activeTool === 'marker-tn')}
            title="Neutral Territory / Dame Marker (TN)"
          >
            <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
              <span className="w-3 h-3 rounded-[2px] bg-[#22C55E] border border-[#15803D]" />
            </span>
            <span className="truncate">N.Territory</span>
          </button>
        </div>
      </div>

      <div className="h-px bg-[#ECEAE4]" />

      {/* Drawing & Teaching Pointer */}
      <div className="flex flex-col gap-2">
        <div className="px-1.5 text-[11px] font-semibold text-[#767268] tracking-wide">
          Drawing &amp; Pointer
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectTool('pen')}
            className={`${btnBase} justify-start ${
              activeTool === 'pen'
                ? 'bg-[#1E40AF] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Freehand Pen Tool"
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span>Pen</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('pointer')}
            className={`${btnBase} justify-start ${
              activeTool === 'pointer'
                ? 'bg-[#C83E2B] text-white'
                : 'text-[#3A3832] hover:bg-[#F0EEE8]'
            }`}
            title="Live Laser Pointer for teaching"
          >
            <Pointer className="w-3.5 h-3.5 shrink-0" />
            <span>Pointer</span>
          </button>
        </div>

        {/* Ink Color Swatches */}
        <div className="px-1 pt-0.5">
          <div className="text-[11px] text-[#767268] mb-1.5">Ink Colour</div>
          <div className="flex items-center justify-between gap-1.5">
            {INK_COLORS.map((swatch) => {
              const selected = inkColor === swatch.value;
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => {
                    onChangeInkColor(swatch.value);
                    if (activeTool !== 'pen' && activeTool !== 'pointer') {
                      onSelectTool('pen');
                    }
                  }}
                  title={swatch.name}
                  aria-label={swatch.name}
                  className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                    selected
                      ? 'ring-2 ring-offset-1 ring-[#1E40AF] scale-110 border-black/30'
                      : 'border-black/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.value }}
                />
              );
            })}
          </div>
        </div>

        {/* Stroke Width & Ink Actions */}
        <div className="px-1 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1" title="Stroke Width">
            {[4, 7, 11].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onChangeInkWidth(w)}
                className={`w-7 h-7 rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                  inkWidth === w
                    ? 'border-[#1E40AF] bg-[#1E40AF]/10'
                    : 'border-[#E4E2DC] hover:bg-[#F4F3EF]'
                }`}
                aria-label={`Stroke width ${w}`}
              >
                <span
                  className="rounded-full bg-[#1C1B18]"
                  style={{
                    width: w === 4 ? 4 : w === 7 ? 7 : 10,
                    height: w === 4 ? 4 : w === 7 ? 7 : 10,
                  }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUndoInk}
              disabled={!hasInkOnNode}
              className="p-1.5 rounded-md border border-[#E4E2DC] text-[#3A3832] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              title="Undo Last Stroke"
              aria-label="Undo Last Stroke"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearInk}
              disabled={!hasInkOnNode}
              className="p-1.5 rounded-md border border-[#E4E2DC] text-[#3A3832] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              title="Clear All Ink"
              aria-label="Clear All Ink"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
