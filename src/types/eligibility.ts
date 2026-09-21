import { CooldownUnit } from './rule';

export type EligibilityStatus = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'UNKNOWN';

export interface EligibilityRecord {
  id: string;
  pilgrimId: string;
  serviceId: string;
  completedAt: string; // ISO 8601 date when previous darshan/seva was completed
  cooldownPeriod: {
    value: number;
    unit: CooldownUnit;
  };
  eligibleFrom: string; // ISO 8601 date when pilgrim becomes eligible again
  status: EligibilityStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PilgrimServiceEligibility {
  pilgrimId: string;
  serviceId: string;
  status: EligibilityStatus;
  eligibleFrom?: string;
  daysRemaining?: number;
  reason?: string;
}
