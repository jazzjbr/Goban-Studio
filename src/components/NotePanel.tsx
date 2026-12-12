import React, { useEffect, useState } from 'react';
import { PanelRightClose } from 'lucide-react';
import { ComputedBoardState, GameRecord } from '../types/goban';
import { toGobanCoord } from '../lib/goEngine';

interface NotePanelProps {
  game: GameRecord;
  currentNodeId: string;
  boardState: ComputedBoardState;
  onUpdateNodeComment: (nodeId: string, comment: string) => void;
  onHide: () => void;
}

export const NotePanel: React.FC<NotePanelProps> = ({
  game,
  currentNodeId,
  boardState,
  onUpdateNodeComment,
  onHide,
}) => {
  const [noteWidth, setNoteWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('goban_studio_note_width_v1'));
      if (Number.isFinite(saved) && saved >= 170 && saved <= 400) return saved;
    } catch {
      // Ignore storage errors
    }
    return 220;
  });

  useEffect(() => {
    try {
      localStorage.setItem('goban_studio_note_width_v1', String(noteWidth));
    } catch {
      // Ignore
    }
  }, [noteWidth]);

  const startWidthDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = noteWidth;

    const onMove = (ev: PointerEvent) => {
      const next = Math.min(400, Math.max(170, Math.round(startWidth - (ev.clientX - startX))));
      setNoteWidth(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const currentNode = game.nodes[currentNodeId];
  const moveContext =
    currentNodeId === game.rootId
      ? 'Root'
      : boardState.lastMove
      ? `#${boardState.moveNumber} · ${toGobanCoord(
          boardState.lastMove.x,
          boardState.lastMove.y,
          game.size
        )}`
      : boardState.lastMovePass
      ? `#${boardState.moveNumber} · Pass`
      : `#${boardState.moveNumber}`;

  return (
    <aside
      style={{ '--note-w': `${noteWidth}px` } as React.CSSProperties}
      className="bg-white border border-[#E4E2DC] rounded-xl flex flex-col w-full lg:w-[var(--note-w)] shrink-0 overflow-hidden relative min-h-[180px]"
    >
      {/* Left-edge width resizer (Desktop) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize note panel width"
        onPointerDown={startWidthDrag}
        title="Drag to resize Note width"
        className="hidden lg:flex absolute top-0 left-0 bottom-0 w-1.5 cursor-col-resize items-center justify-center hover:bg-[#1E40AF]/20 transition-colors select-none group z-10"
      >
        <span className="h-10 w-0.5 rounded-full bg-transparent group-hover:bg-[#1E40AF]" />
      </div>

      {/* Header */}
      <div className="px-3 py-2 border-b border-[#ECEAE4] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold text-[#1C1B18] tracking-wide">Note</h2>
          <span className="text-[11px] font-mono tabular-nums text-[#767268] truncate">
            {moveContext}
          </span>
        </div>
        <button
          type="button"
          onClick={onHide}
          className="p-1 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer shrink-0"
          title="Hide Note"
          aria-label="Hide Note"
        >
          <PanelRightClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Note Editor */}
      <div className="flex-1 min-h-0 p-2.5 flex flex-col">
        <textarea
          value={currentNode?.comment ?? ''}
          onChange={(e) => onUpdateNodeComment(currentNodeId, e.target.value)}
          placeholder="Add teaching notes for this position or move..."
          aria-label="Lesson note"
          className="flex-1 w-full min-h-[140px] px-2.5 py-2 text-xs leading-relaxed bg-[#FAF9F6] border border-[#E4E2DC] rounded-lg resize-none focus:outline-none focus:border-[#1E40AF] text-[#1C1B18]"
        />
      </div>
    </aside>
  );
};
