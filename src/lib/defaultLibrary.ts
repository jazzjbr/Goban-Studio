import { FolderRecord, GameRecord } from '../types/goban';
import { createId } from './goEngine';

export function createInitialLibrary(): {
  folders: FolderRecord[];
  games: GameRecord[];
} {
  return { folders: [], games: [] };
}

export function getNextNumberedName(prefix: string, existingNames: string[]): string {
  const normalized = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  let index = 1;
  while (normalized.has(`${prefix.toLowerCase()} ${index}`)) {
    index += 1;
  }
  return `${prefix} ${index}`;
}

export function createBlankGame(params: {
  folderId: string;
  name: string;
  size: 9 | 13 | 19;
  blackPlayer?: string;
  whitePlayer?: string;
  blackRank?: string;
  whiteRank?: string;
  komi?: number;
}): GameRecord {
  const rootId = createId('root');
  return {
    id: createId('game'),
    folderId: params.folderId,
    name: params.name.trim() || 'Game 1',
    size: params.size,
    blackPlayer: params.blackPlayer?.trim() || 'Black',
    whitePlayer: params.whitePlayer?.trim() || 'White',
    blackRank: params.blackRank?.trim() || undefined,
    whiteRank: params.whiteRank?.trim() || undefined,
    komi: params.komi ?? 6.5,
    updatedAt: Date.now(),
    rootId,
    nodes: {
      [rootId]: {
        id: rootId,
        parentId: null,
        children: [],
      },
    },
  };
}
