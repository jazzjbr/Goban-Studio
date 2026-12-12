import React, { useState } from 'react';
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eraser,
  FastForward,
  Pencil,
  PenTool,
  Pointer,
  Redo2,
  Rewind,
  Square,
  Trash2,
  Triangle,
  Undo2,
  X,
} from 'lucide-react';
import {
  ComputedBoardState,
  GameRecord,
  StoneColor,
  ToolMode,
} from '../types/goban';
import { toGobanCoord } from '../lib/goEngine';
import { INK_COLORS } from './ToolPalette';

interface RightPanelProps {
  game: GameRecord;
  currentNodeId: string;
  boardState: ComputedBoardState;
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
  canStepBack: boolean;
  canStepForward: boolean;
  canUndoTree: boolean;
  canRedoTree: boolean;
  onStepFirst: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onStepPrev5: () => void;
  onStepNext5: () => void;
  onStepLast: () => void;
  onUndoTree: () => void;
  onRedoTree: () => void;
  onDeleteMove: () => void;
  onUpdateGameMeta: (
    patch: Partial<
      Pick<
        GameRecord,
        'name' | 'blackPlayer' | 'whitePlayer' | 'blackRank' | 'whiteRank' | 'komi'
      >
    >
  ) => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  game,
  currentNodeId,
  boardState,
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
  canStepBack,
  canStepForward,
  canUndoTree,
  canRedoTree,
  onStepFirst,
  onStepPrev,
  onStepNext,
  onStepPrev5,
  onStepNext5,
  onStepLast,
  onUndoTree,
  onRedoTree,
  onDeleteMove,
  onUpdateGameMeta,
  panelRef,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(game.name);

  const commitTitle = () => {
    if (titleDraft.trim()) {
      onUpdateGameMeta({ name: titleDraft.trim() });
    }
    setEditingTitle(false);
  };

  const btnBase =
    'flex items-center gap-1.5 w-full px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF]';

  const getBtnClass = (isActive: boolean) =>
    `${btnBase} ${
      isActive
        ? 'bg-[#1E40AF] text-white shadow-xs'
        : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
    }`;

  return (
    <aside
      ref={panelRef}
      className="bg-white border border-[#E4E2DC] rounded-xl flex flex-col w-full lg:w-[276px] shrink-0 overflow-y-auto studio-scroll"
    >
      {/* Board & Player Details */}
      <div className="p-3 border-b border-[#ECEAE4] flex flex-col gap-2">
        {editingTitle ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') setEditingTitle(false);
              }}
              autoFocus
              className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold bg-[#F9F8F5] border border-[#1E40AF] rounded-md focus:outline-none"
            />
            <button
              type="button"
              onClick={commitTitle}
              className="p-1 rounded-md bg-[#1E40AF] text-white cursor-pointer"
              aria-label="Save game name"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1">
            <h2 className="text-xs font-semibold text-[#1C1B18] truncate" title={game.name}>
              {game.name}
            </h2>
            <button
              type="button"
              onClick={() => {
                setTitleDraft(game.name);
                setEditingTitle(true);
              }}
              className="p-1 rounded text-[#767268] hover:text-[#1C1B18] hover:bg-[#F0EEE8] shrink-0 cursor-pointer"
              title="Edit Board Name"
              aria-label="Edit Board Name"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Players, Rank & Captures */}
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="bg-[#FAF9F6] border border-[#ECEAE4] rounded-md px-2 py-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1C1B18] shrink-0" />
                <input
                  type="text"
                  value={game.blackPlayer}
                  onChange={(e) => onUpdateGameMeta({ blackPlayer: e.target.value })}
                  placeholder="Black"
                  aria-label="Black player name"
                  className="font-medium text-[#1C1B18] bg-transparent w-full min-w-0 focus:outline-none focus:underline"
                />
              </div>
              <span className="font-mono tabular-nums text-[10px] text-[#767268] shrink-0">
                +{boardState.blackCaptures}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-[#767268]">
              <span className="shrink-0">Rank:</span>
              <input
                type="text"
                value={game.blackRank ?? ''}
                onChange={(e) => onUpdateGameMeta({ blackRank: e.target.value })}
                placeholder="e.g. 5d"
                aria-label="Black player rank"
                className="font-mono text-[#1C1B18] bg-white border border-[#E4E2DC] rounded px-1 py-0.5 w-full min-w-0 focus:outline-none focus:border-[#1E40AF]"
              />
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#ECEAE4] rounded-md px-2 py-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-[#767268] shrink-0" />
                <input
                  type="text"
                  value={game.whitePlayer}
                  onChange={(e) => onUpdateGameMeta({ whitePlayer: e.target.value })}
                  placeholder="White"
                  aria-label="White player name"
                  className="font-medium text-[#1C1B18] bg-transparent w-full min-w-0 focus:outline-none focus:underline"
                />
              </div>
              <span className="font-mono tabular-nums text-[10px] text-[#767268] shrink-0">
                +{boardState.whiteCaptures}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-[#767268]">
              <span className="shrink-0">Rank:</span>
              <input
                type="text"
                value={game.whiteRank ?? ''}
                onChange={(e) => onUpdateGameMeta({ whiteRank: e.target.value })}
                placeholder="e.g. 3k"
                aria-label="White player rank"
                className="font-mono text-[#1C1B18] bg-white border border-[#E4E2DC] rounded px-1 py-0.5 w-full min-w-0 focus:outline-none focus:border-[#1E40AF]"
              />
            </div>
          </div>
        </div>

        {/* Metadata & Komi line */}
        <div className="flex items-center justify-between gap-2 text-[10px] text-[#767268] font-mono tabular-nums">
          <span>
            {game.size}×{game.size} · Move {boardState.moveNumber}
          </span>
          <div className="flex items-center gap-1.5">
            {boardState.lastMove && (
              <span className="text-[#1C1B18] font-medium">
                {boardState.lastMove.color === 'B' ? '●' : '○'}{' '}
                {toGobanCoord(boardState.lastMove.x, boardState.lastMove.y, game.size)}
              </span>
            )}
            {boardState.lastMovePass && (
              <span className="text-[#1C1B18] font-medium">
                {boardState.lastMovePass === 'B' ? '●' : '○'} Pass
              </span>
            )}
            <label className="flex items-center gap-1">
              <span>Komi</span>
              <input
                type="number"
                step="0.5"
                value={game.komi}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) onUpdateGameMeta({ komi: val });
                }}
                aria-label="Komi"
                className="w-11 px-1 py-0.5 text-[10px] text-[#1C1B18] bg-[#FAF9F6] border border-[#E4E2DC] rounded focus:outline-none focus:border-[#1E40AF]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Play & Stones */}
      <div className="p-3 border-b border-[#ECEAE4] flex flex-col gap-1">
        <div className="px-1 pb-0.5 text-[11px] font-semibold text-[#767268] tracking-wide">
          Play &amp; Stones
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectTool('auto-black')}
            className={getBtnClass(activeTool === 'auto-black')}
            title={`Alternating play starting with Black (Next: ${
              nextAutoBlackColor === 'B' ? 'Black' : 'White'
            })`}
          >
            <span className="w-3 h-3 rounded-full bg-[#1C1B18] border border-black/40 shrink-0" />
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
            <span className="w-3 h-3 rounded-full bg-white border border-[#767268] shrink-0" />
            <span className="truncate">Auto White</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('place-black')}
            className={getBtnClass(activeTool === 'place-black')}
            title="Left-click places/removes Black stone; Right-click places/removes White stone"
          >
            <span className="w-3 h-3 rounded-full bg-[#1C1B18] border border-black/40 shrink-0" />
            <span className="truncate">Place Black</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('place-white')}
            className={getBtnClass(activeTool === 'place-white')}
            title="Left-click places/removes White stone; Right-click places/removes Black stone"
          >
            <span className="w-3 h-3 rounded-full bg-white border border-[#767268] shrink-0" />
            <span className="truncate">Place White</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTool('eraser')}
          className={getBtnClass(activeTool === 'eraser')}
          title="Remove stone or marker on intersection"
        >
          <Eraser className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Erase Stone / Mark</span>
        </button>
      </div>

      {/* Board Markers */}
      <div className="p-3 border-b border-[#ECEAE4] flex flex-col gap-1.5">
        <div className="px-1 text-[11px] font-semibold text-[#767268] tracking-wide">
          Board Markers
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectTool('marker-tr')}
            className={getBtnClass(activeTool === 'marker-tr')}
            title="Triangle Marker (TR)"
          >
            <Triangle className="w-3.5 h-3.5 shrink-0" />
            <span>Triangle</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-cr')}
            className={getBtnClass(activeTool === 'marker-cr')}
            title="Circle Marker (CR)"
          >
            <Circle className="w-3.5 h-3.5 shrink-0" />
            <span>Circle</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-sq')}
            className={getBtnClass(activeTool === 'marker-sq')}
            title="Square Marker (SQ)"
          >
            <Square className="w-3.5 h-3.5 shrink-0" />
            <span>Square</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-ma')}
            className={getBtnClass(activeTool === 'marker-ma')}
            title="Cross Marker (MA)"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Cross</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-num')}
            className={getBtnClass(activeTool === 'marker-num')}
            title="Sequential Number Labels (1, 2, 3...)"
          >
            <span className="font-mono text-[10px] font-semibold w-3.5 text-center shrink-0">
              123
            </span>
            <span>Number</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-abc')}
            className={getBtnClass(activeTool === 'marker-abc')}
            title="Sequential Letter Labels (A, B, C...)"
          >
            <span className="font-mono text-[10px] font-semibold w-3.5 text-center shrink-0">
              ABC
            </span>
            <span>ABC</span>
          </button>
        </div>

        {/* Territory Markers (Same Line) */}
        <div className="grid grid-cols-3 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => onSelectTool('marker-tb')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF] ${
              activeTool === 'marker-tb'
                ? 'bg-[#1E40AF] text-white shadow-xs'
                : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
            }`}
            title="Black Territory Marker (TB)"
          >
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#1C1B18] border border-black/40 shrink-0" />
            <span>B.Territory</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-tw')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF] ${
              activeTool === 'marker-tw'
                ? 'bg-[#1E40AF] text-white shadow-xs'
                : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
            }`}
            title="White Territory Marker (TW)"
          >
            <span className="w-2.5 h-2.5 rounded-[2px] bg-white border border-[#767268] shrink-0" />
            <span>W.Territory</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('marker-tn')}
            className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF] ${
              activeTool === 'marker-tn'
                ? 'bg-[#1E40AF] text-white shadow-xs'
                : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
            }`}
            title="Neutral Territory / Dame Marker (TN)"
          >
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#22C55E] border border-[#15803D] shrink-0" />
            <span>N.Territory</span>
          </button>
        </div>
      </div>

      {/* Drawing & Teaching Pointer */}
      <div className="p-3 border-b border-[#ECEAE4] flex flex-col gap-2">
        <div className="px-1 text-[11px] font-semibold text-[#767268] tracking-wide">
          Drawing &amp; Pointer
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onSelectTool('pen')}
            className={getBtnClass(activeTool === 'pen')}
            title="Freehand Pen Tool"
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span>Pen</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTool('pointer')}
            className={`${btnBase} ${
              activeTool === 'pointer'
                ? 'bg-[#C83E2B] text-white shadow-xs'
                : 'text-[#3A3832] hover:bg-[#F0EEE8] hover:text-[#1C1B18]'
            }`}
            title="Live Laser Pointer for teaching"
          >
            <Pointer className="w-3.5 h-3.5 shrink-0" />
            <span>Pointer</span>
          </button>
        </div>

        {/* Ink Color Swatches */}
        <div className="px-0.5">
          <div className="text-[10px] text-[#767268] mb-1">Ink Colour</div>
          <div className="flex items-center justify-between gap-1">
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
        <div className="px-0.5 flex items-center justify-between gap-2">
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

      {/* Move Navigation (Compact One-Line Icon Bar) */}
      <div className="px-2.5 py-2 flex items-center gap-0.5">
        <button
          type="button"
          onClick={onStepFirst}
          disabled={!canStepBack}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Start (Home)"
          aria-label="Start"
        >
          <ArrowLeftToLine className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepPrev5}
          disabled={!canStepBack}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Skip Back 5 Stones"
          aria-label="Skip Back 5 Stones"
        >
          <Rewind className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepPrev}
          disabled={!canStepBack}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Last Move (Left Arrow)"
          aria-label="Last Move"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepNext}
          disabled={!canStepForward}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Next Move (Right Arrow)"
          aria-label="Next Move"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepNext5}
          disabled={!canStepForward}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Skip Forward 5 Stones"
          aria-label="Skip Forward 5 Stones"
        >
          <FastForward className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onStepLast}
          disabled={!canStepForward}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="End of the Line (End)"
          aria-label="End of the Line"
        >
          <ArrowRightToLine className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onUndoTree}
          disabled={!canUndoTree}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-white text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onRedoTree}
          disabled={!canRedoTree}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-white text-[#1C1B18] hover:bg-[#F0EEE8] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onDeleteMove}
          disabled={currentNodeId === game.rootId}
          className="flex-1 h-7 flex items-center justify-center rounded-md border border-[#E4E2DC] bg-white text-[#B91C1C] hover:bg-[#DC2626]/10 hover:border-[#DC2626]/40 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Delete Move"
          aria-label="Delete Move"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
