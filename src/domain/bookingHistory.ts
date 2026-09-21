/**
 * Booking History Domain Models for TTD Booking Assistant (Chapter 6)
 *
 * Tracks locally recorded previous bookings and sevas per pilgrim and/or account,
 * enabling service-specific cooldown calculations without claiming absolute TTD backend authority.
 */

export interface BookingHistoryIdentityChecks {
  aadhaar?: boolean;
  photoId?: boolean;
  email?: boolean;
  mobile?: boolean;
  account?: boolean;
}

export interface BookingHistoryEntry {
  id: string;
  pilgrimId?: string; // If pilgrim-specific (undefined/omitted for account-level booking)

  serviceId: string;
  serviceName: string;

  bookedDate: string; // YYYY-MM-DD format: Date for which the Darshan/Seva was booked (scheduled Darshan/Visit date)
  bookingDate?: string; // Optional legacy field preserved during migration
  visitDate?: string; // Optional legacy field preserved during migration

  quotaYear?: number;
  cooldownDays?: number;

  identityChecks?: BookingHistoryIdentityChecks;

  notes?: string;

  createdAt: string; // ISO 8601 timestamp
  updatedAt: string; // ISO 8601 timestamp
}

export interface BookingHistoryFormData {
  pilgrimId?: string;
  serviceId: string;
  serviceName?: string;
  bookedDate: string; // YYYY-MM-DD (Date for which the Darshan/Seva was booked)
  bookingDate?: string; // Optional legacy field
  visitDate?: string; // Optional legacy field
  quotaYear?: number;
  cooldownDays?: number;
  identityChecks?: BookingHistoryIdentityChecks;
  notes?: string;
}
