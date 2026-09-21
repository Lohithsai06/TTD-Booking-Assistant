import { ReleaseRule, TTDService } from '@/types';

export interface UpcomingReleaseItem {
  service: TTDService;
  rule: ReleaseRule;
  targetBookingMonth: string; // e.g. "September 2026"
  targetBookingMonthYear: { month: number; year: number };
  releaseDateTimeIST: string; // ISO 8601 representation in IST
  timeRemaining: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
  };
}
