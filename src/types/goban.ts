export type BoardSize = 9 | 13 | 19;

export type StoneColor = 'B' | 'W';

export type PointKey = string; // `${x},${y}`

export type ToolMode =
  | 'auto-black'
  | 'auto-white'
  | 'place-black'
  | 'place-white'
  | 'marker-tr'
  | 'marker-cr'
  | 'marker-sq'
  | 'marker-ma'
  | 'marker-num'
  | 'marker-abc'
  | 'marker-tb'
  | 'marker-tw'
  | 'marker-tn'
  | 'eraser'
  | 'pen'
  | 'pointer';

export type MarkerType = 'TR' | 'CR' | 'SQ' | 'MA' | 'LB' | 'TB' | 'TW' | 'TN';

export interface MarkerData {
  type: MarkerType;
  label?: string;
}

export interface DrawingPoint {
  x: number; // normalized 0..1000 relative to SVG viewBox
  y: number; // normalized 0..1000 relative to SVG viewBox
}

export interface DrawingStroke {
  id: string;
  color: string;
  width: number;
  points: DrawingPoint[];
}

export interface NodeMove {
  color: StoneColor;
  x?: number;
  y?: number;
  pass?: boolean;
}

export interface NodeSetup {
  addBlack: PointKey[];
  addWhite: PointKey[];
  remove: PointKey[];
}

export interface GameNode {
  id: string;
  parentId: string | null;
  children: string[];
  branchName?: string;
  move?: NodeMove;
  setup?: NodeSetup;
  markers?: Record<PointKey, MarkerData>;
  comment?: string;
  drawings?: DrawingStroke[];
}

export interface GameRecord {
  id: string;
  folderId: string;
  name: string;
  size: BoardSize;
  blackPlayer: string;
  whitePlayer: string;
  blackRank?: string;
  whiteRank?: string;
  komi: number;
  result?: string;
  updatedAt: number;
  rootId: string;
  nodes: Record<string, GameNode>;
}

export interface FolderRecord {
  id: string;
  name: string;
  createdAt: number;
  isExpanded?: boolean;
}

export interface ComputedBoardState {
  board: (StoneColor | null)[];
  blackCaptures: number;
  whiteCaptures: number;
  lastMove: { x: number; y: number; color: StoneColor } | null;
  lastMovePass: StoneColor | null;
  pathIds: string[];
  moveNumber: number;
}
