import { GameNode, GameRecord } from '../types/goban';
import { getPathToNode, toGobanCoord } from './goEngine';

export interface ContinuationStep {
  node: GameNode;
  moveNum: number;
  subBranches: BranchSegment[];
}

export interface BranchSegment {
  startNode: GameNode;
  startSubBranches: BranchSegment[];
  continuationNodes: ContinuationStep[];
  branchIndex: number;
  startMoveNum: number;
  isRoot: boolean;
  isMainLine: boolean;
  displayName: string;
  childBranches: BranchSegment[];
}

export interface DemoteAlternative {
  forkNodeId: string;
  forkMoveNum: number;
  branchStartId: string;
  label: string;
  moveCoord: string;
  moveColor: 'B' | 'W' | null;
}

const AUTO_VARIATION_RE = /^Variation [A-Z]+(?:\d+)?$/i;

export function isAutoVariationName(name?: string): boolean {
  if (!name) return false;
  return AUTO_VARIATION_RE.test(name.trim());
}

export function cloneNodes(nodes: Record<string, GameNode>): Record<string, GameNode> {
  const copy: Record<string, GameNode> = {};
  for (const [id, node] of Object.entries(nodes)) {
    copy[id] = {
      ...node,
      children: [...node.children],
      move: node.move ? { ...node.move } : undefined,
      setup: node.setup
        ? {
            addBlack: [...node.setup.addBlack],
            addWhite: [...node.setup.addWhite],
            remove: [...node.setup.remove],
          }
        : undefined,
      markers: node.markers ? { ...node.markers } : undefined,
      drawings: node.drawings
        ? node.drawings.map((d) => ({
            ...d,
            points: d.points.map((p) => ({ ...p })),
          }))
        : undefined,
    };
  }
  return copy;
}

export function validateTreeIntegrity(game: GameRecord): { valid: boolean; error?: string } {
  const root = game.nodes[game.rootId];
  if (!root) {
    return { valid: false, error: 'Root node is missing.' };
  }
  if (root.parentId !== null) {
    return { valid: false, error: 'Root node must not have a parent.' };
  }

  const visited = new Set<string>();
  const stack = [game.rootId];

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) {
      return { valid: false, error: `Cycle detected at node ${id}.` };
    }
    visited.add(id);

    const node = game.nodes[id];
    if (!node) {
      return { valid: false, error: `Missing child node ${id}.` };
    }

    const seenChildren = new Set<string>();
    for (const childId of node.children) {
      if (childId === id) {
        return { valid: false, error: `Self-referencing node ${id}.` };
      }
      if (seenChildren.has(childId)) {
        return { valid: false, error: `Duplicate child ${childId} under ${id}.` };
      }
      seenChildren.add(childId);

      const child = game.nodes[childId];
      if (!child) {
        return { valid: false, error: `Child node ${childId} does not exist.` };
      }
      if (child.parentId !== id) {
        return { valid: false, error: `Parent mismatch on child ${childId}.` };
      }
      stack.push(childId);
    }
  }

  return { valid: true };
}

export function getMainLineIds(game: GameRecord): Set<string> {
  const mainIds = new Set<string>();
  let curr: string | undefined = game.rootId;
  while (curr && game.nodes[curr] && !mainIds.has(curr)) {
    mainIds.add(curr);
    curr = game.nodes[curr].children[0];
  }
  return mainIds;
}

export function isNodeOnMainLine(game: GameRecord, nodeId: string): boolean {
  return getMainLineIds(game).has(nodeId);
}

export function getMoveNumberMap(game: GameRecord): Record<string, number> {
  const map: Record<string, number> = {};
  const visited = new Set<string>();
  const dfs = (nodeId: string, moveNum: number) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = game.nodes[nodeId];
    if (!node) return;
    const nextNum = node.move ? moveNum + 1 : moveNum;
    map[nodeId] = nextNum;
    for (const cid of node.children) {
      dfs(cid, nextNum);
    }
  };
  dfs(game.rootId, 0);
  return map;
}

export function getBranchStartNodeId(game: GameRecord, nodeId: string): string {
  let curr = game.nodes[nodeId];
  const guard = new Set<string>();
  while (curr && curr.parentId && !guard.has(curr.id)) {
    guard.add(curr.id);
    const parent = game.nodes[curr.parentId];
    if (!parent) break;
    // Stop only if this node starts a sub-line (not the primary children[0] continuation)
    if (parent.children[0] !== curr.id) {
      return curr.id;
    }
    // Also stop if this node already has an explicit branch name
    if (curr.branchName && curr.branchName.trim().length > 0) {
      return curr.id;
    }
    curr = parent;
  }
  return curr?.id ?? game.rootId;
}

function indexToAlpha(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function getNextVariationLabel(
  game: GameRecord,
  parentNodeId: string,
  excludeNodeId?: string
): string {
  const parent = game.nodes[parentNodeId];
  const used = new Set<string>();
  if (parent) {
    for (const cid of parent.children) {
      if (cid === excludeNodeId) continue;
      const name = game.nodes[cid]?.branchName?.trim();
      if (name) used.add(name.toLowerCase());
    }
  }

  let idx = 0;
  while (idx < 100) {
    const candidate = `Variation ${indexToAlpha(idx)}`;
    if (!used.has(candidate.toLowerCase())) {
      return candidate;
    }
    idx += 1;
  }
  return `Variation ${Date.now()}`;
}

export function getDisplayBranchName(
  game: GameRecord,
  startNodeId: string,
  isMainLine: boolean,
  siblingIndex: number
): string {
  const node = game.nodes[startNodeId];
  if (!node) return 'Branch';
  if (node.branchName && node.branchName.trim().length > 0) {
    return node.branchName.trim();
  }
  if (startNodeId === game.rootId) {
    return 'Main Line';
  }
  if (isMainLine) {
    return 'Main Line';
  }
  // Parent is a fork or this is a non-first sibling
  if (siblingIndex === 0) {
    return 'Continuation';
  }
  return `Variation ${indexToAlpha(siblingIndex - 1)}`;
}

export function promoteBranchToMainLine(
  game: GameRecord,
  targetNodeId: string
): { game: GameRecord; promotedCount: number; error?: string } {
  if (!game.nodes[targetNodeId]) {
    return { game, promotedCount: 0, error: 'Target move does not exist.' };
  }

  const path = getPathToNode(game, targetNodeId);
  if (path.length === 0 || path[0] !== game.rootId) {
    return { game, promotedCount: 0, error: 'Target move is disconnected from Root.' };
  }

  const nextNodes = cloneNodes(game.nodes);
  let promotedCount = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const parentId = path[i];
    const nextChildId = path[i + 1];
    const parent = nextNodes[parentId];
    if (!parent) continue;

    if (parent.children[0] !== nextChildId) {
      const oldMainChildId = parent.children[0];
      parent.children = [
        nextChildId,
        ...parent.children.filter((id) => id !== nextChildId),
      ];
      promotedCount += 1;

      // Update branch labels cleanly without losing custom user names
      const promotedNode = nextNodes[nextChildId];
      if (promotedNode && isAutoVariationName(promotedNode.branchName)) {
        delete promotedNode.branchName;
      }

      if (oldMainChildId && nextNodes[oldMainChildId]) {
        const demotedNode = nextNodes[oldMainChildId];
        if (!demotedNode.branchName || !demotedNode.branchName.trim()) {
          demotedNode.branchName = getNextVariationLabel(
            { ...game, nodes: nextNodes },
            parentId,
            oldMainChildId
          );
        }
      }
    }
  }

  const updatedGame: GameRecord = {
    ...game,
    nodes: nextNodes,
  };

  const check = validateTreeIntegrity(updatedGame);
  if (!check.valid) {
    return { game, promotedCount: 0, error: check.error };
  }

  return { game: updatedGame, promotedCount };
}

export function getDemoteAlternatives(
  game: GameRecord,
  mainNodeId: string
): DemoteAlternative[] {
  const moveNums = getMoveNumberMap(game);
  const mainLineList: string[] = [];
  const seen = new Set<string>();
  let curr: string | undefined = game.rootId;
  while (curr && game.nodes[curr] && !seen.has(curr)) {
    seen.add(curr);
    mainLineList.push(curr);
    curr = game.nodes[curr].children[0];
  }

  const alternatives: DemoteAlternative[] = [];
  const mainPosIdx = mainLineList.indexOf(mainNodeId);

  // Check forks along the Main Line, prioritizing forks at/above mainNodeId first
  const forkOrder: string[] = [];
  if (mainPosIdx >= 0) {
    for (let i = mainPosIdx; i >= 0; i--) {
      forkOrder.push(mainLineList[i]);
    }
    for (let i = mainPosIdx + 1; i < mainLineList.length; i++) {
      forkOrder.push(mainLineList[i]);
    }
  } else {
    forkOrder.push(...mainLineList);
  }

  for (const forkId of forkOrder) {
    const forkNode = game.nodes[forkId];
    if (!forkNode || forkNode.children.length <= 1) continue;

    forkNode.children.slice(1).forEach((altStartId, idx) => {
      const altNode = game.nodes[altStartId];
      if (!altNode) return;
      const moveCoord = altNode.move
        ? altNode.move.pass || altNode.move.x === undefined || altNode.move.y === undefined
          ? 'Pass'
          : toGobanCoord(altNode.move.x, altNode.move.y, game.size)
        : 'Setup';
      const label = getDisplayBranchName(game, altStartId, false, idx + 1);
      alternatives.push({
        forkNodeId: forkId,
        forkMoveNum: moveNums[forkId] ?? 0,
        branchStartId: altStartId,
        label,
        moveCoord,
        moveColor: altNode.move?.color ?? null,
      });
    });
  }

  return alternatives;
}

export function demoteMainLineWithReplacement(
  game: GameRecord,
  replacementStartNodeId: string
): { game: GameRecord; error?: string } {
  const res = promoteBranchToMainLine(game, replacementStartNodeId);
  if (res.error) return { game, error: res.error };
  return { game: res.game };
}

export function renameBranchNode(
  game: GameRecord,
  startNodeId: string,
  newName: string
): GameRecord {
  const node = game.nodes[startNodeId];
  if (!node) return game;
  const nextNodes = cloneNodes(game.nodes);
  const trimmed = newName.trim();
  if (trimmed) {
    nextNodes[startNodeId].branchName = trimmed;
  } else {
    delete nextNodes[startNodeId].branchName;
  }
  return {
    ...game,
    nodes: nextNodes,
  };
}

export function countSubtreeNodes(game: GameRecord, startNodeId: string): number {
  const visited = new Set<string>();
  const stack = [startNodeId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    const node = game.nodes[id];
    if (!node) continue;
    visited.add(id);
    for (const cid of node.children) {
      stack.push(cid);
    }
  }
  return visited.size;
}

export function deleteBranchNode(
  game: GameRecord,
  targetNodeId: string
): { game: GameRecord; nextSelectedId: string; deletedCount: number; error?: string } {
  if (targetNodeId === game.rootId) {
    return {
      game,
      nextSelectedId: game.rootId,
      deletedCount: 0,
      error: 'Cannot delete the Root position.',
    };
  }
  const target = game.nodes[targetNodeId];
  if (!target || !target.parentId) {
    return {
      game,
      nextSelectedId: game.rootId,
      deletedCount: 0,
      error: 'Branch move not found.',
    };
  }

  const parentId = target.parentId;
  const nextNodes = cloneNodes(game.nodes);
  const stack = [targetNodeId];
  let deletedCount = 0;

  while (stack.length > 0) {
    const id = stack.pop()!;
    const n = nextNodes[id];
    if (!n) continue;
    stack.push(...n.children);
    delete nextNodes[id];
    deletedCount += 1;
  }

  const parent = nextNodes[parentId];
  if (parent) {
    parent.children = parent.children.filter((cid) => cid !== targetNodeId);
  }

  const updatedGame: GameRecord = {
    ...game,
    nodes: nextNodes,
  };

  return {
    game: updatedGame,
    nextSelectedId: parentId,
    deletedCount,
  };
}

export function buildVariationTreeSegments(game: GameRecord): {
  rootSegment: BranchSegment | null;
  totalNodes: number;
  mainLineIds: Set<string>;
} {
  const mainLineIds = getMainLineIds(game);
  const visited = new Set<string>();

  const buildSegment = (
    startNodeId: string,
    branchIndex: number,
    moveNumBeforeStart: number
  ): BranchSegment | null => {
    const startNode = game.nodes[startNodeId];
    if (!startNode || visited.has(startNodeId)) return null;
    visited.add(startNodeId);

    const startMoveNum = startNode.move ? moveNumBeforeStart + 1 : moveNumBeforeStart;
    const continuationNodes: ContinuationStep[] = [];
    const childBranches: BranchSegment[] = [];

    // Any sub-lines branching directly off startNode (children[1..])
    const startSubBranches: BranchSegment[] = [];
    if (startNode.children.length > 1) {
      startNode.children.slice(1).forEach((subId, idx) => {
        const subSeg = buildSegment(subId, idx + 1, startMoveNum);
        if (subSeg) {
          startSubBranches.push(subSeg);
          childBranches.push(subSeg);
        }
      });
    }

    // Keep Main Line / primary continuation (children[0]) within this same branch
    let curr = startNode;
    let currMoveNum = startMoveNum;

    while (curr.children.length > 0) {
      const nextId = curr.children[0];
      if (visited.has(nextId)) break;
      const nextNode = game.nodes[nextId];
      if (!nextNode) break;
      visited.add(nextId);
      if (nextNode.move) currMoveNum += 1;

      const subBranches: BranchSegment[] = [];
      if (nextNode.children.length > 1) {
        nextNode.children.slice(1).forEach((subId, idx) => {
          const subSeg = buildSegment(subId, idx + 1, currMoveNum);
          if (subSeg) {
            subBranches.push(subSeg);
            childBranches.push(subSeg);
          }
        });
      }

      continuationNodes.push({
        node: nextNode,
        moveNum: currMoveNum,
        subBranches,
      });
      curr = nextNode;
    }

    const isMainLine = mainLineIds.has(startNodeId);
    const displayName = getDisplayBranchName(game, startNodeId, isMainLine, branchIndex);

    return {
      startNode,
      startSubBranches,
      continuationNodes,
      branchIndex,
      startMoveNum,
      isRoot: startNodeId === game.rootId,
      isMainLine,
      displayName,
      childBranches,
    };
  };

  const rootSegment = buildSegment(game.rootId, 0, 0);
  return {
    rootSegment,
    totalNodes: visited.size,
    mainLineIds,
  };
}
