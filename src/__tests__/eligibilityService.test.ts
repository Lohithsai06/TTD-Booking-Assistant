// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateCooldownEndDate,
  getLatestApplicableHistory,
  evaluatePilgrimEligibility,
  evaluateOverallPilgrimEligibility,
  evaluateGroupEligibility,
} from '@/services/eligibilityService';
import { StorageService } from '@/storage/storageService';
import { IStorageAdapter } from '@/storage/storageAdapter';
import { RealTTDDOMAdapter, autofillEngine } from '@/services/autofillEngine';
import {
  Pilgrim,
  BookingHistoryEntry,
  BookingHistoryFormData,
  TTD_SERVICE_RULES,
  BookingGeneralDetails,
} from '@/types';

class MockStorageAdapter implements IStorageAdapter {
  private store = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    const val = this.store.get(key);
    return val ? (JSON.parse(val) as T) : null;
  }
  async set<T>(key: string, value: T): Promise<void> {
    this.store.set(key, JSON.stringify(value));
  }
  async remove(key: string): Promise<void> {
    this.store.delete(key);
  }
  async clear(): Promise<void> {
    this.store.clear();
  }
}

function createPilgrim(overrides: Partial<Pilgrim> = {}): Pilgrim {
  return {
    id: 'p-1',
    fullName: 'Srinivasa Rao',
    age: 45,
    gender: 'male',
    idType: 'aadhaar',
    idNumber: '9999 8888 7777',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    email: 'srinivasa@example.com',
    mobileNumber: '9876543210',
    city: 'Tirupati',
    state: 'Andhra Pradesh',
    country: 'India',
    pincode: '517501',
    ...overrides,
  };
}

function createHistoryEntry(overrides: Partial<BookingHistoryEntry> = {}): BookingHistoryEntry {
  const bookedDate = overrides.bookedDate || overrides.visitDate || overrides.bookingDate || '2026-06-01';
  return {
    id: 'hist-1',
    pilgrimId: 'p-1',
    serviceId: 'srv_dip_sevas',
    serviceName: 'Arjitha Sevas — Electronic Dip',
    bookedDate,
    quotaYear: 2026,
    cooldownDays: 180,
    identityChecks: { aadhaar: true, mobile: true },
    notes: 'Suprabhatam Seva',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('TTD Eligibility & Booking History Engine (20 Core Tests)', () => {
  let mockAdapter: MockStorageAdapter;
  let storage: StorageService;
  let domAdapter: RealTTDDOMAdapter;

  beforeEach(() => {
    document.body.innerHTML = '';
    mockAdapter = new MockStorageAdapter();
    storage = new StorageService(mockAdapter);
    domAdapter = new RealTTDDOMAdapter();
    autofillEngine.setAdapter(domAdapter);
  });

  // 1. No history → History Missing / appropriate unknown state
  it('1. No history → History Missing / appropriate unknown state', () => {
    const pilgrim = createPilgrim();
    const dipRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_dip_sevas')!;

    const result = evaluatePilgrimEligibility(pilgrim, dipRule, []);
    expect(result.statusCode).toBe('HISTORY_MISSING');
    expect(result.statusLabel).toBe('⚠ History Missing');
    expect(result.remainingDays).toBe(0);
  });

  // 2. History exists but cooldown expired → No Active Local Restriction
  it('2. History exists but cooldown expired → No Active Local Restriction', () => {
    const pilgrim = createPilgrim();
    const srivaniRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_srivani')!; // 7 days cooldown

    // Booking done 20 days ago relative to referenceDate 2026-09-20
    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_srivani',
        bookingDate: '2026-08-31',
        cooldownDays: 7,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDate);

    expect(result.statusCode).toBe('ELIGIBLE_LOCAL');
    expect(result.statusLabel).toBe('✓ No Active Local Restriction');
    expect(result.remainingDays).toBe(0);
    expect(result.cooldownEndDate).toBe('2026-09-07');
  });

  // 3. Cooldown active → correct remaining days
  it('3. Cooldown active → correct remaining days', () => {
    const pilgrim = createPilgrim();
    const dipRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_dip_sevas')!; // 180 days cooldown

    // Booked on 2026-06-01. Cooldown ends on 2026-11-28 (180 days).
    // Reference date: 2026-09-20 (today)
    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_dip_sevas',
        bookingDate: '2026-06-01',
        cooldownDays: 180,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, dipRule, history, undefined, refDate);

    expect(result.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(result.statusLabel).toBe('⏳ Cooldown Active');
    expect(result.cooldownEndDate).toBe('2026-11-28');
    // Difference between 2026-09-20 and 2026-11-28 in calendar days
    expect(result.remainingDays).toBe(69);
  });

  // 4. Cooldown end date is calculated correctly
  it('4. Cooldown end date is calculated correctly', () => {
    const endDate7 = calculateCooldownEndDate('2026-09-01', 7);
    expect(endDate7).toBe('2026-09-08');

    const endDate90 = calculateCooldownEndDate('2026-01-01', 90);
    expect(endDate90).toBe('2026-04-01');

    const endDate180 = calculateCooldownEndDate('2026-01-01', 180);
    expect(endDate180).toBe('2026-06-30');
  });

  // 5. Different services have independent histories
  it('5. Different services have independent histories', () => {
    const pilgrim = createPilgrim();
    const dipRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_dip_sevas')!;
    const srivaniRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_srivani')!;

    // Devotee has DIP history (active cooldown), but no SRIVANI history
    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_dip_sevas',
        bookingDate: '2026-08-01',
        cooldownDays: 180,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const dipResult = evaluatePilgrimEligibility(pilgrim, dipRule, history, undefined, refDate);
    const srivaniResult = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDate);

    expect(dipResult.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(srivaniResult.statusCode).toBe('HISTORY_MISSING');
  });

  // 6. One service's history does not incorrectly affect another service
  it('6. One service\'s history does not incorrectly affect another service', () => {
    const pilgrim = createPilgrim();
    const sedRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_sed_300')!;
    const angapradakshinamRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_angapradakshinam')!;

    // Devotee booked ₹300 SED yesterday
    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_sed_300',
        bookingDate: '2026-09-19',
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const sedResult = evaluatePilgrimEligibility(pilgrim, sedRule, history, undefined, refDate);
    const angaResult = evaluatePilgrimEligibility(pilgrim, angapradakshinamRule, history, undefined, refDate);

    // ₹300 SED has no technical cooldown
    expect(sedResult.statusCode).toBe('NO_COOLDOWN_RULE');
    // Angapradakshinam has no history recorded
    expect(angaResult.statusCode).toBe('HISTORY_MISSING');
  });

  // 7. Multiple history entries → latest applicable entry is selected
  it('7. Multiple history entries → latest applicable entry is selected', () => {
    const pilgrim = createPilgrim();
    const srivaniRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_srivani')!; // 7-day cooldown

    const history = [
      createHistoryEntry({
        id: 'old-1',
        pilgrimId: pilgrim.id,
        serviceId: 'srv_srivani',
        bookingDate: '2025-01-10', // Expired
        cooldownDays: 7,
      }),
      createHistoryEntry({
        id: 'recent-1',
        pilgrimId: pilgrim.id,
        serviceId: 'srv_srivani',
        bookingDate: '2026-09-18', // Recent (2 days ago from 2026-09-20)
        cooldownDays: 7,
      }),
      createHistoryEntry({
        id: 'mid-1',
        pilgrimId: pilgrim.id,
        serviceId: 'srv_srivani',
        bookingDate: '2026-03-15',
        cooldownDays: 7,
      }),
    ];

    const latest = getLatestApplicableHistory(history, 'srv_srivani', pilgrim.id);
    expect(latest?.id).toBe('recent-1');

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDate);

    expect(result.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(result.lastBookingDate).toBe('2026-09-18');
    expect(result.cooldownEndDate).toBe('2026-09-25');
    expect(result.remainingDays).toBe(5);
  });

  // 8. Email-based rule evaluates email identity
  it('8. Email-based rule evaluates email identity', () => {
    const generalArjithaRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_general_arjitha')!;
    expect(generalArjithaRule.checks.email).toBe(true);

    const pilgrim = createPilgrim({ email: 'primary@example.com' });
    const accountDetails: BookingGeneralDetails = { email: 'primary@example.com' };

    // Record booking associated with account
    const history = [
      createHistoryEntry({
        pilgrimId: undefined, // Account booking
        serviceId: 'srv_general_arjitha',
        bookingDate: '2026-08-01',
        cooldownDays: 180,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, generalArjithaRule, history, accountDetails, refDate);

    expect(result.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(result.cooldownEndDate).toBe('2027-01-28'); // 180 days from Aug 1, 2026 = Jan 28, 2027
  });

  // 9. Mobile-based rule evaluates mobile identity
  it('9. Mobile-based rule evaluates mobile identity', () => {
    const dipRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_dip_sevas')!;
    expect(dipRule.checks.mobile).toBe(true);

    const pilgrim = createPilgrim({ mobileNumber: '9988776655' });
    const accountDetails: BookingGeneralDetails = { mobileNumber: '9988776655' };

    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_dip_sevas',
        bookingDate: '2026-08-15',
        cooldownDays: 180,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, dipRule, history, accountDetails, refDate);
    expect(result.statusCode).toBe('COOLDOWN_ACTIVE');
  });

  // 10. Aadhaar-based rule evaluates pilgrim identity
  it('10. Aadhaar-based rule evaluates pilgrim identity', () => {
    const angapradakshinamRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_angapradakshinam')!;
    expect(angapradakshinamRule.identityScope).toBe('aadhaar');

    const pilgrimA = createPilgrim({ id: 'p-a', idNumber: '1111 2222 3333' });
    const pilgrimB = createPilgrim({ id: 'p-b', idNumber: '4444 5555 6666' });

    const history = [
      createHistoryEntry({
        pilgrimId: pilgrimA.id,
        serviceId: 'srv_angapradakshinam',
        bookingDate: '2026-08-01',
        cooldownDays: 180,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const resultA = evaluatePilgrimEligibility(pilgrimA, angapradakshinamRule, history, undefined, refDate);
    const resultB = evaluatePilgrimEligibility(pilgrimB, angapradakshinamRule, history, undefined, refDate);

    expect(resultA.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(resultB.statusCode).toBe('HISTORY_MISSING');
  });

  // 11. Combined identity rule evaluates all configured identities
  it('11. Combined identity rule evaluates all configured identities', () => {
    const accommodationRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_accommodation')!;
    expect(accommodationRule.identityScope).toBe('combined');
    expect(accommodationRule.checks.aadhaar).toBe(true);
    expect(accommodationRule.checks.mobile).toBe(true);

    const pilgrim = createPilgrim({ id: 'p-1', mobileNumber: '9876543210' });
    const account: BookingGeneralDetails = { mobileNumber: '9876543210' };

    // Booking made under account mobile
    const history = [
      createHistoryEntry({
        pilgrimId: undefined,
        serviceId: 'srv_accommodation',
        bookingDate: '2026-09-01',
        cooldownDays: 90,
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const result = evaluatePilgrimEligibility(pilgrim, accommodationRule, history, account, refDate);

    expect(result.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(result.remainingDays).toBe(71);
  });

  // 12. Account-level history is not incorrectly copied to individual pilgrims
  it('12. Account-level history is not incorrectly copied to individual pilgrims', () => {
    const history = [
      createHistoryEntry({
        id: 'acc-1',
        pilgrimId: undefined, // Account booking
        serviceId: 'srv_angapradakshinam', // Aadhaar-scoped service
        bookingDate: '2026-09-01',
        cooldownDays: 180,
      }),
    ];

    const pilgrim = createPilgrim({ id: 'p-solo' });
    const angaRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_angapradakshinam')!;

    // Aadhaar-scoped service must NOT use account-level history
    const result = evaluatePilgrimEligibility(pilgrim, angaRule, history);
    expect(result.statusCode).toBe('HISTORY_MISSING');
  });

  // 13. Group eligibility evaluates every member independently
  it('13. Group eligibility evaluates every member independently', () => {
    const p1 = createPilgrim({ id: 'p-1', fullName: 'Pilgrim One' });
    const p2 = createPilgrim({ id: 'p-2', fullName: 'Pilgrim Two' });
    const p3 = createPilgrim({ id: 'p-3', fullName: 'Pilgrim Three' });

    // P1 has active cooldown, P2 has expired cooldown, P3 has no history
    const history = [
      createHistoryEntry({
        pilgrimId: 'p-1',
        serviceId: 'srv_dip_sevas',
        bookingDate: '2026-08-01',
        cooldownDays: 180,
      }),
      createHistoryEntry({
        pilgrimId: 'p-2',
        serviceId: 'srv_srivani',
        bookingDate: '2026-08-01',
        cooldownDays: 7, // Expired
      }),
    ];

    const refDate = new Date('2026-09-20T10:00:00Z');
    const summary = evaluateGroupEligibility([p1, p2, p3], TTD_SERVICE_RULES, history, undefined, refDate);

    expect(summary.totalMembers).toBe(3);
    expect(summary.cooldownActiveCount).toBe(1); // p1
    expect(summary.eligibleCount).toBe(1); // p2
    expect(summary.historyMissingCount).toBe(1); // p3
    expect(summary.memberSummaries[0].statusCode).toBe('COOLDOWN_ACTIVE');
    expect(summary.memberSummaries[1].statusCode).toBe('ELIGIBLE_LOCAL');
    expect(summary.memberSummaries[2].statusCode).toBe('HISTORY_MISSING');
  });

  // 14. Missing pilgrim history does not crash the group
  it('14. Missing pilgrim history does not crash the group', () => {
    const p1 = createPilgrim({ id: 'p-1' });
    const p2 = createPilgrim({ id: 'p-2' });

    expect(() => {
      const summary = evaluateGroupEligibility([p1, p2], TTD_SERVICE_RULES, []);
      expect(summary.totalMembers).toBe(2);
      expect(summary.historyMissingCount).toBe(2);
    }).not.toThrow();
  });

  // 15. Existing pilgrim data remains intact
  it('15. Existing pilgrim data remains intact', async () => {
    const pilgrim = await storage.savePilgrim({
      fullName: 'Padmavathi Amma',
      age: 52,
      gender: 'female',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
    });

    const retrieved = await storage.getPilgrimById(pilgrim.id);
    expect(retrieved?.fullName).toBe('Padmavathi Amma');
    expect(retrieved?.age).toBe(52);
    expect(retrieved?.idNumber).toBe('1234 5678 9012');
  });

  // 16. Existing group data remains intact
  it('16. Existing group data remains intact', async () => {
    const p1 = await storage.savePilgrim({ fullName: 'P1', age: 20, gender: 'male', idType: 'aadhaar', idNumber: '1111 2222 3333' });
    const p2 = await storage.savePilgrim({ fullName: 'P2', age: 30, gender: 'female', idType: 'aadhaar', idNumber: '4444 5555 6666' });

    const group = await storage.saveGroup({
      name: 'Family Darshan',
      pilgrimIds: [p1.id, p2.id],
    });

    const groups = await storage.getGroups();
    expect(groups.find((g) => g.id === group.id)?.pilgrimIds).toEqual([p1.id, p2.id]);
  });

  // 17. Existing selectedPilgrimIds behavior remains intact
  it('17. Existing selectedPilgrimIds behavior remains intact', async () => {
    await storage.saveSelectedPilgrimIds(['id-1', 'id-2']);
    const ids = await storage.getSelectedPilgrimIds();
    expect(ids).toEqual(['id-1', 'id-2']);
  });

  // 18. Existing individual autofill remains intact
  it('18. Existing individual autofill remains intact', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <div class="pilgrim-card" id="row-0">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select name="gender"><option value="male">Male</option></select>
          <select name="proof"><option value="aadhaar">Aadhaar Card</option></select>
          <input name="idNumber" placeholder="Photo ID Number" />
        </div>
      </section>
    `;

    const devotee = createPilgrim({
      fullName: 'Ramanathan',
      age: 40,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
    });

    const result = await domAdapter.fillRows([devotee]);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);

    const nameInput = document.querySelector('input[placeholder="Devotee Name"]') as HTMLInputElement;
    const idInput = document.querySelector('input[placeholder="Photo ID Number"]') as HTMLInputElement;

    expect(nameInput.value).toBe('Ramanathan');
    expect(idInput.value).toBe('123456789012'); // Normalized raw Aadhaar digits
  });

  // 19. Existing group autofill remains intact
  it('19. Existing group autofill remains intact', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <div class="pilgrim-card" id="row-0">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select name="gender"><option value="male">Male</option></select>
          <select name="proof"><option value="aadhaar">Aadhaar Card</option></select>
          <input name="idNumber" placeholder="Photo ID Number" />
        </div>
        <div class="pilgrim-card" id="row-1">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select name="gender"><option value="female">Female</option></select>
          <select name="proof"><option value="aadhaar">Aadhaar Card</option></select>
          <input name="idNumber" placeholder="Photo ID Number" />
        </div>
      </section>
    `;

    const pA = createPilgrim({ id: 'pA', fullName: 'Group Devotee 1', age: 35 });
    const pB = createPilgrim({ id: 'pB', fullName: 'Group Devotee 2', age: 32, gender: 'female' });

    const result = await autofillEngine.executeAutofill([pA, pB]);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(2);

    const names = [...document.querySelectorAll('input[placeholder="Devotee Name"]')].map(
      (el) => (el as HTMLInputElement).value
    );
    expect(names).toEqual(['Group Devotee 1', 'Group Devotee 2']);
  });

  // 20. Eligibility calculation does not modify stored history
  it('20. Eligibility calculation does not modify stored history', async () => {
    const entryData: BookingHistoryFormData = {
      pilgrimId: 'p-1',
      serviceId: 'srv_dip_sevas',
      serviceName: 'Electronic Dip',
      bookedDate: '2026-07-01',
      cooldownDays: 180,
    };

    await storage.saveBookingHistoryEntry(entryData);
    const beforeHistory = await storage.getBookingHistory();
    const beforeJson = JSON.stringify(beforeHistory);

    const pilgrim = createPilgrim({ id: 'p-1' });
    evaluateOverallPilgrimEligibility(pilgrim, TTD_SERVICE_RULES, beforeHistory);

    const afterHistory = await storage.getBookingHistory();
    const afterJson = JSON.stringify(afterHistory);

    expect(beforeJson).toBe(afterJson);
  });

  // 21. Booked Date represents scheduled Darshan/Visit date and is used for cooldown calculation
  it('21. Booked Date represents scheduled Darshan date (not purchase date) and drives cooldown', () => {
    // Scenario: User purchased ticket on 01/08/2026 for Darshan on 17/08/2026
    // Booked Date = 17/08/2026.
    // Service: SRIVANI (7 days cooldown).
    // Cooldown must start on 17/08/2026 and end on 24/08/2026 (2026-08-24), NOT 08/08/2026!
    const pilgrim = createPilgrim({ id: 'p-darshan' });
    const srivaniRule = TTD_SERVICE_RULES.find((r) => r.id === 'srv_srivani')!;

    const history = [
      createHistoryEntry({
        pilgrimId: pilgrim.id,
        serviceId: 'srv_srivani',
        bookedDate: '2026-08-17', // Scheduled Darshan/Visit date
        cooldownDays: 7,
      }),
    ];

    // Check 1: On 2026-08-10 (after purchase on Aug 1, but before Darshan on Aug 17)
    const refDateBeforeDarshan = new Date('2026-08-10T10:00:00Z');
    const resultBefore = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDateBeforeDarshan);
    expect(resultBefore.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(resultBefore.cooldownEndDate).toBe('2026-08-24');
    expect(resultBefore.remainingDays).toBe(14); // 14 days remaining until 2026-08-24

    // Check 2: On 2026-08-20 (during 7-day cooldown period after Darshan)
    const refDateDuringCooldown = new Date('2026-08-20T10:00:00Z');
    const resultDuring = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDateDuringCooldown);
    expect(resultDuring.statusCode).toBe('COOLDOWN_ACTIVE');
    expect(resultDuring.cooldownEndDate).toBe('2026-08-24');
    expect(resultDuring.remainingDays).toBe(4);

    // Check 3: On 2026-08-25 (after cooldown completes on 2026-08-24)
    const refDateAfterCooldown = new Date('2026-08-25T10:00:00Z');
    const resultAfter = evaluatePilgrimEligibility(pilgrim, srivaniRule, history, undefined, refDateAfterCooldown);
    expect(resultAfter.statusCode).toBe('ELIGIBLE_LOCAL');
    expect(resultAfter.remainingDays).toBe(0);
  });

  // 22. Legacy record migration safely converts old visitDate to bookedDate, fallback to bookingDate
  it('22. Legacy record migration safely converts old visitDate to bookedDate, fallback to bookingDate', async () => {
    // Setup older storage schema with previous bookingDate + visitDate structure
    const legacyData = {
      version: 1,
      pilgrims: [],
      groups: [],
      bookingHistory: [
        {
          id: 'legacy-1',
          pilgrimId: 'p-1',
          serviceId: 'srv_srivani',
          serviceName: 'SRIVANI Trust Tickets',
          bookingDate: '2026-08-01', // Transaction date
          visitDate: '2026-08-17', // Scheduled visit date
          cooldownDays: 7,
          createdAt: '2026-08-01T00:00:00Z',
          updatedAt: '2026-08-01T00:00:00Z',
        },
        {
          id: 'legacy-2',
          pilgrimId: 'p-2',
          serviceId: 'srv_dip_sevas',
          serviceName: 'Electronic Dip',
          bookingDate: '2026-07-15', // Only bookingDate was provided
          cooldownDays: 180,
          createdAt: '2026-07-15T00:00:00Z',
          updatedAt: '2026-07-15T00:00:00Z',
        },
      ],
    };

    await mockAdapter.set('ttd_booking_assistant_data', legacyData);
    const initialized = await storage.initialize();

    const history = initialized.bookingHistory || [];
    expect(history.length).toBe(2);

    const migrated1 = history.find((h) => h.id === 'legacy-1');
    // visitDate ('2026-08-17') must have become bookedDate
    expect(migrated1?.bookedDate).toBe('2026-08-17');
    expect(migrated1?.quotaYear).toBe(2026);

    const migrated2 = history.find((h) => h.id === 'legacy-2');
    // In absence of visitDate, bookingDate ('2026-07-15') becomes bookedDate
    expect(migrated2?.bookedDate).toBe('2026-07-15');
    expect(migrated2?.quotaYear).toBe(2026);
  });

  // 23. StorageService.saveBookingHistoryEntry stores bookedDate as scheduled date
  it('23. StorageService.saveBookingHistoryEntry stores bookedDate as scheduled date', async () => {
    const entryData: BookingHistoryFormData = {
      pilgrimId: 'p-new',
      serviceId: 'srv_accommodation_tirumala',
      serviceName: 'Tirumala Accommodation',
      bookedDate: '2026-10-15',
      cooldownDays: 90,
      notes: 'Scheduled Tirumala cottage stay',
    };

    const saved = await storage.saveBookingHistoryEntry(entryData);
    expect(saved.bookedDate).toBe('2026-10-15');
    expect(saved.quotaYear).toBe(2026);

    const fromStorage = await storage.getBookingHistoryForPilgrim('p-new');
    expect(fromStorage.length).toBe(1);
    expect(fromStorage[0].bookedDate).toBe('2026-10-15');
    expect(fromStorage[0].notes).toBe('Scheduled Tirumala cottage stay');
  });
});
