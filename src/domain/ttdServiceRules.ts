/**
 * TTD Service Rules Catalog (Chapter 6)
 *
 * Centralized service-rule specifications for TTD bookings, defining service-specific
 * cooldown periods and identity scopes (Aadhaar, photo ID, email, mobile, account).
 *
 * Rules represent locally known parameters and do NOT claim absolute TTD backend guarantees.
 */

export type IdentityScope =
  | 'pilgrim'
  | 'aadhaar'
  | 'photoId'
  | 'email'
  | 'mobile'
  | 'account'
  | 'combined';

export interface ServiceRuleChecks {
  aadhaar?: boolean;
  photoId?: boolean;
  email?: boolean;
  mobile?: boolean;
  account?: boolean;
}

export interface TTDServiceRule {
  id: string;
  name: string;
  cooldownDays: number | null; // null if no technical cooldown period applies
  identityScope: IdentityScope;
  checks: ServiceRuleChecks;
  notes?: string;
}

export const TTD_SERVICE_RULES: TTDServiceRule[] = [
  {
    id: 'srv_dip_sevas',
    name: 'Arjitha Sevas — Electronic Dip',
    cooldownDays: 180,
    identityScope: 'combined',
    checks: {
      aadhaar: true,
      mobile: true,
    },
    notes: '180-day cooldown. Enforced per pilgrim/Aadhaar and registered mobile.',
  },
  {
    id: 'srv_general_arjitha',
    name: 'General Arjitha Sevas',
    cooldownDays: 180,
    identityScope: 'combined',
    checks: {
      aadhaar: true,
      account: true,
      email: true,
    },
    notes: '180-day cooldown. Enforced per devotee Aadhaar and primary login account.',
  },
  {
    id: 'srv_virtual_sevas',
    name: 'Virtual Sevas & Connected Darshan',
    cooldownDays: 180,
    identityScope: 'combined',
    checks: {
      aadhaar: true,
      account: true,
    },
    notes: '180-day cooldown for connected darshan slot allocations.',
  },
  {
    id: 'srv_angapradakshinam',
    name: 'Angapradakshinam Tokens',
    cooldownDays: 180,
    identityScope: 'aadhaar',
    checks: {
      aadhaar: true,
    },
    notes: 'Strict 180-day (6-month) cooldown per devotee Aadhaar.',
  },
  {
    id: 'srv_srivani',
    name: 'SRIVANI Trust Tickets',
    cooldownDays: 7,
    identityScope: 'aadhaar',
    checks: {
      aadhaar: true,
      photoId: true,
    },
    notes: '7-day cooldown per devotee ID/Aadhaar.',
  },
  {
    id: 'srv_privileged_darshan',
    name: 'Privileged Darshan (Senior / PH)',
    cooldownDays: 90,
    identityScope: 'aadhaar',
    checks: {
      aadhaar: true,
    },
    notes: '90-day cooldown between privileged category darshans.',
  },
  {
    id: 'srv_sed_300',
    name: '₹300 Special Entry Darshan',
    cooldownDays: null, // No general technical cooldown according to supplied research
    identityScope: 'account',
    checks: {
      account: true,
    },
    notes: 'No general technical cooldown between bookings; transaction & account quota limits apply.',
  },
  {
    id: 'srv_accommodation',
    name: 'Accommodation',
    cooldownDays: 90,
    identityScope: 'combined',
    checks: {
      aadhaar: true,
      mobile: true,
    },
    notes: '90-day cooldown between room/cottage allocations per Aadhaar & mobile.',
  },
];

/**
 * Returns the configured service rule by service ID or undefined if not found.
 */
export function getServiceRule(serviceId: string): TTDServiceRule | undefined {
  return TTD_SERVICE_RULES.find((r) => r.id === serviceId);
}
