import React from 'react';
import { Pilgrim } from '@/types';
import { formatIdType, maskIdNumber } from '@/utils/validators';
import { Eye, Edit3, Trash2, CheckCircle2 } from 'lucide-react';

interface PilgrimCardProps {
  pilgrim: Pilgrim;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onView: (pilgrim: Pilgrim) => void;
  onEdit: (pilgrim: Pilgrim) => void;
  onDelete: (id: string) => void;
}

export const PilgrimCard: React.FC<PilgrimCardProps> = ({
  pilgrim,
  isSelected,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
}) => {
  return (
    <div
      className={`rounded-xl border transition-all p-3 shadow-xs ${
        isSelected
          ? 'bg-amber-50/50 border-amber-400 ring-1 ring-amber-300'
          : 'bg-white border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        {/* Checkbox and Info */}
        <div className="flex items-start space-x-2.5 flex-1 min-w-0">
          <input
            type="checkbox"
            id={`select-${pilgrim.id}`}
            aria-label={`Select ${pilgrim.fullName} for booking`}
            checked={isSelected}
            onChange={() => onToggleSelect(pilgrim.id)}
            className="mt-1 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <label
                htmlFor={`select-${pilgrim.id}`}
                className="font-bold text-slate-900 text-xs truncate cursor-pointer hover:text-amber-800"
              >
                {pilgrim.fullName}
              </label>

              {pilgrim.isActive ? (
                <span className="inline-flex items-center space-x-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  <span>Active</span>
                </span>
              ) : (
                <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                  Inactive
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 mt-0.5">
              <span className="font-medium text-slate-700">{pilgrim.age} yrs</span> •{' '}
              <span className="capitalize">{pilgrim.gender}</span>
            </p>

            {/* Masked ID Badge (Privacy-conscious) */}
            <div className="mt-1.5 flex items-center space-x-1.5">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                <span className="text-slate-500 mr-1">{formatIdType(pilgrim.idType)}:</span>
                <span className="font-mono font-semibold text-slate-800 tracking-wider">
                  {maskIdNumber(pilgrim.idType, pilgrim.idNumber)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Card Actions: View, Edit, Delete */}
        <div className="flex items-center space-x-1 shrink-0 pt-0.5">
          <button
            onClick={() => onView(pilgrim)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onEdit(pilgrim)}
            className="text-slate-400 hover:text-amber-700 p-1 rounded hover:bg-amber-50 transition-colors"
            title="Edit Pilgrim"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              if (confirm(`Delete Pilgrim?\n\nAre you sure you want to delete ${pilgrim.fullName}?`)) {
                onDelete(pilgrim.id);
              }
            }}
            className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors"
            title="Delete Pilgrim"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
