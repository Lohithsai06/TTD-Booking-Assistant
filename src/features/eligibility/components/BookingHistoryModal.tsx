import React, { useState, useEffect } from 'react';
import {
  BookingHistoryEntry,
  BookingHistoryFormData,
  TTDServiceRule,
  TTD_SERVICE_RULES,
  Pilgrim,
} from '@/types';
import { X, Calendar, AlertCircle } from 'lucide-react';

interface BookingHistoryModalProps {
  isOpen: boolean;
  initialEntry?: BookingHistoryEntry | null;
  pilgrim?: Pilgrim | null; // null if account-level booking
  onClose: () => void;
  onSave: (data: BookingHistoryFormData, id?: string) => Promise<void>;
}

export const BookingHistoryModal: React.FC<BookingHistoryModalProps> = ({
  isOpen,
  initialEntry,
  pilgrim,
  onClose,
  onSave,
}) => {
  const [serviceId, setServiceId] = useState<string>(TTD_SERVICE_RULES[0].id);
  const [bookedDate, setBookedDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEntry) {
      setServiceId(initialEntry.serviceId);
      // Migrate visitDate -> bookedDate if available, fallback to bookingDate
      setBookedDate(initialEntry.bookedDate || initialEntry.visitDate || initialEntry.bookingDate || '');
      setNotes(initialEntry.notes || '');
    } else {
      setServiceId(TTD_SERVICE_RULES[0].id);
      // Default to today's date in YYYY-MM-DD format
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      setBookedDate(`${yyyy}-${mm}-${dd}`);
      setNotes('');
    }
    setError(null);
  }, [initialEntry, isOpen]);

  if (!isOpen) return null;

  const selectedRule = TTD_SERVICE_RULES.find((r) => r.id === serviceId) || TTD_SERVICE_RULES[0];
  const derivedYear = bookedDate ? new Date(bookedDate).getFullYear() : new Date().getFullYear();

  const getIdentityScopeLabel = (rule: TTDServiceRule): string => {
    const parts: string[] = [];
    if (rule.checks.aadhaar) parts.push('Aadhaar / Photo ID');
    if (rule.checks.mobile) parts.push('Registered Mobile');
    if (rule.checks.account) parts.push('TTD Login Account');
    if (rule.checks.email) parts.push('Account Email');
    return parts.join(' + ') || 'General Devotee';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookedDate) {
      setError('Please select a valid booked date.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const formData: BookingHistoryFormData = {
        pilgrimId: pilgrim?.id,
        serviceId: selectedRule.id,
        serviceName: selectedRule.name,
        bookedDate,
        quotaYear: derivedYear,
        cooldownDays: selectedRule.cooldownDays ?? undefined,
        identityChecks: selectedRule.checks,
        notes: notes.trim() || undefined,
      };

      await onSave(formData, initialEntry?.id);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save booking history.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-amber-500 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4" />
            <h3 className="font-bold text-xs">
              {initialEntry ? 'Edit Booking Record' : 'Record Previous Booking'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-amber-100 hover:text-white hover:bg-amber-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Target Devotee or Account Info */}
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <span className="text-slate-500">Record For:</span>
            <span className="font-semibold text-slate-900">
              {pilgrim ? pilgrim.fullName : 'Booking Account'}
            </span>
          </div>

          {/* Service / Seva Selection */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Service / Seva <span className="text-rose-500">*</span>
            </label>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 text-xs"
            >
              {TTD_SERVICE_RULES.map((rule) => (
                <option key={rule.id} value={rule.id}>
                  {rule.name} {rule.cooldownDays ? `(${rule.cooldownDays}d cooldown)` : '(No cooldown)'}
                </option>
              ))}
            </select>
          </div>

          {/* Service Rule & Identity Scope Auto-Preview */}
          <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-amber-800 font-medium">Configured Cooldown:</span>
              <span className="font-bold text-amber-950">
                {selectedRule.cooldownDays ? `${selectedRule.cooldownDays} days` : 'No technical cooldown'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-amber-800 font-medium">Identity Scope:</span>
              <span className="font-semibold text-amber-950">
                {getIdentityScopeLabel(selectedRule)}
              </span>
            </div>
            {selectedRule.notes && (
              <p className="text-[10px] text-amber-700/90 pt-0.5 border-t border-amber-200/60">
                {selectedRule.notes}
              </p>
            )}
          </div>

          {/* Booked Date (Scheduled Darshan/Visit Date) */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Booked Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              required
              value={bookedDate}
              onChange={(e) => setBookedDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 text-xs bg-white"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Date for which the Darshan/Seva was booked (scheduled Darshan/Visit date).
            </p>
          </div>

          {/* Quota Year (Auto-derived) */}
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span>Quota Year:</span>
            <span className="font-mono font-semibold text-slate-700">{derivedYear}</span>
          </div>

          {/* Notes */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Suprabhatam Seva booked online with family"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 text-xs placeholder:text-slate-400"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors font-medium text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? 'Saving...' : initialEntry ? 'Update Record' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
