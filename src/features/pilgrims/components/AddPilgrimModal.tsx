import React, { useState, useEffect } from 'react';
import { Pilgrim, PilgrimFormData } from '@/types';
import { validatePilgrimForm, formatAadhaarNumber } from '@/utils/validators';
import { X, UserPlus, UserCheck, AlertCircle } from 'lucide-react';

interface AddPilgrimModalProps {
  isOpen: boolean;
  initialPilgrim?: Pilgrim | null;
  onClose: () => void;
  onSave: (data: PilgrimFormData) => Promise<void>;
}

const DEFAULT_FORM: PilgrimFormData = {
  fullName: '',
  age: '',
  gender: 'male',
  idType: 'aadhaar',
  idNumber: '',
  isActive: true,
  email: '',
  city: '',
  state: '',
  country: '',
  pincode: '',
};

export const AddPilgrimModal: React.FC<AddPilgrimModalProps> = ({
  isOpen,
  initialPilgrim,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<PilgrimFormData>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showGeneralDetails, setShowGeneralDetails] = useState(false);

  useEffect(() => {
    if (initialPilgrim) {
      setFormData({
        fullName: initialPilgrim.fullName,
        age: initialPilgrim.age,
        gender: initialPilgrim.gender,
        idType: initialPilgrim.idType,
        idNumber: initialPilgrim.idNumber,
        isActive: initialPilgrim.isActive,
        // Optional general details fields
        mobileNumber: initialPilgrim.mobileNumber,
        email: initialPilgrim.email || '',
        city: initialPilgrim.city || '',
        state: initialPilgrim.state || '',
        country: initialPilgrim.country || '',
        pincode: initialPilgrim.pincode || '',
        address: initialPilgrim.address,
        notes: initialPilgrim.notes,
      });
      setShowGeneralDetails(
        Boolean(
          initialPilgrim.email ||
          initialPilgrim.city ||
          initialPilgrim.state ||
          initialPilgrim.country ||
          initialPilgrim.pincode
        )
      );
    } else {
      setFormData(DEFAULT_FORM);
      setShowGeneralDetails(false);
    }
    setErrors({});
  }, [initialPilgrim, isOpen]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialPilgrim);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    let finalValue: any = type === 'checkbox' ? checked : value;

    // Live auto-format for Aadhaar input (XXXX XXXX XXXX)
    if (name === 'idNumber' && formData.idType === 'aadhaar') {
      finalValue = formatAadhaarNumber(value);
    } else if (name === 'idType' && value === 'aadhaar' && formData.idNumber) {
      setFormData((prev) => ({
        ...prev,
        idType: value as any,
        idNumber: formatAadhaarNumber(prev.idNumber),
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: finalValue,
    }));

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePilgrimForm(formData);

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      setIsSubmitting(true);
      await onSave(formData);
      setFormData(DEFAULT_FORM);
      setErrors({});
      onClose();
    } catch (err) {
      console.error('Failed to save pilgrim profile:', err);
      setErrors({ general: 'Failed to save pilgrim profile. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-sm max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-200/70 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-amber-950 font-semibold text-sm">
            {isEditing ? (
              <>
                <UserCheck className="w-4 h-4 text-amber-700" />
                <span>Edit Pilgrim Profile</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4 text-amber-700" />
                <span>Add Pilgrim Profile</span>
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

        {/* Modal Form — Exact 5 TTD Booking Fields */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {errors.general && (
            <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 flex items-center space-x-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.general}</span>
            </div>
          )}

          {/* 1. Full Name */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Full Name (as on ID proof) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="fullName"
              placeholder="Enter Full Name"
              value={formData.fullName}
              onChange={handleChange}
              className={`w-full px-2.5 py-1.5 border rounded-md text-slate-900 focus:outline-hidden focus:ring-1 transition-all ${
                errors.fullName
                  ? 'border-rose-300 ring-rose-200 bg-rose-50/30'
                  : 'border-slate-300 focus:border-amber-500 focus:ring-amber-200'
              }`}
            />
            {errors.fullName && (
              <p className="text-rose-600 text-[11px] mt-0.5">{errors.fullName}</p>
            )}
          </div>

          {/* 2. Age & 3. Gender */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Age <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                name="age"
                min="1"
                max="120"
                placeholder="e.g. 28"
                value={formData.age}
                onChange={handleChange}
                className={`w-full px-2.5 py-1.5 border rounded-md text-slate-900 focus:outline-hidden focus:ring-1 transition-all ${
                  errors.age
                    ? 'border-rose-300 ring-rose-200 bg-rose-50/30'
                    : 'border-slate-300 focus:border-amber-500 focus:ring-amber-200'
                }`}
              />
              {errors.age && (
                <p className="text-rose-600 text-[11px] mt-0.5">{errors.age}</p>
              )}
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Gender <span className="text-rose-500">*</span>
              </label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="transgender">Transgender</option>
              </select>
            </div>
          </div>

          {/* 4. Photo ID Proof (Select Dropdown) */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Photo ID Proof <span className="text-rose-500">*</span>
            </label>
            <select
              name="idType"
              value={formData.idType}
              onChange={handleChange}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200"
            >
              <option value="aadhaar">Aadhaar Card</option>
              <option value="passport">Passport</option>
              <option value="voter_id">Voter ID</option>
              <option value="pan">PAN Card</option>
              <option value="driving_license">Driving License</option>
            </select>
          </div>

          {/* 5. Photo ID Number */}
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Photo ID Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="idNumber"
              placeholder={formData.idType === 'aadhaar' ? 'e.g. 1234 5678 9012' : 'e.g. J1234567'}
              maxLength={formData.idType === 'aadhaar' ? 14 : 20}
              value={formData.idNumber}
              onChange={handleChange}
              className={`w-full px-2.5 py-1.5 border rounded-md text-slate-900 font-mono focus:outline-hidden focus:ring-1 transition-all ${
                errors.idNumber
                  ? 'border-rose-300 ring-rose-200 bg-rose-50/30'
                  : 'border-slate-300 focus:border-amber-500 focus:ring-amber-200'
              }`}
            />
            {errors.idNumber && (
              <p className="text-rose-600 text-[11px] mt-0.5">{errors.idNumber}</p>
            )}
          </div>

          {/* Collapsible Optional General Details Section (For E-DIP / Seva Forms) */}
          <div className="pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowGeneralDetails((prev) => !prev)}
              className="w-full flex items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-amber-800 transition-colors py-1"
            >
              <span>Optional General Details (For E-DIP & Sevas)</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {showGeneralDetails ? '▲ Hide' : '▼ Show'}
              </span>
            </button>

            {showGeneralDetails && (
              <div className="mt-2 space-y-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <p className="text-[10px] text-slate-500">
                  Optional fields used for Seva Electronic DIP and forms with booking-level contact details.
                </p>

                {/* Email Address */}
                <div>
                  <label className="block font-medium text-slate-700 mb-0.5 text-[11px]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    placeholder="name@example.com"
                    value={formData.email || ''}
                    onChange={handleChange}
                    className="w-full px-2 py-1 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 text-xs"
                  />
                </div>

                {/* City & State */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-0.5 text-[11px]">
                      City
                    </label>
                    <input
                      type="text"
                      name="city"
                      placeholder="e.g. Hyderabad"
                      value={formData.city || ''}
                      onChange={handleChange}
                      className="w-full px-2 py-1 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-0.5 text-[11px]">
                      State
                    </label>
                    <input
                      type="text"
                      name="state"
                      placeholder="e.g. Telangana"
                      value={formData.state || ''}
                      onChange={handleChange}
                      className="w-full px-2 py-1 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 text-xs"
                    />
                  </div>
                </div>

                {/* Country & Pincode */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-0.5 text-[11px]">
                      Country
                    </label>
                    <input
                      type="text"
                      name="country"
                      placeholder="e.g. India"
                      value={formData.country || ''}
                      onChange={handleChange}
                      className="w-full px-2 py-1 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-0.5 text-[11px]">
                      Pincode
                    </label>
                    <input
                      type="text"
                      name="pincode"
                      placeholder="e.g. 500001"
                      maxLength={10}
                      value={formData.pincode || ''}
                      onChange={handleChange}
                      className="w-full px-2 py-1 border border-slate-300 rounded-md text-slate-900 bg-white focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-200 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Active Profile Status Toggle */}
          <div className="pt-1 flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              name="isActive"
              checked={formData.isActive !== false}
              onChange={handleChange}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <label htmlFor="isActive" className="text-slate-600 font-medium cursor-pointer">
              Profile is active for booking selection
            </label>
          </div>

          {/* Modal Actions Footer */}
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
                  : 'Saving...'
                : isEditing
                ? 'Update Pilgrim'
                : 'Save Pilgrim'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
