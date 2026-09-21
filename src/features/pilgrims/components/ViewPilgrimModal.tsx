import React, { useState } from 'react';
import { Pilgrim } from '@/types';
import { formatIdType } from '@/utils/validators';
import { formatDateReadable } from '@/utils/dateTime';
import { X, Eye, EyeOff, Edit3, ShieldCheck, CheckCircle2, User } from 'lucide-react';

interface ViewPilgrimModalProps {
  isOpen: boolean;
  pilgrim: Pilgrim | null;
  onClose: () => void;
  onEdit: (pilgrim: Pilgrim) => void;
}

export const ViewPilgrimModal: React.FC<ViewPilgrimModalProps> = ({
  isOpen,
  pilgrim,
  onClose,
  onEdit,
}) => {
  const [revealId, setRevealId] = useState(false);

  if (!isOpen || !pilgrim) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-200/70 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-amber-950 font-semibold text-sm">
            <User className="w-4 h-4 text-amber-700" />
            <span>Pilgrim Booking Details</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-amber-100/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 space-y-3.5 text-xs">
          {/* Devotee Name & Status */}
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">{pilgrim.fullName}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {pilgrim.age} years • <span className="capitalize">{pilgrim.gender}</span>
              </p>
            </div>
            {pilgrim.isActive ? (
              <span className="inline-flex items-center space-x-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" />
                <span>Active</span>
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                Inactive
              </span>
            )}
          </div>

          {/* 5 Core TTD Details Card */}
          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Photo ID Proof:</span>
              <span className="font-semibold text-slate-800">{formatIdType(pilgrim.idType)}</span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
              <span className="text-slate-500">Photo ID Number:</span>
              <div className="flex items-center space-x-1.5">
                <span className="font-mono font-bold text-slate-900 text-xs">
                  {revealId
                    ? pilgrim.idNumber
                    : pilgrim.idNumber.length > 4
                    ? `•••• •••• ${pilgrim.idNumber.replace(/\s+/g, '').slice(-4)}`
                    : '••••'}
                </span>
                <button
                  type="button"
                  onClick={() => setRevealId(!revealId)}
                  className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
                  title={revealId ? 'Hide ID number' : 'Show complete ID number'}
                >
                  {revealId ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Privacy Note */}
          <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 bg-amber-50/60 p-2 rounded border border-amber-200/50">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>Stored strictly locally on your device for booking preparation.</span>
          </div>

          {/* Metadata timestamps */}
          <div className="text-[10px] text-slate-400 space-y-0.5 border-t border-slate-100 pt-2">
            <div>Created: {formatDateReadable(pilgrim.createdAt)}</div>
            <div>Updated: {formatDateReadable(pilgrim.updatedAt)}</div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(pilgrim);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>
    </div>
  );
};
