import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownCircle, GitBranch, X } from 'lucide-react';
import { DemoteAlternative } from '../lib/variationTree';

interface DemoteBranchModalProps {
  isOpen: boolean;
  alternatives: DemoteAlternative[];
  onClose: () => void;
  onConfirm: (replacementBranchStartId: string) => void;
}

export const DemoteBranchModal: React.FC<DemoteBranchModalProps> = ({
  isOpen,
  alternatives,
  onClose,
  onConfirm,
}) => {
  const [selectedId, setSelectedId] = useState<string>(alternatives[0]?.branchStartId ?? '');

  useEffect(() => {
    if (isOpen) {
      setSelectedId(alternatives[0]?.branchStartId ?? '');
    }
  }, [isOpen, alternatives]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demote-branch-title"
    >
      <div className="bg-white border border-[#E4E2DC] rounded-xl shadow-lg w-full max-w-md p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ArrowDownCircle className="w-4 h-4 text-[#1E40AF]" />
            <h2 id="demote-branch-title" className="text-sm font-semibold text-[#1C1B18]">
              Demote Main Line to Sub-line
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#767268] hover:text-[#1C1B18] hover:bg-[#F4F3EF] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {alternatives.length === 0 ? (
          <div className="flex flex-col gap-4">
            <div className="p-3 rounded-lg bg-[#FEF9EE] border border-[#E5C98B] text-xs text-[#57421B] leading-relaxed">
              Demotion cannot proceed because there is currently no alternative Sub-line branching from the Main Line to take its place. Create a Sub-line from any move first, then select it as the replacement Main Line.
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1C1B18] hover:bg-[#34322D] rounded-lg cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-[#57554E] leading-relaxed">
              Select which existing Sub-line will become the new Main Line. The current Main Line and all nested variations will remain intact as a Sub-line.
            </p>

            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto studio-scroll">
              {alternatives.map((alt) => {
                const isSelected = selectedId === alt.branchStartId;
                return (
                  <button
                    key={alt.branchStartId}
                    type="button"
                    onClick={() => setSelectedId(alt.branchStartId)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1E40AF]/10 border-[#1E40AF] text-[#1C1B18]'
                        : 'bg-[#FAF9F6] border-[#E4E2DC] text-[#3A3832] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GitBranch className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                      {alt.moveColor && (
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                            alt.moveColor === 'B'
                              ? 'bg-[#1C1B18] border-black/40'
                              : 'bg-white border-[#767268]'
                          }`}
                        />
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold truncate">{alt.label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#767268]">
                          Starts {alt.moveCoord} · forks from move #{alt.forkMoveNum}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-[#1E40AF]' : 'border-[#C8C4B8]'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-[#1E40AF]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-[#57554E] hover:text-[#1C1B18] rounded-lg hover:bg-[#F4F3EF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedId}
                onClick={() => {
                  if (selectedId) onConfirm(selectedId);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-40 rounded-lg cursor-pointer"
              >
                Demote &amp; Swap Main Line
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface DeleteBranchModalProps {
  isOpen: boolean;
  branchLabel: string;
  moveCoord: string;
  descendantCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export const DeleteBranchModal: React.FC<DeleteBranchModalProps> = ({
  isOpen,
  branchLabel,
  moveCoord,
  descendantCount,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-branch-title"
    >
      <div className="bg-white border border-[#E4E2DC] rounded-xl shadow-lg w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-[#DC2626]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <h2 id="delete-branch-title" className="text-sm font-semibold text-[#1C1B18]">
              Delete Branch?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#767268] hover:text-[#1C1B18] hover:bg-[#F4F3EF] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#57554E] leading-relaxed mb-4">
          This will delete <strong className="text-[#1C1B18]">{branchLabel}</strong> ({moveCoord}) and{' '}
          <strong className="text-[#1C1B18] tabular-nums">{descendantCount}</strong>{' '}
          {descendantCount === 1 ? 'move' : 'total moves & nested variations'} under it. You can restore it with Undo.
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-[#57554E] hover:text-[#1C1B18] rounded-lg hover:bg-[#F4F3EF] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg cursor-pointer"
          >
            Delete Branch
          </button>
        </div>
      </div>
    </div>
  );
};

interface RenameBranchModalProps {
  isOpen: boolean;
  initialName: string;
  moveCoord: string;
  onClose: () => void;
  onConfirm: (newName: string) => void;
}

export const RenameBranchModal: React.FC<RenameBranchModalProps> = ({
  isOpen,
  initialName,
  moveCoord,
  onClose,
  onConfirm,
}) => {
  const [draft, setDraft] = useState(initialName);

  useEffect(() => {
    if (isOpen) {
      setDraft(initialName);
    }
  }, [isOpen, initialName]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(draft);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-branch-title"
    >
      <div className="bg-white border border-[#E4E2DC] rounded-xl shadow-lg w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 id="rename-branch-title" className="text-sm font-semibold text-[#1C1B18]">
            Rename Branch ({moveCoord})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#767268] hover:text-[#1C1B18] hover:bg-[#F4F3EF] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="e.g. Variation A, Pincer Joseki..."
            autoFocus
            className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#1E40AF]"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#57554E] hover:text-[#1C1B18] rounded-lg hover:bg-[#F4F3EF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1C1B18] hover:bg-[#34322D] rounded-lg cursor-pointer"
            >
              Save Name
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
