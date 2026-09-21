import { EligibilityRecord, EligibilityRule, EligibilityStatus } from '@/types';

export interface PilgrimEligibilitySummary {
  pilgrimId: string;
  serviceId: string;
  isEligible: boolean;
  status: EligibilityStatus;
  ruleApplied?: EligibilityRule;
  lastRecord?: EligibilityRecord;
  eligibleDate?: string;
  daysRemaining?: number;
}
