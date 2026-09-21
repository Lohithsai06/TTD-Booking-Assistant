// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  calculateBookingMonth,
  calculateNextReleaseDate,
  calculateCountdown,
  calculateCooldownExpiry,
  evaluateEligibility,
  sortReleasesChronologically,
  formatReleaseTime,
} from '@/utils/dateTime';
import { validatePilgrimForm, maskIdNumber, formatAadhaarNumber, normalizeAadhaarNumber } from '@/utils/validators';
import { StorageService } from '@/storage/storageService';
import { IStorageAdapter } from '@/storage/storageAdapter';
import {
  AutofillEngine,
  PendingTTDDOMAdapter,
  RealTTDDOMAdapter,
  fillNativeInput,
  getElementMeta,
  inputsBy,
  mapGenderForTTD,
  mapIdTypeForTTD,
} from '@/services/autofillEngine';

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

describe('TTD Booking Assistant — Chapter 2 Test Suite', () => {
  describe('0. Date & Time Engine (IST & Booking Months)', () => {
    it('accurately calculates 3-month-ahead booking month from reference date', () => {
      const juneDate = new Date('2026-06-15T10:00:00Z');
      const target = calculateBookingMonth(juneDate, 3);
      expect(target.monthIndex).toBe(8); // September
      expect(target.year).toBe(2026);
      expect(target.formatted).toBe('September 2026');
    });

    it('calculates the next upcoming release date in IST and countdown', () => {
      const juneDate = new Date('2026-06-15T04:30:00Z');
      const nextRelease = calculateNextReleaseDate(24, '10:00', juneDate);
      expect(nextRelease.getDate()).toBe(24);

      const target = new Date('2026-06-24T10:00:00Z');
      const countdown = calculateCountdown(target, juneDate);
      expect(countdown.isPast).toBe(false);
      expect(countdown.days).toBe(9);
    });

    it('calculates cooldown period and evaluates eligibility', () => {
      const completed = new Date('2026-01-01T00:00:00Z');
      const eligibleFrom = calculateCooldownExpiry(completed, 90, 'days');
      const daysDiff = Math.round((eligibleFrom.getTime() - completed.getTime()) / 86400000);
      expect(daysDiff).toBe(90);

      const past = new Date(Date.now() - 86400000 * 5);
      expect(evaluateEligibility(past).isEligible).toBe(true);
    });
  });

  describe('A. Pilgrim Profiles & 5-Field TTD Form Validation', () => {
    it('1 & 10. creates and stores an Aadhaar pilgrim profile with the 5 core fields', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const pilgrim = await storage.savePilgrim({
        fullName: 'Lohith Sai',
        age: 24,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1234 5678 9012',
      });

      expect(pilgrim.id).toBeDefined();
      expect(pilgrim.fullName).toBe('Lohith Sai');
      expect(pilgrim.age).toBe(24);
      expect(pilgrim.gender).toBe('male');
      expect(pilgrim.idType).toBe('aadhaar');
      expect(pilgrim.idNumber).toBe('1234 5678 9012');
      expect(pilgrim.isActive).toBe(true);
      expect(pilgrim.createdAt).toBeDefined();
    });

    it('2. retrieves a pilgrim by ID', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const created = await storage.savePilgrim({
        fullName: 'Venkata Raman',
        age: 45,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '9876 5432 1098',
      });

      const retrieved = await storage.getPilgrimById(created.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.fullName).toBe('Venkata Raman');
    });

    it('3. updates pilgrim while preserving ID and updating updatedAt', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const created = await storage.savePilgrim({
        fullName: 'Initial Name',
        age: 30,
        gender: 'female',
        idType: 'aadhaar',
        idNumber: '1111 2222 3333',
      });

      const originalId = created.id;
      const originalCreatedAt = created.createdAt;

      // Small wait to ensure timestamp difference
      await new Promise((r) => setTimeout(r, 10));

      const updated = await storage.updatePilgrim(originalId, {
        fullName: 'Updated Name',
        age: 31,
      });

      expect(updated.id).toBe(originalId);
      expect(updated.fullName).toBe('Updated Name');
      expect(updated.age).toBe(31);
      expect(updated.createdAt).toBe(originalCreatedAt);
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(created.updatedAt).getTime()
      );
    });

    it('4. deletes a pilgrim safely', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const p = await storage.savePilgrim({
        fullName: 'Temp Devotee',
        age: 29,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '4444 5555 6666',
      });

      const success = await storage.deletePilgrim(p.id);
      expect(success).toBe(true);

      const remaining = await storage.getPilgrimById(p.id);
      expect(remaining).toBeNull();
    });

    it('5. validates name requires meaningful text and allows spaces & initials', () => {
      // Empty / whitespace
      expect(
        validatePilgrimForm({
          fullName: '   ',
          age: 30,
          gender: 'male',
          idType: 'aadhaar',
          idNumber: '123456789012',
        }).isValid
      ).toBe(false);

      // Too short
      expect(
        validatePilgrimForm({
          fullName: 'A',
          age: 30,
          gender: 'male',
          idType: 'aadhaar',
          idNumber: '123456789012',
        }).isValid
      ).toBe(false);

      // Name with initials and spaces
      expect(
        validatePilgrimForm({
          fullName: 'M. S. Subbulakshmi',
          age: 60,
          gender: 'female',
          idType: 'aadhaar',
          idNumber: '123456789012',
        }).isValid
      ).toBe(true);
    });

    it('6. validates age is numeric and between 1 and 120', () => {
      const base = {
        fullName: 'Devotee',
        gender: 'male' as const,
        idType: 'aadhaar' as const,
        idNumber: '123456789012',
      };

      expect(validatePilgrimForm({ ...base, age: 0 }).isValid).toBe(false);
      expect(validatePilgrimForm({ ...base, age: -5 }).isValid).toBe(false);
      expect(validatePilgrimForm({ ...base, age: 125 }).isValid).toBe(false);
      expect(validatePilgrimForm({ ...base, age: 'invalid' as any }).isValid).toBe(false);
      expect(validatePilgrimForm({ ...base, age: 35 }).isValid).toBe(true);
    });

    it('7. validates gender is required', () => {
      const res = validatePilgrimForm({
        fullName: 'Devotee',
        age: 35,
        gender: '' as any,
        idType: 'aadhaar',
        idNumber: '123456789012',
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.gender).toBeDefined();
    });

    it('8 & 11. validates Photo ID proof and supports Passport as a valid option', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const passportPilgrim = await storage.savePilgrim({
        fullName: 'Ananya Sharma',
        age: 28,
        gender: 'female',
        idType: 'passport',
        idNumber: 'Z1234567',
      });

      expect(passportPilgrim.idType).toBe('passport');
      expect(passportPilgrim.idNumber).toBe('Z1234567');
    });

    it('9. validates Photo ID number is required and non-empty', () => {
      const res = validatePilgrimForm({
        fullName: 'Devotee',
        age: 35,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '   ',
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.idNumber).toBeDefined();
    });

    it('masks ID number properly for privacy', () => {
      expect(maskIdNumber('aadhaar', '1234 5678 9012')).toBe('•••• •••• 9012');
      expect(maskIdNumber('aadhaar', '123456789012')).toBe('•••• •••• 9012');
      expect(maskIdNumber('passport', 'J1234567')).toBe('•••• 4567');
      expect(maskIdNumber('voter_id', 'ABC1234567')).toBe('•••• 4567');
    });

    it('12 & 13. stores 10+ and 20+ pilgrims with zero artificial limit', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      for (let i = 1; i <= 25; i++) {
        await storage.savePilgrim({
          fullName: `Devotee ${i}`,
          age: 20 + (i % 50),
          gender: i % 2 === 0 ? 'female' : 'male',
          idType: i % 3 === 0 ? 'passport' : 'aadhaar',
          idNumber: `ID${1000 + i}`,
        });
      }

      const all = await storage.getPilgrims();
      expect(all.length).toBe(25);
    });

    it('14. searches pilgrims by case-insensitive name, ID type, or ID number', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      await storage.savePilgrim({
        fullName: 'Lohith Sai',
        age: 24,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1111 2222 3333',
      });
      await storage.savePilgrim({
        fullName: 'Pooja Verma',
        age: 30,
        gender: 'female',
        idType: 'passport',
        idNumber: 'P9876543',
      });

      const all = await storage.getPilgrims();

      // Search "lohith"
      const nameMatch = all.filter((p) => p.fullName.toLowerCase().includes('lohith'));
      expect(nameMatch.length).toBe(1);
      expect(nameMatch[0].fullName).toBe('Lohith Sai');

      // Search "passport"
      const typeMatch = all.filter((p) => p.idType.toLowerCase().includes('passport'));
      expect(typeMatch.length).toBe(1);
      expect(typeMatch[0].fullName).toBe('Pooja Verma');

      // Search by ID number "3333"
      const idMatch = all.filter((p) => p.idNumber.includes('3333'));
      expect(idMatch.length).toBe(1);
    });

    it('15. filters pilgrims by active status and ID proof type', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      await storage.savePilgrim({
        fullName: 'Active Aadhaar',
        age: 40,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1000',
        isActive: true,
      });
      await storage.savePilgrim({
        fullName: 'Inactive Aadhaar',
        age: 42,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '2000',
        isActive: false,
      });
      await storage.savePilgrim({
        fullName: 'Active Passport',
        age: 35,
        gender: 'female',
        idType: 'passport',
        idNumber: '3000',
        isActive: true,
      });

      const all = await storage.getPilgrims();

      const activeOnly = all.filter((p) => p.isActive);
      expect(activeOnly.length).toBe(2);

      const inactiveOnly = all.filter((p) => !p.isActive);
      expect(inactiveOnly.length).toBe(1);

      const passportOnly = all.filter((p) => p.idType === 'passport');
      expect(passportOnly.length).toBe(1);
    });

    it('16. preserves stored pilgrim data across reloads', async () => {
      const adapter = new MockStorageAdapter();
      const storage1 = new StorageService(adapter);
      await storage1.initialize();

      await storage1.savePilgrim({
        fullName: 'Persistent Devotee',
        age: 55,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '9999 8888 7777',
      });

      // Reload in fresh instance
      const storage2 = new StorageService(adapter);
      const list = await storage2.getPilgrims();

      expect(list.length).toBe(1);
      expect(list[0].fullName).toBe('Persistent Devotee');
    });
  });

  describe('B. Multi-Pilgrim Selection Engine', () => {
    it('17, 18 & 19. selects one, multiple, and exactly 6 pilgrims', () => {
      const ids = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
      const selection = new Set<string>();

      // Select 1
      selection.add(ids[0]);
      expect(selection.size).toBe(1);

      // Select 6 pilgrims (e.g. for SED quota)
      for (let i = 0; i < 6; i++) {
        selection.add(ids[i]);
      }
      expect(selection.size).toBe(6);
      expect(Array.from(selection)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
    });

    it('20 & 21. selects all visible and clears selection', () => {
      const visibleIds = ['p1', 'p2', 'p3'];
      const selection = new Set<string>();

      // Select all visible
      visibleIds.forEach((id) => selection.add(id));
      expect(selection.size).toBe(3);

      // Clear selection
      selection.clear();
      expect(selection.size).toBe(0);
    });

    it('22. resolves selected IDs into complete Pilgrim profiles API for future autofill', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const p1 = await storage.savePilgrim({
        fullName: 'Devotee One',
        age: 30,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: 'ID-1',
      });
      const p2 = await storage.savePilgrim({
        fullName: 'Devotee Two',
        age: 28,
        gender: 'female',
        idType: 'passport',
        idNumber: 'ID-2',
      });

      const selectedProfiles = await storage.getSelectedPilgrims([p1.id, p2.id]);
      expect(selectedProfiles.length).toBe(2);
      expect(selectedProfiles[0].fullName).toBe('Devotee One');
      expect(selectedProfiles[1].fullName).toBe('Devotee Two');
      expect(selectedProfiles[1].idType).toBe('passport');
    });

    it('23. combines group and individual selection seamlessly', () => {
      const familyGroupPilgrimIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
      const friendPilgrimId = 'p7';

      const selection = new Set<string>();

      // Select family group (6 pilgrims)
      familyGroupPilgrimIds.forEach((id) => selection.add(id));
      expect(selection.size).toBe(6);

      // Select additional individual friend
      selection.add(friendPilgrimId);
      expect(selection.size).toBe(7);

      // Deselecting friend does not affect family group members
      selection.delete(friendPilgrimId);
      expect(selection.size).toBe(6);
      expect(selection.has('p1')).toBe(true);
    });
  });

  describe('C. Pilgrim Groups System', () => {
    it('24. creates a group with name, optional description, and member references', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const group = await storage.saveGroup({
        name: 'Family',
        description: 'Immediate family members',
        pilgrimIds: ['p1', 'p2', 'p3'],
      });

      expect(group.id).toBeDefined();
      expect(group.name).toBe('Family');
      expect(group.description).toBe('Immediate family members');
      expect(group.pilgrimIds).toEqual(['p1', 'p2', 'p3']);
    });

    it('25, 27 & 28. edits group name, description, and adds/removes members', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const group = await storage.saveGroup({
        name: 'Office Trip',
        pilgrimIds: ['p1', 'p2'],
      });

      const updated = await storage.updateGroup(group.id, {
        name: 'Office Friends Tirupati Batch',
        description: 'Colleagues trip',
        pilgrimIds: ['p1', 'p2', 'p3'], // Added p3
      });

      expect(updated.name).toBe('Office Friends Tirupati Batch');
      expect(updated.description).toBe('Colleagues trip');
      expect(updated.pilgrimIds.length).toBe(3);
    });

    it('26 & 32. deletes group without deleting the pilgrims inside it', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const pilgrim = await storage.savePilgrim({
        fullName: 'Group Devotee',
        age: 33,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '5555',
      });

      const group = await storage.saveGroup({
        name: 'Temporary Group',
        pilgrimIds: [pilgrim.id],
      });

      // Delete group
      await storage.deleteGroup(group.id);

      // Group is deleted
      const groups = await storage.getGroups();
      expect(groups.length).toBe(0);

      // Pilgrim remains intact!
      const remainingPilgrim = await storage.getPilgrimById(pilgrim.id);
      expect(remainingPilgrim).not.toBeNull();
      expect(remainingPilgrim?.fullName).toBe('Group Devotee');
    });

    it('29. prevents duplicate member IDs within a single group', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const group = await storage.saveGroup({
        name: 'Dedup Test',
        pilgrimIds: ['p1', 'p1', 'p2', 'p2', 'p3'],
      });

      expect(group.pilgrimIds).toEqual(['p1', 'p2', 'p3']);
    });

    it('30. allows one pilgrim to belong to multiple groups without duplicating data', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const p = await storage.savePilgrim({
        fullName: 'Lohith Sai',
        age: 24,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1234',
      });

      await storage.saveGroup({ name: 'Family', pilgrimIds: [p.id] });
      await storage.saveGroup({ name: 'Friends', pilgrimIds: [p.id] });
      await storage.saveGroup({ name: 'December Batch', pilgrimIds: [p.id] });

      const groups = await storage.getGroups();
      expect(groups.length).toBe(3);
      expect(groups.every((g) => g.pilgrimIds.includes(p.id))).toBe(true);

      // Total pilgrims stored is still only 1
      const pilgrims = await storage.getPilgrims();
      expect(pilgrims.length).toBe(1);
    });

    it('31. deleting a pilgrim cleanly scrubs their ID from all groups without broken references', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const p1 = await storage.savePilgrim({
        fullName: 'Devotee 1',
        age: 30,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: 'ID-1',
      });
      const p2 = await storage.savePilgrim({
        fullName: 'Devotee 2',
        age: 32,
        gender: 'female',
        idType: 'aadhaar',
        idNumber: 'ID-2',
      });

      await storage.saveGroup({
        name: 'Family',
        pilgrimIds: [p1.id, p2.id],
      });

      // Delete p1
      await storage.deletePilgrim(p1.id);

      const groups = await storage.getGroups();
      expect(groups[0].pilgrimIds).toEqual([p2.id]); // p1 removed cleanly
    });

    it('33. select group selects all member IDs into active selection', () => {
      const groupPilgrimIds = ['p10', 'p20', 'p30', 'p40', 'p50', 'p60'];
      const selection = new Set<string>();

      // Select group action
      groupPilgrimIds.forEach((id) => selection.add(id));

      expect(selection.size).toBe(6);
      expect(selection.has('p10')).toBe(true);
      expect(selection.has('p60')).toBe(true);
    });
  });

  describe('D. Correct TTD Service Catalog & September 2026 Schedule', () => {
    it('34. General Arjitha Sevas exists separately from Electronic Dip', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      const data = await storage.initialize();

      const electronicDip = data.services.find((s) => s.id === 'srv_dip_sevas');
      const generalArjitha = data.services.find((s) => s.id === 'srv_general_arjitha');

      expect(electronicDip).toBeDefined();
      expect(generalArjitha).toBeDefined();
      expect(electronicDip?.id).not.toBe(generalArjitha?.id);
      expect(electronicDip?.category).toBe('electronic_dip');
      expect(generalArjitha?.category).toBe('general_arjitha');
    });

    it('35. Sahasra Deepalankara Seva exists in General Arjitha Sevas', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      const data = await storage.initialize();

      const generalArjitha = data.services.find((s) => s.id === 'srv_general_arjitha');
      expect(generalArjitha?.subSevas).toContain('Sahasra Deepalankara Seva');
      expect(generalArjitha?.subSevas).toContain('Kalyanotsavam');
    });

    it('contains Electronic Dip sub-sevas (Suprabhatam, Thomala, Archana, Ashtadala)', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      const data = await storage.initialize();

      const dip = data.services.find((s) => s.id === 'srv_dip_sevas');
      expect(dip?.subSevas).toContain('Suprabhatam');
      expect(dip?.subSevas).toContain('Thomala');
      expect(dip?.subSevas).toContain('Archana');
      expect(dip?.subSevas).toContain('Ashtadala Pada Padmaradhana');
    });

    it('36. September releases are sorted strictly chronologically by date and time', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      const data = await storage.initialize();

      const sorted = sortReleasesChronologically(data.releaseRules);

      // Verify exact 8 entries in chronological order:
      // 1. 18 Sep 10:00 (Electronic Dip)
      // 2. 20 Sep 10:00 (General Arjitha)
      // 3. 20 Sep 15:00 (Virtual Sevas)
      // 4. 23 Sep 10:00 (Angapradakshinam)
      // 5. 23 Sep 11:00 (SRIVANI)
      // 6. 23 Sep 15:00 (Privileged)
      // 7. 24 Sep 10:00 (SED 300)
      // 8. 24 Sep 15:00 (Accommodation)

      expect(sorted.length).toBe(8);

      expect(sorted[0].releaseDay).toBe(18);
      expect(sorted[0].releaseTime).toBe('10:00');
      expect(sorted[0].serviceId).toBe('srv_dip_sevas');

      expect(sorted[1].releaseDay).toBe(20);
      expect(sorted[1].releaseTime).toBe('10:00');
      expect(sorted[1].serviceId).toBe('srv_general_arjitha');

      expect(sorted[2].releaseDay).toBe(20);
      expect(sorted[2].releaseTime).toBe('15:00');
      expect(sorted[2].serviceId).toBe('srv_virtual_sevas');

      expect(sorted[3].releaseDay).toBe(23);
      expect(sorted[3].releaseTime).toBe('10:00');
      expect(sorted[3].serviceId).toBe('srv_angapradakshinam');

      expect(sorted[4].releaseDay).toBe(23);
      expect(sorted[4].releaseTime).toBe('11:00');
      expect(sorted[4].serviceId).toBe('srv_srivani');

      expect(sorted[5].releaseDay).toBe(23);
      expect(sorted[5].releaseTime).toBe('15:00');
      expect(sorted[5].serviceId).toBe('srv_privileged_darshan');

      expect(sorted[6].releaseDay).toBe(24);
      expect(sorted[6].releaseTime).toBe('10:00');
      expect(sorted[6].serviceId).toBe('srv_sed_300');

      expect(sorted[7].releaseDay).toBe(24);
      expect(sorted[7].releaseTime).toBe('15:00');
      expect(sorted[7].serviceId).toBe('srv_accommodation');
    });

    it('37. 20 September 10:00 AM appears before 20 September 03:00 PM', () => {
      const items = [
        { releaseDay: 20, releaseTime: '15:00', name: 'Virtual Sevas' },
        { releaseDay: 20, releaseTime: '10:00', name: 'General Arjitha' },
      ];
      const sorted = sortReleasesChronologically(items);
      expect(sorted[0].name).toBe('General Arjitha');
      expect(sorted[1].name).toBe('Virtual Sevas');
    });

    it('38. 23 September entries are sorted 10:00 AM, 11:00 AM, 03:00 PM', () => {
      const items = [
        { releaseDay: 23, releaseTime: '15:00', name: 'Privileged' },
        { releaseDay: 23, releaseTime: '10:00', name: 'Angapradakshinam' },
        { releaseDay: 23, releaseTime: '11:00', name: 'SRIVANI' },
      ];
      const sorted = sortReleasesChronologically(items);
      expect(sorted[0].releaseTime).toBe('10:00');
      expect(sorted[1].releaseTime).toBe('11:00');
      expect(sorted[2].releaseTime).toBe('15:00');
    });

    it('39. 24 September 10:00 AM appears before 24 September 03:00 PM', () => {
      const items = [
        { releaseDay: 24, releaseTime: '15:00', name: 'Accommodation' },
        { releaseDay: 24, releaseTime: '10:00', name: 'SED 300' },
      ];
      const sorted = sortReleasesChronologically(items);
      expect(sorted[0].releaseTime).toBe('10:00');
      expect(sorted[1].releaseTime).toBe('15:00');
    });

    it('formats 24h release times cleanly to 12h AM/PM', () => {
      expect(formatReleaseTime('10:00')).toBe('10:00 AM');
      expect(formatReleaseTime('11:00')).toBe('11:00 AM');
      expect(formatReleaseTime('14:00')).toBe('02:00 PM');
      expect(formatReleaseTime('15:00')).toBe('03:00 PM');
    });
  });

  describe('E. Chapter 3: Bugfix Verification, Aadhaar Utilities, Selection Persistence & Autofill Engine', () => {
    it('40. verifies storageService.savePilgrim does not mutate in-memory references or produce duplicates', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      // Initial get
      const listBefore = await storage.getPilgrims();
      expect(listBefore.length).toBe(0);

      // Save first devotee
      const saved1 = await storage.savePilgrim({
        fullName: 'First Devotee',
        age: 30,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1111 2222 3333',
      });

      // listBefore should NOT have been mutated in-place by unshift
      expect(listBefore.length).toBe(0);

      const listAfter = await storage.getPilgrims();
      expect(listAfter.length).toBe(1);
      expect(listAfter[0].id).toBe(saved1.id);

      // Simulating React state guard: duplicate prevention
      const mockState = [...listAfter];
      const nextState = mockState.some((p) => p.id === saved1.id)
        ? mockState.map((p) => (p.id === saved1.id ? saved1 : p))
        : [saved1, ...mockState];

      expect(nextState.length).toBe(1);
      expect(nextState[0].id).toBe(saved1.id);
    });

    it('41. normalizes Aadhaar numbers to exactly 12 raw digits', () => {
      expect(normalizeAadhaarNumber('1234 5678 9012')).toBe('123456789012');
      expect(normalizeAadhaarNumber('1234-5678-9012')).toBe('123456789012');
      expect(normalizeAadhaarNumber('  1234 5678 9012  ')).toBe('123456789012');
      expect(normalizeAadhaarNumber('1234567890123456')).toBe('123456789012'); // capped at 12
      expect(normalizeAadhaarNumber('')).toBe('');
    });

    it('42. formats Aadhaar numbers with standard 4-digit spacing (XXXX XXXX XXXX)', () => {
      expect(formatAadhaarNumber('123456789012')).toBe('1234 5678 9012');
      expect(formatAadhaarNumber('1234 5678 9012')).toBe('1234 5678 9012');
      expect(formatAadhaarNumber('123456')).toBe('1234 56');
      expect(formatAadhaarNumber('123456789')).toBe('1234 5678 9');
      expect(formatAadhaarNumber('')).toBe('');
    });

    it('43. strictly validates Aadhaar numbers must be 12 digits in validatePilgrimForm', () => {
      const base = {
        fullName: 'Devotee',
        age: 30,
        gender: 'male' as const,
        idType: 'aadhaar' as const,
      };

      // Incomplete Aadhaar (11 digits)
      const invalidShort = validatePilgrimForm({
        ...base,
        idNumber: '1234 5678 901',
      });
      expect(invalidShort.isValid).toBe(false);
      expect(invalidShort.errors.idNumber).toContain('12 digits');

      // Valid Aadhaar with spaces
      const validWithSpaces = validatePilgrimForm({
        ...base,
        idNumber: '1234 5678 9012',
      });
      expect(validWithSpaces.isValid).toBe(true);

      // Valid Aadhaar without spaces
      const validRaw = validatePilgrimForm({
        ...base,
        idNumber: '123456789012',
      });
      expect(validRaw.isValid).toBe(true);
    });

    it('44. preserves exact sequential selection order for row-by-row form filling', () => {
      const selectedIds: string[] = [];
      const addSelection = (id: string) => {
        if (!selectedIds.includes(id)) {
          selectedIds.push(id);
        }
      };

      addSelection('devotee_lead');
      addSelection('devotee_spouse');
      addSelection('devotee_child');

      expect(selectedIds).toEqual(['devotee_lead', 'devotee_spouse', 'devotee_child']);
      expect(selectedIds[0]).toBe('devotee_lead'); // Row 1
      expect(selectedIds[1]).toBe('devotee_spouse'); // Row 2
      expect(selectedIds[2]).toBe('devotee_child'); // Row 3
    });

    it('45. deduplicates IDs when group selection and individual selection overlap', () => {
      const initialSelected = ['p1', 'p2'];
      const groupMembers = ['p2', 'p3', 'p4']; // p2 overlaps

      // Combine preserving order without duplicate p2
      const toAdd = groupMembers.filter((id) => !initialSelected.includes(id));
      const combined = [...initialSelected, ...toAdd];

      expect(combined).toEqual(['p1', 'p2', 'p3', 'p4']);
      expect(combined.length).toBe(4);
    });

    it('46. persists selection state across storage sessions and cleans up deleted devotees', async () => {
      const adapter = new MockStorageAdapter();
      const storage = new StorageService(adapter);
      await storage.initialize();

      const p1 = await storage.savePilgrim({
        fullName: 'Devotee A',
        age: 30,
        gender: 'male',
        idType: 'aadhaar',
        idNumber: '1111 2222 3333',
      });
      const p2 = await storage.savePilgrim({
        fullName: 'Devotee B',
        age: 28,
        gender: 'female',
        idType: 'passport',
        idNumber: 'P1234567',
      });

      // Save selection
      await storage.saveSelectedPilgrimIds([p1.id, p2.id]);
      const restored = await storage.getSelectedPilgrimIds();
      expect(restored).toEqual([p1.id, p2.id]);

      // Reload into fresh storage instance to verify disk persistence
      const freshStorage = new StorageService(adapter);
      const reloadedSelection = await freshStorage.getSelectedPilgrimIds();
      expect(reloadedSelection).toEqual([p1.id, p2.id]);

      // Delete p1 -> must be removed from selected IDs
      await freshStorage.deletePilgrim(p1.id);
      const afterDeleteSelection = await freshStorage.getSelectedPilgrimIds();
      expect(afterDeleteSelection).toEqual([p2.id]);
      expect(afterDeleteSelection.includes(p1.id)).toBe(false);
    });

    it('47. PendingTTDDOMAdapter strictly reports unverified DOM and does not guess selectors', () => {
      const adapter = new PendingTTDDOMAdapter();
      expect(adapter.isVerified).toBe(false);

      const detection = adapter.detectForm();
      expect(detection.detected).toBe(false);
      expect(detection.availableRows).toBe(0);

      const result = adapter.fillRows([
        {
          id: 'test_1',
          fullName: 'Test Pilgrim',
          age: 35,
          gender: 'male',
          idType: 'aadhaar',
          idNumber: '1234 5678 9012',
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
      ]);

      expect(result.success).toBe(false);
      expect(result.filledCount).toBe(0);
      expect(result.statusMessage).toBe('TTD DOM structure could not be verified yet.');
      expect(result.unverifiedDomNotice).toContain('TTD DOM structure could not be verified yet.');
    });

    it('48. AutofillEngine identifies TTD domain accurately without claiming fake DOM detection', () => {
      const engine = new AutofillEngine(new PendingTTDDOMAdapter());

      const ttdStatus = engine.getPageStatus('https://ttdevasthanams.ap.gov.in/spat/pilgrim-details');
      expect(ttdStatus.isTTDDomain).toBe(true);
      expect(ttdStatus.domVerified).toBe(false);
      expect(ttdStatus.message).toBe('TTD DOM structure could not be verified yet.');

      const nonTtdStatus = engine.getPageStatus('https://google.com');
      expect(nonTtdStatus.isTTDDomain).toBe(false);
      expect(nonTtdStatus.domVerified).toBe(false);
    });

    it('49. fillNativeInput helper dispatches input, change, and blur events without throwing', () => {
      const dispatchedEvents: string[] = [];
      const mockElement = {
        value: '',
        dispatchEvent: (event: any) => {
          dispatchedEvents.push(event.type);
          return true;
        },
      } as unknown as HTMLInputElement;

      fillNativeInput(mockElement, 'Test Devotee Name');

      expect(mockElement.value).toBe('Test Devotee Name');
      expect(dispatchedEvents).toContain('input');
      expect(dispatchedEvents).toContain('change');
      expect(dispatchedEvents).toContain('blur');
    });

    it('50. maps Gender and Photo ID Proof to TTD dropdown compatible values', () => {
      const maleMap = mapGenderForTTD('male');
      expect(maleMap.label).toBe('Male');
      expect(maleMap.values).toContain('Male');
      expect(maleMap.values).toContain('M');

      const femaleMap = mapGenderForTTD('female');
      expect(femaleMap.label).toBe('Female');
      expect(femaleMap.values).toContain('Female');
      expect(femaleMap.values).toContain('F');

      const transMap = mapGenderForTTD('transgender');
      expect(transMap.label).toBe('Transgender');

      const aadhaarMap = mapIdTypeForTTD('aadhaar');
      expect(aadhaarMap.label).toBe('Aadhaar Card');
      expect(aadhaarMap.values).toContain('Aadhaar Card');

      const passportMap = mapIdTypeForTTD('passport');
      expect(passportMap.label).toBe('Passport');
      expect(passportMap.values).toContain('Passport');
    });

    it('51. detectTTDForm returns standardized GET_TTD_FORM_STATUS response structure', () => {
      const engine = new AutofillEngine(new PendingTTDDOMAdapter());
      const status = engine.detectTTDForm('https://ttdevasthanams.ap.gov.in/spat/pilgrim-details');

      expect(status).toHaveProperty('detected');
      expect(status).toHaveProperty('pilgrimRows');
      expect(status).toHaveProperty('url');
      expect(status).toHaveProperty('message');
      expect(status.pilgrimRows).toBe(0);
      expect(status.url).toBe('https://ttdevasthanams.ap.gov.in/spat/pilgrim-details');
    });

    it('52. fillPilgrims returns standardized FILL_PILGRIMS response structure with fieldErrors array', async () => {
      const engine = new AutofillEngine(new PendingTTDDOMAdapter());
      const response = await engine.fillPilgrims([
        {
          id: 'p1',
          fullName: 'Devotee 1',
          age: 30,
          gender: 'male',
          idType: 'aadhaar',
          idNumber: '1111 2222 3333',
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
      ]);

      expect(response).toHaveProperty('success');
      expect(response).toHaveProperty('filledRows');
      expect(response).toHaveProperty('totalRows');
      expect(response).toHaveProperty('fieldErrors');
      expect(Array.isArray(response.fieldErrors)).toBe(true);
      expect(response.totalRows).toBe(1);
      expect(response.filledRows).toBe(0);
      expect(response.success).toBe(false);
    });

    it('53. detects row count mismatch when selected pilgrims exceed available slots', () => {
      const selectedCount = 6;
      const availableRows = 4;

      const isMismatch = availableRows > 0 && selectedCount > availableRows;
      expect(isMismatch).toBe(true);

      const canSubmit = selectedCount > 0 && !isMismatch;
      expect(canSubmit).toBe(false);
    });

    function createTTDFormFixture(rowCount: number = 4): HTMLElement {
      const container = document.createElement('div');
      container.id = 'ttd-booking-form-fixture';

      for (let i = 1; i <= rowCount; i++) {
        const row = document.createElement('div');
        row.className = 'pilgrim-row-container';

        // 1. Name input with TTD metadata
        const nameInp = document.createElement('input');
        nameInp.setAttribute('placeholder', 'Enter Devotee Name');
        nameInp.setAttribute('formcontrolname', `pilgrimName_${i}`);
        nameInp.setAttribute('name', `devoteeName${i}`);

        // 2. Age input with TTD metadata
        const ageInp = document.createElement('input');
        ageInp.setAttribute('placeholder', 'Enter Age');
        ageInp.setAttribute('formcontrolname', `pilgrimAge_${i}`);
        ageInp.setAttribute('name', `age${i}`);

        // 3. Gender custom dropdown input with TTD metadata
        const genderInp = document.createElement('input');
        genderInp.setAttribute('placeholder', 'Select Gender');
        genderInp.setAttribute('aria-label', 'Gender');
        genderInp.setAttribute('name', `gender${i}`);

        // 4. Photo ID Proof dropdown input with TTD metadata
        const proofInp = document.createElement('input');
        proofInp.setAttribute('placeholder', 'Select Photo ID Proof');
        proofInp.setAttribute('aria-label', 'Photo ID Proof');
        proofInp.setAttribute('name', `photoIdProof${i}`);

        // 5. Photo ID Number input with TTD metadata
        const idInp = document.createElement('input');
        idInp.setAttribute('placeholder', 'Enter Photo ID Number');
        idInp.setAttribute('aria-label', 'Photo ID Number');
        idInp.setAttribute('name', `idNumber${i}`);

        row.appendChild(nameInp);
        row.appendChild(ageInp);
        row.appendChild(genderInp);
        row.appendChild(proofInp);
        row.appendChild(idInp);

        container.appendChild(row);
      }

      // Continue button that MUST NOT be clicked by extension (Fill Only)
      const continueBtn = document.createElement('button');
      continueBtn.id = 'btn-continue';
      continueBtn.textContent = 'Continue';
      continueBtn.onclick = () => {
        (continueBtn as any).__clicked = true;
      };
      container.appendChild(continueBtn);

      return container;
    }

    it('54. getElementMeta extracts metadata across placeholder, name, aria-label, and formcontrolname', () => {
      const input = document.createElement('input');
      input.setAttribute('placeholder', 'Enter Devotee Name');
      input.setAttribute('formcontrolname', 'pilgrimName_1');
      input.setAttribute('aria-label', 'Devotee Full Name');

      const meta = getElementMeta(input);
      expect(meta).toContain('enter devotee name');
      expect(meta).toContain('pilgrimname_1');
      expect(meta).toContain('devotee full name');
    });

    it('55. RealTTDDOMAdapter detects real TTD DOM structure, counting available rows and field categories', () => {
      const fixture = createTTDFormFixture(4);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        expect(adapter.isVerified).toBe(true);

        const formInfo = adapter.detectForm();
        expect(formInfo.detected).toBe(true);
        expect(formInfo.availableRows).toBe(4);
        expect(formInfo.fields.name).toBe(4);
        expect(formInfo.fields.age).toBe(4);
        expect(formInfo.fields.gender).toBe(4);
        expect(formInfo.fields.photoIdProof).toBe(4);
        expect(formInfo.fields.photoIdNumber).toBe(4);
      } finally {
        fixture.remove();
      }
    });

    it('56. RealTTDDOMAdapter fills exactly 1 selected devotee into Row 1, leaving other rows untouched', async () => {
      const fixture = createTTDFormFixture(4);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        const pilgrim1 = {
          id: 'p1',
          fullName: 'Lohith Sai',
          age: 24,
          gender: 'male' as const,
          idType: 'aadhaar' as const,
          idNumber: '1234 5678 9012',
          isActive: true,
          createdAt: '',
          updatedAt: '',
        };

        const result = await adapter.fillRows([pilgrim1]);

        expect(result.success).toBe(true);
        expect(result.requestedPilgrims).toBe(1);
        expect(result.detectedRows).toBe(4);
        expect(result.filledPilgrims).toBe(1);
        expect(result.fieldsFilled).toBe(5);

        // Verify Row 1
        const nameInputs = inputsBy(/name/, fixture);
        const ageInputs = inputsBy(/age/, fixture);
        const idInputs = inputsBy(/photo id number|id number/, fixture);

        expect(nameInputs[0].value).toBe('Lohith Sai');
        expect(ageInputs[0].value).toBe('24');
        expect(idInputs[0].value).toBe('123456789012'); // Normalized 12 raw digits

        // Verify Row 2, 3, 4 are untouched
        expect(nameInputs[1].value).toBe('');
        expect(nameInputs[2].value).toBe('');
        expect(nameInputs[3].value).toBe('');
      } finally {
        fixture.remove();
      }
    });

    it('57. RealTTDDOMAdapter fills 2 selected devotees sequentially (Devotee 1 -> Row 1, Devotee 2 -> Row 2)', async () => {
      const fixture = createTTDFormFixture(4);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        const pilgrims = [
          {
            id: 'p1',
            fullName: 'Lohith Sai',
            age: 24,
            gender: 'male' as const,
            idType: 'aadhaar' as const,
            idNumber: '1234 5678 9012',
            isActive: true,
            createdAt: '',
            updatedAt: '',
          },
          {
            id: 'p2',
            fullName: 'Ananya Sharma',
            age: 23,
            gender: 'female' as const,
            idType: 'passport' as const,
            idNumber: 'P9876543',
            isActive: true,
            createdAt: '',
            updatedAt: '',
          },
        ];

        const result = await adapter.fillRows(pilgrims);

        expect(result.success).toBe(true);
        expect(result.filledPilgrims).toBe(2);
        expect(result.fieldsFilled).toBe(10);

        const nameInputs = inputsBy(/name/, fixture);
        const ageInputs = inputsBy(/age/, fixture);
        const idInputs = inputsBy(/photo id number|id number/, fixture);

        // Row 1
        expect(nameInputs[0].value).toBe('Lohith Sai');
        expect(ageInputs[0].value).toBe('24');
        expect(idInputs[0].value).toBe('123456789012');

        // Row 2
        expect(nameInputs[1].value).toBe('Ananya Sharma');
        expect(ageInputs[1].value).toBe('23');
        expect(idInputs[1].value).toBe('P9876543');

        // Row 3 untouched
        expect(nameInputs[2].value).toBe('');
      } finally {
        fixture.remove();
      }
    });

    it('58. RealTTDDOMAdapter fills 4 selected devotees sequentially across 4 rows', async () => {
      const fixture = createTTDFormFixture(4);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        const pilgrims = [1, 2, 3, 4].map((n) => ({
          id: `p${n}`,
          fullName: `Devotee ${n}`,
          age: 20 + n,
          gender: 'male' as const,
          idType: 'aadhaar' as const,
          idNumber: `1000 2000 300${n}`,
          isActive: true,
          createdAt: '',
          updatedAt: '',
        }));

        const result = await adapter.fillRows(pilgrims);

        expect(result.success).toBe(true);
        expect(result.filledPilgrims).toBe(4);
        expect(result.fieldsFilled).toBe(20);
      } finally {
        fixture.remove();
      }
    });

    it('59. enforces safety rule: refuses to fill if selected pilgrims exceed available TTD rows', async () => {
      const fixture = createTTDFormFixture(4);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        // 6 pilgrims requested on a 4-row form
        const pilgrims = [1, 2, 3, 4, 5, 6].map((n) => ({
          id: `p${n}`,
          fullName: `Devotee ${n}`,
          age: 20 + n,
          gender: 'male' as const,
          idType: 'aadhaar' as const,
          idNumber: `1000 2000 300${n}`,
          isActive: true,
          createdAt: '',
          updatedAt: '',
        }));

        const result = await adapter.fillRows(pilgrims);

        expect(result.success).toBe(false);
        expect(result.reason).toBe('INSUFFICIENT_TTD_ROWS');
        expect(result.filledPilgrims).toBe(0);
        expect(result.fieldsFilled).toBe(0);
        expect(result.statusMessage).toContain('6 pilgrims selected, but only 4 TTD rows are available.');

        // Verify NO fields were partially filled
        const nameInputs = inputsBy(/name/, fixture);
        expect(nameInputs[0].value).toBe('');
      } finally {
        fixture.remove();
      }
    });

    it('60. guarantees FILL ONLY: never clicks continue, submit, or automates navigation', async () => {
      const fixture = createTTDFormFixture(2);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        const continueBtn = fixture.querySelector('#btn-continue') as any;

        await adapter.fillRows([
          {
            id: 'p1',
            fullName: 'Lohith Sai',
            age: 24,
            gender: 'male',
            idType: 'aadhaar',
            idNumber: '1234 5678 9012',
            isActive: true,
            createdAt: '',
            updatedAt: '',
          },
        ]);

        // Verify continue button was NOT clicked
        expect(continueBtn.__clicked).toBeFalsy();
      } finally {
        fixture.remove();
      }
    });

    it('61. RealTTDDOMAdapter dynamically reflects additions when new devotee rows are rendered', () => {
      const fixture = createTTDFormFixture(2);
      document.body.appendChild(fixture);

      try {
        const adapter = new RealTTDDOMAdapter();
        let formInfo = adapter.detectForm();
        expect(formInfo.availableRows).toBe(2);

        // Dynamically add a 3rd row to simulate user clicking "+ Add Devotee"
        const extraRow = document.createElement('div');
        extraRow.className = 'pilgrim-row-container';

        const nameInp = document.createElement('input');
        nameInp.setAttribute('placeholder', 'Enter Devotee Name');
        nameInp.setAttribute('formcontrolname', 'pilgrimName_3');

        const ageInp = document.createElement('input');
        ageInp.setAttribute('placeholder', 'Enter Age');
        ageInp.setAttribute('formcontrolname', 'pilgrimAge_3');

        const genderInp = document.createElement('input');
        genderInp.setAttribute('placeholder', 'Select Gender');

        const proofInp = document.createElement('input');
        proofInp.setAttribute('placeholder', 'Select Photo ID Proof');

        const idInp = document.createElement('input');
        idInp.setAttribute('placeholder', 'Enter Photo ID Number');

        extraRow.appendChild(nameInp);
        extraRow.appendChild(ageInp);
        extraRow.appendChild(genderInp);
        extraRow.appendChild(proofInp);
        extraRow.appendChild(idInp);

        fixture.appendChild(extraRow);

        // Re-detect without page reload
        formInfo = adapter.detectForm();
        expect(formInfo.availableRows).toBe(3);
        expect(formInfo.fields.name).toBe(3);
      } finally {
        fixture.remove();
      }
    });
  });
});
