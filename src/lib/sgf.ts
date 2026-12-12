import {
  BoardSize,
  GameNode,
  GameRecord,
  MarkerData,
  PointKey,
} from '../types/goban';
import {
  createId,
  fromSgfCoord,
  parsePointKey,
  pointKey,
  toSgfCoord,
} from './goEngine';

function escapeSgfText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\]/g, '\\]');
}

function unescapeSgfText(str: string): string {
  return str.replace(/\\(.)/g, '$1');
}

function expandSgfPoints(val: string, size: BoardSize): PointKey[] {
  if (val.includes(':')) {
    const [startStr, endStr] = val.split(':');
    const s = fromSgfCoord(startStr, size);
    const e = fromSgfCoord(endStr, size);
    if (!s || !e) return [];
    const pts: PointKey[] = [];
    const minX = Math.min(s.x, e.x);
    const maxX = Math.max(s.x, e.x);
    const minY = Math.min(s.y, e.y);
    const maxY = Math.max(s.y, e.y);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        pts.push(pointKey(x, y));
      }
    }
    return pts;
  }
  const pt = fromSgfCoord(val, size);
  return pt ? [pointKey(pt.x, pt.y)] : [];
}

interface RawSgfNode {
  props: Record<string, string[]>;
}

interface RawSgfTree {
  nodes: RawSgfNode[];
  variations: RawSgfTree[];
}

function parseRawSgf(input: string): RawSgfTree[] {
  let pos = 0;
  const len = input.length;

  const skipWhitespace = () => {
    while (pos < len && /\s/.test(input[pos])) pos++;
  };

  const parsePropValue = (): string => {
    // Assumes input[pos] === '['
    pos++;
    let buf = '';
    while (pos < len) {
      const ch = input[pos];
      if (ch === '\\') {
        if (pos + 1 < len) {
          buf += '\\' + input[pos + 1];
          pos += 2;
          continue;
        }
      }
      if (ch === ']') {
        pos++;
        return unescapeSgfText(buf);
      }
      buf += ch;
      pos++;
    }
    return unescapeSgfText(buf);
  };

  const parseNode = (): RawSgfNode => {
    // Assumes input[pos] === ';'
    pos++;
    const props: Record<string, string[]> = {};
    while (pos < len) {
      skipWhitespace();
      if (pos >= len) break;
      const ch = input[pos];
      if (ch === ';' || ch === '(' || ch === ')') break;

      let key = '';
      while (pos < len && /[A-Za-z0-9]/.test(input[pos])) {
        key += input[pos];
        pos++;
      }
      key = key.toUpperCase();
      skipWhitespace();

      const values: string[] = [];
      while (pos < len && input[pos] === '[') {
        values.push(parsePropValue());
        skipWhitespace();
      }
      if (key && values.length > 0) {
        props[key] = (props[key] ?? []).concat(values);
      } else if (!key) {
        pos++; // skip unexpected char to avoid infinite loop
      }
    }
    return { props };
  };

  const parseTree = (): RawSgfTree | null => {
    skipWhitespace();
    if (pos >= len || input[pos] !== '(') return null;
    pos++; // skip '('
    const nodes: RawSgfNode[] = [];
    const variations: RawSgfTree[] = [];

    while (pos < len) {
      skipWhitespace();
      if (pos >= len) break;
      const ch = input[pos];
      if (ch === ';') {
        nodes.push(parseNode());
      } else if (ch === '(') {
        const sub = parseTree();
        if (sub) variations.push(sub);
      } else if (ch === ')') {
        pos++;
        break;
      } else {
        pos++;
      }
    }
    return { nodes, variations };
  };

  const trees: RawSgfTree[] = [];
  while (pos < len) {
    skipWhitespace();
    if (pos >= len) break;
    if (input[pos] === '(') {
      const t = parseTree();
      if (t) trees.push(t);
    } else {
      pos++;
    }
  }
  return trees;
}

export function parseSgf(sgfText: string, folderId = 'folder_default', fallbackName = 'Imported Game'): GameRecord {
  const trees = parseRawSgf(sgfText);
  if (trees.length === 0 || trees[0].nodes.length === 0) {
    throw new Error('Invalid or empty SGF file.');
  }

  const rootTree = trees[0];
  const firstProps = rootTree.nodes[0].props;

  const rawSize = Number(firstProps.SZ?.[0] ?? '19');
  let size: BoardSize = 19;
  if (rawSize <= 9) size = 9;
  else if (rawSize <= 13) size = 13;
  else size = 19;

  const name = firstProps.GN?.[0]?.trim() || firstProps.EV?.[0]?.trim() || fallbackName;
  const blackPlayer = firstProps.PB?.[0]?.trim() || 'Black';
  const whitePlayer = firstProps.PW?.[0]?.trim() || 'White';
  const blackRank = firstProps.BR?.[0]?.trim() || undefined;
  const whiteRank = firstProps.WR?.[0]?.trim() || undefined;
  const komi = firstProps.KM?.[0] !== undefined && !Number.isNaN(Number(firstProps.KM[0]))
    ? Number(firstProps.KM[0])
    : 6.5;
  const result = firstProps.RE?.[0]?.trim();

  const rootId = createId('root');
  const nodes: Record<string, GameNode> = {
    [rootId]: {
      id: rootId,
      parentId: null,
      children: [],
    },
  };

  const buildNodeContent = (props: Record<string, string[]>): Omit<GameNode, 'id' | 'parentId' | 'children'> => {
    const out: Omit<GameNode, 'id' | 'parentId' | 'children'> = {};

    if (props.B && props.B.length > 0) {
      const coord = props.B[0];
      if (coord === '') {
        out.move = { color: 'B', pass: true };
      } else {
        const pt = fromSgfCoord(coord, size);
        out.move = pt ? { color: 'B', x: pt.x, y: pt.y } : { color: 'B', pass: true };
      }
    } else if (props.W && props.W.length > 0) {
      const coord = props.W[0];
      if (coord === '') {
        out.move = { color: 'W', pass: true };
      } else {
        const pt = fromSgfCoord(coord, size);
        out.move = pt ? { color: 'W', x: pt.x, y: pt.y } : { color: 'W', pass: true };
      }
    }

    const addBlack: PointKey[] = [];
    const addWhite: PointKey[] = [];
    const remove: PointKey[] = [];

    for (const v of props.AB ?? []) addBlack.push(...expandSgfPoints(v, size));
    for (const v of props.AW ?? []) addWhite.push(...expandSgfPoints(v, size));
    for (const v of props.AE ?? []) remove.push(...expandSgfPoints(v, size));

    if (addBlack.length || addWhite.length || remove.length) {
      out.setup = {
        addBlack: Array.from(new Set(addBlack)),
        addWhite: Array.from(new Set(addWhite)),
        remove: Array.from(new Set(remove)),
      };
    }

    const markers: Record<PointKey, MarkerData> = {};
    for (const v of props.TR ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'TR' };
    }
    for (const v of props.CR ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'CR' };
    }
    for (const v of props.SQ ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'SQ' };
    }
    for (const v of props.MA ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'MA' };
    }
    for (const v of props.TB ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'TB' };
    }
    for (const v of props.TW ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'TW' };
    }
    for (const v of props.TN ?? []) {
      for (const k of expandSgfPoints(v, size)) markers[k] = { type: 'TN' };
    }
    for (const v of props.LB ?? []) {
      const colonIdx = v.indexOf(':');
      if (colonIdx > 0) {
        const ptStr = v.slice(0, colonIdx);
        const label = v.slice(colonIdx + 1);
        const pt = fromSgfCoord(ptStr, size);
        if (pt) {
          markers[pointKey(pt.x, pt.y)] = { type: 'LB', label };
        }
      }
    }

    if (Object.keys(markers).length > 0) {
      out.markers = markers;
    }

    if (props.N && props.N.length > 0) {
      const nodeName = props.N[0].trim();
      if (nodeName) out.branchName = nodeName;
    }

    if (props.C && props.C.length > 0) {
      out.comment = props.C.join('\n');
    }

    return out;
  };

  // Apply root properties (setup, markers, comment, branchName; if root also has B/W move, attach as child)
  const rootContent = buildNodeContent(firstProps);
  if (rootContent.branchName) nodes[rootId].branchName = rootContent.branchName;
  if (rootContent.setup) nodes[rootId].setup = rootContent.setup;
  if (rootContent.markers) nodes[rootId].markers = rootContent.markers;
  if (rootContent.comment) nodes[rootId].comment = rootContent.comment;

  let currentParentId = rootId;
  if (rootContent.move) {
    const firstMoveId = createId('n');
    nodes[firstMoveId] = {
      id: firstMoveId,
      parentId: rootId,
      children: [],
      move: rootContent.move,
    };
    nodes[rootId].children.push(firstMoveId);
    currentParentId = firstMoveId;
  }

  const walkTree = (tree: RawSgfTree, startIdx: number, parentId: string) => {
    let currParent = parentId;
    for (let i = startIdx; i < tree.nodes.length; i++) {
      const content = buildNodeContent(tree.nodes[i].props);
      const id = createId('n');
      nodes[id] = {
        id,
        parentId: currParent,
        children: [],
        ...content,
      };
      nodes[currParent].children.push(id);
      currParent = id;
    }
    for (const sub of tree.variations) {
      walkTree(sub, 0, currParent);
    }
  };

  walkTree(rootTree, 1, currentParentId);

  return {
    id: createId('game'),
    folderId,
    name,
    size,
    blackPlayer,
    whitePlayer,
    blackRank,
    whiteRank,
    komi,
    result,
    updatedAt: Date.now(),
    rootId,
    nodes,
  };
}

function serializeNodeProps(node: GameNode, game: GameRecord, isRoot: boolean): string {
  const parts: string[] = [];

  if (isRoot) {
    parts.push(`FF[4]GM[1]CA[UTF-8]AP[GobanStudio:1.0]SZ[${game.size}]`);
    if (game.name) parts.push(`GN[${escapeSgfText(game.name)}]`);
    if (game.blackPlayer) parts.push(`PB[${escapeSgfText(game.blackPlayer)}]`);
    if (game.blackRank) parts.push(`BR[${escapeSgfText(game.blackRank)}]`);
    if (game.whitePlayer) parts.push(`PW[${escapeSgfText(game.whitePlayer)}]`);
    if (game.whiteRank) parts.push(`WR[${escapeSgfText(game.whiteRank)}]`);
    parts.push(`KM[${game.komi}]`);
    if (game.result) parts.push(`RE[${escapeSgfText(game.result)}]`);
  }

  if (node.move) {
    if (node.move.pass || node.move.x === undefined || node.move.y === undefined) {
      parts.push(`${node.move.color}[]`);
    } else {
      parts.push(`${node.move.color}[${toSgfCoord(node.move.x, node.move.y)}]`);
    }
  }

  if (node.setup) {
    if (node.setup.addBlack.length > 0) {
      parts.push(
        'AB' +
          node.setup.addBlack
            .map((k) => {
              const { x, y } = parsePointKey(k);
              return `[${toSgfCoord(x, y)}]`;
            })
            .join('')
      );
    }
    if (node.setup.addWhite.length > 0) {
      parts.push(
        'AW' +
          node.setup.addWhite
            .map((k) => {
              const { x, y } = parsePointKey(k);
              return `[${toSgfCoord(x, y)}]`;
            })
            .join('')
      );
    }
    if (node.setup.remove.length > 0) {
      parts.push(
        'AE' +
          node.setup.remove
            .map((k) => {
              const { x, y } = parsePointKey(k);
              return `[${toSgfCoord(x, y)}]`;
            })
            .join('')
      );
    }
  }

  if (node.markers) {
    const tr: string[] = [];
    const cr: string[] = [];
    const sq: string[] = [];
    const ma: string[] = [];
    const lb: string[] = [];
    const tb: string[] = [];
    const tw: string[] = [];
    const tn: string[] = [];

    for (const [k, m] of Object.entries(node.markers)) {
      const { x, y } = parsePointKey(k);
      const coord = toSgfCoord(x, y);
      if (m.type === 'TR') tr.push(`[${coord}]`);
      else if (m.type === 'CR') cr.push(`[${coord}]`);
      else if (m.type === 'SQ') sq.push(`[${coord}]`);
      else if (m.type === 'MA') ma.push(`[${coord}]`);
      else if (m.type === 'TB') tb.push(`[${coord}]`);
      else if (m.type === 'TW') tw.push(`[${coord}]`);
      else if (m.type === 'TN') tn.push(`[${coord}]`);
      else if (m.type === 'LB') lb.push(`[${coord}:${escapeSgfText(m.label ?? '')}]`);
    }

    if (tr.length) parts.push('TR' + tr.join(''));
    if (cr.length) parts.push('CR' + cr.join(''));
    if (sq.length) parts.push('SQ' + sq.join(''));
    if (ma.length) parts.push('MA' + ma.join(''));
    if (tb.length) parts.push('TB' + tb.join(''));
    if (tw.length) parts.push('TW' + tw.join(''));
    if (tn.length) parts.push('TN' + tn.join(''));
    if (lb.length) parts.push('LB' + lb.join(''));
  }

  if (node.branchName && node.branchName.trim().length > 0) {
    parts.push(`N[${escapeSgfText(node.branchName.trim())}]`);
  }

  if (node.comment && node.comment.trim().length > 0) {
    parts.push(`C[${escapeSgfText(node.comment)}]`);
  }

  return ';' + parts.join('');
}

export function serializeSgf(game: GameRecord): string {
  const serializeBranch = (nodeId: string, isRoot: boolean): string => {
    const node = game.nodes[nodeId];
    if (!node) return '';
    let out = serializeNodeProps(node, game, isRoot);

    if (node.children.length === 1) {
      out += serializeBranch(node.children[0], false);
    } else if (node.children.length > 1) {
      for (const childId of node.children) {
        out += '\n(' + serializeBranch(childId, false) + ')';
      }
    }
    return out;
  };

  return '(' + serializeBranch(game.rootId, true) + ')';
}
