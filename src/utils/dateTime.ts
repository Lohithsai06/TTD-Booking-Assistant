/**
 * Date and Time Utilities for TTD Booking Assistant
 *
 * All TTD quota releases and official schedules are referenced in Indian Standard Time (IST: UTC+05:30).
 * These utilities ensure timezone-accurate calculations irrespective of the user's local system timezone.
 */

const IST_OFFSET_MINUTES = 330; // +05:30 = 330 minutes

/**
 * Returns a Date object representing the current moment converted to IST coordinates.
 */
export function getNowInIST(referenceDate = new Date()): Date {
  const utcTime = referenceDate.getTime() + referenceDate.getTimezoneOffset() * 60000;
  return new Date(utcTime + IST_OFFSET_MINUTES * 60000);
}

/**
 * Month names for human-readable display.
 */
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Calculates the target booking month and year given a reference date and month offset.
 * For instance, a release occurring in June with an offset of 3 targets September bookings.
 */
export function calculateBookingMonth(
  referenceDate: Date = new Date(),
  monthOffset: number = 3
): { monthIndex: number; monthName: string; year: number; formatted: string } {
  const istDate = getNowInIST(referenceDate);
  const targetDate = new Date(istDate.getFullYear(), istDate.getMonth() + monthOffset, 1);
  const monthIndex = targetDate.getMonth();
  const year = targetDate.getFullYear();
  const monthName = MONTH_NAMES[monthIndex];

  return {
    monthIndex,
    monthName,
    year,
    formatted: `${monthName} ${year}`,
  };
}

/**
 * Calculates the next upcoming release date for a service given its release day (e.g. 24)
 * and time (e.g. "10:00" in 24h format) in IST.
 */
export function calculateNextReleaseDate(
  releaseDay: number,
  releaseTime: string = '10:00',
  referenceDate: Date = new Date()
): Date {
  const [hours, minutes] = releaseTime.split(':').map((num) => parseInt(num, 10) || 0);
  const nowIST = getNowInIST(referenceDate);

  // Candidate release for current month
  let targetYear = nowIST.getFullYear();
  let targetMonth = nowIST.getMonth();

  // Clamp releaseDay to max days in current month
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(releaseDay, daysInMonth);

  const candidateIST = new Date(targetYear, targetMonth, clampedDay, hours, minutes, 0, 0);

  // If candidate time in IST has already passed this month, move to next month
  if (candidateIST.getTime() <= nowIST.getTime()) {
    targetMonth += 1;
    if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
    const daysInNextMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const clampedNextDay = Math.min(releaseDay, daysInNextMonth);
    return new Date(targetYear, targetMonth, clampedNextDay, hours, minutes, 0, 0);
  }

  return candidateIST;
}

export interface CountdownResult {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isPast: boolean;
  formatted: string;
}

/**
 * Calculates countdown from reference moment (now) to a target date.
 */
export function calculateCountdown(
  targetDate: Date | string,
  referenceDate: Date = new Date()
): CountdownResult {
  const target = typeof targetDate === 'string' ? new Date(targetDate) : targetDate;
  const diffMs = target.getTime() - referenceDate.getTime();
  const totalSeconds = Math.floor(diffMs / 1000);

  if (totalSeconds <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalSeconds: 0,
      isPast: true,
      formatted: 'Released / Past',
    };
  }

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return {
    days,
    hours,
    minutes,
    seconds,
    totalSeconds,
    isPast: false,
    formatted: parts.join(' '),
  };
}

/**
 * Calculates when a pilgrim becomes eligible again given their previous completion date
 * and the specific cooldown rule (days or months).
 */
export function calculateCooldownExpiry(
  completedAt: Date | string,
  cooldownValue: number,
  cooldownUnit: 'days' | 'months'
): Date {
  const completedDate = typeof completedAt === 'string' ? new Date(completedAt) : new Date(completedAt);

  if (cooldownValue <= 0) {
    return completedDate;
  }

  const result = new Date(completedDate.getTime());

  if (cooldownUnit === 'days') {
    result.setDate(result.getDate() + cooldownValue);
  } else if (cooldownUnit === 'months') {
    result.setMonth(result.getMonth() + cooldownValue);
  }

  return result;
}

/**
 * Checks whether a pilgrim is currently eligible based on eligibleFrom date.
 */
export function evaluateEligibility(
  eligibleFrom: Date | string,
  referenceDate: Date = new Date()
): { isEligible: boolean; daysRemaining: number } {
  const eligibleDate = typeof eligibleFrom === 'string' ? new Date(eligibleFrom) : eligibleFrom;
  const diffMs = eligibleDate.getTime() - referenceDate.getTime();

  if (diffMs <= 0) {
    return { isEligible: true, daysRemaining: 0 };
  }

  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return { isEligible: false, daysRemaining };
}

/**
 * Standard readable date formatting for UI display.
 */
export function formatDateReadable(dateInput?: Date | string | null): string {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return 'Invalid date';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats a 24-hour time string ("10:00", "15:00") into 12-hour AM/PM format ("10:00 AM", "03:00 PM").
 */
export function formatReleaseTime(time24: string): string {
  const [hStr, mStr = '00'] = time24.split(':');
  const h = parseInt(hStr, 10);
  if (isNaN(h)) return time24;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  const paddedH = h12 < 10 ? `0${h12}` : `${h12}`;
  return `${paddedH}:${mStr} ${ampm}`;
}

/**
 * Sorts release rules or items strictly by release day and release time.
 */
export function sortReleasesChronologically<T extends { releaseDay: number; releaseTime: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    if (a.releaseDay !== b.releaseDay) {
      return a.releaseDay - b.releaseDay;
    }
    return a.releaseTime.localeCompare(b.releaseTime);
  });
}

