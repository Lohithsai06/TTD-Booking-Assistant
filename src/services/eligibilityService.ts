/**
 * Pure Calculation Engine for TTD Eligibility & Cooldowns (Chapter 6)
 *
 * Evaluates pilgrim, account, and group eligibility based on locally stored booking history
 * and service-specific rules. Uses strict calendar-day IST calculations.
 *
 * SAFETY INVARIANT:
 * Does NOT claim absolute TTD backend guarantees. Uses advisory phrasing:
 * - "✓ No Active Local Restriction" / "✓ Eligible Based on Saved History"
 * - "⏳ Cooldown Active"
 * - "⚠ History Missing"
 * - "ⓘ Account Check Required"
 * - "✓ No Configured Cooldown"
 */

import { Pilgrim, BookingGeneralDetails, BookingHistoryEntry, TTDServiceRule } from '@/types';

export type EligibilityStatusCode =
  | 'ELIGIBLE_LOCAL'
  | 'COOLDOWN_ACTIVE'
  | 'HISTORY_MISSING'
  | 'ACCOUNT_CHECK_REQUIRED'
  | 'NO_COOLDOWN_RULE';

export interface ServiceEligibilityResult {
  serviceId: string;
  serviceName: string;
  statusCode: EligibilityStatusCode;
  statusLabel: string;
  statusDescription: string;
  badgeStyle: string; // Tailwind styling

  lastBookedDate?: string;
  lastBookingDate?: string; // Backwards-compatible alias
  cooldownDays: number | null;
  cooldownEndDate?: string;
  remainingDays: number;
  historyEntry?: BookingHistoryEntry;
}

export interface PilgrimOverallEligibility {
  pilgrimId: string;
  pilgrimName: string;
  overallStatusCode: EligibilityStatusCode;
  overallStatusLabel: string;
  badgeStyle: string;

  activeCooldownsCount: number;
  historyMissingCount: number;
  eligibleCount: number;
  noCooldownRuleCount: number;
  maxRemainingDays: number;

  serviceResults: ServiceEligibilityResult[];
}

export interface GroupEligibilitySummary {
  totalMembers: number;
  eligibleCount: number;
  cooldownActiveCount: number;
  historyMissingCount: number;
  accountCheckRequiredCount: number;
  noCooldownCount: number;

  memberSummaries: {
    pilgrimId: string;
    pilgrimName: string;
    statusCode: EligibilityStatusCode;
    statusLabel: string;
    badgeStyle: string;
    maxRemainingDays: number;
  }[];
}

// ---------------------------------------------------------------------------
// Pure Calculation Helpers
// ---------------------------------------------------------------------------

/**
 * Resolves the effective booked date from a history entry.
 * Prioritizes bookedDate, then migrates from visitDate if available, then fallback to bookingDate.
 */
export function getHistoryBookedDate(entry: BookingHistoryEntry): string {
  return entry.bookedDate || entry.visitDate || entry.bookingDate || '';
}

/**
 * Parses YYYY-MM-DD string into a calendar Date object at 00:00:00.
 */
export function parseDateToIST(dateStr: string): Date {
  const parts = dateStr.split('-');
  if (parts.length >= 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return new Date(year, month, day, 0, 0, 0, 0);
  }
  const d = new Date(dateStr);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/**
 * Formats a Date object to YYYY-MM-DD.
 */
export function formatDateToISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates cooldown end date from booked date and cooldown days.
 * Calendar-day arithmetic: bookedDate + cooldownDays.
 */
export function calculateCooldownEndDate(bookedDate: string, cooldownDays: number): string {
  if (!bookedDate || cooldownDays <= 0) return bookedDate;
  const start = parseDateToIST(bookedDate);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + cooldownDays);
  return formatDateToISO(end);
}

/**
 * Calculates remaining cooldown calendar days against reference date.
 * If today >= cooldownEndDate, remaining days is 0.
 */
export function calculateRemainingDays(cooldownEndDate: string, referenceDate?: Date): number {
  if (!cooldownEndDate) return 0;
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const todayIST = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 0, 0, 0, 0);
  const endIST = parseDateToIST(cooldownEndDate);

  const diffMs = endIST.getTime() - todayIST.getTime();
  if (diffMs <= 0) {
    return 0;
  }
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Retrieves latest applicable history entry for a given service and pilgrim.
 * Pure function: never mutates input array.
 */
export function getLatestApplicableHistory(
  history: BookingHistoryEntry[],
  serviceId: string,
  pilgrimId?: string
): BookingHistoryEntry | null {
  const matching = history.filter((entry) => {
    if (entry.serviceId !== serviceId) return false;
    if (pilgrimId) {
      // Must match either specific pilgrim or account-wide entry if applicable
      return entry.pilgrimId === pilgrimId;
    }
    // Account-level search (no pilgrimId)
    return !entry.pilgrimId;
  });

  if (matching.length === 0) return null;

  // Sort descending by bookedDate (latest first)
  const sorted = [...matching].sort((a, b) => {
    return parseDateToIST(getHistoryBookedDate(b)).getTime() - parseDateToIST(getHistoryBookedDate(a)).getTime();
  });

  return sorted[0];
}

/**
 * Evaluates eligibility for a specific pilgrim and a single service rule.
 */
export function evaluatePilgrimEligibility(
  pilgrim: Pilgrim,
  rule: TTDServiceRule,
  history: BookingHistoryEntry[],
  accountDetails?: BookingGeneralDetails,
  referenceDate?: Date
): ServiceEligibilityResult {
  // Case 1: Service has no technical cooldown configured (e.g. ₹300 SED)
  if (rule.cooldownDays === null || rule.cooldownDays === 0) {
    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'NO_COOLDOWN_RULE',
      statusLabel: '✓ No Configured Cooldown',
      statusDescription: rule.notes || 'No general technical cooldown between bookings; transaction/quota limits apply.',
      badgeStyle: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      cooldownDays: null,
      remainingDays: 0,
    };
  }

  // Find latest history for this pilgrim and service
  let latest = getLatestApplicableHistory(history, rule.id, pilgrim.id);

  // If service has combined or account scope and no pilgrim entry exists,
  // check if an account-level booking exists for this service
  if (!latest && (rule.identityScope === 'combined' || rule.identityScope === 'account')) {
    const accountLatest = getLatestApplicableHistory(history, rule.id);
    if (accountLatest) {
      latest = accountLatest;
    }
  }

  // Case 2: No history recorded
  if (!latest) {
    // If service strictly requires account check and account info is unconfigured
    if (rule.checks.account && (!accountDetails?.email || !accountDetails?.mobileNumber)) {
      return {
        serviceId: rule.id,
        serviceName: rule.name,
        statusCode: 'ACCOUNT_CHECK_REQUIRED',
        statusLabel: 'ⓘ Account Check Required',
        statusDescription: 'Requires registered TTD login account verification.',
        badgeStyle: 'bg-sky-50 text-sky-800 border-sky-200',
        cooldownDays: rule.cooldownDays,
        remainingDays: 0,
      };
    }

    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'HISTORY_MISSING',
      statusLabel: '⚠ History Missing',
      statusDescription: 'No past booking recorded locally for this seva.',
      badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
      cooldownDays: rule.cooldownDays,
      remainingDays: 0,
    };
  }

  // Case 3: History exists - calculate cooldown
  const cooldownDays = latest.cooldownDays !== undefined && latest.cooldownDays !== null
    ? latest.cooldownDays
    : rule.cooldownDays;

  const bookedDate = getHistoryBookedDate(latest);
  const cooldownEndDate = calculateCooldownEndDate(bookedDate, cooldownDays);
  const remainingDays = calculateRemainingDays(cooldownEndDate, referenceDate);

  if (remainingDays > 0) {
    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'COOLDOWN_ACTIVE',
      statusLabel: '⏳ Cooldown Active',
      statusDescription: `Cooldown active: ${remainingDays} day(s) remaining until ${cooldownEndDate}.`,
      badgeStyle: 'bg-rose-50 text-rose-800 border-rose-200 font-semibold',
      lastBookedDate: bookedDate,
      lastBookingDate: bookedDate,
      cooldownDays,
      cooldownEndDate,
      remainingDays,
      historyEntry: latest,
    };
  }

  return {
    serviceId: rule.id,
    serviceName: rule.name,
    statusCode: 'ELIGIBLE_LOCAL',
    statusLabel: '✓ No Active Local Restriction',
    statusDescription: `Previous cooldown of ${cooldownDays} days completed on ${cooldownEndDate}.`,
    badgeStyle: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    lastBookedDate: bookedDate,
    lastBookingDate: bookedDate,
    cooldownDays,
    cooldownEndDate,
    remainingDays: 0,
    historyEntry: latest,
  };
}

/**
 * Evaluates account-level eligibility for services with account/mobile checks.
 */
export function evaluateAccountEligibility(
  accountDetails: BookingGeneralDetails,
  rule: TTDServiceRule,
  history: BookingHistoryEntry[],
  referenceDate?: Date
): ServiceEligibilityResult {
  if (rule.cooldownDays === null || rule.cooldownDays === 0) {
    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'NO_COOLDOWN_RULE',
      statusLabel: '✓ No Configured Cooldown',
      statusDescription: rule.notes || 'No general cooldown between bookings.',
      badgeStyle: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      cooldownDays: null,
      remainingDays: 0,
    };
  }

  const hasAccountContact = Boolean(accountDetails.email || accountDetails.mobileNumber);

  // Match account-level history or entries that checked account/email/mobile
  const matching = history.filter((entry) => {
    if (entry.serviceId !== rule.id) return false;
    if (!entry.pilgrimId) return true;
    if (rule.checks.account && entry.identityChecks?.account) return true;
    if (rule.checks.email && hasAccountContact && entry.identityChecks?.email) return true;
    if (rule.checks.mobile && hasAccountContact && entry.identityChecks?.mobile) return true;
    return false;
  });

  const latest = matching.length > 0
    ? [...matching].sort((a, b) => parseDateToIST(getHistoryBookedDate(b)).getTime() - parseDateToIST(getHistoryBookedDate(a)).getTime())[0]
    : null;

  if (!latest) {
    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'HISTORY_MISSING',
      statusLabel: '⚠ History Missing',
      statusDescription: 'No account-level booking recorded locally for this seva.',
      badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
      cooldownDays: rule.cooldownDays,
      remainingDays: 0,
    };
  }

  const cooldownDays = latest.cooldownDays ?? rule.cooldownDays;
  const bookedDate = getHistoryBookedDate(latest);
  const cooldownEndDate = calculateCooldownEndDate(bookedDate, cooldownDays);
  const remainingDays = calculateRemainingDays(cooldownEndDate, referenceDate);

  if (remainingDays > 0) {
    return {
      serviceId: rule.id,
      serviceName: rule.name,
      statusCode: 'COOLDOWN_ACTIVE',
      statusLabel: '⏳ Cooldown Active',
      statusDescription: `Account cooldown active: ${remainingDays} day(s) remaining.`,
      badgeStyle: 'bg-rose-50 text-rose-800 border-rose-200 font-semibold',
      lastBookedDate: bookedDate,
      lastBookingDate: bookedDate,
      cooldownDays,
      cooldownEndDate,
      remainingDays,
      historyEntry: latest,
    };
  }

  return {
    serviceId: rule.id,
    serviceName: rule.name,
    statusCode: 'ELIGIBLE_LOCAL',
    statusLabel: '✓ No Active Local Restriction',
    statusDescription: `Previous cooldown of ${cooldownDays} days completed on ${cooldownEndDate}.`,
    badgeStyle: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    lastBookedDate: bookedDate,
    lastBookingDate: bookedDate,
    cooldownDays,
    cooldownEndDate,
    remainingDays: 0,
    historyEntry: latest,
  };
}

/**
 * Aggregates overall eligibility for a single pilgrim across all configured service rules.
 */
export function evaluateOverallPilgrimEligibility(
  pilgrim: Pilgrim,
  rules: TTDServiceRule[],
  history: BookingHistoryEntry[],
  accountDetails?: BookingGeneralDetails,
  referenceDate?: Date
): PilgrimOverallEligibility {
  const serviceResults = rules.map((r) =>
    evaluatePilgrimEligibility(pilgrim, r, history, accountDetails, referenceDate)
  );

  let activeCooldownsCount = 0;
  let historyMissingCount = 0;
  let eligibleCount = 0;
  let noCooldownRuleCount = 0;
  let maxRemainingDays = 0;

  for (const res of serviceResults) {
    if (res.statusCode === 'COOLDOWN_ACTIVE') {
      activeCooldownsCount++;
      if (res.remainingDays > maxRemainingDays) {
        maxRemainingDays = res.remainingDays;
      }
    } else if (res.statusCode === 'HISTORY_MISSING') {
      historyMissingCount++;
    } else if (res.statusCode === 'ELIGIBLE_LOCAL') {
      eligibleCount++;
    } else if (res.statusCode === 'NO_COOLDOWN_RULE') {
      noCooldownRuleCount++;
    }
  }

  // Determine overall status
  let overallStatusCode: EligibilityStatusCode = 'ELIGIBLE_LOCAL';
  let overallStatusLabel = '✓ No Active Local Restriction';
  let badgeStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200';

  if (activeCooldownsCount > 0) {
    overallStatusCode = 'COOLDOWN_ACTIVE';
    overallStatusLabel = `⏳ Cooldown Active (${maxRemainingDays}d remaining)`;
    badgeStyle = 'bg-rose-50 text-rose-800 border-rose-200 font-semibold';
  } else if (eligibleCount > 0) {
    overallStatusCode = 'ELIGIBLE_LOCAL';
    overallStatusLabel = '✓ Eligible Based on Saved History';
    badgeStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (historyMissingCount > 0) {
    overallStatusCode = 'HISTORY_MISSING';
    overallStatusLabel = '⚠ History Missing';
    badgeStyle = 'bg-amber-50 text-amber-800 border-amber-200';
  }

  return {
    pilgrimId: pilgrim.id,
    pilgrimName: pilgrim.fullName,
    overallStatusCode,
    overallStatusLabel,
    badgeStyle,
    activeCooldownsCount,
    historyMissingCount,
    eligibleCount,
    noCooldownRuleCount,
    maxRemainingDays,
    serviceResults,
  };
}

/**
 * Aggregates group-level eligibility summary for all group members independently.
 */
export function evaluateGroupEligibility(
  pilgrims: Pilgrim[],
  rules: TTDServiceRule[],
  history: BookingHistoryEntry[],
  accountDetails?: BookingGeneralDetails,
  referenceDate?: Date
): GroupEligibilitySummary {
  const memberSummaries: GroupEligibilitySummary['memberSummaries'] = [];

  let eligibleCount = 0;
  let cooldownActiveCount = 0;
  let historyMissingCount = 0;
  let accountCheckRequiredCount = 0;
  let noCooldownCount = 0;

  for (const pilgrim of pilgrims) {
    const overall = evaluateOverallPilgrimEligibility(
      pilgrim,
      rules,
      history,
      accountDetails,
      referenceDate
    );

    if (overall.overallStatusCode === 'COOLDOWN_ACTIVE') {
      cooldownActiveCount++;
    } else if (overall.overallStatusCode === 'HISTORY_MISSING') {
      historyMissingCount++;
    } else if (overall.overallStatusCode === 'ACCOUNT_CHECK_REQUIRED') {
      accountCheckRequiredCount++;
    } else if (overall.overallStatusCode === 'NO_COOLDOWN_RULE') {
      noCooldownCount++;
    } else {
      eligibleCount++;
    }

    memberSummaries.push({
      pilgrimId: pilgrim.id,
      pilgrimName: pilgrim.fullName,
      statusCode: overall.overallStatusCode,
      statusLabel: overall.overallStatusLabel,
      badgeStyle: overall.badgeStyle,
      maxRemainingDays: overall.maxRemainingDays,
    });
  }

  return {
    totalMembers: pilgrims.length,
    eligibleCount,
    cooldownActiveCount,
    historyMissingCount,
    accountCheckRequiredCount,
    noCooldownCount,
    memberSummaries,
  };
}
