import React, { useState, useEffect } from 'react';
import { Pilgrim, PilgrimGroup, PilgrimGroupFormData } from '@/types';
import { X, Users, UserCheck, AlertCircle } from 'lucide-react';
import { formatIdType, maskIdNumber } from '@/utils/validators';

interface GroupModalProps {
  isOpen: boolean;
  initialGroup?: PilgrimGroup | null;
  existingGroups?: PilgrimGroup[];
  pilgrims: Pilgrim[];
  onClose: () => void;
  onSave: (data: PilgrimGroupFormData) => Promise<void>;
}

export const GroupModal: React.FC<GroupModalProps> = ({
  isOpen,
  initialGroup,
  existingGroups = [],
  pilgrims,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPilgrimIds, setSelectedPilgrimIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pilgrimSearch, setPilgrimSearch] = useState('');

  useEffect(() => {
    if (initialGroup) {
      setName(initialGroup.name);
      setDescription(initialGroup.description || '');
      setSelectedPilgrimIds(new Set(initialGroup.pilgrimIds));
    } else {
      setName('');
      setDescription('');
      setSelectedPilgrimIds(new Set());
    }
    setError(null);
    setPilgrimSearch('');
  }, [initialGroup, isOpen]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialGroup);

  const togglePilgrim = (id: string) => {
    setSelectedPilgrimIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Group name is required.');
      return;
    }

    if (trimmedName.length > 50) {
      setError('Group name cannot exceed 50 characters.');
      return;
    }

    // Check for duplicate group names (case-insensitive)
    const duplicate = existingGroups.find(
      (g) => g.id !== initialGroup?.id && g.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setError(`A group named "${duplicate.name}" already exists.`);
      return;
    }

    // Order preservation: Keep existing group order, append newly checked members
    const orderedIds: string[] = [];
    if (initialGroup?.pilgrimIds) {
      for (const id of initialGroup.pilgrimIds) {
        if (selectedPilgrimIds.has(id)) {
          orderedIds.push(id);
        }
      }
    }
    for (const id of selectedPilgrimIds) {
      if (!orderedIds.includes(id)) {
        orderedIds.push(id);
      }
    }

    try {
      setIsSubmitting(true);
      await onSave({
        name: trimmedName,
        description: description.trim() || undefined,
        pilgrimIds: orderedIds,
      });
      onClose();
    } catch (err) {
      console.error('Failed to save group:', err);
      setError('Failed to save group. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-200/70 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-amber-950 font-semibold text-sm">
            {isEditing ? (
              <>
                <UserCheck className="w-4 h-4 text-amber-700" />
                <span>Edit Pilgrim Group</span>
              </>
            ) : (
              <>
                <Users className="w-4 h-4 text-amber-700" />
                <span>Create Pilgrim Group</span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-amber-100/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
          {error && (
            <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 flex items-center space-x-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Group Name */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Group Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Family, Parents, December Batch"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Immediate family members"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200"
            />
          </div>

          {/* Select Pilgrims Checklist */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold text-slate-700">
                Select Pilgrims ({selectedPilgrimIds.size} selected)
              </label>
            </div>

            {pilgrims.length > 5 && (
              <div className="mb-2">
                <input
                  type="text"
                  placeholder="Filter pilgrims by name..."
                  value={pilgrimSearch}
                  onChange={(e) => setPilgrimSearch(e.target.value)}
                  className="w-full px-2 py-1 text-[11px] border border-slate-200 rounded bg-white text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-amber-500"
                />
              </div>
            )}

            {pilgrims.length === 0 ? (
              <p className="text-slate-400 italic bg-slate-50 p-3 rounded border border-slate-200 text-center">
                No pilgrims found. Add pilgrim profiles first.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-slate-50/50">
                {pilgrims
                  .filter((p) =>
                    !pilgrimSearch.trim() ||
                    p.fullName.toLowerCase().includes(pilgrimSearch.toLowerCase().trim())
                  )
                  .map((pilgrim) => {
                  const isChecked = selectedPilgrimIds.has(pilgrim.id);
                  return (
                    <label
                      key={pilgrim.id}
                      className="flex items-center space-x-2.5 p-2 hover:bg-amber-50/60 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePilgrim(pilgrim.id)}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {pilgrim.fullName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {pilgrim.age} yrs • {formatIdType(pilgrim.idType)} ({maskIdNumber(pilgrim.idType, pilgrim.idNumber)})
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              {isSubmitting
                ? isEditing
                  ? 'Updating...'
                  : 'Creating...'
                : isEditing
                ? 'Update Group'
                : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
