import { PilgrimFormData } from '@/types';
 
/**
 * Normalizes an Aadhaar number to 12 raw digits without any whitespace.
 */
export function normalizeAadhaarNumber(val: string): string {
  if (!val) return '';
  return val.replace(/\D/g, '').slice(0, 12);
}

/**
 * Formats an Aadhaar number into standard 4-digit grouped chunks: "1234 5678 9012"
 */
export function formatAadhaarNumber(val: string): string {
  if (!val) return '';
  const digits = normalizeAadhaarNumber(val);
  const parts = digits.match(/.{1,4}/g);
  return parts ? parts.join(' ') : digits;
}

/**
 * Validates pilgrim profile form strictly against the 5 core TTD booking fields.
 */
export function validatePilgrimForm(data: PilgrimFormData): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // 1. Full Name: required, at least 2 chars, allows spaces, initials, dots
  const trimmedName = (data.fullName || '').trim();
  if (!trimmedName) {
    errors.fullName = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Name must be at least 2 characters.';
  }

  // 2. Age: required, valid number between 1 and 120
  const ageNum = typeof data.age === 'string' ? parseInt(data.age, 10) : data.age;
  if (data.age === '' || data.age === undefined || isNaN(ageNum)) {
    errors.age = 'Age is required and must be a valid number.';
  } else if (ageNum < 1 || ageNum > 120) {
    errors.age = 'Age must be between 1 and 120.';
  }

  // 3. Gender: required
  if (!data.gender) {
    errors.gender = 'Please select a gender.';
  }

  // 4. Photo ID Proof: required
  if (!data.idType) {
    errors.idType = 'Please select a Photo ID proof.';
  }

  // 5. Photo ID Number: required, validated per ID type
  const trimmedIdNumber = (data.idNumber || '').trim();
  if (!trimmedIdNumber) {
    errors.idNumber = 'Photo ID number is required.';
  } else if (data.idType === 'aadhaar') {
    const digits = normalizeAadhaarNumber(trimmedIdNumber);
    if (digits.length !== 12) {
      errors.idNumber = 'Aadhaar number must be exactly 12 digits.';
    }
  } else if (trimmedIdNumber.length < 3) {
    errors.idNumber = 'Photo ID number must be at least 3 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Formats ID type into human-friendly label matching official TTD forms.
 */
export function formatIdType(idType: string): string {
  switch ((idType || '').toLowerCase()) {
    case 'aadhaar':
      return 'Aadhaar Card';
    case 'passport':
      return 'Passport';
    case 'voter_id':
      return 'Voter ID';
    case 'pan':
      return 'PAN Card';
    case 'driving_license':
      return 'Driving License';
    default:
      return 'Photo ID';
  }
}

/**
 * Privacy helper: masks the ID number so sensitive credentials are not exposed in lists.
 * Examples:
 * Aadhaar "1234 5678 9012" -> "•••• •••• 9012"
 * Aadhaar "123456789012"   -> "•••• •••• 9012"
 * Passport "J1234567"      -> "•••• 4567"
 * Default fallback         -> "•••• 1234"
 */
export function maskIdNumber(idType: string, idNumber: string): string {
  if (!idNumber) return '••••';

  if ((idType || '').toLowerCase() === 'aadhaar') {
    const raw = normalizeAadhaarNumber(idNumber);
    if (raw.length >= 12) {
      const last4 = raw.slice(-4);
      return `•••• •••• ${last4}`;
    }
  }

  const clean = idNumber.replace(/\s+/g, '');
  if (clean.length <= 4) {
    return `•••• ${clean}`;
  }

  const last4 = clean.slice(-4);
  return `•••• ${last4}`;
}
