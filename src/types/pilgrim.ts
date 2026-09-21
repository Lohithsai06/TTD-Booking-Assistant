export type PilgrimGender = 'male' | 'female' | 'transgender';

/**
 * Supported Photo ID proof types for TTD bookings.
 * Aadhaar Card and Passport are the primary options shown on TTD forms.
 */
export type PilgrimIdType =
  | 'aadhaar'
  | 'passport'
  | 'voter_id'
  | 'pan'
  | 'driving_license'
  | 'other';

export interface Pilgrim {
  id: string;
  fullName: string;
  age: number;
  gender: PilgrimGender;
  idType: PilgrimIdType;
  idNumber: string;
  isActive: boolean;
  createdAt: string; // ISO 8601 string
  updatedAt: string; // ISO 8601 string

  // Preserved for backward compatibility with existing data:
  mobileNumber?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Primary 5-field form data reflecting the actual TTD pilgrim-details booking form.
 */
export interface PilgrimFormData {
  fullName: string;
  age: string | number;
  gender: PilgrimGender;
  idType: PilgrimIdType;
  idNumber: string;
  isActive?: boolean;

  // Optional general details fields for E-DIP & special seva bookings
  mobileNumber?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  notes?: string;
}

export interface PilgrimValidationError {
  field: keyof PilgrimFormData;
  message: string;
}
