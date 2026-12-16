import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitBranchPlus,
  PanelLeftClose,
  Pencil,
  Play,
  Plus,
  Redo2,
  SkipForward,
  Trash2,
  Undo2,
  Upload,
  Check,
  X,
} from 'lucide-react';
import {
  ComputedBoardState,
  FolderRecord,
  GameNode,
  GameRecord,
} from '../types/goban';
import { toGobanCoord } from '../lib/goEngine';
import { getNextNumberedName } from '../lib/defaultLibrary';
import {
  BranchSegment,
  buildVariationTreeSegments,
  getBranchStartNodeId,
  getDisplayBranchName,
  getMoveNumberMap,
} from '../lib/variationTree';

export interface BranchIntent {
  parentId: string;
  mode: 'main-line' | 'sub-line';
}

interface LeftSidebarProps {
  folders: FolderRecord[];
  games: GameRecord[];
  activeGame: GameRecord;
  currentNodeId: string;
  boardState: ComputedBoardState;
  activeTreeTab: 'tree' | 'moves';
  onChangeTreeTab: (tab: 'tree' | 'moves') => void;
  pendingBranchIntent: BranchIntent | null;
  onCancelBranchIntent: () => void;
  canUndoTree: boolean;
  canRedoTree: boolean;
  onUndoTree: () => void;
  onRedoTree: () => void;
  onSelectGame: (gameId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onOpenNewGameModal: (folderId: string) => void;
  onRenameGame: (gameId: string, name: string) => void;
  onDeleteGame: (gameId: string) => void;
  onMoveGameToFolder: (gameId: string, folderId: string) => void;
  onExportFolder: (folderId: string) => void;
  onTriggerImportSgf: () => void;
  onSelectNode: (nodeId: string) => void;
  onStepFirst: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onStepLast: () => void;
  onPassMove: () => void;
  onContinueMainLine: (nodeId: string) => void;
  onCreateSubLine: (nodeId: string) => void;
  onPromoteVariation: (nodeId: string) => void;
  onRequestDemoteMainLine: (nodeId: string) => void;
  onRequestRenameBranch: (startNodeId: string) => void;
  onRequestDeleteBranch: (targetNodeId: string) => void;
  onHide: () => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
  treeSectionRef?: React.RefObject<HTMLDivElement | null>;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  folders,
  games,
  activeGame,
  currentNodeId,
  boardState,
  activeTreeTab,
  onChangeTreeTab,
  pendingBranchIntent,
  onCancelBranchIntent,
  canUndoTree,
  canRedoTree,
  onUndoTree,
  onRedoTree,
  onSelectGame,
  onToggleFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenNewGameModal,
  onRenameGame,
  onDeleteGame,
  onMoveGameToFolder,
  onExportFolder,
  onTriggerImportSgf,
  onSelectNode,
  onStepFirst,
  onStepPrev,
  onStepNext,
  onStepLast,
  onPassMove,
  onContinueMainLine,
  onCreateSubLine,
  onPromoteVariation,
  onRequestDemoteMainLine,
  onRequestRenameBranch,
  onRequestDeleteBranch,
  onHide,
  panelRef,
  treeSectionRef,
}) => {
  // Folder & Game editing states
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editingGameName, setEditingGameName] = useState('');

  // Independent Hide/Unhide state for Folders & Games section
  const [showFoldersGames, setShowFoldersGames] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('goban_studio_show_folders_v1');
      if (saved === 'false') return false;
    } catch {
      // Ignore storage errors
    }
    return true;
  });

  // Branch collapse & right-click context menu
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(() => new Set());
  const [contextMenu, setContextMenu] = useState<{
    nodeId: string;
    branchStartId: string;
    x: number;
    y: number;
  } | null>(null);

  // Adjustable panel width & vertical split
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('goban_studio_left_width_v1'));
      if (Number.isFinite(saved) && saved >= 210 && saved <= 480) return saved;
    } catch {
      // Ignore storage errors
    }
    return 272;
  });

  const [splitPercent, setSplitPercent] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('goban_studio_left_split_v1'));
      if (Number.isFinite(saved) && saved >= 18 && saved <= 82) return saved;
    } catch {
      // Ignore storage errors
    }
    return 44;
  });

  const internalAsideRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('goban_studio_show_folders_v1', String(showFoldersGames));
    } catch {
      // Ignore
    }
  }, [showFoldersGames]);

  useEffect(() => {
    try {
      localStorage.setItem('goban_studio_left_width_v1', String(sidebarWidth));
    } catch {
      // Ignore
    }
  }, [sidebarWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('goban_studio_left_split_v1', String(splitPercent));
    } catch {
      // Ignore
    }
  }, [splitPercent]);

  const startWidthDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMove = (ev: PointerEvent) => {
      const next = Math.min(480, Math.max(210, Math.round(startWidth + (ev.clientX - startX))));
      setSidebarWidth(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = internalAsideRef.current;
    if (!container) return;

    const onMove = (ev: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.height <= 0) return;
      const pct = ((ev.clientY - rect.top) / rect.height) * 100;
      const clamped = Math.min(82, Math.max(18, Math.round(pct)));
      setSplitPercent(clamped);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const currentNode = activeGame.nodes[currentNodeId];
  const pathSet = useMemo(() => new Set(boardState.pathIds), [boardState.pathIds]);

  const getNodeLabel = (node: GameNode): { coord: string; color: 'B' | 'W' | null } => {
    if (node.id === activeGame.rootId) {
      return { coord: 'Root', color: null };
    }
    if (node.move) {
      const coord =
        node.move.pass || node.move.x === undefined || node.move.y === undefined
          ? 'Pass'
          : toGobanCoord(node.move.x, node.move.y, activeGame.size);
      return { coord, color: node.move.color };
    }
    return { coord: 'Edit', color: null };
  };

  const activeLineNodes = useMemo(() => {
    const ids = [...boardState.pathIds];
    let tail = currentNodeId;
    const guard = new Set(ids);
    while (tail && activeGame.nodes[tail]?.children.length) {
      const nextId = activeGame.nodes[tail].children[0];
      if (guard.has(nextId)) break;
      guard.add(nextId);
      ids.push(nextId);
      tail = nextId;
    }
    return ids.map((id) => activeGame.nodes[id]).filter(Boolean);
  }, [boardState.pathIds, currentNodeId, activeGame.nodes]);

  const branchTree = useMemo(
    () => buildVariationTreeSegments(activeGame),
    [activeGame]
  );

  const moveNumberMap = useMemo(
    () => getMoveNumberMap(activeGame),
    [activeGame]
  );

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
    };
  }, [contextMenu]);

  const openNodeContextMenu = (
    e: React.MouseEvent,
    nodeId: string,
    explicitBranchStartId?: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const branchStartId =
      explicitBranchStartId ?? getBranchStartNodeId(activeGame, nodeId);
    const menuWidth = 204;
    const menuHeight = 232;
    const clampedX = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const clampedY = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setContextMenu({
      nodeId,
      branchStartId,
      x: Math.max(8, clampedX),
      y: Math.max(8, clampedY),
    });
  };

  const toggleBranchCollapse = (startNodeId: string) => {
    setCollapsedBranches((prev) => {
      const next = new Set(prev);
      if (next.has(startNodeId)) next.delete(startNodeId);
      else next.add(startNodeId);
      return next;
    });
  };

  const currentChildren = currentNode?.children ?? [];
  const parentNode = currentNode?.parentId ? activeGame.nodes[currentNode.parentId] : null;
  const siblingBranches = parentNode?.children ?? [];

  const openNewFolderInput = () => {
    setNewFolderName(getNextNumberedName('Folder', folders.map((f) => f.name)));
    setCreatingFolder(true);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName = getNextNumberedName('Folder', folders.map((f) => f.name));
    onCreateFolder(newFolderName.trim() || fallbackName);
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const commitFolderRename = (folderId: string) => {
    if (editingFolderName.trim()) {
      onRenameFolder(folderId, editingFolderName.trim());
    }
    setEditingFolderId(null);
  };

  const commitGameRename = (gameId: string) => {
    if (editingGameName.trim()) {
      onRenameGame(gameId, editingGameName.trim());
    }
    setEditingGameId(null);
  };

  return (
    <aside
      ref={(el) => {
        internalAsideRef.current = el;
        if (panelRef) {
          panelRef.current = el as HTMLDivElement | null;
        }
      }}
      style={
        {
          '--sidebar-w': `${sidebarWidth}px`,
          '--split-h': `${splitPercent}%`,
        } as React.CSSProperties
      }
      className="bg-white border border-[#E4E2DC] rounded-xl flex flex-col w-full lg:w-[var(--sidebar-w)] shrink-0 overflow-hidden relative"
    >
      {/* Top Half: Folders & Games (Independently Hideable) */}
      <div
        className={`flex flex-col min-h-0 shrink-0 ${
          showFoldersGames ? 'h-[280px] lg:h-[var(--split-h)]' : ''
        }`}
      >
        <div className="px-3 py-2 border-b border-[#ECEAE4] flex flex-col items-stretch gap-1.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setShowFoldersGames((v) => !v)}
              className="flex items-center gap-1 min-w-0 text-left group cursor-pointer"
              title={showFoldersGames ? 'Hide Folders & Games' : 'Show Folders & Games'}
              aria-expanded={showFoldersGames}
            >
              {showFoldersGames ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#767268] group-hover:text-[#1C1B18] shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#767268] group-hover:text-[#1C1B18] shrink-0" />
              )}
              <h2 className="text-xs font-semibold text-[#1C1B18] tracking-wide truncate">
                Folders &amp; Games
              </h2>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowFoldersGames((v) => !v)}
                className="px-1.5 py-0.5 rounded text-[10px] font-medium text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] flex items-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap"
                title={showFoldersGames ? 'Hide Folders & Games' : 'Unhide Folders & Games'}
                aria-label={showFoldersGames ? 'Hide Folders & Games' : 'Unhide Folders & Games'}
              >
                {showFoldersGames ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Show</span>
                  </>
                )}
              </button>
              {!showFoldersGames && (
                <button
                  type="button"
                  onClick={onHide}
                  className="p-1 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                  title="Hide Left Panel"
                  aria-label="Hide Left Panel"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {showFoldersGames && (
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={openNewFolderInput}
                  className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                  title="New Folder"
                  aria-label="New Folder"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewGameModal(activeGame.folderId || folders[0]?.id || '')}
                  className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                  title="New Board"
                  aria-label="New Board"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onTriggerImportSgf}
                  className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                  title="Open .SGF or .GSTUDIO File"
                  aria-label="Open .SGF or .GSTUDIO File"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onExportFolder(activeGame.folderId || folders[0]?.id || '')}
                  disabled={folders.length === 0}
                  className="p-1.5 rounded-md text-[#57554E] hover:text-[#1E40AF] hover:bg-[#1E40AF]/10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title={folders.length > 0 ? 'Save Active Folder (.gstudio)' : 'Create or open a folder first'}
                  aria-label="Save Active Folder (.gstudio)"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={onHide}
                className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                title="Hide Left Panel"
                aria-label="Hide Left Panel"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {showFoldersGames && creatingFolder && (
          <form
            onSubmit={handleCreateFolderSubmit}
            className="px-2.5 py-1.5 bg-[#F9F8F5] border-b border-[#ECEAE4] flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              placeholder="Folder 1"
              autoFocus
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-white border border-[#D4D1C7] rounded-md focus:outline-none focus:border-[#1E40AF]"
            />
            <button
              type="submit"
              className="p-1 rounded text-[#059669] hover:bg-[#059669]/10 cursor-pointer"
              aria-label="Save folder"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingFolder(false);
                setNewFolderName('');
              }}
              className="p-1 rounded text-[#767268] hover:bg-black/5 cursor-pointer"
              aria-label="Cancel folder"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {showFoldersGames && (
          <div className="flex-1 overflow-y-auto studio-scroll p-1.5 flex flex-col gap-0.5">
          {folders.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-[11px] text-[#8A857B] leading-relaxed">
              No folders yet. Create a folder, start a new board, or open an .SGF / .GSTUDIO file.
            </div>
          ) : null}
          {folders.map((folder) => {
            const folderGames = games.filter((g) => g.folderId === folder.id);
            const isExpanded = folder.isExpanded !== false;
            const isEditingFolder = editingFolderId === folder.id;

            return (
              <div key={folder.id} className="flex flex-col">
                <div className="group flex items-center justify-between gap-1 px-2 py-1 rounded-lg hover:bg-[#F5F4F0] transition-colors">
                  {isEditingFolder ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitFolderRename(folder.id);
                          if (e.key === 'Escape') setEditingFolderId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 px-1.5 py-0.5 text-xs bg-white border border-[#1E40AF] rounded focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitFolderRename(folder.id)}
                        className="p-0.5 text-[#059669] cursor-pointer"
                        aria-label="Confirm folder rename"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleFolder(folder.id)}
                      className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#767268] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[#767268] shrink-0" />
                      )}
                      {isExpanded ? (
                        <FolderOpen className="w-3.5 h-3.5 text-[#B88B44] shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-[#B88B44] shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-[#2E2C27] truncate">
                        {folder.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#8A857B] shrink-0">
                        {folderGames.length}
                      </span>
                    </button>
                  )}

                  {!isEditingFolder && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => onExportFolder(folder.id)}
                        className="p-1 rounded text-[#767268] hover:text-[#1E40AF] hover:bg-[#1E40AF]/10 cursor-pointer"
                        title="Save Folder (.gstudio)"
                        aria-label="Save Folder (.gstudio)"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenNewGameModal(folder.id)}
                        className="p-1 rounded text-[#767268] hover:text-[#1C1B18] hover:bg-black/5 cursor-pointer"
                        title="New Board in Folder"
                        aria-label="New Board in Folder"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFolderId(folder.id);
                          setEditingFolderName(folder.name);
                        }}
                        className="p-1 rounded text-[#767268] hover:text-[#1C1B18] hover:bg-black/5 cursor-pointer"
                        title="Rename Folder"
                        aria-label="Rename Folder"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder.id)}
                        className="p-1 rounded text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                        title="Delete Folder"
                        aria-label="Delete Folder"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="pl-3.5 flex flex-col gap-0.5 mt-0.5 mb-0.5">
                    {folderGames.length === 0 ? (
                      <div className="px-2.5 py-1 text-[11px] text-[#8A857B]">
                        Empty folder
                      </div>
                    ) : (
                      folderGames.map((g) => {
                        const isActive = g.id === activeGame.id;
                        const isEditingGame = editingGameId === g.id;
                        const nodeCount = Math.max(0, Object.keys(g.nodes).length - 1);

                        return (
                          <div
                            key={g.id}
                            className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg transition-colors ${
                              isActive
                                ? 'bg-[#1E40AF]/10 text-[#1E40AF]'
                                : 'hover:bg-[#F5F4F0] text-[#3A3832]'
                            }`}
                          >
                            {isEditingGame ? (
                              <div className="flex items-center gap-1 flex-1 min-w-0">
                                <input
                                  type="text"
                                  value={editingGameName}
                                  onChange={(e) => setEditingGameName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitGameRename(g.id);
                                    if (e.key === 'Escape') setEditingGameId(null);
                                  }}
                                  autoFocus
                                  className="flex-1 min-w-0 px-1.5 py-0.5 text-xs bg-white text-[#1C1B18] border border-[#1E40AF] rounded focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => commitGameRename(g.id)}
                                  className="p-0.5 text-[#059669] cursor-pointer"
                                  aria-label="Confirm game rename"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectGame(g.id)}
                                className="flex flex-col items-start flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <span
                                  className={`text-xs truncate w-full ${
                                    isActive
                                      ? 'font-semibold text-[#1E40AF]'
                                      : 'font-medium text-[#1C1B18]'
                                  }`}
                                >
                                  {g.name}
                                </span>
                                <span className="text-[10px] text-[#767268] font-mono tabular-nums flex items-center gap-1">
                                  <span>
                                    {g.size}×{g.size}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{nodeCount} moves</span>
                                </span>
                              </button>
                            )}

                            {!isEditingGame && (
                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                {folders.length > 1 && (
                                  <select
                                    value={g.folderId}
                                    onChange={(e) => onMoveGameToFolder(g.id, e.target.value)}
                                    title="Move to folder"
                                    aria-label="Move to folder"
                                    className="text-[10px] bg-white border border-[#E4E2DC] rounded px-1 py-0.5 text-[#57554E] max-w-[54px] cursor-pointer"
                                  >
                                    {folders.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingGameId(g.id);
                                    setEditingGameName(g.name);
                                  }}
                                  className="p-1 rounded text-[#767268] hover:text-[#1C1B18] hover:bg-black/5 cursor-pointer"
                                  title="Rename Board"
                                  aria-label="Rename Board"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteGame(g.id)}
                                  className="p-1 rounded text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                                  title="Delete Board"
                                  aria-label="Delete Board"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* Horizontal Split Resizer between Folders & Sequence/Tree */}
      {showFoldersGames && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize folders and sequence split"
          onPointerDown={startSplitDrag}
          title="Drag to resize Folders & Sequence height"
          className="hidden lg:flex h-2 shrink-0 cursor-row-resize bg-[#F5F4F0] hover:bg-[#1E40AF]/15 border-y border-[#E4E2DC] items-center justify-center transition-colors select-none group"
        >
          <span className="w-8 h-0.5 rounded-full bg-[#C8C4B8] group-hover:bg-[#1E40AF]" />
        </div>
      )}

      {/* Bottom Half: Variation Tree & Stone Sequence */}
      <div ref={treeSectionRef} className="flex-1 flex flex-col min-h-0">
        {/* Playback, Branch Creation & Undo/Redo Bar */}
        <div className="px-2 py-1.5 border-b border-[#ECEAE4] bg-[#FAF9F6] flex items-center justify-between gap-1 shrink-0 flex-wrap">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onStepFirst}
              disabled={currentNodeId === activeGame.rootId}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Start (Home)"
              aria-label="First move"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onStepPrev}
              disabled={currentNodeId === activeGame.rootId}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Previous Move (Left Arrow)"
              aria-label="Previous move"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onStepNext}
              disabled={currentChildren.length === 0}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Next Move (Right Arrow)"
              aria-label="Next move"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onStepLast}
              disabled={currentChildren.length === 0}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="End of Line (End)"
              aria-label="Last move"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-3.5 bg-[#E4E2DC] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={onUndoTree}
              disabled={!canUndoTree}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Undo tree / branch edit (Ctrl+Z)"
              aria-label="Undo branch edit"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedoTree}
              disabled={!canRedoTree}
              className="p-1 rounded text-[#3A3832] hover:bg-[#ECEAE4] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Redo tree / branch edit (Ctrl+Shift+Z)"
              aria-label="Redo branch edit"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onCreateSubLine(currentNodeId)}
              className={`px-1.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                pendingBranchIntent?.mode === 'sub-line' &&
                pendingBranchIntent.parentId === currentNodeId
                  ? 'bg-[#1E40AF] text-white'
                  : 'text-[#1E40AF] hover:bg-[#1E40AF]/10'
              }`}
              title="Create a new Sub-line branching from the selected position"
            >
              <GitBranchPlus className="w-3 h-3" />
              <span>Sub-line</span>
            </button>
            <button
              type="button"
              onClick={onPassMove}
              className="px-1.5 py-1 rounded text-[11px] font-medium text-[#3A3832] hover:bg-[#ECEAE4] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Play Pass Move"
            >
              <SkipForward className="w-3 h-3" />
              <span>Pass</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteBranch(currentNodeId)}
              disabled={currentNodeId === activeGame.rootId}
              className="p-1 rounded text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              title="Delete selected branch (with confirmation)"
              aria-label="Delete branch"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pending Sub-line / Continue Main Line Banner */}
        {pendingBranchIntent && (
          <div className="px-2.5 py-1.5 border-b border-[#D4DCEB] bg-[#EFF4FF] flex items-center justify-between gap-2 shrink-0">
            <div className="text-[11px] text-[#1E40AF] font-medium truncate">
              {pendingBranchIntent.mode === 'sub-line'
                ? `Sub-line from #${moveNumberMap[pendingBranchIntent.parentId] ?? 0}: play stone on board`
                : `Main Line from #${moveNumberMap[pendingBranchIntent.parentId] ?? 0}: play stone on board`}
            </div>
            <button
              type="button"
              onClick={onCancelBranchIntent}
              className="text-[10px] font-semibold text-[#1E40AF] hover:underline shrink-0 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Sibling / Child Variations Switcher when at a branch point */}
        {(siblingBranches.length > 1 || currentChildren.length > 1) && (
          <div className="px-2.5 py-1.5 border-b border-[#ECEAE4] bg-[#F5F7FC] flex flex-col gap-1 shrink-0">
            {siblingBranches.length > 1 && (
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-[10px] font-medium text-[#1E40AF] flex items-center gap-1">
                  <GitBranch className="w-3 h-3" />
                  <span>Branches:</span>
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {siblingBranches.map((sibId, idx) => {
                    const sib = activeGame.nodes[sibId];
                    if (!sib) return null;
                    const info = getNodeLabel(sib);
                    const active = sibId === currentNodeId;
                    const sibLabel = getDisplayBranchName(
                      activeGame,
                      sibId,
                      branchTree.mainLineIds.has(sibId),
                      idx
                    );
                    return (
                      <button
                        key={sibId}
                        type="button"
                        onClick={() => onSelectNode(sibId)}
                        title={sibLabel}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums flex items-center gap-1 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1E40AF] text-white font-semibold'
                            : 'bg-white border border-[#D4DCEB] text-[#1C1B18] hover:border-[#1E40AF]'
                        }`}
                      >
                        <span>{idx === 0 ? 'Main' : String.fromCharCode(64 + idx)}:</span>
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
                      className="text-[10px] underline text-[#1E40AF] cursor-pointer"
                      title="Promote current branch to Main Line"
                    >
                      Promote
                    </button>
                  )}
                </div>
              </div>
            )}

            {currentChildren.length > 1 && (
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-[10px] font-medium text-[#57554E]">Next:</span>
                <div className="flex items-center gap-1 flex-wrap">
                  {currentChildren.map((childId, idx) => {
                    const ch = activeGame.nodes[childId];
                    if (!ch) return null;
                    const info = getNodeLabel(ch);
                    return (
                      <button
                        key={childId}
                        type="button"
                        onClick={() => onSelectNode(childId)}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums bg-white border border-[#D4DCEB] text-[#1C1B18] hover:border-[#1E40AF] flex items-center gap-1 cursor-pointer"
                      >
                        <span>{idx === 0 ? 'Main' : String.fromCharCode(64 + idx)}:</span>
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

        {/* Variation Tree vs Stone Sequence Tabs */}
        <div className="px-2.5 pt-2 pb-1.5 flex items-center gap-1 border-b border-[#ECEAE4] shrink-0">
          <button
            type="button"
            onClick={() => onChangeTreeTab('tree')}
            className={`flex-1 py-1 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTreeTab === 'tree'
                ? 'bg-[#1C1B18] text-white'
                : 'text-[#57554E] hover:bg-[#F4F3EF]'
            }`}
          >
            Variation Tree ({branchTree.totalNodes})
          </button>
          <button
            type="button"
            onClick={() => onChangeTreeTab('moves')}
            className={`flex-1 py-1 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTreeTab === 'moves'
                ? 'bg-[#1C1B18] text-white'
                : 'text-[#57554E] hover:bg-[#F4F3EF]'
            }`}
          >
            Stone Sequence
          </button>
        </div>

        {/* Variation Tree / Selectable Stone Coordinates */}
        <div className="flex-1 overflow-y-auto overflow-x-auto studio-scroll p-1.5">
          {activeTreeTab === 'moves' ? (
            <div className="grid grid-cols-3 gap-1">
              {activeLineNodes.map((node, idx) => {
                const info = getNodeLabel(node);
                const isSelected = node.id === currentNodeId;
                const isMain = branchTree.mainLineIds.has(node.id);
                const hasBranches = node.children.length > 1;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onSelectNode(node.id)}
                    onContextMenu={(e) => openNodeContextMenu(e, node.id)}
                    title="Click to select · Right-click for branch options"
                    className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded-md border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1E40AF] text-white border-[#1E40AF] font-semibold'
                        : isMain
                        ? 'bg-[#FEF9EE] text-[#1C1B18] border-[#E5CFA0] hover:border-[#B88B44]'
                        : 'bg-[#FAF9F6] text-[#1C1B18] border-[#E4E2DC] hover:border-[#1E40AF]/60 hover:bg-white'
                    }`}
                  >
                    <span className="flex items-center gap-1 min-w-0">
                      {info.color ? (
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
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
                      className={`text-[9px] shrink-0 ${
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
            <div className="flex flex-col items-start min-w-max w-full pb-2">
              {branchTree.rootSegment &&
                (() => {
                  const renderStoneIcon = (
                    node: GameNode,
                    color: 'B' | 'W' | null,
                    isSelected: boolean,
                    isRoot: boolean
                  ) => {
                    if (isRoot) {
                      return (
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-[#0F5E54] shadow-xs"
                          style={{
                            background:
                              'radial-gradient(circle at 32% 28%, #6EE7B7 0%, #0D9488 55%, #064E3B 100%)',
                          }}
                        />
                      );
                    }
                    if (color === 'B') {
                      return (
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 relative border border-[#111111] shadow-xs"
                          style={{
                            background:
                              'radial-gradient(circle at 32% 28%, #5A5953 0%, #1E1D1A 55%, #090908 100%)',
                          }}
                        >
                          {isSelected && (
                            <span className="absolute inset-0 m-auto w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                          )}
                        </span>
                      );
                    }
                    if (color === 'W') {
                      return (
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 relative border border-[#9E9B90] shadow-xs"
                          style={{
                            background:
                              'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #F3F2EE 62%, #D4D1C7 100%)',
                          }}
                        >
                          {isSelected && (
                            <span className="absolute inset-0 m-auto w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                          )}
                        </span>
                      );
                    }
                    return (
                      <span
                        className={`w-3 h-3 rounded-sm shrink-0 border ${
                          isSelected
                            ? 'bg-[#EF4444] border-white'
                            : 'bg-[#B88B44] border-[#8B672D]'
                        }`}
                      />
                    );
                  };

                  const renderTreeRow = ({
                    keyId,
                    node,
                    branchStartId,
                    guides,
                    hasConnector,
                    isLastSibling,
                    toggleKey,
                    isCollapsed,
                    hasChildren,
                    isRoot,
                    isMainLineRow,
                    moveNum,
                    branchLabel,
                  }: {
                    keyId: string;
                    node: GameNode;
                    branchStartId: string;
                    guides: boolean[];
                    hasConnector: boolean;
                    isLastSibling: boolean;
                    toggleKey?: string;
                    isCollapsed?: boolean;
                    hasChildren: boolean;
                    isRoot: boolean;
                    isMainLineRow: boolean;
                    moveNum: number;
                    branchLabel?: string;
                  }) => {
                    const info = getNodeLabel(node);
                    const isSelected = node.id === currentNodeId;
                    const isOnPath = pathSet.has(node.id);
                    const commentSnippet = node.comment?.trim().replace(/\s+/g, ' ');
                    const setupLabels: string[] = [];
                    if (isRoot && node.setup?.addBlack?.length) setupLabels.push('Add Black');
                    if (isRoot && node.setup?.addWhite?.length) setupLabels.push('Add White');

                    return (
                      <div
                        key={keyId}
                        className="flex items-stretch h-[22px] w-full text-left select-none"
                      >
                        {/* Ancestor vertical dotted guide lines */}
                        {guides.map((drawLine, colIdx) => (
                          <span
                            key={colIdx}
                            className="w-4 shrink-0 relative"
                            aria-hidden="true"
                          >
                            {drawLine && (
                              <span className="absolute left-[7px] top-0 bottom-0 border-l border-dotted border-[#8C887E]" />
                            )}
                          </span>
                        ))}

                        {/* Connector & optional [+]/[-] toggle box column */}
                        {(hasConnector || hasChildren) && (
                          <span className="w-4 shrink-0 relative flex items-center justify-center">
                            {hasConnector && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className={`absolute left-[7px] top-0 border-l border-dotted border-[#8C887E] ${
                                    isLastSibling ? 'h-1/2' : 'bottom-0'
                                  }`}
                                />
                                <span
                                  aria-hidden="true"
                                  className="absolute left-[7px] right-0 top-1/2 border-t border-dotted border-[#8C887E]"
                                />
                              </>
                            )}

                            {hasChildren && toggleKey && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleBranchCollapse(toggleKey);
                                }}
                                title={isCollapsed ? 'Expand branch' : 'Collapse branch'}
                                aria-label={isCollapsed ? 'Expand branch' : 'Collapse branch'}
                                className="relative z-10 w-[11px] h-[11px] bg-white border border-[#8C887E] hover:border-[#1C1B18] text-[#3A3832] flex items-center justify-center text-[9px] leading-none font-mono cursor-pointer"
                              >
                                {isCollapsed ? '+' : '−'}
                              </button>
                            )}
                          </span>
                        )}

                        {/* Node clickable item (kept left-aligned) */}
                        <button
                          type="button"
                          onClick={() => onSelectNode(node.id)}
                          onContextMenu={(e) => openNodeContextMenu(e, node.id, branchStartId)}
                          title={`${isRoot ? 'Root' : `#${moveNum} ${info.coord}`}${
                            branchLabel ? ` · ${branchLabel}` : ''
                          }${commentSnippet ? ` — ${commentSnippet}` : ''} · Right-click for options`}
                          className={`flex items-center justify-start gap-1.5 px-1.5 py-0.5 rounded text-left text-[11px] leading-tight transition-colors cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#1E40AF] text-white font-semibold'
                              : isOnPath && isMainLineRow
                              ? 'bg-[#FEF6E4] text-[#1C1B18] hover:bg-[#FDF0D5]'
                              : isOnPath
                              ? 'bg-[#1E40AF]/10 text-[#1C1B18] hover:bg-[#1E40AF]/15'
                              : isMainLineRow
                              ? 'text-[#3A2E14] hover:bg-[#FEF9EE]'
                              : 'text-[#3A3832] hover:bg-[#F4F3EF]'
                          }`}
                        >
                          {renderStoneIcon(node, info.color, isSelected, isRoot)}

                          <span className="font-mono tabular-nums">
                            {isRoot ? 'GameInfo' : info.coord}
                          </span>

                          {!isRoot && node.move && (
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isSelected ? 'text-white/80' : 'text-[#8A857B]'
                              }`}
                            >
                              #{moveNum}
                            </span>
                          )}

                          {setupLabels.length > 0 && (
                            <span
                              className={`text-[10px] ${
                                isSelected ? 'text-white/85' : 'text-[#57554E]'
                              }`}
                            >
                              {setupLabels.join(' ')}
                            </span>
                          )}

                          {branchLabel && (
                            <span
                              className={`text-[10px] font-medium ${
                                isSelected
                                  ? 'text-white/90'
                                  : isMainLineRow
                                  ? 'text-[#926B24]'
                                  : 'text-[#1E40AF]'
                              }`}
                            >
                              {branchLabel}
                            </span>
                          )}

                          {commentSnippet && (
                            <span
                              className={`text-[10px] truncate max-w-[130px] ${
                                isSelected ? 'text-white/80' : 'text-[#767268]'
                              }`}
                            >
                              {commentSnippet}
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  };

                  const renderExplorerSegment = (
                    segment: BranchSegment,
                    guides: boolean[],
                    hasConnector: boolean,
                    isLastSibling: boolean
                  ): React.ReactNode => {
                    const contLen = segment.continuationNodes.length;
                    const startSubLen = segment.startSubBranches.length;
                    const hasBody = startSubLen > 0 || contLen > 0;
                    const isSegCollapsed = collapsedBranches.has(segment.startNode.id);

                    const showHeaderBranchLabel =
                      segment.isRoot
                        ? segment.startNode.branchName?.trim() || 'Main Line'
                        : segment.displayName;

                    // Children vertical guide column when rendering segment body
                    const bodyGuides = hasConnector ? [...guides, !isLastSibling] : [...guides];

                    return (
                      <React.Fragment key={segment.startNode.id}>
                        {renderTreeRow({
                          keyId: `seg-${segment.startNode.id}`,
                          node: segment.startNode,
                          branchStartId: segment.startNode.id,
                          guides,
                          hasConnector,
                          isLastSibling,
                          toggleKey: segment.startNode.id,
                          isCollapsed: isSegCollapsed,
                          hasChildren: hasBody,
                          isRoot: segment.isRoot,
                          isMainLineRow: segment.isMainLine,
                          moveNum: segment.startMoveNum,
                          branchLabel: showHeaderBranchLabel,
                        })}

                        {hasBody && !isSegCollapsed && (
                          <>
                            {/* Sub-lines branching directly from segment startNode */}
                            {segment.startSubBranches.map((subSeg, sIdx) =>
                              renderExplorerSegment(
                                subSeg,
                                bodyGuides,
                                true,
                                sIdx === startSubLen - 1 && contLen === 0
                              )
                            )}

                            {/* Main Line / primary continuation moves kept in this same branch */}
                            {segment.continuationNodes.map(({ node, moveNum, subBranches }, idx) => {
                              const isLastCont = idx === contLen - 1;
                              const hasSubBranches = subBranches.length > 0;
                              const subCollapseKey = `sub:${node.id}`;
                              const isSubCollapsed = collapsedBranches.has(subCollapseKey);
                              const isNodeMain = branchTree.mainLineIds.has(node.id);

                              return (
                                <React.Fragment key={node.id}>
                                  {renderTreeRow({
                                    keyId: node.id,
                                    node,
                                    branchStartId: segment.startNode.id,
                                    guides: bodyGuides,
                                    hasConnector: true,
                                    isLastSibling: isLastCont,
                                    toggleKey: hasSubBranches ? subCollapseKey : undefined,
                                    isCollapsed: hasSubBranches ? isSubCollapsed : undefined,
                                    hasChildren: hasSubBranches,
                                    isRoot: false,
                                    isMainLineRow: isNodeMain,
                                    moveNum,
                                    branchLabel: node.branchName?.trim() || undefined,
                                  })}

                                  {hasSubBranches &&
                                    !isSubCollapsed &&
                                    subBranches.map((subSeg, sIdx) =>
                                      renderExplorerSegment(
                                        subSeg,
                                        [...bodyGuides, !isLastCont],
                                        true,
                                        sIdx === subBranches.length - 1
                                      )
                                    )}
                                </React.Fragment>
                              );
                            })}
                          </>
                        )}
                      </React.Fragment>
                    );
                  };

                  return renderExplorerSegment(branchTree.rootSegment, [], false, true);
                })()}
            </div>
          )}
        </div>
      </div>

      {/* Right-Click Context Menu for Branches & Moves */}
      {contextMenu &&
        (() => {
          const isNodeMain = branchTree.mainLineIds.has(contextMenu.nodeId);
          const isRoot = contextMenu.nodeId === activeGame.rootId;

          return (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{ left: contextMenu.x, top: contextMenu.y }}
              role="menu"
              className="fixed z-50 w-52 bg-white border border-[#D4D1C7] rounded-xl shadow-xl py-1.5 text-xs text-[#1C1B18]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onContinueMainLine(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F4F3EF] flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[#926B24]" />
                <span>Continue Main Line</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCreateSubLine(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F4F3EF] flex items-center gap-2 cursor-pointer"
              >
                <GitBranchPlus className="w-3.5 h-3.5 text-[#1E40AF]" />
                <span>Create Sub-line</span>
              </button>

              <div className="my-1 border-t border-[#ECEAE4]" />

              <button
                type="button"
                role="menuitem"
                disabled={isNodeMain}
                onClick={() => {
                  onPromoteVariation(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F4F3EF] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
              >
                <ArrowUpCircle className="w-3.5 h-3.5 text-[#059669]" />
                <span>Promote to Main Line</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={!isNodeMain}
                onClick={() => {
                  onRequestDemoteMainLine(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F4F3EF] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
              >
                <ArrowDownCircle className="w-3.5 h-3.5 text-[#B88B44]" />
                <span>Demote to Sub-line</span>
              </button>

              <div className="my-1 border-t border-[#ECEAE4]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRequestRenameBranch(contextMenu.branchStartId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F4F3EF] flex items-center gap-2 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#57554E]" />
                <span>Rename Branch</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isRoot}
                onClick={() => {
                  onRequestDeleteBranch(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#DC2626]/10 text-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Branch</span>
              </button>
            </div>
          );
        })()}

      {/* Vertical Right-Edge Width Resizer (Desktop) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar width"
        onPointerDown={startWidthDrag}
        title="Drag to resize panel width"
        className="hidden lg:flex absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize items-center justify-center hover:bg-[#1E40AF]/20 transition-colors select-none group z-10"
      >
        <span className="h-10 w-0.5 rounded-full bg-transparent group-hover:bg-[#1E40AF]" />
      </div>
    </aside>
  );
};
