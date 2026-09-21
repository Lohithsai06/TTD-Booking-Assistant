import React, { useState } from 'react';
import {
  BookingGeneralDetails,
  BookingHistoryEntry,
  BookingHistoryFormData,
  TTD_SERVICE_RULES,
} from '@/types';
import {
  evaluateAccountEligibility,
} from '@/services/eligibilityService';
import { formatDateReadable } from '@/utils/dateTime';
import { BookingHistoryModal } from './BookingHistoryModal';
import {
  User,
  Plus,
  Edit2,
  Check,
} from 'lucide-react';

interface BookingAccountCardProps {
  accountDetails?: BookingGeneralDetails;
  history: BookingHistoryEntry[];
  onSaveAccountDetails: (details: Partial<BookingGeneralDetails>) => Promise<void>;
  onSaveHistory: (data: BookingHistoryFormData, id?: string) => Promise<void>;
}

export const BookingAccountCard: React.FC<BookingAccountCardProps> = ({
  accountDetails,
  history,
  onSaveAccountDetails,
  onSaveHistory,
}) => {
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [email, setEmail] = useState(accountDetails?.email || '');
  const [mobileNumber, setMobileNumber] = useState(accountDetails?.mobileNumber || '');
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [isAddAccountBookingOpen, setIsAddAccountBookingOpen] = useState(false);

  // Masked values for display
  const rawEmail = accountDetails?.email || '';
  const maskedEmail = rawEmail
    ? rawEmail.replace(/(.{2})(.*)(?=@)/, (_gp, a, b) => `${a}${'•'.repeat(Math.max(b.length, 3))}`)
    : 'Not configured';

  const rawMobile = accountDetails?.mobileNumber || '';
  const maskedMobile = rawMobile
    ? rawMobile.length > 4
      ? '••••••' + rawMobile.slice(-4)
      : '••••'
    : 'Not configured';

  // Services that have account or mobile checks
  const accountServices = TTD_SERVICE_RULES.filter(
    (r) => r.checks.account || r.checks.email || r.identityScope === 'account'
  );

  const handleSaveContact = async () => {
    setIsSavingContact(true);
    try {
      await onSaveAccountDetails({
        email: email.trim(),
        mobileNumber: mobileNumber.trim(),
      });
      setIsEditingContact(false);
    } catch (err) {
      console.error('Failed to save booking account contact:', err);
    } finally {
      setIsSavingContact(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
            <User className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-xs">Booking Account Identity</h3>
            <p className="text-[10.5px] text-slate-500">
              Evaluates account-level transaction quotas & seva rules
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1.5">
          {!isEditingContact ? (
            <button
              type="button"
              onClick={() => {
                setEmail(accountDetails?.email || '');
                setMobileNumber(accountDetails?.mobileNumber || '');
                setIsEditingContact(true);
              }}
              className="px-2 py-1 text-[11px] rounded border border-slate-300 hover:bg-slate-50 text-slate-700 flex items-center space-x-1 cursor-pointer"
            >
              <Edit2 className="w-2.5 h-2.5" />
              <span>Edit Contact</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveContact}
              disabled={isSavingContact}
              className="px-2 py-1 text-[11px] rounded bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center space-x-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>Save</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsAddAccountBookingOpen(true)}
            className="px-2 py-1 text-[11px] rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center space-x-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Record Booking</span>
          </button>
        </div>
      </div>

      {/* Contact Credentials View / Edit */}
      {isEditingContact ? (
        <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
              Login Email
            </label>
            <input
              type="email"
              placeholder="user@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
              Registered Mobile
            </label>
            <input
              type="tel"
              placeholder="10-digit mobile"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
            />
          </div>
        </div>
      ) : (
        <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/70 grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <span className="text-slate-400">Account Email: </span>
            <span className="font-mono font-medium text-slate-800">{maskedEmail}</span>
          </div>
          <div>
            <span className="text-slate-400">Account Mobile: </span>
            <span className="font-mono font-medium text-slate-800">{maskedMobile}</span>
          </div>
        </div>
      )}

      {/* Account-Level Rules Matrix */}
      <div className="space-y-1.5">
        <h4 className="font-semibold text-slate-700 text-[11px]">
          Account-Scoped Cooldowns
        </h4>
        {accountServices.map((rule) => {
          const res = evaluateAccountEligibility(
            accountDetails || {},
            rule,
            history
          );

          return (
            <div
              key={rule.id}
              className="p-2 rounded-lg border border-slate-200 bg-white flex items-center justify-between"
            >
              <div>
                <span className="font-medium text-slate-900 text-[11px]">{rule.name}</span>
                <div className="text-[10px] text-slate-500">
                  {res.lastBookedDate || res.lastBookingDate ? (
                    <span>Last Booked: {formatDateReadable(res.lastBookedDate || res.lastBookingDate!)}</span>
                  ) : (
                    <span>No account history</span>
                  )}
                  {rule.cooldownDays && ` • ${rule.cooldownDays}d rule`}
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className={`px-2 py-0.5 rounded text-[10px] border font-medium ${res.badgeStyle}`}>
                  {res.statusLabel}
                </span>
                {res.statusCode === 'COOLDOWN_ACTIVE' && (
                  <span className="text-[10px] text-rose-700 font-bold">
                    {res.remainingDays} days left
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Account Booking Modal */}
      {isAddAccountBookingOpen && (
        <BookingHistoryModal
          isOpen={isAddAccountBookingOpen}
          pilgrim={null} // Account-level booking
          onClose={() => setIsAddAccountBookingOpen(false)}
          onSave={onSaveHistory}
        />
      )}
    </div>
  );
};
