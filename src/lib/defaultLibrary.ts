import { FolderRecord, GameRecord } from '../types/goban';
import { createId } from './goEngine';
import { parseSgf } from './sgf';

const JOSEKI_19_SGF = `(;FF[4]GM[1]SZ[19]GN[3-4 Point Low Approach Joseki]PB[Black]PW[White]KM[6.5]
C[Classic 3-4 point (Komoku) teaching sequence. Step through or inspect the variation branches.]
;B[qd]C[Black plays the 3-4 point (Komoku) at R16.]
;W[oc]C[White approaches low at P17.]
(;B[pe]LB[qf:A][md:B]C[Black extends solidly to Q15. Next, White commonly plays A or B.]
;W[md]C[White makes a two-space extension to N16.]
;B[qf]TR[qd][pe][qf]C[Black settles with the solid corner enclosure.])
(;B[md]C[Variation B: Black pincers high at N16.]
;W[qe]C[White attaches at R15 to seek counter-play.]
;B[pe]
;W[pf]
;B[oe]
;W[qf]C[Standard fighting variation leading to an even exchange.]))`;

const TSUMEGO_9_SGF = `(;FF[4]GM[1]SZ[9]GN[Corner L-Group Life & Death]PB[Black]PW[White]KM[0]
AB[aa][ba][ca][da][eb][ec][dc][cc][bc]
AW[ea][fa][fb][fc][fd][ed][dd][cd][bd][ad]
TR[ca][da]
C[Black to play and live in the corner, or White to kill. Explore the two main branches.]
(;B[ab]C[Correct! Playing at A8 creates two eyes cleanly.])
(;B[bb]C[Incorrect: White plays A8 (B[bb] -> W[ab]) and reduces Black to a dead shape.]
;W[ab]MA[ab]C[White's vital point at A8 kills the group.]))`;

const MIDDLE_13_SGF = `(;FF[4]GM[1]SZ[13]GN[13x13 Opening & Territory Balance]PB[Black]PW[White]KM[6.5]
C[13x13 teaching board comparing 4-4 and 3-4 corner frameworks.]
;B[jj];W[dd];B[dj];W[jd]
;B[cf];W[fc];B[jc];W[gc]
SQ[jj][jc]CR[dd][fc]
C[Notice how Black balances center influence while White secures the top-left territory.])`;

export function createInitialLibrary(): {
  folders: FolderRecord[];
  games: GameRecord[];
} {
  const folder1Id = 'folder_opening';
  const folder2Id = 'folder_tsumego';
  const folder3Id = 'folder_13x13';

  const folders: FolderRecord[] = [
    { id: folder1Id, name: 'Opening & Joseki', createdAt: Date.now() - 3000, isExpanded: true },
    { id: folder2Id, name: 'Life & Death (Tsumego)', createdAt: Date.now() - 2000, isExpanded: true },
    { id: folder3Id, name: '13x13 Lessons', createdAt: Date.now() - 1000, isExpanded: true },
  ];

  const g1 = parseSgf(JOSEKI_19_SGF, folder1Id, '3-4 Point Low Approach Joseki');
  const g2 = parseSgf(TSUMEGO_9_SGF, folder2Id, 'Corner L-Group Life & Death');
  const g3 = parseSgf(MIDDLE_13_SGF, folder3Id, '13x13 Opening & Territory Balance');

  return { folders, games: [g1, g2, g3] };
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
