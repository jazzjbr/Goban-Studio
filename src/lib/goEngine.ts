import { BoardSize, ComputedBoardState, GameRecord, PointKey, StoneColor } from '../types/goban';

// Standard Go coordinates skip 'I' to avoid confusion with 'J'
export const COL_LETTERS = 'ABCDEFGHJKLMNOPQRST';

export function pointKey(x: number, y: number): PointKey {
  return `${x},${y}`;
}

export function parsePointKey(key: PointKey): { x: number; y: number } {
  const [xStr, yStr] = key.split(',');
  return { x: Number(xStr), y: Number(yStr) };
}

export function toGobanCoord(x: number, y: number, size: BoardSize): string {
  const col = COL_LETTERS[x] ?? '?';
  const row = size - y;
  return `${col}${row}`;
}

export function toSgfCoord(x: number, y: number): string {
  return String.fromCharCode(97 + x) + String.fromCharCode(97 + y);
}

export function fromSgfCoord(coord: string, size: BoardSize): { x: number; y: number } | null {
  if (!coord || coord.length < 2) return null;
  const x = coord.charCodeAt(0) - 97;
  const y = coord.charCodeAt(1) - 97;
  if (x < 0 || y < 0 || x >= size || y >= size) return null;
  return { x, y };
}

export function getHoshiPoints(size: BoardSize): Array<{ x: number; y: number }> {
  if (size === 9) {
    return [
      { x: 2, y: 2 },
      { x: 6, y: 2 },
      { x: 4, y: 4 },
      { x: 2, y: 6 },
      { x: 6, y: 6 },
    ];
  }
  if (size === 13) {
    return [
      { x: 3, y: 3 },
      { x: 9, y: 3 },
      { x: 6, y: 6 },
      { x: 3, y: 9 },
      { x: 9, y: 9 },
    ];
  }
  const coords = [3, 9, 15];
  const pts: Array<{ x: number; y: number }> = [];
  for (const y of coords) {
    for (const x of coords) {
      pts.push({ x, y });
    }
  }
  return pts;
}

function getNeighbors(x: number, y: number, size: BoardSize): Array<{ x: number; y: number }> {
  const res: Array<{ x: number; y: number }> = [];
  if (x > 0) res.push({ x: x - 1, y });
  if (x < size - 1) res.push({ x: x + 1, y });
  if (y > 0) res.push({ x, y: y - 1 });
  if (y < size - 1) res.push({ x, y: y + 1 });
  return res;
}

export function getGroupAndLiberties(
  board: (StoneColor | null)[],
  size: BoardSize,
  startX: number,
  startY: number
): { group: number[]; liberties: number } {
  const startIdx = startY * size + startX;
  const color = board[startIdx];
  if (!color) return { group: [], liberties: 0 };

  const visited = new Set<number>();
  const libertySet = new Set<number>();
  const group: number[] = [];
  const stack = [startIdx];
  visited.add(startIdx);

  while (stack.length > 0) {
    const idx = stack.pop()!;
    group.push(idx);
    const x = idx % size;
    const y = Math.floor(idx / size);

    for (const n of getNeighbors(x, y, size)) {
      const nIdx = n.y * size + n.x;
      const nVal = board[nIdx];
      if (nVal === null) {
        libertySet.add(nIdx);
      } else if (nVal === color && !visited.has(nIdx)) {
        visited.add(nIdx);
        stack.push(nIdx);
      }
    }
  }

  return { group, liberties: libertySet.size };
}

export function applyGoMove(
  board: (StoneColor | null)[],
  size: BoardSize,
  x: number,
  y: number,
  color: StoneColor
): { valid: boolean; board: (StoneColor | null)[]; captured: number; reason?: string } {
  const idx = y * size + x;
  if (board[idx] !== null) {
    return { valid: false, board, captured: 0, reason: 'Intersection occupied' };
  }

  const next = [...board];
  next[idx] = color;
  const opponent: StoneColor = color === 'B' ? 'W' : 'B';
  let captured = 0;

  for (const n of getNeighbors(x, y, size)) {
    const nIdx = n.y * size + n.x;
    if (next[nIdx] === opponent) {
      const { group, liberties } = getGroupAndLiberties(next, size, n.x, n.y);
      if (liberties === 0) {
        for (const capIdx of group) {
          next[capIdx] = null;
          captured++;
        }
      }
    }
  }

  const own = getGroupAndLiberties(next, size, x, y);
  if (own.liberties === 0 && captured === 0) {
    return { valid: false, board, captured: 0, reason: 'Illegal move: no liberties (suicide)' };
  }

  return { valid: true, board: next, captured };
}

export function getPathToNode(game: GameRecord, nodeId: string): string[] {
  const path: string[] = [];
  let curr: string | null = nodeId;
  const guard = new Set<string>();
  while (curr && game.nodes[curr] && !guard.has(curr)) {
    guard.add(curr);
    path.push(curr);
    curr = game.nodes[curr].parentId;
  }
  path.reverse();
  return path;
}

export function computeBoardAtNode(game: GameRecord, nodeId: string): ComputedBoardState {
  const size = game.size;
  let board: (StoneColor | null)[] = Array(size * size).fill(null);
  let blackCaptures = 0;
  let whiteCaptures = 0;
  let lastMove: { x: number; y: number; color: StoneColor } | null = null;
  let lastMovePass: StoneColor | null = null;
  let moveNumber = 0;

  const pathIds = getPathToNode(game, nodeId);

  for (const id of pathIds) {
    const node = game.nodes[id];
    if (!node) continue;

    if (node.setup) {
      for (const k of node.setup.remove) {
        const { x, y } = parsePointKey(k);
        if (x >= 0 && x < size && y >= 0 && y < size) {
          board[y * size + x] = null;
        }
      }
      for (const k of node.setup.addBlack) {
        const { x, y } = parsePointKey(k);
        if (x >= 0 && x < size && y >= 0 && y < size) {
          board[y * size + x] = 'B';
        }
      }
      for (const k of node.setup.addWhite) {
        const { x, y } = parsePointKey(k);
        if (x >= 0 && x < size && y >= 0 && y < size) {
          board[y * size + x] = 'W';
        }
      }
    }

    if (node.move) {
      moveNumber++;
      if (node.move.pass || node.move.x === undefined || node.move.y === undefined) {
        lastMovePass = node.move.color;
        lastMove = null;
      } else {
        const res = applyGoMove(board, size, node.move.x, node.move.y, node.move.color);
        if (res.valid) {
          board = res.board;
          if (node.move.color === 'B') {
            blackCaptures += res.captured;
          } else {
            whiteCaptures += res.captured;
          }
        } else {
          // If SGF contained an irregular move, force place cleanly
          board[node.move.y * size + node.move.x] = node.move.color;
        }
        lastMove = { x: node.move.x, y: node.move.y, color: node.move.color };
        lastMovePass = null;
      }
    }
  }

  return {
    board,
    blackCaptures,
    whiteCaptures,
    lastMove,
    lastMovePass,
    pathIds,
    moveNumber,
  };
}

export function getNextAutoColor(
  game: GameRecord,
  nodeId: string,
  preferredStart: StoneColor
): StoneColor {
  const path = getPathToNode(game, nodeId);
  for (let i = path.length - 1; i >= 0; i--) {
    const m = game.nodes[path[i]]?.move;
    if (m) {
      return m.color === 'B' ? 'W' : 'B';
    }
  }
  return preferredStart;
}

export function getMoveNumberAtNode(game: GameRecord, nodeId: string): number {
  const path = getPathToNode(game, nodeId);
  let count = 0;
  for (const id of path) {
    if (game.nodes[id]?.move) count++;
  }
  return count;
}

// Synthesized subtle wooden stone click using Web Audio API
let audioCtx: AudioContext | null = null;

export function playStoneSound(isCapture = false) {
  try {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isCapture ? 460 : 580, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // Ignore audio errors on restricted environments
  }
}

export function createId(prefix = 'n'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
