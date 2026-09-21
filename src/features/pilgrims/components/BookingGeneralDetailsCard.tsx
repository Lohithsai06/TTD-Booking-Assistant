import React, { useState, useEffect } from 'react';
import { BookingGeneralDetails } from '@/types';
import { Mail, ChevronDown, ChevronUp, Save, Check } from 'lucide-react';

interface BookingGeneralDetailsCardProps {
  generalDetails: BookingGeneralDetails;
  onSave: (details: BookingGeneralDetails) => Promise<void> | void;
}

export const BookingGeneralDetailsCard: React.FC<BookingGeneralDetailsCardProps> = ({
  generalDetails,
  onSave,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<BookingGeneralDetails>(generalDetails);
  const [savedBadge, setSavedBadge] = useState(false);

  useEffect(() => {
    setFormData(generalDetails);
    // If any field already has data, expand by default on initial load
    if (
      generalDetails.email ||
      generalDetails.city ||
      generalDetails.state ||
      generalDetails.country ||
      generalDetails.pincode
    ) {
      setIsOpen(true);
    }
  }, [generalDetails]);

  const handleChange = (field: keyof BookingGeneralDetails, value: string) => {
    const next = { ...formData, [field]: value };
    setFormData(next);
  };

  const handleCommitSave = async (dataToSave = formData) => {
    await onSave(dataToSave);
    setSavedBadge(true);
    setTimeout(() => setSavedBadge(false), 2500);
  };

  const handleBlur = () => {
    handleCommitSave();
  };

  const hasAnyValue = Boolean(
    formData.email || formData.city || formData.state || formData.country || formData.pincode
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs transition-all">
      {/* Card Header & Toggle */}
      <div
        className="px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100/70 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
      >
        <div className="flex items-center space-x-2">
          <div className="p-1 rounded bg-amber-100/70 text-amber-800">
            <Mail className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold text-slate-800">Booking-Level General Details</span>
              <span className="text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded">
                Seva / E-DIP
              </span>
            </div>
            <p className="text-[10px] text-slate-500 leading-tight">
              Filled once per booking when required by TTD, not per pilgrim
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1.5">
          {savedBadge && (
            <span className="inline-flex items-center space-x-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded animate-fadeIn">
              <Check className="w-3 h-3 text-emerald-600" />
              <span>Saved</span>
            </span>
          )}
          {hasAnyValue && !savedBadge && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" title="Configured" />
          )}
          <button
            type="button"
            className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
            aria-label={isOpen ? 'Collapse general details' : 'Expand general details'}
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Collapsible Form Body */}
      {isOpen && (
        <div className="p-3.5 space-y-3 animate-fadeIn">
          {/* Email Address */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              name="booking_email"
              value={formData.email || ''}
              onChange={(e) => handleChange('email', e.target.value)}
              onBlur={handleBlur}
              placeholder="e.g. primary.devotee@example.com"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
            />
          </div>

          {/* City & State */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                name="booking_city"
                value={formData.city || ''}
                onChange={(e) => handleChange('city', e.target.value)}
                onBlur={handleBlur}
                placeholder="e.g. Tirupati"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                name="booking_state"
                value={formData.state || ''}
                onChange={(e) => handleChange('state', e.target.value)}
                onBlur={handleBlur}
                placeholder="e.g. Andhra Pradesh"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
              />
            </div>
          </div>

          {/* Country & Pincode */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Country</label>
              <input
                type="text"
                name="booking_country"
                value={formData.country || ''}
                onChange={(e) => handleChange('country', e.target.value)}
                onBlur={handleBlur}
                placeholder="e.g. India"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pincode</label>
              <input
                type="text"
                name="booking_pincode"
                value={formData.pincode || ''}
                onChange={(e) => handleChange('pincode', e.target.value)}
                onBlur={handleBlur}
                placeholder="e.g. 517501"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
              />
            </div>
          </div>

          {/* Footer Action & Persistence Note */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              Auto-saves on blur • Persists across popup reloads
            </span>
            <button
              type="button"
              onClick={() => handleCommitSave()}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-medium shadow-xs transition-colors"
            >
              <Save className="w-3 h-3" />
              <span>Save General Details</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
