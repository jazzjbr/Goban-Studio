import { FolderRecord, GameRecord } from '../types/goban';
import { createId } from './goEngine';
import { parseSgf, serializeSgf } from './sgf';

export const STUDIO_ARCHIVE_EXTENSION = '.gstudio';

export interface StudioFolderGameEntry {
  name: string;
  sgf: string;
  game: GameRecord;
}

export interface GobanStudioFolderArchive {
  format: 'goban-studio-folder';
  version: 1;
  exportedAt: string;
  folder: {
    name: string;
  };
  games: StudioFolderGameEntry[];
}

export function serializeFolderArchive(
  folder: FolderRecord,
  folderGames: GameRecord[]
): string {
  const archive: GobanStudioFolderArchive = {
    format: 'goban-studio-folder',
    version: 1,
    exportedAt: new Date().toISOString(),
    folder: {
      name: folder.name,
    },
    games: folderGames.map((g) => ({
      name: g.name,
      sgf: serializeSgf(g),
      game: g,
    })),
  };
  return JSON.stringify(archive, null, 2);
}

export function parseFolderArchive(
  text: string,
  fallbackFolderName = 'Imported Folder'
): { folder: FolderRecord; games: GameRecord[] } {
  const data = JSON.parse(text) as Partial<GobanStudioFolderArchive>;
  if (data.format !== 'goban-studio-folder' || !Array.isArray(data.games)) {
    throw new Error('Invalid .gstudio folder archive.');
  }

  const newFolderId = createId('folder');
  const folder: FolderRecord = {
    id: newFolderId,
    name: data.folder?.name?.trim() || fallbackFolderName,
    createdAt: Date.now(),
    isExpanded: true,
  };

  const importedGames: GameRecord[] = [];
  for (const entry of data.games) {
    if (
      entry?.game &&
      typeof entry.game.rootId === 'string' &&
      entry.game.nodes &&
      entry.game.nodes[entry.game.rootId]
    ) {
      importedGames.push({
        ...entry.game,
        id: createId('game'),
        folderId: newFolderId,
        updatedAt: Date.now(),
      });
    } else if (typeof entry?.sgf === 'string') {
      const parsed = parseSgf(entry.sgf, newFolderId, entry.name || 'Imported Board');
      importedGames.push(parsed);
    }
  }

  return { folder, games: importedGames };
}
