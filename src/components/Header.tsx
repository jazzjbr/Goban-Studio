import React from 'react';
import { FolderDown, FileDown } from 'lucide-react';

interface HeaderProps {
  onOpenLibrary: () => void;
  onFocusTools: () => void;
  onFocusTree: () => void;
  onTriggerImportSgf: () => void;
  onExportSgf: () => void;
  onExportFolder: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenLibrary,
  onFocusTools,
  onFocusTree,
  onTriggerImportSgf,
  onExportSgf,
  onExportFolder,
}) => {
  return (
    <header className="h-12 bg-white border-b border-[#E4E2DC] px-5 flex items-center justify-between gap-6 shrink-0">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
        }}
        className="text-lg font-bold tracking-tight text-[#1C1B18] whitespace-nowrap shrink-0"
      >
        Goban Studio
      </a>

      <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57554E]">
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

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onExportFolder}
          title="Save whole active folder with all games & variations (.gstudio)"
          className="px-3 py-1.5 text-xs font-semibold text-[#1E40AF] bg-white border border-[#D4DCEB] hover:bg-[#1E40AF]/8 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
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
