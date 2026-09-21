import { Pilgrim } from './pilgrim';
import { PilgrimGroup } from './group';
import { TTDService } from './service';
import { EligibilityRule, ReleaseRule } from './rule';
import { EligibilityRecord } from './eligibility';
import { AppConfig } from './config';
import { BookingHistoryEntry } from '../domain/bookingHistory';

export interface BookingGeneralDetails {
  email?: string;
  mobileNumber?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
}

export interface StorageSchemaV1 {
  version: 1;
  pilgrims: Pilgrim[];
  groups: PilgrimGroup[];
  services: TTDService[];
  eligibilityRules: EligibilityRule[];
  releaseRules: ReleaseRule[];
  eligibilityRecords: EligibilityRecord[];
  config: AppConfig;
  selectedPilgrimIds?: string[]; // Persisted selection across popup opens
  generalDetails?: BookingGeneralDetails; // Booking-level general details for Seva/E-DIP
  bookingHistory?: BookingHistoryEntry[]; // Recorded seva/darshan booking history (Chapter 6)
  lastUpdated: string; // ISO 8601
}

export type StorageSchema = StorageSchemaV1;

