import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  GitBranch,
  Pencil,
  Trash2,
  Check,
  SkipForward,
} from 'lucide-react';
import { ComputedBoardState, GameNode, GameRecord } from '../types/goban';
import { toGobanCoord } from '../lib/goEngine';

interface GameInspectorProps {
  game: GameRecord;
  currentNodeId: string;
  boardState: ComputedBoardState;
  onSelectNode: (nodeId: string) => void;
  onStepFirst: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onStepLast: () => void;
  onPassMove: () => void;
  onDeleteCurrentBranch: () => void;
  onUpdateGameMeta: (patch: Partial<Pick<GameRecord, 'name' | 'blackPlayer' | 'whitePlayer' | 'komi'>>) => void;
  onUpdateNodeComment: (nodeId: string, comment: string) => void;
  onPromoteVariation: (nodeId: string) => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
}

interface TreeRow {
  node: GameNode;
  depth: number;
  branchIndex: number;
  moveNum: number;
  label: string;
  coord: string;
  color: 'B' | 'W' | null;
}

export const GameInspector: React.FC<GameInspectorProps> = ({
  game,
  currentNodeId,
  boardState,
  onSelectNode,
  onStepFirst,
  onStepPrev,
  onStepNext,
  onStepLast,
  onPassMove,
  onDeleteCurrentBranch,
  onUpdateGameMeta,
  onUpdateNodeComment,
  onPromoteVariation,
  panelRef,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(game.name);
  const [viewTab, setViewTab] = useState<'moves' | 'tree'>('moves');

  const currentNode = game.nodes[currentNodeId];
  const pathSet = useMemo(() => new Set(boardState.pathIds), [boardState.pathIds]);

  const getNodeLabel = (node: GameNode): { coord: string; color: 'B' | 'W' | null; label: string } => {
    if (node.id === game.rootId) {
      return { coord: 'Root', color: null, label: 'Start' };
    }
    if (node.move) {
      const coord =
        node.move.pass || node.move.x === undefined || node.move.y === undefined
          ? 'Pass'
          : toGobanCoord(node.move.x, node.move.y, game.size);
      return { coord, color: node.move.color, label: coord };
    }
    return { coord: 'Edit', color: null, label: 'Setup' };
  };

  // Build ordered move list along active path (from root down current branch + continuing main line)
  const activeLineNodes = useMemo(() => {
    const ids = [...boardState.pathIds];
    let tail = currentNodeId;
    const guard = new Set(ids);
    while (tail && game.nodes[tail]?.children.length) {
      const nextId = game.nodes[tail].children[0];
      if (guard.has(nextId)) break;
      guard.add(nextId);
      ids.push(nextId);
      tail = nextId;
    }
    return ids.map((id) => game.nodes[id]).filter(Boolean);
  }, [boardState.pathIds, currentNodeId, game.nodes]);

  // Build full Variation Tree rows (DFS)
  const treeRows = useMemo(() => {
    const rows: TreeRow[] = [];
    const dfs = (nodeId: string, depth: number, branchIndex: number, moveNum: number) => {
      const node = game.nodes[nodeId];
      if (!node) return;
      const nextMoveNum = node.move ? moveNum + 1 : moveNum;
      const { coord, color, label } = getNodeLabel(node);
      rows.push({
        node,
        depth,
        branchIndex,
        moveNum: nextMoveNum,
        label,
        coord,
        color,
      });

      node.children.forEach((childId, idx) => {
        dfs(childId, idx === 0 ? depth : depth + 1, idx, nextMoveNum);
      });
    };
    dfs(game.rootId, 0, 0, 0);
    return rows;
  }, [game.nodes, game.rootId, game.size]);

  const currentChildren = currentNode?.children ?? [];
  const parentNode = currentNode?.parentId ? game.nodes[currentNode.parentId] : null;
  const siblingBranches = parentNode?.children ?? [];

  const commitTitle = () => {
    if (titleDraft.trim()) {
      onUpdateGameMeta({ name: titleDraft.trim() });
    }
    setEditingTitle(false);
  };

  return (
    <aside
      ref={panelRef}
      className="bg-white border border-[#E4E2DC] rounded-xl flex flex-col w-full lg:w-[320px] shrink-0 overflow-hidden"
    >
      {/* Game Title & Metadata Header */}
      <div className="p-4 border-b border-[#ECEAE4] flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          {editingTitle ? (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle();
                  if (e.key === 'Escape') setEditingTitle(false);
                }}
                autoFocus
                className="flex-1 min-w-0 px-2 py-1 text-sm font-semibold bg-[#F9F8F5] border border-[#1E40AF] rounded-md focus:outline-none"
              />
              <button
                type="button"
                onClick={commitTitle}
                className="p-1.5 rounded-md bg-[#1E40AF] text-white cursor-pointer"
                aria-label="Save game name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-[#1C1B18] truncate" title={game.name}>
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
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Players & Captures Strip */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#FAF9F6] border border-[#ECEAE4] rounded-lg px-2.5 py-2 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-3 h-3 rounded-full bg-[#1C1B18] shrink-0" />
              <input
                type="text"
                value={game.blackPlayer}
                onChange={(e) => onUpdateGameMeta({ blackPlayer: e.target.value })}
                aria-label="Black player name"
                className="font-medium text-[#1C1B18] bg-transparent w-full min-w-0 focus:outline-none focus:underline"
              />
            </div>
            <span className="font-mono tabular-nums text-[11px] text-[#767268] shrink-0">
              +{boardState.blackCaptures}
            </span>
          </div>

          <div className="bg-[#FAF9F6] border border-[#ECEAE4] rounded-lg px-2.5 py-2 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-3 h-3 rounded-full bg-white border border-[#767268] shrink-0" />
              <input
                type="text"
                value={game.whitePlayer}
                onChange={(e) => onUpdateGameMeta({ whitePlayer: e.target.value })}
                aria-label="White player name"
                className="font-medium text-[#1C1B18] bg-transparent w-full min-w-0 focus:outline-none focus:underline"
              />
            </div>
            <span className="font-mono tabular-nums text-[11px] text-[#767268] shrink-0">
              +{boardState.whiteCaptures}
            </span>
          </div>
        </div>

        {/* Quiet Metadata Line (Zero-pill discipline) */}
        <div className="flex items-center justify-between text-[11px] text-[#767268] font-mono tabular-nums">
          <span>
            {game.size}×{game.size} · Move {boardState.moveNumber} · Komi {game.komi}
          </span>
          {boardState.lastMove && (
            <span className="text-[#1C1B18] font-medium">
              Last: {boardState.lastMove.color === 'B' ? '●' : '○'}{' '}
              {toGobanCoord(boardState.lastMove.x, boardState.lastMove.y, game.size)}
            </span>
          )}
          {boardState.lastMovePass && (
            <span className="text-[#1C1B18] font-medium">
              Last: {boardState.lastMovePass === 'B' ? '●' : '○'} Pass
            </span>
          )}
        </div>
      </div>

      {/* Playback & Node Navigation Bar */}
      <div className="px-3 py-2 border-b border-[#ECEAE4] bg-[#FAF9F6] flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onStepFirst}
            disabled={currentNodeId === game.rootId}
            className="p-1.5 rounded-md text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Start (Home)"
            aria-label="First move"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepPrev}
            disabled={currentNodeId === game.rootId}
            className="p-1.5 rounded-md text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Previous Move (Left Arrow)"
            aria-label="Previous move"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepNext}
            disabled={currentChildren.length === 0}
            className="p-1.5 rounded-md text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Next Move (Right Arrow)"
            aria-label="Next move"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepLast}
            disabled={currentChildren.length === 0}
            className="p-1.5 rounded-md text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="End of Line (End)"
            aria-label="Last move"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPassMove}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#3A3832] hover:bg-[#ECEAE4] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Play Pass Move"
          >
            <SkipForward className="w-3 h-3" />
            <span>Pass</span>
          </button>
          <button
            type="button"
            onClick={onDeleteCurrentBranch}
            disabled={currentNodeId === game.rootId}
            className="p-1.5 rounded-md text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Delete current move & its sub-branch"
            aria-label="Delete branch"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sibling / Child Variations Switcher when at a branch point */}
      {(siblingBranches.length > 1 || currentChildren.length > 1) && (
        <div className="px-3 py-2 border-b border-[#ECEAE4] bg-[#F5F7FC] flex flex-col gap-1.5">
          {siblingBranches.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#1E40AF] flex items-center gap-1">
                <GitBranch className="w-3 h-3" />
                <span>Branches at this move:</span>
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {siblingBranches.map((sibId, idx) => {
                  const sib = game.nodes[sibId];
                  if (!sib) return null;
                  const info = getNodeLabel(sib);
                  const active = sibId === currentNodeId;
                  return (
                    <button
                      key={sibId}
                      type="button"
                      onClick={() => onSelectNode(sibId)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1E40AF] text-white font-semibold'
                          : 'bg-white border border-[#D4DCEB] text-[#1C1B18] hover:border-[#1E40AF]'
                      }`}
                    >
                      <span>{String.fromCharCode(65 + idx)}:</span>
                      {info.color && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            info.color === 'B'
                              ? 'bg-[#1C1B18]'
                              : 'bg-white border border-[#767268]'
                          }`}
                        />
                      )}
                      <span>{info.coord}</span>
                    </button>
                  );
                })}
                {siblingBranches[0] !== currentNodeId && (
                  <button
                    type="button"
                    onClick={() => onPromoteVariation(currentNodeId)}
                    className="text-[10px] underline text-[#1E40AF] ml-1 cursor-pointer"
                    title="Promote current branch to Main Line"
                  >
                    Make Main
                  </button>
                )}
              </div>
            </div>
          )}

          {currentChildren.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#57554E]">
                Next variations:
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {currentChildren.map((childId, idx) => {
                  const ch = game.nodes[childId];
                  if (!ch) return null;
                  const info = getNodeLabel(ch);
                  return (
                    <button
                      key={childId}
                      type="button"
                      onClick={() => onSelectNode(childId)}
                      className="px-2 py-0.5 rounded text-[11px] font-mono tabular-nums bg-white border border-[#D4DCEB] text-[#1C1B18] hover:border-[#1E40AF] flex items-center gap-1 cursor-pointer"
                    >
                      <span>{String.fromCharCode(65 + idx)}:</span>
                      {info.color && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            info.color === 'B'
                              ? 'bg-[#1C1B18]'
                              : 'bg-white border border-[#767268]'
                          }`}
                        />
                      )}
                      <span>{info.coord}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Game Select Tabs: Stone Coordinates vs Full Variation Tree */}
      <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-1 border-b border-[#ECEAE4]">
        <button
          type="button"
          onClick={() => setViewTab('moves')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            viewTab === 'moves'
              ? 'bg-[#1C1B18] text-white'
              : 'text-[#57554E] hover:bg-[#F4F3EF]'
          }`}
        >
          Stone Sequence
        </button>
        <button
          type="button"
          onClick={() => setViewTab('tree')}
          className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            viewTab === 'tree'
              ? 'bg-[#1C1B18] text-white'
              : 'text-[#57554E] hover:bg-[#F4F3EF]'
          }`}
        >
          Branch Tree ({treeRows.length})
        </button>
      </div>

      {/* Selectable Stone Coordinates / Variation Tree Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3">
        {viewTab === 'moves' ? (
          <div className="grid grid-cols-3 gap-1.5">
            {activeLineNodes.map((node, idx) => {
              const info = getNodeLabel(node);
              const isSelected = node.id === currentNodeId;
              const hasBranches = node.children.length > 1;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1E40AF] text-white border-[#1E40AF] font-semibold'
                      : 'bg-[#FAF9F6] text-[#1C1B18] border-[#E4E2DC] hover:border-[#1E40AF]/60 hover:bg-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {info.color ? (
                      <span
                        className={`w-3 h-3 rounded-full shrink-0 border ${
                          info.color === 'B'
                            ? isSelected
                              ? 'bg-[#1C1B18] border-white/60'
                              : 'bg-[#1C1B18] border-black/40'
                            : 'bg-white border-[#767268]'
                        }`}
                      />
                    ) : (
                      <span
                        className={`w-2 h-2 rounded-sm shrink-0 ${
                          isSelected ? 'bg-white/70' : 'bg-[#B88B44]'
                        }`}
                      />
                    )}
                    <span className="truncate">{info.coord}</span>
                  </span>
                  <span
                    className={`text-[10px] shrink-0 ${
                      isSelected ? 'text-white/80' : 'text-[#8A857B]'
                    }`}
                  >
                    {idx === 0 ? '' : idx}
                    {hasBranches ? '*' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {treeRows.map((row) => {
              const isSelected = row.node.id === currentNodeId;
              const isOnActivePath = pathSet.has(row.node.id);
              const indent = Math.min(row.depth * 14, 70);

              return (
                <button
                  key={row.node.id}
                  type="button"
                  onClick={() => onSelectNode(row.node.id)}
                  style={{ paddingLeft: `${8 + indent}px` }}
                  className={`flex items-center justify-between gap-2 pr-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1E40AF] text-white font-semibold'
                      : isOnActivePath
                      ? 'bg-[#1E40AF]/8 text-[#1C1B18] hover:bg-[#1E40AF]/14'
                      : 'text-[#57554E] hover:bg-[#F5F4F0]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {row.depth > 0 && row.branchIndex > 0 && (
                      <GitBranch
                        className={`w-3 h-3 shrink-0 ${
                          isSelected ? 'text-white/80' : 'text-[#1E40AF]'
                        }`}
                      />
                    )}
                    {row.color ? (
                      <span
                        className={`w-3 h-3 rounded-full shrink-0 border ${
                          row.color === 'B'
                            ? isSelected
                              ? 'bg-[#1C1B18] border-white/60'
                              : 'bg-[#1C1B18] border-black/40'
                            : 'bg-white border-[#767268]'
                        }`}
                      />
                    ) : (
                      <span
                        className={`w-2.5 h-2.5 rounded-sm shrink-0 ${
                          isSelected ? 'bg-white/75' : 'bg-[#B88B44]'
                        }`}
                      />
                    )}
                    <span className="truncate">{row.coord}</span>
                  </span>

                  <span
                    className={`text-[10px] shrink-0 ${
                      isSelected ? 'text-white/80' : 'text-[#8A857B]'
                    }`}
                  >
                    {row.node.id === game.rootId ? 'Root' : `#${row.moveNum}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Teaching Notes / Comment Box */}
      <div className="p-3 border-t border-[#ECEAE4] bg-[#FAF9F6]">
        <label className="block text-[11px] font-semibold text-[#767268] mb-1">
          Node Comment &amp; Lesson Notes
        </label>
        <textarea
          rows={3}
          value={currentNode?.comment ?? ''}
          onChange={(e) => onUpdateNodeComment(currentNodeId, e.target.value)}
          placeholder="Add teaching notes for this move or variation..."
          className="w-full px-2.5 py-2 text-xs bg-white border border-[#E4E2DC] rounded-lg resize-none focus:outline-none focus:border-[#1E40AF] text-[#1C1B18]"
        />
      </div>
    </aside>
  );
};
