import React from 'react';
import { FolderDown, FileDown, Grid3X3, Volume2, VolumeX } from 'lucide-react';

interface HeaderProps {
  onOpenLibrary: () => void;
  onFocusTools: () => void;
  onFocusTree: () => void;
  onTriggerImportSgf: () => void;
  onExportSgf: () => void;
  onExportFolder: () => void;
  canExportFolder?: boolean;
  showCoords: boolean;
  onToggleCoords: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenLibrary,
  onFocusTools,
  onFocusTree,
  onTriggerImportSgf,
  onExportSgf,
  onExportFolder,
  canExportFolder = true,
  showCoords,
  onToggleCoords,
  soundEnabled,
  onToggleSound,
}) => {
  return (
    <header className="h-12 bg-white border-b border-[#E4E2DC] px-4 lg:px-5 flex items-center justify-between gap-3 shrink-0">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
        }}
        className="text-lg font-bold tracking-tight text-[#1C1B18] whitespace-nowrap shrink-0"
      >
        Goban Studio
      </a>

      <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-[#57554E]">
        <button
          type="button"
          onClick={onOpenLibrary}
          className="hover:text-[#1C1B18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Library
        </button>
        <button
          type="button"
          onClick={onFocusTools}
          className="hover:text-[#1C1B18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Board Tools
        </button>
        <button
          type="button"
          onClick={onFocusTree}
          className="hover:text-[#1C1B18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Variation Tree
        </button>
        <button
          type="button"
          onClick={onTriggerImportSgf}
          className="hover:text-[#1C1B18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open File
        </button>
      </nav>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleCoords}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
            showCoords
              ? 'bg-[#1C1B18] text-white border-[#1C1B18]'
              : 'bg-white text-[#4A473F] border-[#E4E2DC] hover:bg-[#F4F3EF]'
          }`}
          title="Toggle board coordinates"
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span>Coords</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E4E2DC] bg-white text-[#4A473F] hover:bg-[#F4F3EF] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          title={soundEnabled ? 'Mute stone sound' : 'Enable stone sound'}
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-[#8A857B]" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? 'Sound' : 'Muted'}</span>
        </button>

        <span className="w-px h-4 bg-[#E4E2DC] mx-0.5 hidden sm:inline-block" aria-hidden="true" />

        <button
          type="button"
          onClick={onExportFolder}
          disabled={!canExportFolder}
          title={
            canExportFolder
              ? 'Save whole active folder with all games & variations (.gstudio)'
              : 'Create or open a folder first'
          }
          className="px-3 py-1.5 text-xs font-semibold text-[#1E40AF] bg-white border border-[#D4DCEB] hover:bg-[#1E40AF]/8 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
        >
          <FolderDown className="w-3.5 h-3.5" />
          <span>Save Folder (.gstudio)</span>
        </button>
        <button
          type="button"
          onClick={onExportSgf}
          title="Save current board as single .sgf file"
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1C1B18] hover:bg-[#34322D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>Save SGF</span>
        </button>
      </div>
    </header>
  );
};
