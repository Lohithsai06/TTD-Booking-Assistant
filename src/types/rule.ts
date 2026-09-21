export type CooldownUnit = 'days' | 'months';

export type EligibilityRuleType =
  | 'NO_COOLDOWN'
  | 'COOLDOWN_DAYS'
  | 'COOLDOWN_MONTHS'
  | 'ONCE_IN_LIFETIME'
  | 'CUSTOM';

export interface EligibilityRule {
  id: string;
  serviceId: string;
  ruleType: EligibilityRuleType;
  cooldownValue: number;
  cooldownUnit: CooldownUnit;
  enabled: boolean;
  description: string;
}

export interface ReleaseRule {
  id: string;
  serviceId: string;
  /**
   * Day of the month when quota is typically released (1-31)
   */
  releaseDay: number;
  /**
   * Release time in 24h format, e.g. "10:00"
   */
  releaseTime: string;
  /**
   * Timezone for release time, e.g. "Asia/Kolkata"
   */
  timezone: string;
  /**
   * Approximate booking month offset.
   * e.g., offset 3 means releasing quota for month M+3 (3 months ahead)
   * e.g., offset 1 means next month, 0 means current month.
   */
  bookingMonthOffset: number;
  active: boolean;
  notes?: string;
}
