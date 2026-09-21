import React, { useState } from 'react';
import {
  Pilgrim,
  BookingGeneralDetails,
  BookingHistoryEntry,
  BookingHistoryFormData,
  TTD_SERVICE_RULES,
} from '@/types';
import {
  evaluateOverallPilgrimEligibility,
} from '@/services/eligibilityService';
import { formatIdType, maskIdNumber } from '@/utils/validators';
import { formatDateReadable } from '@/utils/dateTime';
import { BookingHistoryModal } from './BookingHistoryModal';
import {
  X,
  Plus,
  Trash2,
  Edit3,
  ShieldCheck,
  Calendar,
  Clock,
} from 'lucide-react';

interface PilgrimEligibilityModalProps {
  isOpen: boolean;
  pilgrim: Pilgrim | null;
  history: BookingHistoryEntry[];
  accountDetails?: BookingGeneralDetails;
  onClose: () => void;
  onSaveHistory: (data: BookingHistoryFormData, id?: string) => Promise<void>;
  onDeleteHistory: (id: string) => Promise<void>;
}

export const PilgrimEligibilityModal: React.FC<PilgrimEligibilityModalProps> = ({
  isOpen,
  pilgrim,
  history,
  accountDetails,
  onClose,
  onSaveHistory,
  onDeleteHistory,
}) => {
  const [isAddHistoryOpen, setIsAddHistoryOpen] = useState(false);
  const [editingHistory, setEditingHistory] = useState<BookingHistoryEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!isOpen || !pilgrim) return null;

  // Mask sensitive values
  const maskedId = maskIdNumber(pilgrim.idNumber, pilgrim.idType);
  const pilgrimEmail = pilgrim.email || accountDetails?.email || '';
  const maskedEmail = pilgrimEmail
    ? pilgrimEmail.replace(/(.{2})(.*)(?=@)/, (_gp, a, b) => `${a}${'•'.repeat(Math.max(b.length, 3))}`)
    : 'Not provided';
  const pilgrimMobile = pilgrim.mobileNumber || accountDetails?.mobileNumber || '';
  const maskedMobile = pilgrimMobile
    ? pilgrimMobile.length > 4
      ? '••••••' + pilgrimMobile.slice(-4)
      : '••••'
    : 'Not provided';

  // Pilgrim's history entries
  const pilgrimHistory = history.filter((h) => h.pilgrimId === pilgrim.id);

  // Overall status
  const overall = evaluateOverallPilgrimEligibility(
    pilgrim,
    TTD_SERVICE_RULES,
    history,
    accountDetails
  );

  const handleDelete = async (id: string) => {
    try {
      await onDeleteHistory(id);
      setDeletingId(null);
    } catch (err) {
      console.error('Failed to delete history record:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-xs">
        {/* Header */}
        <div className="px-4 py-3 bg-amber-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4" />
            <div>
              <h3 className="font-bold text-xs">Pilgrim Eligibility & History</h3>
              <p className="text-[10px] text-amber-100">{pilgrim.fullName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-amber-100 hover:text-white hover:bg-amber-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* Top Devotee Summary Card */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-bold text-sm text-slate-900">{pilgrim.fullName}</h4>
                <div className="text-[11px] text-slate-500 mt-0.5 space-x-1.5">
                  <span>{pilgrim.age} yrs</span>
                  <span>•</span>
                  <span className="capitalize">{pilgrim.gender}</span>
                  <span>•</span>
                  <span>{formatIdType(pilgrim.idType)}: {maskedId}</span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] border font-semibold ${overall.badgeStyle}`}
              >
                {overall.overallStatusLabel}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-200/60 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div>
                <span className="text-slate-400">Mobile: </span>
                <span className="font-mono">{maskedMobile}</span>
              </div>
              <div>
                <span className="text-slate-400">Email: </span>
                <span className="font-mono">{maskedEmail}</span>
              </div>
            </div>
          </div>

          {/* Service Cooldown Matrix */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h4 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Service Cooldown Status (8 Services)</span>
              </h4>
            </div>

            <div className="space-y-1.5">
              {overall.serviceResults.map((res) => (
                <div
                  key={res.serviceId}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between"
                >
                  <div className="space-y-0.5 max-w-[65%]">
                    <div className="font-semibold text-slate-900 text-xs">{res.serviceName}</div>
                    <div className="text-[10.5px] text-slate-500 flex items-center space-x-2">
                      {res.lastBookedDate || res.lastBookingDate ? (
                        <span>Last Booked: {formatDateReadable(res.lastBookedDate || res.lastBookingDate!)}</span>
                      ) : (
                        <span>No history recorded</span>
                      )}
                      {res.cooldownDays && (
                        <>
                          <span>•</span>
                          <span>{res.cooldownDays}d rule</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end space-y-1">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] border font-medium ${res.badgeStyle}`}
                    >
                      {res.statusLabel}
                    </span>
                    {res.statusCode === 'COOLDOWN_ACTIVE' && (
                      <span className="text-[10px] text-rose-700 font-bold">
                        {res.remainingDays} days left
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Booking History Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Recorded Seva & Booking History ({pilgrimHistory.length})</span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  setEditingHistory(null);
                  setIsAddHistoryOpen(true);
                }}
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold flex items-center space-x-1 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Booking</span>
              </button>
            </div>

            {pilgrimHistory.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1.5">
                <Calendar className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-slate-600 font-semibold text-xs">No previous bookings recorded</div>
                <p className="text-[11px] text-slate-400">
                  Record past sevas or darshans to calculate remaining cooldown periods.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {pilgrimHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 flex items-start justify-between"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900 text-xs">{item.serviceName}</div>
                      <div className="text-[10.5px] text-slate-500">
                        Booked Date: {formatDateReadable(item.bookedDate || item.visitDate || item.bookingDate || '')}
                        {item.cooldownDays && ` • ${item.cooldownDays}d cooldown`}
                      </div>
                      {item.notes && (
                        <p className="text-[10px] text-slate-500 italic mt-0.5">"{item.notes}"</p>
                      )}
                    </div>

                    <div className="flex items-center space-x-1 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHistory(item);
                          setIsAddHistoryOpen(true);
                        }}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
                        title="Edit record"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(item.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete record"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Notice */}
        <div className="px-4 py-2 bg-slate-100/90 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500 shrink-0">
          <span>Advisory calculation based on saved local history. Not an official TTD guarantee.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-white border border-slate-300 hover:bg-slate-50 rounded text-slate-700 font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {/* Add / Edit Booking History Modal */}
      {isAddHistoryOpen && (
        <BookingHistoryModal
          isOpen={isAddHistoryOpen}
          initialEntry={editingHistory}
          pilgrim={pilgrim}
          onClose={() => {
            setIsAddHistoryOpen(false);
            setEditingHistory(null);
          }}
          onSave={onSaveHistory}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deletingId && (
        <div className="fixed inset-0 z-60 bg-slate-900/40 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 p-4 max-w-xs w-full space-y-3 text-xs">
            <h4 className="font-bold text-slate-900">Delete Booking Record?</h4>
            <p className="text-slate-600 text-[11px]">
              This will remove this previous booking entry. The pilgrim profile will not be affected.
            </p>
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deletingId)}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
