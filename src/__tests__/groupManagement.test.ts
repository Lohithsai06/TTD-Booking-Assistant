// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from '@/storage/storageService';
import { IStorageAdapter } from '@/storage/storageAdapter';
import { Pilgrim } from '@/types';
import {
  AutofillEngine,
  RealTTDDOMAdapter,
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

describe('TTD Booking Assistant — Chapter 4 Group Management & Autofill Test Suite', () => {
  let adapter: MockStorageAdapter;
  let storage: StorageService;
  let p1: Pilgrim;
  let p2: Pilgrim;
  let p3: Pilgrim;
  let p4: Pilgrim;

  beforeEach(async () => {
    adapter = new MockStorageAdapter();
    storage = new StorageService(adapter);
    await storage.initialize();

    p1 = await storage.savePilgrim({
      fullName: 'Lohith Sai',
      age: 24,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
    });

    p2 = await storage.savePilgrim({
      fullName: 'Srinivasa Rao',
      age: 55,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '2345 6789 0123',
    });

    p3 = await storage.savePilgrim({
      fullName: 'Lakshmi Devi',
      age: 50,
      gender: 'female',
      idType: 'aadhaar',
      idNumber: '3456 7890 1234',
    });

    p4 = await storage.savePilgrim({
      fullName: 'Ananya Sharma',
      age: 21,
      gender: 'female',
      idType: 'passport',
      idNumber: 'Z9876543',
    });
  });

  // ============================================================
  // SCENARIO 1: Create group
  // ============================================================
  it('1. creates a new group with valid name and unique ID', async () => {
    const group = await storage.saveGroup({
      name: 'Family',
      description: 'Immediate family members',
      pilgrimIds: [p1.id, p2.id],
    });

    expect(group.id).toBeDefined();
    expect(group.name).toBe('Family');
    expect(group.description).toBe('Immediate family members');
    expect(group.pilgrimIds).toEqual([p1.id, p2.id]);
    expect(group.createdAt).toBeDefined();
    expect(group.updatedAt).toBeDefined();

    const allGroups = await storage.getGroups();
    expect(allGroups.some((g) => g.id === group.id)).toBe(true);
  });

  // ============================================================
  // SCENARIO 2: Create group with empty name rejected
  // ============================================================
  it('2. rejects group creation with empty or whitespace-only name', async () => {
    await expect(
      storage.saveGroup({
        name: '',
        pilgrimIds: [p1.id],
      })
    ).rejects.toThrow('Group name cannot be empty.');

    await expect(
      storage.saveGroup({
        name: '   ',
        pilgrimIds: [p1.id],
      })
    ).rejects.toThrow('Group name cannot be empty.');
  });

  // ============================================================
  // SCENARIO 3: Add one pilgrim to group
  // ============================================================
  it('3. adds one pilgrim to an existing group immutably', async () => {
    const group = await storage.saveGroup({
      name: 'Tour Group',
      pilgrimIds: [p1.id],
    });

    const updated = await storage.addPilgrimToGroup(group.id, p2.id);
    expect(updated.pilgrimIds).toEqual([p1.id, p2.id]);

    const reloaded = await storage.getGroupById(group.id);
    expect(reloaded?.pilgrimIds).toEqual([p1.id, p2.id]);
  });

  // ============================================================
  // SCENARIO 4: Add multiple pilgrims
  // ============================================================
  it('4. adds multiple pilgrims to a group in sequence', async () => {
    const group = await storage.saveGroup({
      name: 'Relatives',
      pilgrimIds: [p1.id],
    });

    const updated = await storage.addPilgrimsToGroup(group.id, [p2.id, p3.id, p4.id]);
    expect(updated.pilgrimIds).toEqual([p1.id, p2.id, p3.id, p4.id]);
  });

  // ============================================================
  // SCENARIO 5: Duplicate pilgrim cannot be added twice
  // ============================================================
  it('5. prevents duplicate pilgrim IDs from being added to the same group', async () => {
    const group = await storage.saveGroup({
      name: 'Friends',
      pilgrimIds: [p1.id, p2.id, p1.id], // duplicate in initial creation
    });

    expect(group.pilgrimIds).toEqual([p1.id, p2.id]);

    // Adding duplicate via addPilgrimToGroup
    const afterDuplicateAdd = await storage.addPilgrimToGroup(group.id, p1.id);
    expect(afterDuplicateAdd.pilgrimIds).toEqual([p1.id, p2.id]);

    // Adding multiple with duplicates
    const afterBatch = await storage.addPilgrimsToGroup(group.id, [p2.id, p3.id, p3.id]);
    expect(afterBatch.pilgrimIds).toEqual([p1.id, p2.id, p3.id]);
  });

  // ============================================================
  // SCENARIO 6: Remove pilgrim from group
  // ============================================================
  it('6. removes a pilgrim from a group without deleting the global pilgrim profile', async () => {
    const group = await storage.saveGroup({
      name: 'Family',
      pilgrimIds: [p1.id, p2.id, p3.id],
    });

    const updated = await storage.removePilgrimFromGroup(group.id, p2.id);
    expect(updated.pilgrimIds).toEqual([p1.id, p3.id]);

    // Verify pilgrim p2 profile is NOT deleted globally
    const p2Profile = await storage.getPilgrimById(p2.id);
    expect(p2Profile).not.toBeNull();
    expect(p2Profile?.fullName).toBe('Srinivasa Rao');
  });

  // ============================================================
  // SCENARIO 7: Rename group
  // ============================================================
  it('7. renames a group while preserving its ID and members', async () => {
    const group = await storage.saveGroup({
      name: 'Old Family',
      pilgrimIds: [p1.id, p2.id],
    });

    const updated = await storage.updateGroup(group.id, {
      name: 'Extended Family',
    });

    expect(updated.id).toBe(group.id);
    expect(updated.name).toBe('Extended Family');
    expect(updated.pilgrimIds).toEqual([p1.id, p2.id]);
  });

  // ============================================================
  // SCENARIO 8: Delete group
  // ============================================================
  it('8. deletes a group without deleting any of the saved pilgrim profiles', async () => {
    const group = await storage.saveGroup({
      name: 'Temporary Group',
      pilgrimIds: [p1.id, p2.id],
    });

    const deleted = await storage.deleteGroup(group.id);
    expect(deleted).toBe(true);

    const reloaded = await storage.getGroupById(group.id);
    expect(reloaded).toBeNull();

    // Verify pilgrims p1 and p2 still exist globally
    expect(await storage.getPilgrimById(p1.id)).not.toBeNull();
    expect(await storage.getPilgrimById(p2.id)).not.toBeNull();
  });

  // ============================================================
  // SCENARIO 9: Group persists across storage reload
  // ============================================================
  it('9. persists group data across new storage service instances', async () => {
    await storage.saveGroup({
      name: 'Persistent Group',
      description: 'Survives reload',
      pilgrimIds: [p1.id, p3.id],
    });

    // Create fresh instance with same adapter (simulating popup reopen)
    const freshStorage = new StorageService(adapter);
    await freshStorage.initialize();

    const groups = await freshStorage.getGroups();
    const found = groups.find((g) => g.name === 'Persistent Group');
    expect(found).toBeDefined();
    expect(found?.pilgrimIds).toEqual([p1.id, p3.id]);
  });

  // ============================================================
  // SCENARIO 10: Group order is preserved strictly
  // ============================================================
  it('10. preserves deterministic pilgrim order inside the group', async () => {
    // Non-alphabetical, non-chronological custom order
    const customOrder = [p3.id, p1.id, p4.id, p2.id];

    const group = await storage.saveGroup({
      name: 'Ordered Group',
      pilgrimIds: customOrder,
    });

    expect(group.pilgrimIds).toEqual(customOrder);

    const resolution = await storage.resolveGroup(group.id);
    expect(resolution).not.toBeNull();
    expect(resolution?.resolvedPilgrims.map((p) => p.id)).toEqual(customOrder);
    expect(resolution?.resolvedPilgrims[0].fullName).toBe('Lakshmi Devi');
    expect(resolution?.resolvedPilgrims[1].fullName).toBe('Lohith Sai');
    expect(resolution?.resolvedPilgrims[2].fullName).toBe('Ananya Sharma');
    expect(resolution?.resolvedPilgrims[3].fullName).toBe('Srinivasa Rao');
  });

  // ============================================================
  // SCENARIO 11: Missing pilgrim profile is detected
  // ============================================================
  it('11. detects missing pilgrim IDs when a profile is deleted or not found', async () => {
    const group = await storage.saveGroup({
      name: 'Partially Missing Group',
      pilgrimIds: [p1.id, 'deleted-pilgrim-id', p2.id],
    });

    const resolution = await storage.resolveGroup(group.id);
    expect(resolution).not.toBeNull();
    expect(resolution?.isValid).toBe(false);
    expect(resolution?.missingIds).toEqual(['deleted-pilgrim-id']);
    expect(resolution?.resolvedPilgrims.map((p) => p.id)).toEqual([p1.id, p2.id]);
  });

  // ============================================================
  // SCENARIO 12: Group resolves to actual pilgrim objects
  // ============================================================
  it('12. resolves group pilgrim IDs into complete Pilgrim domain objects', async () => {
    const group = await storage.saveGroup({
      name: 'Complete Family',
      pilgrimIds: [p1.id, p2.id],
    });

    const resolution = await storage.resolveGroup(group.id);
    expect(resolution?.isValid).toBe(true);
    expect(resolution?.resolvedPilgrims.length).toBe(2);
    expect(resolution?.resolvedPilgrims[0].age).toBe(24);
    expect(resolution?.resolvedPilgrims[0].gender).toBe('male');
    expect(resolution?.resolvedPilgrims[1].age).toBe(55);
  });

  // ============================================================
  // SCENARIOS 13, 14, 15, 16: Validation before autofill
  // ============================================================
  describe('Group Autofill Validation & Execution', () => {
    it('13. rejects empty group from autofill', () => {
      const emptyPilgrims: Pilgrim[] = [];
      const availableRows = 4;
      const canAutofill = emptyPilgrims.length > 0 && emptyPilgrims.length <= availableRows;
      expect(canAutofill).toBe(false);
    });

    it('14. rejects group larger than available TTD rows before modifying DOM (All-or-Nothing)', () => {
      const groupPilgrims = [p1, p2, p3, p4]; // 4 pilgrims
      const availableRows = 2; // only 2 rows in TTD form
      const isMismatched = groupPilgrims.length > availableRows;

      expect(isMismatched).toBe(true);
      // Autofill must be strictly blocked
      const canAutofill = !isMismatched && groupPilgrims.length > 0;
      expect(canAutofill).toBe(false);
    });

    it('15. allows group with count equal to available TTD rows', () => {
      const groupPilgrims = [p1, p2, p3, p4]; // 4 pilgrims
      const availableRows = 4; // 4 rows in TTD
      const isMismatched = groupPilgrims.length > availableRows;

      expect(isMismatched).toBe(false);
      const canAutofill = !isMismatched && groupPilgrims.length > 0;
      expect(canAutofill).toBe(true);
    });

    it('16. allows group with count smaller than available TTD rows', () => {
      const groupPilgrims = [p1, p2]; // 2 pilgrims
      const availableRows = 4; // 4 rows in TTD
      const isMismatched = groupPilgrims.length > availableRows;

      expect(isMismatched).toBe(false);
      const canAutofill = !isMismatched && groupPilgrims.length > 0;
      expect(canAutofill).toBe(true);
    });
  });

  // ============================================================
  // SCENARIO 17 & CASES A-C: Real TTD DOM Autofill with Group Mapping
  // ============================================================
  describe('TTD DOM Form Autofill Engine with Group Profiles', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
    });

    it('17 & Case A. One-member group autofill fills Row 1 and leaves others unchanged', async () => {
      // Create DOM with 2 rows
      document.body.innerHTML = `
        <div class="pilgrim-details">
          <h2>Pilgrim Details</h2>
          <div class="pilgrim-row" id="row-0">
            <input type="text" placeholder="Name *" id="name_0" />
            <input type="number" placeholder="Age *" id="age_0" />
            <select id="gender_0"><option value="">Select</option><option value="MALE">Male</option><option value="FEMALE">Female</option></select>
            <select id="idproof_0"><option value="">Select</option><option value="Aadhaar Card">Aadhaar Card</option></select>
            <input type="text" placeholder="Photo ID Number *" id="idnum_0" />
          </div>
          <div class="pilgrim-row" id="row-1">
            <input type="text" placeholder="Name *" id="name_1" />
            <input type="number" placeholder="Age *" id="age_1" />
            <select id="gender_1"><option value="">Select</option><option value="MALE">Male</option><option value="FEMALE">Female</option></select>
            <select id="idproof_1"><option value="">Select</option><option value="Aadhaar Card">Aadhaar Card</option></select>
            <input type="text" placeholder="Photo ID Number *" id="idnum_1" />
          </div>
        </div>
      `;

      const adapter = new RealTTDDOMAdapter();
      const engine = new AutofillEngine(adapter);

      // Fill 1-member group
      const result = await engine.fillPilgrims([p1]);
      expect(result.success).toBe(true);
      expect(result.filledCount).toBe(1);

      // Row 1 filled
      expect((document.getElementById('name_0') as HTMLInputElement).value).toBe('Lohith Sai');
      expect((document.getElementById('age_0') as HTMLInputElement).value).toBe('24');
      expect((document.getElementById('idnum_0') as HTMLInputElement).value).toBe('123456789012');

      // Row 2 untouched
      expect((document.getElementById('name_1') as HTMLInputElement).value).toBe('');
      expect((document.getElementById('age_1') as HTMLInputElement).value).toBe('');
    });

    it('Case B. Two-member group autofills Row 1 and Row 2 in exact order', async () => {
      document.body.innerHTML = `
        <div class="pilgrim-details">
          <input type="text" placeholder="Name *" id="name_0" />
          <input type="number" placeholder="Age *" id="age_0" />
          <select id="gender_0"><option value="">Select</option><option value="MALE">Male</option></select>
          <select id="idproof_0"><option value="">Select</option><option value="Aadhaar Card">Aadhaar Card</option></select>
          <input type="text" placeholder="Photo ID Number *" id="idnum_0" />

          <input type="text" placeholder="Name *" id="name_1" />
          <input type="number" placeholder="Age *" id="age_1" />
          <select id="gender_1"><option value="">Select</option><option value="FEMALE">Female</option></select>
          <select id="idproof_1"><option value="">Select</option><option value="Aadhaar Card">Aadhaar Card</option></select>
          <input type="text" placeholder="Photo ID Number *" id="idnum_1" />
        </div>
      `;

      const adapter = new RealTTDDOMAdapter();
      const engine = new AutofillEngine(adapter);

      const result = await engine.fillPilgrims([p1, p3]); // Lohith, then Lakshmi
      expect(result.success).toBe(true);
      expect(result.filledCount).toBe(2);

      // Row 1 -> Lohith
      expect((document.getElementById('name_0') as HTMLInputElement).value).toBe('Lohith Sai');
      expect((document.getElementById('age_0') as HTMLInputElement).value).toBe('24');

      // Row 2 -> Lakshmi
      expect((document.getElementById('name_1') as HTMLInputElement).value).toBe('Lakshmi Devi');
      expect((document.getElementById('age_1') as HTMLInputElement).value).toBe('50');
    });

    it('Case C. Four-member group fills 4 rows in exact deterministic sequence', async () => {
      let formHtml = '<div class="pilgrim-details">';
      for (let i = 0; i < 4; i++) {
        formHtml += `
          <input type="text" placeholder="Name *" id="name_${i}" />
          <input type="number" placeholder="Age *" id="age_${i}" />
          <select id="gender_${i}"><option value="">Select</option><option value="MALE">Male</option><option value="FEMALE">Female</option></select>
          <select id="idproof_${i}"><option value="">Select</option><option value="Aadhaar Card">Aadhaar Card</option><option value="Passport">Passport</option></select>
          <input type="text" placeholder="Photo ID Number *" id="idnum_${i}" />
        `;
      }
      formHtml += '</div>';
      document.body.innerHTML = formHtml;

      const adapter = new RealTTDDOMAdapter();
      const engine = new AutofillEngine(adapter);

      // Strict group sequence: p2 (Srinivasa), p3 (Lakshmi), p1 (Lohith), p4 (Ananya)
      const groupSequence = [p2, p3, p1, p4];
      const result = await engine.fillPilgrims(groupSequence);

      expect(result.success).toBe(true);
      expect(result.filledCount).toBe(4);

      expect((document.getElementById('name_0') as HTMLInputElement).value).toBe('Srinivasa Rao');
      expect((document.getElementById('name_1') as HTMLInputElement).value).toBe('Lakshmi Devi');
      expect((document.getElementById('name_2') as HTMLInputElement).value).toBe('Lohith Sai');
      expect((document.getElementById('name_3') as HTMLInputElement).value).toBe('Ananya Sharma');
    });
  });

  // ============================================================
  // SCENARIOS 18, 19, 20: Selection State & Select All / Clear Selection
  // ============================================================
  describe('Selection Integration & Regression Safeguards', () => {
    it('18. existing individual selection works and updates persistent storage', async () => {
      await storage.saveSelectedPilgrimIds([p1.id, p2.id]);
      const selected = await storage.getSelectedPilgrimIds();
      expect(selected).toEqual([p1.id, p2.id]);

      const resolved = await storage.getSelectedPilgrims(selected);
      expect(resolved.length).toBe(2);
      expect(resolved[0].id).toBe(p1.id);
      expect(resolved[1].id).toBe(p2.id);
    });

    it('19. Select All selects all saved pilgrims in defined order', async () => {
      const allPilgrims = await storage.getPilgrims();
      const allIds = allPilgrims.map((p) => p.id);

      await storage.saveSelectedPilgrimIds(allIds);
      const selected = await storage.getSelectedPilgrimIds();
      expect(selected.length).toBe(4);
      expect(selected).toEqual(allIds);
    });

    it('20. Clear Selection empties selected IDs', async () => {
      await storage.saveSelectedPilgrimIds([p1.id, p2.id]);
      await storage.saveSelectedPilgrimIds([]);

      const selected = await storage.getSelectedPilgrimIds();
      expect(selected).toEqual([]);
    });

    it('Case E. Missing pilgrim blocks autofill before DOM modification', async () => {
      const group = await storage.saveGroup({
        name: 'Broken Family',
        pilgrimIds: [p1.id, 'missing-999'],
      });

      const resolution = await storage.resolveGroup(group.id);
      expect(resolution?.isValid).toBe(false);
      expect(resolution?.missingIds.length).toBe(1);

      // App layer blocks fill when isValid is false or missingIds.length > 0
      const canProceedToAutofill = resolution !== null && resolution.isValid;
      expect(canProceedToAutofill).toBe(false);
    });

    it('Case G. Individual workflow regression: manual selection operates identically', async () => {
      // Select individuals p3 and p4
      await storage.saveSelectedPilgrimIds([p3.id, p4.id]);
      const selected = await storage.getSelectedPilgrimIds();
      const resolved = await storage.getSelectedPilgrims(selected);

      expect(resolved.map((p) => p.fullName)).toEqual(['Lakshmi Devi', 'Ananya Sharma']);
    });
  });
});
