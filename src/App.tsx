import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Pencil,
  RotateCcw,
  Upload,
  PenOff,
  PanelLeftOpen,
  PanelLeftClose,
  ChevronLeft,
  ChevronRight,
  StickyNote,
} from 'lucide-react';
import {
  BoardSize,
  DrawingStroke,
  FolderRecord,
  GameNode,
  GameRecord,
  MarkerData,
  StoneColor,
  ToolMode,
} from './types/goban';
import {
  applyGoMove,
  computeBoardAtNode,
  createId,
  getNextAutoColor,
  parsePointKey,
  playStoneSound,
  pointKey,
  toGobanCoord,
} from './lib/goEngine';
import { parseSgf, serializeSgf } from './lib/sgf';
import {
  parseFolderArchive,
  serializeFolderArchive,
  STUDIO_ARCHIVE_EXTENSION,
} from './lib/folderArchive';
import { createBlankGame, createInitialLibrary, getNextNumberedName } from './lib/defaultLibrary';
import {
  cloneNodes,
  countSubtreeNodes,
  deleteBranchNode,
  DemoteAlternative,
  demoteMainLineWithReplacement,
  getDemoteAlternatives,
  getDisplayBranchName,
  getNextVariationLabel,
  isNodeOnMainLine,
  promoteBranchToMainLine,
  renameBranchNode,
} from './lib/variationTree';
import { Header } from './components/Header';
import { BranchIntent, LeftSidebar } from './components/LeftSidebar';
import { GobanBoard } from './components/GobanBoard';
import { NotePanel } from './components/NotePanel';
import { RightPanel } from './components/RightPanel';
import { NewGameModal } from './components/NewGameModal';
import {
  DeleteBranchModal,
  DemoteBranchModal,
  RenameBranchModal,
} from './components/VariationModals';

const STORAGE_KEY = 'kayaboard_studio_v1';
const SAMPLES_CLEARED_KEY = 'goban_studio_samples_cleared_v1';

const SAMPLE_FOLDER_IDS = new Set([
  'folder_opening',
  'folder_tsumego',
  'folder_13x13',
]);

const SAMPLE_GAME_NAMES = new Set([
  '3-4 Point Low Approach Joseki',
  'Corner L-Group Life & Death',
  '13x13 Opening & Territory Balance',
]);

interface StoredState {
  folders: FolderRecord[];
  games: GameRecord[];
  activeGameId: string;
}

interface TreeSnapshot {
  rootId: string;
  nodes: Record<string, GameNode>;
  currentNodeId: string;
  label: string;
}

function loadInitialState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState;
      if (Array.isArray(parsed.folders) && Array.isArray(parsed.games)) {
        let folders = parsed.folders;
        let games = parsed.games;

        if (!localStorage.getItem(SAMPLES_CLEARED_KEY)) {
          games = games.filter(
            (g) => !(SAMPLE_FOLDER_IDS.has(g.folderId) && SAMPLE_GAME_NAMES.has(g.name))
          );
          const foldersWithGames = new Set(games.map((g) => g.folderId));
          folders = folders.filter(
            (f) => !SAMPLE_FOLDER_IDS.has(f.id) || foldersWithGames.has(f.id)
          );
          localStorage.setItem(SAMPLES_CLEARED_KEY, '1');
        }

        const activeId = games.some((g) => g.id === parsed.activeGameId)
          ? parsed.activeGameId
          : games[0]?.id ?? '';
        return {
          folders,
          games,
          activeGameId: activeId,
        };
      }
    }
    localStorage.setItem(SAMPLES_CLEARED_KEY, '1');
  } catch {
    // Fallback to empty library
  }
  const init = createInitialLibrary();
  return {
    folders: init.folders,
    games: init.games,
    activeGameId: init.games[0]?.id ?? '',
  };
}

function indexToLetters(index: number): string {
  // 0 -> A, 25 -> Z, 26 -> AA
  let n = index;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [folders, setFolders] = useState<FolderRecord[]>(initial.folders);
  const [games, setGames] = useState<GameRecord[]>(initial.games);
  const [scratchGame, setScratchGame] = useState<GameRecord>(() =>
    createBlankGame({ folderId: '', name: 'Game 1', size: 19 })
  );
  const [activeGameId, setActiveGameId] = useState<string>(initial.activeGameId);
  const [currentNodeId, setCurrentNodeId] = useState<string>(
    () =>
      initial.games.find((g) => g.id === initial.activeGameId)?.rootId ??
      initial.games[0]?.rootId ??
      scratchGame.rootId
  );

  const [activeTool, setActiveTool] = useState<ToolMode>('auto-black');
  const [showCoords, setShowCoords] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [inkColor, setInkColor] = useState<string>('#DC2626');
  const [inkWidth, setInkWidth] = useState<number>(7);

  const [isDraggingSgf, setIsDraggingSgf] = useState<boolean>(false);
  const [showLibrary, setShowLibrary] = useState<boolean>(true);
  const [showNote, setShowNote] = useState<boolean>(true);
  const [activeTreeTab, setActiveTreeTab] = useState<'tree' | 'moves'>('tree');
  const [pendingBranchIntent, setPendingBranchIntent] = useState<BranchIntent | null>(null);
  const [historyByGame, setHistoryByGame] = useState<
    Record<string, { undo: TreeSnapshot[]; redo: TreeSnapshot[] }>
  >({});
  const [demoteModal, setDemoteModal] = useState<{
    alternatives: DemoteAlternative[];
  } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    targetNodeId: string;
    branchLabel: string;
    moveCoord: string;
    descendantCount: number;
  } | null>(null);
  const [renameModal, setRenameModal] = useState<{
    startNodeId: string;
    initialName: string;
    moveCoord: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newGameModalFolderId, setNewGameModalFolderId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<boolean>(false);
  const [titleDraft, setTitleDraft] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const libraryRef = useRef<HTMLDivElement | null>(null);
  const toolsRef = useRef<HTMLDivElement | null>(null);
  const treeRef = useRef<HTMLDivElement | null>(null);
  const dragCounterRef = useRef<number>(0);

  // Persist to localStorage
  useEffect(() => {
    try {
      const payload: StoredState = { folders, games, activeGameId };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [folders, games, activeGameId]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const activeGame = useMemo(
    () => games.find((g) => g.id === activeGameId) ?? games[0] ?? scratchGame,
    [games, activeGameId, scratchGame]
  );

  const isUsingScratch = !games.some((g) => g.id === activeGame.id);

  const safeNodeId = useMemo(() => {
    if (activeGame.nodes[currentNodeId]) return currentNodeId;
    return activeGame.rootId;
  }, [activeGame, currentNodeId]);

  const currentNode = activeGame.nodes[safeNodeId];

  const boardState = useMemo(
    () => computeBoardAtNode(activeGame, safeNodeId),
    [activeGame, safeNodeId]
  );

  const nextAutoBlackColor = useMemo(
    () => getNextAutoColor(activeGame, safeNodeId, 'B'),
    [activeGame, safeNodeId]
  );

  const nextAutoWhiteColor = useMemo(
    () => getNextAutoColor(activeGame, safeNodeId, 'W'),
    [activeGame, safeNodeId]
  );

  const nextAutoColor: StoneColor =
    activeTool === 'auto-white' ? nextAutoWhiteColor : nextAutoBlackColor;

  const childVariations = useMemo(() => {
    if (!currentNode || currentNode.children.length <= 1) return [];
    const list: Array<{ nodeId: string; x: number; y: number; color: StoneColor; label: string }> = [];
    currentNode.children.forEach((cid, idx) => {
      const ch = activeGame.nodes[cid];
      if (ch?.move && !ch.move.pass && ch.move.x !== undefined && ch.move.y !== undefined) {
        list.push({
          nodeId: cid,
          x: ch.move.x,
          y: ch.move.y,
          color: ch.move.color,
          label: indexToLetters(idx),
        });
      }
    });
    return list;
  }, [activeGame.nodes, currentNode]);

  const updateActiveGame = useCallback(
    (updater: (prev: GameRecord) => GameRecord) => {
      if (isUsingScratch) {
        setScratchGame((prev) => ({ ...updater(prev), updatedAt: Date.now() }));
        return;
      }
      setGames((prevGames) =>
        prevGames.map((g) =>
          g.id === activeGame.id ? { ...updater(g), updatedAt: Date.now() } : g
        )
      );
    },
    [activeGame.id, isUsingScratch]
  );

  useEffect(() => {
    setEditingTitle(false);
    setTitleDraft(activeGame.name);
  }, [activeGame.id, activeGame.name]);

  const commitGameTitle = useCallback(() => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== activeGame.name) {
      updateActiveGame((g) => ({ ...g, name: trimmed }));
    }
    setEditingTitle(false);
  }, [activeGame.name, titleDraft, updateActiveGame]);

  const selectNode = useCallback((nodeId: string) => {
    setPendingBranchIntent(null);
    setCurrentNodeId(nodeId);
  }, []);

  const commitTreeMutation = useCallback(
    (
      label: string,
      mutator: (prev: GameRecord) => { game: GameRecord; nextNodeId?: string } | null
    ) => {
      const snapshot: TreeSnapshot = {
        rootId: activeGame.rootId,
        nodes: cloneNodes(activeGame.nodes),
        currentNodeId: safeNodeId,
        label,
      };
      const result = mutator(activeGame);
      if (!result) return;

      setHistoryByGame((prev) => {
        const entry = prev[activeGame.id] ?? { undo: [], redo: [] };
        return {
          ...prev,
          [activeGame.id]: {
            undo: [...entry.undo.slice(-39), snapshot],
            redo: [],
          },
        };
      });

      if (isUsingScratch) {
        setScratchGame({ ...result.game, updatedAt: Date.now() });
      } else {
        setGames((prevGames) =>
          prevGames.map((g) =>
            g.id === activeGame.id ? { ...result.game, updatedAt: Date.now() } : g
          )
        );
      }
      if (result.nextNodeId) {
        setCurrentNodeId(result.nextNodeId);
      }
    },
    [activeGame, isUsingScratch, safeNodeId]
  );

  const activeHistory = historyByGame[activeGame.id] ?? { undo: [], redo: [] };

  const handleUndoTree = useCallback(() => {
    const entry = historyByGame[activeGame.id];
    if (!entry || entry.undo.length === 0) return;

    const prevSnap = entry.undo[entry.undo.length - 1];
    const currentSnap: TreeSnapshot = {
      rootId: activeGame.rootId,
      nodes: cloneNodes(activeGame.nodes),
      currentNodeId: safeNodeId,
      label: prevSnap.label,
    };

    setHistoryByGame((prev) => {
      const cur = prev[activeGame.id] ?? { undo: [], redo: [] };
      return {
        ...prev,
        [activeGame.id]: {
          undo: cur.undo.slice(0, -1),
          redo: [...cur.redo, currentSnap],
        },
      };
    });

    if (isUsingScratch) {
      setScratchGame((prev) => ({
        ...prev,
        rootId: prevSnap.rootId,
        nodes: cloneNodes(prevSnap.nodes),
        updatedAt: Date.now(),
      }));
    } else {
      setGames((prevGames) =>
        prevGames.map((g) =>
          g.id === activeGame.id
            ? {
                ...g,
                rootId: prevSnap.rootId,
                nodes: cloneNodes(prevSnap.nodes),
                updatedAt: Date.now(),
              }
            : g
        )
      );
    }
    setPendingBranchIntent(null);
    setCurrentNodeId(prevSnap.currentNodeId);
    showNotice(`Undid ${prevSnap.label}`);
  }, [activeGame.id, activeGame.nodes, activeGame.rootId, historyByGame, isUsingScratch, safeNodeId, showNotice]);

  const handleRedoTree = useCallback(() => {
    const entry = historyByGame[activeGame.id];
    if (!entry || entry.redo.length === 0) return;

    const nextSnap = entry.redo[entry.redo.length - 1];
    const currentSnap: TreeSnapshot = {
      rootId: activeGame.rootId,
      nodes: cloneNodes(activeGame.nodes),
      currentNodeId: safeNodeId,
      label: nextSnap.label,
    };

    setHistoryByGame((prev) => {
      const cur = prev[activeGame.id] ?? { undo: [], redo: [] };
      return {
        ...prev,
        [activeGame.id]: {
          undo: [...cur.undo, currentSnap],
          redo: cur.redo.slice(0, -1),
        },
      };
    });

    if (isUsingScratch) {
      setScratchGame((prev) => ({
        ...prev,
        rootId: nextSnap.rootId,
        nodes: cloneNodes(nextSnap.nodes),
        updatedAt: Date.now(),
      }));
    } else {
      setGames((prevGames) =>
        prevGames.map((g) =>
          g.id === activeGame.id
            ? {
                ...g,
                rootId: nextSnap.rootId,
                nodes: cloneNodes(nextSnap.nodes),
                updatedAt: Date.now(),
              }
            : g
        )
      );
    }
    setPendingBranchIntent(null);
    setCurrentNodeId(nextSnap.currentNodeId);
    showNotice(`Redid ${nextSnap.label}`);
  }, [activeGame.id, activeGame.nodes, activeGame.rootId, historyByGame, isUsingScratch, safeNodeId, showNotice]);

  // Switch active game
  const handleSelectGame = useCallback(
    (gameId: string) => {
      const target = games.find((g) => g.id === gameId);
      if (!target) return;
      setPendingBranchIntent(null);
      setActiveGameId(gameId);
      setCurrentNodeId(target.rootId);
    },
    [games]
  );

  // Board Size Switcher (9x9 / 13x13 / 19x19)
  const handleChangeBoardSize = useCallback(
    (newSize: BoardSize) => {
      if (activeGame.size === newSize) return;
      updateActiveGame((g) => {
        const nextNodes: Record<string, GameNode> = {};
        for (const [id, node] of Object.entries(g.nodes)) {
          const cloned: GameNode = { ...node, children: [...node.children] };
          if (cloned.move && !cloned.move.pass && cloned.move.x !== undefined && cloned.move.y !== undefined) {
            if (cloned.move.x >= newSize || cloned.move.y >= newSize) {
              cloned.move = { color: cloned.move.color, pass: true };
            }
          }
          if (cloned.setup) {
            const keepPt = (k: string) => {
              const pt = parsePointKey(k);
              return pt.x < newSize && pt.y < newSize;
            };
            cloned.setup = {
              addBlack: cloned.setup.addBlack.filter(keepPt),
              addWhite: cloned.setup.addWhite.filter(keepPt),
              remove: cloned.setup.remove.filter(keepPt),
            };
          }
          if (cloned.markers) {
            const filtered: Record<string, MarkerData> = {};
            for (const [k, m] of Object.entries(cloned.markers)) {
              const pt = parsePointKey(k);
              if (pt.x < newSize && pt.y < newSize) filtered[k] = m;
            }
            cloned.markers = filtered;
          }
          nextNodes[id] = cloned;
        }
        return { ...g, size: newSize, nodes: nextNodes };
      });
      showNotice(`Board grid set to ${newSize}×${newSize}`);
    },
    [activeGame.size, updateActiveGame, showNotice]
  );

  // Play a move (Auto Black / Auto White / Right-click color / Main Line or Sub-line intent)
  const playMoveAt = useCallback(
    (x: number, y: number, color: StoneColor) => {
      const intent =
        pendingBranchIntent && pendingBranchIntent.parentId === safeNodeId
          ? pendingBranchIntent
          : null;

      // Check if an existing child variation already matches this move
      const existingChildId = currentNode.children.find((cid) => {
        const ch = activeGame.nodes[cid];
        return ch?.move && !ch.move.pass && ch.move.x === x && ch.move.y === y && ch.move.color === color;
      });

      if (existingChildId) {
        if (soundEnabled) playStoneSound(false);
        if (intent?.mode === 'main-line' && currentNode.children[0] !== existingChildId) {
          commitTreeMutation('Continue Main Line', (g) => {
            const res = promoteBranchToMainLine(g, existingChildId);
            return res.error ? null : { game: res.game, nextNodeId: existingChildId };
          });
        } else {
          setCurrentNodeId(existingChildId);
        }
        setPendingBranchIntent(null);
        return;
      }

      const res = applyGoMove(boardState.board, activeGame.size, x, y, color);
      if (!res.valid) {
        showNotice(res.reason ?? 'Illegal move');
        return;
      }

      const newNodeId = createId('n');
      const isBranching = currentNode.children.length >= 1;
      const shouldCreateMainLine = intent?.mode === 'main-line';

      commitTreeMutation(
        shouldCreateMainLine ? 'Continue Main Line' : isBranching ? 'Create Sub-line' : 'Play move',
        (g) => {
          const parent = g.nodes[safeNodeId];
          if (!parent) return null;

          const nextNodes = cloneNodes(g.nodes);
          const nextParent = nextNodes[safeNodeId];
          const newNode: GameNode = {
            id: newNodeId,
            parentId: safeNodeId,
            children: [],
            move: { color, x, y },
          };

          if (shouldCreateMainLine && nextParent.children.length > 0) {
            const oldMainId = nextParent.children[0];
            nextParent.children = [newNodeId, ...nextParent.children];
            if (oldMainId && nextNodes[oldMainId] && !nextNodes[oldMainId].branchName) {
              nextNodes[oldMainId].branchName = getNextVariationLabel(
                { ...g, nodes: nextNodes },
                safeNodeId,
                oldMainId
              );
            }
          } else {
            if (nextParent.children.length >= 1) {
              newNode.branchName = getNextVariationLabel(g, safeNodeId);
            }
            nextParent.children = [...nextParent.children, newNodeId];
          }

          nextNodes[newNodeId] = newNode;
          return {
            game: { ...g, nodes: nextNodes },
            nextNodeId: newNodeId,
          };
        }
      );

      if (soundEnabled) playStoneSound(res.captured > 0);
      setPendingBranchIntent(null);
    },
    [
      activeGame.nodes,
      activeGame.size,
      boardState.board,
      commitTreeMutation,
      currentNode.children,
      pendingBranchIntent,
      safeNodeId,
      showNotice,
      soundEnabled,
    ]
  );

  // Setup stone edit on current node (Place Black / Place White / Eraser)
  const editSetupStoneAt = useCallback(
    (x: number, y: number, targetColor: StoneColor | null) => {
      const k = pointKey(x, y);
      const currentStone = boardState.board[y * activeGame.size + x];

      updateActiveGame((g) => {
        const node = g.nodes[safeNodeId];
        if (!node) return g;
        const setup = node.setup ?? { addBlack: [], addWhite: [], remove: [] };
        let addBlack = setup.addBlack.filter((p) => p !== k);
        let addWhite = setup.addWhite.filter((p) => p !== k);
        let remove = setup.remove.filter((p) => p !== k);

        if (targetColor === null) {
          // Erase stone if present
          if (currentStone !== null) {
            // If it was added on this node, removing from addBlack/addWhite suffices unless inherited
            const wasAddedHere = setup.addBlack.includes(k) || setup.addWhite.includes(k);
            if (!wasAddedHere || node.parentId !== null) {
              remove.push(k);
            }
          }
        } else if (currentStone === targetColor) {
          // Clicking same color toggles stone off
          const wasAddedHere =
            (targetColor === 'B' && setup.addBlack.includes(k)) ||
            (targetColor === 'W' && setup.addWhite.includes(k));
          if (!wasAddedHere || node.parentId !== null) {
            remove.push(k);
          }
        } else {
          if (targetColor === 'B') addBlack.push(k);
          else addWhite.push(k);
        }

        return {
          ...g,
          nodes: {
            ...g.nodes,
            [safeNodeId]: {
              ...node,
              setup: { addBlack, addWhite, remove },
            },
          },
        };
      });

      if (soundEnabled && targetColor !== null && currentStone !== targetColor) {
        playStoneSound(false);
      }
    },
    [activeGame.size, boardState.board, safeNodeId, soundEnabled, updateActiveGame]
  );

  // Edit marker on current node
  const editMarkerAt = useCallback(
    (
      x: number,
      y: number,
      mode: 'TR' | 'CR' | 'SQ' | 'MA' | 'TB' | 'TW' | 'TN' | 'NUM' | 'ABC' | 'CLEAR'
    ) => {
      const k = pointKey(x, y);
      updateActiveGame((g) => {
        const node = g.nodes[safeNodeId];
        if (!node) return g;
        const markers = { ...(node.markers ?? {}) };
        const existing = markers[k];

        if (mode === 'CLEAR') {
          if (!existing) return g;
          delete markers[k];
        } else if (
          mode === 'TR' ||
          mode === 'CR' ||
          mode === 'SQ' ||
          mode === 'MA' ||
          mode === 'TB' ||
          mode === 'TW' ||
          mode === 'TN'
        ) {
          if (existing?.type === mode) {
            delete markers[k];
          } else {
            markers[k] = { type: mode };
          }
        } else if (mode === 'NUM') {
          if (existing?.type === 'LB' && /^\d+$/.test(existing.label ?? '')) {
            delete markers[k];
          } else {
            const usedNums = new Set<number>();
            for (const m of Object.values(markers)) {
              if (m.type === 'LB' && m.label && /^\d+$/.test(m.label)) {
                usedNums.add(Number(m.label));
              }
            }
            let n = 1;
            while (usedNums.has(n)) n++;
            markers[k] = { type: 'LB', label: String(n) };
          }
        } else if (mode === 'ABC') {
          if (existing?.type === 'LB' && /^[A-Z]+$/.test(existing.label ?? '')) {
            delete markers[k];
          } else {
            const usedLetters = new Set<string>();
            for (const m of Object.values(markers)) {
              if (m.type === 'LB' && m.label && /^[A-Z]+$/.test(m.label)) {
                usedLetters.add(m.label);
              }
            }
            let idx = 0;
            while (usedLetters.has(indexToLetters(idx))) idx++;
            markers[k] = { type: 'LB', label: indexToLetters(idx) };
          }
        }

        return {
          ...g,
          nodes: {
            ...g.nodes,
            [safeNodeId]: {
              ...node,
              markers,
            },
          },
        };
      });
    },
    [safeNodeId, updateActiveGame]
  );

  // Main Board Click Dispatcher (supports Left & Right Click)
  const handleIntersectionClick = useCallback(
    (x: number, y: number, button: 'left' | 'right') => {
      const stoneAtPoint = boardState.board[y * activeGame.size + x];

      if (activeTool === 'auto-black') {
        if (button === 'left') {
          // If clicking an existing child variation move, jump directly to it
          const matchingVar = childVariations.find((v) => v.x === x && v.y === y);
          if (matchingVar && stoneAtPoint === null) {
            if (soundEnabled) playStoneSound(false);
            setCurrentNodeId(matchingVar.nodeId);
            return;
          }
          playMoveAt(x, y, nextAutoBlackColor);
        } else {
          // Right click: place White stone if empty, or remove stone if occupied
          if (stoneAtPoint !== null) {
            editSetupStoneAt(x, y, null);
          } else {
            playMoveAt(x, y, 'W');
          }
        }
        return;
      }

      if (activeTool === 'auto-white') {
        if (button === 'left') {
          const matchingVar = childVariations.find((v) => v.x === x && v.y === y);
          if (matchingVar && stoneAtPoint === null) {
            if (soundEnabled) playStoneSound(false);
            setCurrentNodeId(matchingVar.nodeId);
            return;
          }
          playMoveAt(x, y, nextAutoWhiteColor);
        } else {
          // Right click: place Black stone if empty, or remove stone if occupied
          if (stoneAtPoint !== null) {
            editSetupStoneAt(x, y, null);
          } else {
            playMoveAt(x, y, 'B');
          }
        }
        return;
      }

      if (activeTool === 'place-black') {
        editSetupStoneAt(x, y, button === 'left' ? 'B' : 'W');
        return;
      }

      if (activeTool === 'place-white') {
        editSetupStoneAt(x, y, button === 'left' ? 'W' : 'B');
        return;
      }

      if (activeTool === 'eraser') {
        const k = pointKey(x, y);
        if (currentNode.markers?.[k]) {
          editMarkerAt(x, y, 'CLEAR');
        }
        if (stoneAtPoint !== null) {
          editSetupStoneAt(x, y, null);
        }
        return;
      }

      // Marker tools: right click clears marker, left click toggles marker
      if (button === 'right') {
        editMarkerAt(x, y, 'CLEAR');
        return;
      }

      if (activeTool === 'marker-tr') editMarkerAt(x, y, 'TR');
      else if (activeTool === 'marker-cr') editMarkerAt(x, y, 'CR');
      else if (activeTool === 'marker-sq') editMarkerAt(x, y, 'SQ');
      else if (activeTool === 'marker-ma') editMarkerAt(x, y, 'MA');
      else if (activeTool === 'marker-tb') editMarkerAt(x, y, 'TB');
      else if (activeTool === 'marker-tw') editMarkerAt(x, y, 'TW');
      else if (activeTool === 'marker-tn') editMarkerAt(x, y, 'TN');
      else if (activeTool === 'marker-num') editMarkerAt(x, y, 'NUM');
      else if (activeTool === 'marker-abc') editMarkerAt(x, y, 'ABC');
    },
    [
      activeGame.size,
      activeTool,
      boardState.board,
      childVariations,
      currentNode.markers,
      editMarkerAt,
      editSetupStoneAt,
      nextAutoBlackColor,
      nextAutoWhiteColor,
      playMoveAt,
      soundEnabled,
    ]
  );

  // Drag-to-move existing stone to a new empty intersection
  const handleMoveStone = useCallback(
    (fromX: number, fromY: number, toX: number, toY: number): boolean => {
      if (fromX === toX && fromY === toY) return false;
      const size = activeGame.size;
      const movingColor = boardState.board[fromY * size + fromX];
      if (!movingColor) return false;
      if (boardState.board[toY * size + toX] !== null) return false;

      // Case 1: Current node is a move node placed at (fromX, fromY)
      if (
        currentNode?.move &&
        !currentNode.move.pass &&
        currentNode.move.x === fromX &&
        currentNode.move.y === fromY
      ) {
        const parentBoard = currentNode.parentId
          ? computeBoardAtNode(activeGame, currentNode.parentId).board
          : Array(size * size).fill(null);
        const res = applyGoMove(parentBoard, size, toX, toY, currentNode.move.color);
        if (!res.valid) {
          showNotice(res.reason ?? 'Illegal move');
          return false;
        }
        updateActiveGame((g) => {
          const node = g.nodes[safeNodeId];
          if (!node?.move) return g;
          return {
            ...g,
            nodes: {
              ...g.nodes,
              [safeNodeId]: {
                ...node,
                move: { color: node.move.color, x: toX, y: toY },
              },
            },
          };
        });
        if (soundEnabled) playStoneSound(res.captured > 0);
        return true;
      }

      // Case 2: Setup stone or stone inherited from an earlier node
      const parentBoard = currentNode?.parentId
        ? computeBoardAtNode(activeGame, currentNode.parentId).board
        : null;
      const existedInParent =
        parentBoard !== null && parentBoard[fromY * size + fromX] !== null;
      const targetSameInParent =
        parentBoard !== null && parentBoard[toY * size + toX] === movingColor;

      const fromKey = pointKey(fromX, fromY);
      const toKey = pointKey(toX, toY);

      updateActiveGame((g) => {
        const node = g.nodes[safeNodeId];
        if (!node) return g;
        const setup = node.setup ?? { addBlack: [], addWhite: [], remove: [] };

        let addBlack = setup.addBlack.filter((p) => p !== fromKey && p !== toKey);
        let addWhite = setup.addWhite.filter((p) => p !== fromKey && p !== toKey);
        let remove = setup.remove.filter((p) => p !== fromKey && p !== toKey);

        if (existedInParent) {
          remove.push(fromKey);
        }

        if (!targetSameInParent) {
          if (movingColor === 'B') addBlack.push(toKey);
          else addWhite.push(toKey);
        }

        return {
          ...g,
          nodes: {
            ...g.nodes,
            [safeNodeId]: {
              ...node,
              setup: { addBlack, addWhite, remove },
            },
          },
        };
      });

      if (soundEnabled) playStoneSound(false);
      return true;
    },
    [
      activeGame,
      boardState.board,
      currentNode,
      safeNodeId,
      showNotice,
      soundEnabled,
      updateActiveGame,
    ]
  );

  // Drawing Handlers
  const handleAddDrawingStroke = useCallback(
    (stroke: DrawingStroke) => {
      updateActiveGame((g) => {
        const node = g.nodes[safeNodeId];
        if (!node) return g;
        return {
          ...g,
          nodes: {
            ...g.nodes,
            [safeNodeId]: {
              ...node,
              drawings: [...(node.drawings ?? []), stroke],
            },
          },
        };
      });
    },
    [safeNodeId, updateActiveGame]
  );

  const handleUndoInk = useCallback(() => {
    updateActiveGame((g) => {
      const node = g.nodes[safeNodeId];
      if (!node?.drawings?.length) return g;
      return {
        ...g,
        nodes: {
          ...g.nodes,
          [safeNodeId]: {
            ...node,
            drawings: node.drawings.slice(0, -1),
          },
        },
      };
    });
  }, [safeNodeId, updateActiveGame]);

  const handleClearInk = useCallback(() => {
    updateActiveGame((g) => {
      const node = g.nodes[safeNodeId];
      if (!node?.drawings?.length) return g;
      return {
        ...g,
        nodes: {
          ...g.nodes,
          [safeNodeId]: {
            ...node,
            drawings: [],
          },
        },
      };
    });
  }, [safeNodeId, updateActiveGame]);

  const handleClearMarkers = useCallback(() => {
    updateActiveGame((g) => {
      const node = g.nodes[safeNodeId];
      if (!node?.markers || Object.keys(node.markers).length === 0) return g;
      return {
        ...g,
        nodes: {
          ...g.nodes,
          [safeNodeId]: {
            ...node,
            markers: {},
          },
        },
      };
    });
  }, [safeNodeId, updateActiveGame]);

  const handleResetBoard = useCallback(() => {
    const newRootId = createId('root');
    commitTreeMutation('Reset Board', (g) => ({
      game: {
        ...g,
        rootId: newRootId,
        nodes: {
          [newRootId]: {
            id: newRootId,
            parentId: null,
            children: [],
          },
        },
      },
      nextNodeId: newRootId,
    }));
    setPendingBranchIntent(null);
    showNotice('Board cleared to empty state');
  }, [commitTreeMutation, showNotice]);

  // Navigation Handlers
  const handleStepFirst = useCallback(() => {
    selectNode(activeGame.rootId);
  }, [activeGame.rootId, selectNode]);

  const handleStepPrev = useCallback(() => {
    if (currentNode?.parentId) {
      selectNode(currentNode.parentId);
    }
  }, [currentNode, selectNode]);

  const handleStepNext = useCallback(() => {
    if (currentNode?.children?.length) {
      selectNode(currentNode.children[0]);
    }
  }, [currentNode, selectNode]);

  const handleStepPrev5 = useCallback(() => {
    let curr = safeNodeId;
    for (let i = 0; i < 5; i++) {
      const parentId = activeGame.nodes[curr]?.parentId;
      if (!parentId) break;
      curr = parentId;
    }
    selectNode(curr);
  }, [activeGame.nodes, safeNodeId, selectNode]);

  const handleStepNext5 = useCallback(() => {
    let curr = safeNodeId;
    const guard = new Set<string>([curr]);
    for (let i = 0; i < 5; i++) {
      const next = activeGame.nodes[curr]?.children?.[0];
      if (!next || guard.has(next)) break;
      guard.add(next);
      curr = next;
    }
    selectNode(curr);
  }, [activeGame.nodes, safeNodeId, selectNode]);

  const handleStepLast = useCallback(() => {
    let curr = safeNodeId;
    const guard = new Set<string>([curr]);
    while (activeGame.nodes[curr]?.children.length) {
      const next = activeGame.nodes[curr].children[0];
      if (guard.has(next)) break;
      guard.add(next);
      curr = next;
    }
    selectNode(curr);
  }, [activeGame.nodes, safeNodeId, selectNode]);

  const handlePassMove = useCallback(() => {
    const color =
      activeTool === 'auto-white'
        ? nextAutoWhiteColor
        : activeTool === 'place-white'
        ? 'W'
        : nextAutoBlackColor;
    const newNodeId = createId('n');
    const intent =
      pendingBranchIntent && pendingBranchIntent.parentId === safeNodeId
        ? pendingBranchIntent
        : null;

    commitTreeMutation('Pass move', (g) => {
      const parent = g.nodes[safeNodeId];
      if (!parent) return null;
      const nextNodes = cloneNodes(g.nodes);
      const nextParent = nextNodes[safeNodeId];
      const newNode: GameNode = {
        id: newNodeId,
        parentId: safeNodeId,
        children: [],
        move: { color, pass: true },
      };

      if (intent?.mode === 'main-line' && nextParent.children.length > 0) {
        const oldMainId = nextParent.children[0];
        nextParent.children = [newNodeId, ...nextParent.children];
        if (oldMainId && nextNodes[oldMainId] && !nextNodes[oldMainId].branchName) {
          nextNodes[oldMainId].branchName = getNextVariationLabel(
            { ...g, nodes: nextNodes },
            safeNodeId,
            oldMainId
          );
        }
      } else {
        if (nextParent.children.length >= 1) {
          newNode.branchName = getNextVariationLabel(g, safeNodeId);
        }
        nextParent.children = [...nextParent.children, newNodeId];
      }

      nextNodes[newNodeId] = newNode;
      return {
        game: { ...g, nodes: nextNodes },
        nextNodeId: newNodeId,
      };
    });
    setPendingBranchIntent(null);
  }, [
    activeTool,
    commitTreeMutation,
    nextAutoBlackColor,
    nextAutoWhiteColor,
    pendingBranchIntent,
    safeNodeId,
  ]);

  const handleContinueMainLine = useCallback(
    (nodeId: string) => {
      const node = activeGame.nodes[nodeId];
      if (!node) return;

      if (!isNodeOnMainLine(activeGame, nodeId)) {
        commitTreeMutation('Continue Main Line', (g) => {
          const res = promoteBranchToMainLine(g, nodeId);
          return res.error ? null : { game: res.game, nextNodeId: nodeId };
        });
      } else {
        setCurrentNodeId(nodeId);
      }

      if (
        activeTool !== 'auto-black' &&
        activeTool !== 'auto-white' &&
        activeTool !== 'place-black' &&
        activeTool !== 'place-white'
      ) {
        setActiveTool('auto-black');
      }

      if (node.children.length > 0) {
        setPendingBranchIntent({ parentId: nodeId, mode: 'main-line' });
        showNotice('Main Line continuation set — place a stone on the board');
      } else {
        setPendingBranchIntent(null);
        showNotice('Ready to continue Main Line');
      }
    },
    [activeGame, activeTool, commitTreeMutation, showNotice]
  );

  const handleCreateSubLine = useCallback(
    (nodeId: string) => {
      const node = activeGame.nodes[nodeId];
      if (!node) return;
      setCurrentNodeId(nodeId);
      if (
        activeTool !== 'auto-black' &&
        activeTool !== 'auto-white' &&
        activeTool !== 'place-black' &&
        activeTool !== 'place-white'
      ) {
        setActiveTool('auto-black');
      }
      setPendingBranchIntent({ parentId: nodeId, mode: 'sub-line' });
      showNotice(
        node.children.length > 0
          ? 'Sub-line mode active — click a board point to create a new variation'
          : 'Position selected — place stones on the board'
      );
    },
    [activeGame.nodes, activeTool, showNotice]
  );

  const handlePromoteVariation = useCallback(
    (nodeId: string) => {
      if (isNodeOnMainLine(activeGame, nodeId)) {
        showNotice('Already on Main Line');
        return;
      }
      commitTreeMutation('Promote to Main Line', (g) => {
        const res = promoteBranchToMainLine(g, nodeId);
        if (res.error) {
          showNotice(res.error);
          return null;
        }
        return { game: res.game, nextNodeId: nodeId };
      });
      showNotice('Promoted Sub-line to Main Line (previous Main Line preserved)');
    },
    [activeGame, commitTreeMutation, showNotice]
  );

  const handleRequestDemoteMainLine = useCallback(
    (nodeId: string) => {
      const alternatives = getDemoteAlternatives(activeGame, nodeId);
      setDemoteModal({ alternatives });
    },
    [activeGame]
  );

  const handleConfirmDemote = useCallback(
    (replacementBranchStartId: string) => {
      commitTreeMutation('Demote Main Line', (g) => {
        const res = demoteMainLineWithReplacement(g, replacementBranchStartId);
        if (res.error) {
          showNotice(res.error);
          return null;
        }
        return { game: res.game, nextNodeId: replacementBranchStartId };
      });
      setDemoteModal(null);
      showNotice('Demoted Main Line to Sub-line');
    },
    [commitTreeMutation, showNotice]
  );

  const handleRequestRenameBranch = useCallback(
    (startNodeId: string) => {
      const node = activeGame.nodes[startNodeId];
      if (!node) return;
      const parent = node.parentId ? activeGame.nodes[node.parentId] : null;
      const sibIdx = parent ? Math.max(0, parent.children.indexOf(startNodeId)) : 0;
      const currentName = getDisplayBranchName(
        activeGame,
        startNodeId,
        isNodeOnMainLine(activeGame, startNodeId),
        sibIdx
      );
      const moveCoord =
        startNodeId === activeGame.rootId
          ? 'Root'
          : node.move && !node.move.pass && node.move.x !== undefined && node.move.y !== undefined
          ? toGobanCoord(node.move.x, node.move.y, activeGame.size)
          : node.move?.pass
          ? 'Pass'
          : 'Edit';
      setRenameModal({
        startNodeId,
        initialName: currentName,
        moveCoord,
      });
    },
    [activeGame]
  );

  const handleConfirmRename = useCallback(
    (newName: string) => {
      if (!renameModal) return;
      const targetId = renameModal.startNodeId;
      commitTreeMutation('Rename Branch', (g) => ({
        game: renameBranchNode(g, targetId, newName),
      }));
      setRenameModal(null);
      showNotice(newName.trim() ? `Renamed branch to "${newName.trim()}"` : 'Reset branch name');
    },
    [commitTreeMutation, renameModal, showNotice]
  );

  const handleRequestDeleteBranch = useCallback(
    (targetNodeId: string) => {
      if (targetNodeId === activeGame.rootId) {
        showNotice('Cannot delete the Root position');
        return;
      }
      const node = activeGame.nodes[targetNodeId];
      if (!node) return;
      const parent = node.parentId ? activeGame.nodes[node.parentId] : null;
      const sibIdx = parent ? Math.max(0, parent.children.indexOf(targetNodeId)) : 0;
      const branchLabel = getDisplayBranchName(
        activeGame,
        targetNodeId,
        isNodeOnMainLine(activeGame, targetNodeId),
        sibIdx
      );
      const moveCoord =
        node.move && !node.move.pass && node.move.x !== undefined && node.move.y !== undefined
          ? toGobanCoord(node.move.x, node.move.y, activeGame.size)
          : node.move?.pass
          ? 'Pass'
          : 'Setup';
      const descendantCount = countSubtreeNodes(activeGame, targetNodeId);

      setDeleteModal({
        targetNodeId,
        branchLabel,
        moveCoord,
        descendantCount,
      });
    },
    [activeGame, showNotice]
  );

  const handleConfirmDeleteBranch = useCallback(() => {
    if (!deleteModal) return;
    const { targetNodeId, branchLabel } = deleteModal;
    commitTreeMutation('Delete Branch', (g) => {
      const res = deleteBranchNode(g, targetNodeId);
      if (res.error) {
        showNotice(res.error);
        return null;
      }
      return { game: res.game, nextNodeId: res.nextSelectedId };
    });
    setDeleteModal(null);
    showNotice(`Deleted ${branchLabel}`);
  }, [commitTreeMutation, deleteModal, showNotice]);

  const handleDeleteCurrentMove = useCallback(() => {
    if (safeNodeId === activeGame.rootId) {
      showNotice('Cannot delete the Root position');
      return;
    }
    const node = activeGame.nodes[safeNodeId];
    if (!node) return;
    if (node.children.length === 0) {
      commitTreeMutation('Delete Move', (g) => {
        const res = deleteBranchNode(g, safeNodeId);
        if (res.error) {
          showNotice(res.error);
          return null;
        }
        return { game: res.game, nextNodeId: res.nextSelectedId };
      });
      showNotice('Deleted move');
    } else {
      handleRequestDeleteBranch(safeNodeId);
    }
  }, [activeGame.nodes, activeGame.rootId, commitTreeMutation, handleRequestDeleteBranch, safeNodeId, showNotice]);

  // Keyboard Navigation & Tree Undo/Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedoTree();
        } else {
          handleUndoTree();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedoTree();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepNext();
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleStepFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        handleStepLast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleRedoTree,
    handleStepFirst,
    handleStepLast,
    handleStepNext,
    handleStepPrev,
    handleUndoTree,
  ]);

  // Folder & Library Operations
  const handleToggleFolder = (folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, isExpanded: f.isExpanded === false } : f))
    );
  };

  const handleCreateFolder = (name: string) => {
    const id = createId('folder');
    setFolders((prev) => [...prev, { id, name, createdAt: Date.now(), isExpanded: true }]);
  };

  const handleRenameFolder = (folderId: string, name: string) => {
    setFolders((prev) => prev.map((f) => (f.id === folderId ? { ...f, name } : f)));
  };

  const handleDeleteFolder = (folderId: string) => {
    const otherFolder = folders.find((f) => f.id !== folderId);
    if (!otherFolder) {
      const remainingGames = games.filter((g) => g.folderId !== folderId);
      setFolders([]);
      setGames(remainingGames);
      if (!remainingGames.some((g) => g.id === activeGameId)) {
        setActiveGameId(remainingGames[0]?.id ?? '');
        setCurrentNodeId(remainingGames[0]?.rootId ?? scratchGame.rootId);
      }
      return;
    }
    setGames((prev) =>
      prev.map((g) => (g.folderId === folderId ? { ...g, folderId: otherFolder.id } : g))
    );
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
  };

  const handleCreateNewGame = (data: {
    name: string;
    size: BoardSize;
    folderId: string;
    blackPlayer: string;
    whitePlayer: string;
    blackRank?: string;
    whiteRank?: string;
    komi: number;
  }) => {
    let targetFolderId = data.folderId;
    const hasTargetFolder = folders.some((f) => f.id === targetFolderId);
    if (!hasTargetFolder) {
      if (folders.length > 0) {
        targetFolderId = folders[0].id;
      } else {
        targetFolderId = createId('folder');
        const autoFolder: FolderRecord = {
          id: targetFolderId,
          name: getNextNumberedName('Folder', []),
          createdAt: Date.now(),
          isExpanded: true,
        };
        setFolders([autoFolder]);
      }
    } else {
      setFolders((prev) =>
        prev.map((f) => (f.id === targetFolderId ? { ...f, isExpanded: true } : f))
      );
    }

    const game = createBlankGame({ ...data, folderId: targetFolderId });
    setGames((prev) => [game, ...prev]);
    setActiveGameId(game.id);
    setCurrentNodeId(game.rootId);
    showNotice(`Created ${data.size}×${data.size} board "${game.name}"`);
  };

  const handleRenameGame = (gameId: string, name: string) => {
    setGames((prev) => prev.map((g) => (g.id === gameId ? { ...g, name } : g)));
  };

  const handleDeleteGame = (gameId: string) => {
    const remaining = games.filter((g) => g.id !== gameId);
    setGames(remaining);
    if (activeGameId === gameId) {
      setActiveGameId(remaining[0]?.id ?? '');
      setCurrentNodeId(remaining[0]?.rootId ?? scratchGame.rootId);
    }
  };

  const handleMoveGameToFolder = (gameId: string, folderId: string) => {
    setGames((prev) => prev.map((g) => (g.id === gameId ? { ...g, folderId } : g)));
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, isExpanded: true } : f))
    );
  };

  // SGF & .gstudio Folder Archive Import & Export
  const importFileText = useCallback(
    (text: string, filename: string) => {
      try {
        const trimmed = text.trim();
        const isArchive =
          filename.toLowerCase().endsWith(STUDIO_ARCHIVE_EXTENSION) ||
          (trimmed.startsWith('{') && trimmed.includes('"goban-studio-folder"'));

        if (isArchive) {
          const cleanFolderName =
            filename.replace(/\.gstudio$/i, '').trim() || 'Imported Folder';
          const imported = parseFolderArchive(text, cleanFolderName);
          setFolders((prev) => [...prev, imported.folder]);
          if (imported.games.length > 0) {
            setGames((prev) => [...imported.games, ...prev]);
            setActiveGameId(imported.games[0].id);
            setCurrentNodeId(imported.games[0].rootId);
          }
          showNotice(
            `Opened folder "${imported.folder.name}" (${imported.games.length} boards)`
          );
          return;
        }

        const cleanName = filename.replace(/\.sgf$/i, '').trim() || 'Imported SGF';
        let targetFolderId = activeGame.folderId || folders[0]?.id || '';
        if (!targetFolderId || !folders.some((f) => f.id === targetFolderId)) {
          targetFolderId = createId('folder');
          const autoFolder: FolderRecord = {
            id: targetFolderId,
            name: getNextNumberedName('Folder', folders.map((f) => f.name)),
            createdAt: Date.now(),
            isExpanded: true,
          };
          setFolders((prev) => [...prev, autoFolder]);
        } else {
          setFolders((prev) =>
            prev.map((f) => (f.id === targetFolderId ? { ...f, isExpanded: true } : f))
          );
        }
        const imported = parseSgf(text, targetFolderId, cleanName);
        setGames((prev) => [imported, ...prev]);
        setActiveGameId(imported.id);
        setCurrentNodeId(imported.rootId);
        showNotice(`Opened "${imported.name}" (${imported.size}×${imported.size})`);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Failed to open file.');
      }
    },
    [activeGame.folderId, folders, showNotice]
  );

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importFileText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSgf = () => {
    const sgf = serializeSgf(activeGame);
    const blob = new Blob([sgf], { type: 'application/x-go-sgf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeFilename = activeGame.name.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'goban_game';
    a.href = url;
    a.download = `${safeFilename}.sgf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice(`Saved ${safeFilename}.sgf`);
  };

  const handleExportFolder = (folderId: string) => {
    const targetFolder = folders.find((f) => f.id === folderId) ?? folders[0];
    if (!targetFolder) {
      showNotice('Create or open a folder first');
      return;
    }
    const folderGames = games.filter((g) => g.folderId === targetFolder.id);
    const content = serializeFolderArchive(targetFolder, folderGames);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeFilename =
      targetFolder.name.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'goban_folder';
    a.href = url;
    a.download = `${safeFilename}${STUDIO_ARCHIVE_EXTENSION}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice(
      `Saved ${safeFilename}${STUDIO_ARCHIVE_EXTENSION} (${folderGames.length} boards)`
    );
  };

  // Global Drag & Drop for .sgf and .gstudio files
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingSgf(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingSgf(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingSgf(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importFileText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const scrollIntoView = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  };

  const currentDrawings = currentNode?.drawings ?? [];
  const hasMarkersOnNode = Boolean(
    currentNode?.markers && Object.keys(currentNode.markers).length > 0
  );

  // Subtle status prompt explaining Left / Right click behavior
  const clickHint =
    activeTool === 'auto-black'
      ? `Next: ${nextAutoBlackColor === 'B' ? 'Black' : 'White'} · Click: Play · Drag stone: Move · Right-click: White / Remove`
      : activeTool === 'auto-white'
      ? `Next: ${nextAutoWhiteColor === 'W' ? 'White' : 'Black'} · Click: Play · Drag stone: Move · Right-click: Black / Remove`
      : activeTool === 'place-black'
      ? 'Left-click: Black stone · Right-click: White stone · Drag stone: Move'
      : activeTool === 'place-white'
      ? 'Left-click: White stone · Right-click: Black stone · Drag stone: Move'
      : activeTool === 'pen'
      ? 'Drag across the Goban to draw teaching lines'
      : activeTool === 'pointer'
      ? 'Move cursor to guide students; click to pulse highlight'
      : activeTool === 'eraser'
      ? 'Click any stone or marker to remove it'
      : 'Left-click: Place marker · Right-click: Remove marker';

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="min-h-screen lg:h-screen flex flex-col bg-[#F4F3EF] text-[#1C1B18] relative overflow-x-hidden lg:overflow-hidden"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".sgf,.gstudio,.txt"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Top Navigation Bar (Strict 3-zone Contract) */}
      <Header
        onOpenLibrary={() => setShowLibrary((v) => !v)}
        onFocusTools={() => scrollIntoView(toolsRef)}
        onFocusTree={() => {
          setShowLibrary(true);
          setActiveTreeTab('tree');
          setTimeout(() => scrollIntoView(treeRef), 0);
        }}
        onTriggerImportSgf={() => fileInputRef.current?.click()}
        onExportSgf={handleExportSgf}
        onExportFolder={() => handleExportFolder(activeGame.folderId)}
        canExportFolder={folders.length > 0}
        showCoords={showCoords}
        onToggleCoords={() => setShowCoords((v) => !v)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
      />

      {/* Main 3-Zone Studio Workspace */}
      <main className="flex-1 min-h-0 p-2 md:p-2.5 flex flex-col lg:flex-row gap-2 w-full mx-auto">
        {/* Left: Folders & Games + Variation Tree & Stone Sequence (Collapsible) */}
        {showLibrary && (
          <LeftSidebar
            panelRef={libraryRef}
            treeSectionRef={treeRef}
            folders={folders}
            games={games}
            activeGame={activeGame}
            currentNodeId={safeNodeId}
            boardState={boardState}
            activeTreeTab={activeTreeTab}
            onChangeTreeTab={setActiveTreeTab}
            pendingBranchIntent={pendingBranchIntent}
            onCancelBranchIntent={() => setPendingBranchIntent(null)}
            canUndoTree={activeHistory.undo.length > 0}
            canRedoTree={activeHistory.redo.length > 0}
            onUndoTree={handleUndoTree}
            onRedoTree={handleRedoTree}
            onSelectGame={handleSelectGame}
            onToggleFolder={handleToggleFolder}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onOpenNewGameModal={(fid) => setNewGameModalFolderId(fid)}
            onRenameGame={handleRenameGame}
            onDeleteGame={handleDeleteGame}
            onMoveGameToFolder={handleMoveGameToFolder}
            onExportFolder={handleExportFolder}
            onTriggerImportSgf={() => fileInputRef.current?.click()}
            onSelectNode={selectNode}
            onStepFirst={handleStepFirst}
            onStepPrev={handleStepPrev}
            onStepNext={handleStepNext}
            onStepLast={handleStepLast}
            onPassMove={handlePassMove}
            onContinueMainLine={handleContinueMainLine}
            onCreateSubLine={handleCreateSubLine}
            onPromoteVariation={handlePromoteVariation}
            onRequestDemoteMainLine={handleRequestDemoteMainLine}
            onRequestRenameBranch={handleRequestRenameBranch}
            onRequestDeleteBranch={handleRequestDeleteBranch}
            onHide={() => setShowLibrary(false)}
          />
        )}

        {/* Vertical Left Panel Show/Hide Edge Handle (Desktop) */}
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className="hidden lg:flex items-center justify-center w-4 shrink-0 rounded-lg bg-white border border-[#E4E2DC] text-[#767268] hover:text-[#1C1B18] hover:bg-[#F5F4F0] transition-colors cursor-pointer"
          title={showLibrary ? 'Hide Folders & Sequence panel' : 'Show Folders & Sequence panel'}
          aria-label={showLibrary ? 'Hide Folders & Sequence panel' : 'Show Folders & Sequence panel'}
        >
          {showLibrary ? (
            <ChevronLeft className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Center: Compact Workspace Toolbar + Large Goban Stage */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
          {/* Workspace Utility Bar */}
          <div className="bg-white border border-[#E4E2DC] rounded-xl px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLibrary((v) => !v)}
                className={`px-2 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showLibrary
                    ? 'bg-[#1C1B18] text-white border-[#1C1B18]'
                    : 'bg-white text-[#4A473F] border-[#E4E2DC] hover:bg-[#F4F3EF]'
                }`}
                title={showLibrary ? 'Hide Folders & Sequence' : 'Show Folders & Sequence'}
              >
                {showLibrary ? (
                  <PanelLeftClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                )}
                <span>Folders &amp; Tree</span>
              </button>

              <div className="flex items-center p-0.5 bg-[#F4F3EF] rounded-lg border border-[#E4E2DC]">
                {([9, 13, 19] as BoardSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleChangeBoardSize(sz)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      activeGame.size === sz
                        ? 'bg-white text-[#1C1B18] shadow-xs'
                        : 'text-[#6B675E] hover:text-[#1C1B18]'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Active Game Name + Quick Board Actions */}
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              {editingTitle ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitGameTitle();
                      if (e.key === 'Escape') setEditingTitle(false);
                    }}
                    onBlur={commitGameTitle}
                    autoFocus
                    aria-label="Edit board name"
                    className="w-36 sm:w-44 px-2 py-0.5 text-xs font-semibold bg-[#F9F8F5] border border-[#1E40AF] rounded-md focus:outline-none"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={commitGameTitle}
                    className="p-1 rounded-md bg-[#1E40AF] text-white cursor-pointer"
                    aria-label="Save board name"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    title={activeGame.name}
                    className="pl-1.5 py-0.5 text-xs font-semibold text-[#1C1B18] truncate max-w-[160px] sm:max-w-[220px]"
                  >
                    {activeGame.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(activeGame.name);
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

              <span className="w-px h-4 bg-[#E4E2DC] hidden sm:inline-block" aria-hidden="true" />

              <button
                type="button"
                onClick={handleClearMarkers}
                disabled={!hasMarkersOnNode}
                className="px-2 py-1 rounded-lg text-xs font-medium border border-[#E4E2DC] bg-white text-[#4A473F] hover:bg-[#F4F3EF] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title="Clear markers on current move"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear Marks</span>
              </button>

              <button
                type="button"
                onClick={handleClearInk}
                disabled={currentDrawings.length === 0}
                className="px-2 py-1 rounded-lg text-xs font-medium border border-[#E4E2DC] bg-white text-[#4A473F] hover:bg-[#F4F3EF] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title="Clear drawing ink on current move"
              >
                <PenOff className="w-3.5 h-3.5" />
                <span>Clear Ink</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNote((v) => !v)}
                className={`px-2 py-1 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  showNote
                    ? 'bg-[#1C1B18] text-white border-[#1C1B18]'
                    : 'bg-white text-[#4A473F] border-[#E4E2DC] hover:bg-[#F4F3EF]'
                }`}
                title={showNote ? 'Hide Note panel' : 'Show Note panel'}
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span>Note</span>
              </button>

              <button
                type="button"
                onClick={handleResetBoard}
                className="px-2 py-1 rounded-lg text-xs font-medium border border-[#E4E2DC] bg-white text-[#4A473F] hover:text-[#DC2626] hover:border-[#DC2626]/40 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title="Reset board to empty root"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Maximized Goban Stage */}
          <div className="flex-1 min-w-0 min-h-[400px] bg-white border border-[#E4E2DC] rounded-xl p-1.5 md:p-2 flex flex-col items-center justify-between gap-1 relative">
            <div className="flex-1 min-h-0 w-full flex items-center justify-center">
              <GobanBoard
                size={activeGame.size}
                board={boardState.board}
                lastMove={boardState.lastMove}
                markers={currentNode?.markers}
                childVariations={childVariations}
                activeTool={activeTool}
                nextAutoColor={nextAutoColor}
                showCoords={showCoords}
                drawings={currentDrawings}
                inkColor={inkColor}
                inkWidth={inkWidth}
                onIntersectionClick={handleIntersectionClick}
                onMoveStone={handleMoveStone}
                onAddDrawingStroke={handleAddDrawingStroke}
              />
            </div>

            {/* Quiet Interaction Hint & Toast Feedback */}
            <div className="w-full px-1 flex items-center justify-between gap-3 text-[11px] text-[#767268] shrink-0">
              <span className="truncate">{clickHint}</span>
              {notice ? (
                <span className="font-medium text-[#1E40AF] shrink-0">{notice}</span>
              ) : (
                <span className="font-mono tabular-nums shrink-0 hidden sm:inline">
                  {activeGame.size}×{activeGame.size} · Arrows to step
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Note Panel (Right of the Goban Board) */}
        {showNote && (
          <NotePanel
            game={activeGame}
            currentNodeId={safeNodeId}
            boardState={boardState}
            onUpdateNodeComment={(nodeId, comment) =>
              updateActiveGame((g) => {
                const target = g.nodes[nodeId];
                if (!target) return g;
                return {
                  ...g,
                  nodes: {
                    ...g.nodes,
                    [nodeId]: { ...target, comment },
                  },
                };
              })
            }
            onHide={() => setShowNote(false)}
          />
        )}

        {/* Right: Board & Player Details, Play & Stones, Board Markers & Drawing */}
        <RightPanel
          panelRef={toolsRef}
          game={activeGame}
          currentNodeId={safeNodeId}
          boardState={boardState}
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          nextAutoBlackColor={nextAutoBlackColor}
          nextAutoWhiteColor={nextAutoWhiteColor}
          inkColor={inkColor}
          onChangeInkColor={setInkColor}
          inkWidth={inkWidth}
          onChangeInkWidth={setInkWidth}
          hasInkOnNode={currentDrawings.length > 0}
          onUndoInk={handleUndoInk}
          onClearInk={handleClearInk}
          canStepBack={safeNodeId !== activeGame.rootId}
          canStepForward={(currentNode?.children?.length ?? 0) > 0}
          canUndoTree={activeHistory.undo.length > 0}
          canRedoTree={activeHistory.redo.length > 0}
          onStepFirst={handleStepFirst}
          onStepPrev={handleStepPrev}
          onStepNext={handleStepNext}
          onStepPrev5={handleStepPrev5}
          onStepNext5={handleStepNext5}
          onStepLast={handleStepLast}
          onUndoTree={handleUndoTree}
          onRedoTree={handleRedoTree}
          onDeleteMove={handleDeleteCurrentMove}
          onUpdateGameMeta={(patch) =>
            updateActiveGame((g) => ({ ...g, ...patch }))
          }
        />
      </main>

      {/* Drag & Drop SGF / .gstudio Overlay */}
      {isDraggingSgf && (
        <div className="fixed inset-0 z-50 bg-[#1C1B18]/45 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white border-2 border-dashed border-[#1E40AF] rounded-2xl px-10 py-8 flex flex-col items-center gap-3 shadow-xl">
            <Upload className="w-10 h-10 text-[#1E40AF]" />
            <div className="text-base font-semibold text-[#1C1B18]">
              Drop .SGF or .GSTUDIO File to Open
            </div>
            <div className="text-xs text-[#6B675E]">
              Supports single .sgf boards and whole .gstudio folder archives with all variations
            </div>
          </div>
        </div>
      )}

      {/* Create New Board Modal */}
      <NewGameModal
        isOpen={newGameModalFolderId !== null}
        folders={folders}
        existingGameNames={games.map((g) => g.name)}
        defaultFolderId={newGameModalFolderId ?? folders[0]?.id ?? ''}
        onClose={() => setNewGameModalFolderId(null)}
        onCreate={handleCreateNewGame}
      />

      {/* Demote Main Line Modal */}
      <DemoteBranchModal
        isOpen={demoteModal !== null}
        alternatives={demoteModal?.alternatives ?? []}
        onClose={() => setDemoteModal(null)}
        onConfirm={handleConfirmDemote}
      />

      {/* Delete Branch Confirmation Modal */}
      <DeleteBranchModal
        isOpen={deleteModal !== null}
        branchLabel={deleteModal?.branchLabel ?? 'Branch'}
        moveCoord={deleteModal?.moveCoord ?? ''}
        descendantCount={deleteModal?.descendantCount ?? 0}
        onClose={() => setDeleteModal(null)}
        onConfirm={handleConfirmDeleteBranch}
      />

      {/* Rename Branch Modal */}
      <RenameBranchModal
        isOpen={renameModal !== null}
        initialName={renameModal?.initialName ?? ''}
        moveCoord={renameModal?.moveCoord ?? ''}
        onClose={() => setRenameModal(null)}
        onConfirm={handleConfirmRename}
      />
    </div>
  );
}
