import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { BoardSize, FolderRecord } from '../types/goban';
import { getNextNumberedName } from '../lib/defaultLibrary';

interface NewGameModalProps {
  isOpen: boolean;
  folders: FolderRecord[];
  existingGameNames: string[];
  defaultFolderId: string;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    size: BoardSize;
    folderId: string;
    blackPlayer: string;
    whitePlayer: string;
    blackRank?: string;
    whiteRank?: string;
    komi: number;
  }) => void;
}

export const NewGameModal: React.FC<NewGameModalProps> = ({
  isOpen,
  folders,
  existingGameNames,
  defaultFolderId,
  onClose,
  onCreate,
}) => {
  const defaultGameName = useMemo(
    () => getNextNumberedName('Game', existingGameNames),
    [existingGameNames]
  );

  const [name, setName] = useState(defaultGameName);
  const [size, setSize] = useState<BoardSize>(19);
  const [folderId, setFolderId] = useState(defaultFolderId);
  const [blackPlayer, setBlackPlayer] = useState('Black');
  const [whitePlayer, setWhitePlayer] = useState('White');
  const [blackRank, setBlackRank] = useState('');
  const [whiteRank, setWhiteRank] = useState('');
  const [komi, setKomi] = useState('6.5');

  useEffect(() => {
    if (isOpen) {
      setName(defaultGameName);
      setFolderId(defaultFolderId);
    }
  }, [isOpen, defaultGameName, defaultFolderId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      name: name.trim() || defaultGameName,
      size,
      folderId: folders.some((f) => f.id === folderId) ? folderId : folders[0]?.id ?? defaultFolderId,
      blackPlayer: blackPlayer.trim() || 'Black',
      whitePlayer: whitePlayer.trim() || 'White',
      blackRank: blackRank.trim() || undefined,
      whiteRank: whiteRank.trim() || undefined,
      komi: Number.isNaN(Number(komi)) ? 6.5 : Number(komi),
    });
    setName('');
    setBlackRank('');
    setWhiteRank('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-game-title"
    >
      <div className="bg-white border border-[#E4E2DC] rounded-xl shadow-lg w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 id="new-game-title" className="text-base font-semibold text-[#1C1B18]">
            Create New Teaching Board
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#767268] hover:text-[#1C1B18] hover:bg-[#F4F3EF] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-medium text-[#57554E] mb-1">
              Board / Lesson Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              placeholder={defaultGameName}
              autoFocus
              className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57554E] mb-1">
              Goban Grid Size
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([9, 13, 19] as BoardSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSize(sz)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                    size === sz
                      ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                      : 'bg-white text-[#3A3832] border-[#E4E2DC] hover:bg-[#F4F3EF]'
                  }`}
                >
                  {sz} × {sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57554E] mb-1">
              Folder
            </label>
            <select
              value={folders.some((f) => f.id === folderId) ? folderId : ''}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
            >
              {folders.length === 0 ? (
                <option value="">Folder 1 (created automatically)</option>
              ) : (
                folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="block text-xs font-medium text-[#57554E]">
                Black Player &amp; Rank
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={blackPlayer}
                  onChange={(e) => setBlackPlayer(e.target.value)}
                  placeholder="Black"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
                />
                <input
                  type="text"
                  value={blackRank}
                  onChange={(e) => setBlackRank(e.target.value)}
                  placeholder="Rank"
                  className="w-16 px-2 py-1.5 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="block text-xs font-medium text-[#57554E]">
                White Player &amp; Rank
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={whitePlayer}
                  onChange={(e) => setWhitePlayer(e.target.value)}
                  placeholder="White"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
                />
                <input
                  type="text"
                  value={whiteRank}
                  onChange={(e) => setWhiteRank(e.target.value)}
                  placeholder="Rank"
                  className="w-16 px-2 py-1.5 text-sm bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57554E] mb-1">
              Komi
            </label>
            <input
              type="number"
              step="0.5"
              value={komi}
              onChange={(e) => setKomi(e.target.value)}
              className="w-28 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-[#F9F8F5] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#57554E] hover:text-[#1C1B18] rounded-lg hover:bg-[#F4F3EF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1C1B18] hover:bg-[#34322D] rounded-lg cursor-pointer"
            >
              Create Board
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
