import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Check,
  X,
  PanelLeftClose,
} from 'lucide-react';
import { FolderRecord, GameRecord } from '../types/goban';

interface LibraryPanelProps {
  folders: FolderRecord[];
  games: GameRecord[];
  activeGameId: string;
  onSelectGame: (gameId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onOpenNewGameModal: (folderId: string) => void;
  onRenameGame: (gameId: string, name: string) => void;
  onDeleteGame: (gameId: string) => void;
  onMoveGameToFolder: (gameId: string, folderId: string) => void;
  onTriggerImportSgf: () => void;
  onHide: () => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  folders,
  games,
  activeGameId,
  onSelectGame,
  onToggleFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenNewGameModal,
  onRenameGame,
  onDeleteGame,
  onMoveGameToFolder,
  onTriggerImportSgf,
  onHide,
  panelRef,
}) => {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editingGameName, setEditingGameName] = useState('');

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim());
    }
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
      ref={panelRef}
      className="bg-white border border-[#E4E2DC] rounded-xl flex flex-col w-full lg:w-[272px] shrink-0 overflow-hidden"
    >
      {/* Library Header */}
      <div className="px-4 py-3 border-b border-[#ECEAE4] flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-[#1C1B18] tracking-wide">
          Folders &amp; Games
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCreatingFolder(true)}
            className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
            title="New Folder"
            aria-label="New Folder"
          >
            <FolderPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenNewGameModal(folders[0]?.id ?? 'folder_opening')}
            className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
            title="New Board"
            aria-label="New Board"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onHide}
            className="p-1.5 rounded-md text-[#57554E] hover:text-[#1C1B18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
            title="Hide Folders & Games"
            aria-label="Hide Folders & Games"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline New Folder Input */}
      {creatingFolder && (
        <form
          onSubmit={handleCreateFolderSubmit}
          className="px-3 py-2 bg-[#F9F8F5] border-b border-[#ECEAE4] flex items-center gap-1.5"
        >
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name..."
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

      {/* Folder & Game Tree */}
      <div className="flex-1 overflow-y-auto studio-scroll p-2 flex flex-col gap-1">
        {folders.map((folder) => {
          const folderGames = games.filter((g) => g.folderId === folder.id);
          const isExpanded = folder.isExpanded !== false;
          const isEditingFolder = editingFolderId === folder.id;

          return (
            <div key={folder.id} className="flex flex-col">
              {/* Folder Row */}
              <div className="group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg hover:bg-[#F5F4F0] transition-colors">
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
                      <FolderOpen className="w-4 h-4 text-[#B88B44] shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-[#B88B44] shrink-0" />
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
                    {folders.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder.id)}
                        className="p-1 rounded text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                        title="Delete Folder"
                        aria-label="Delete Folder"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Games inside Folder */}
              {isExpanded && (
                <div className="pl-4 flex flex-col gap-0.5 mt-0.5 mb-1">
                  {folderGames.length === 0 ? (
                    <div className="px-3 py-1.5 text-[11px] text-[#8A857B]">
                      Empty folder
                    </div>
                  ) : (
                    folderGames.map((g) => {
                      const isActive = g.id === activeGameId;
                      const isEditingGame = editingGameId === g.id;
                      const nodeCount = Math.max(0, Object.keys(g.nodes).length - 1);

                      return (
                        <div
                          key={g.id}
                          className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg transition-colors ${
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
                                  isActive ? 'font-semibold text-[#1E40AF]' : 'font-medium text-[#1C1B18]'
                                }`}
                              >
                                {g.name}
                              </span>
                              <span className="text-[11px] text-[#767268] font-mono tabular-nums flex items-center gap-1.5">
                                <span>{g.size}×{g.size}</span>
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
                                  className="text-[10px] bg-white border border-[#E4E2DC] rounded px-1 py-0.5 text-[#57554E] max-w-[60px] cursor-pointer"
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
                              {games.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteGame(g.id)}
                                  className="p-1 rounded text-[#767268] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                                  title="Delete Board"
                                  aria-label="Delete Board"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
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

      {/* Drag & Drop SGF Footer */}
      <div className="p-3 border-t border-[#ECEAE4] bg-[#FAF9F6]">
        <button
          type="button"
          onClick={onTriggerImportSgf}
          className="w-full py-2.5 px-3 border border-dashed border-[#C7C2B6] hover:border-[#1E40AF] hover:bg-[#1E40AF]/5 rounded-lg flex items-center justify-center gap-2 text-xs font-medium text-[#4A473F] hover:text-[#1E40AF] transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Open or Drop .SGF File</span>
        </button>
      </div>
    </aside>
  );
};
