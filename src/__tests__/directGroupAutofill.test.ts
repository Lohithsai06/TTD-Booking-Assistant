// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StorageService } from '@/storage/storageService';
import { IStorageAdapter } from '@/storage/storageAdapter';
import { Pilgrim, PilgrimGroup, TTDPageStatus } from '@/types';
import { RealTTDDOMAdapter } from '@/services/autofillEngine';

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

// Helper to simulate the App.tsx handleAddGroupToTTD validation and dispatch logic
async function simulateAddGroupToTTD({
  groupId,
  storage,
  pageStatus,
  isFilling,
  executeAutofill,
}: {
  groupId: string;
  storage: StorageService;
  pageStatus: TTDPageStatus | null;
  isFilling: boolean;
  executeAutofill: (pilgrims: Pilgrim[]) => Promise<any>;
}) {
  if (isFilling) {
    return { error: 'ALREADY_FILLING' };
  }

  const resolution = await storage.resolveGroup(groupId);
  if (!resolution || !resolution.group) {
    return { error: 'GROUP_NOT_FOUND' };
  }

  const { group, resolvedPilgrims, missingIds, isValid } = resolution;

  if (resolvedPilgrims.length === 0) {
    return { error: 'EMPTY_GROUP', message: `Cannot fill "${group.name}": Group has no pilgrims.` };
  }

  if (!isValid || missingIds.length > 0) {
    return {
      error: 'MISSING_PILGRIMS',
      message: `Cannot fill "${group.name}": Contains ${missingIds.length} missing pilgrim profile(s).`,
      missingIds,
    };
  }

  if (!pageStatus?.isTTDDomain) {
    return { error: 'NOT_TTD_DOMAIN', message: 'Open the official TTD Pilgrim Details form before adding this group.' };
  }

  if (!pageStatus?.formDetected) {
    return { error: 'FORM_NOT_DETECTED', message: 'TTD Pilgrim Details form not detected on active tab.' };
  }

  const availableRows = pageStatus.availableRows || 0;
  if (availableRows > 0 && resolvedPilgrims.length > availableRows) {
    return {
      error: 'ROW_COUNT_EXCEEDED',
      message: `Cannot fill ${resolvedPilgrims.length} pilgrims. TTD form only has ${availableRows} row(s).`,
    };
  }

  const result = await executeAutofill(resolvedPilgrims);
  return { success: true, result, filledPilgrims: resolvedPilgrims };
}

// Helper to create synthetic TTD HTML DOM with N rows
function createSyntheticTTDDOM(rowCount: number): HTMLElement {
  const container = document.createElement('div');
  container.className = 'ttd-booking-container';
  container.innerHTML = `
    <h1>Pilgrim Details</h1>
    <div class="pilgrim-table-container">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Age</th>
            <th>Gender</th>
            <th>Photo ID Proof</th>
            <th>Photo ID Number</th>
          </tr>
        </thead>
        <tbody>
          ${Array.from({ length: rowCount })
            .map(
              (_, i) => `
            <tr class="pilgrim-row" data-row-index="${i}">
              <td><input type="text" name="name_${i}" placeholder="Enter Name" /></td>
              <td><input type="text" name="age_${i}" placeholder="Age" /></td>
              <td>
                <select name="gender_${i}">
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Transgender">Transgender</option>
                </select>
              </td>
              <td>
                <select name="photoIdProof_${i}">
                  <option value="">Select ID Proof</option>
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Passport">Passport</option>
                </select>
              </td>
              <td><input type="text" name="photoIdNumber_${i}" placeholder="Enter ID Number" /></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
  return container;
}

describe('TTD Booking Assistant — Chapter 5 One-Click Direct Group Autofill Test Suite', () => {
  let adapter: MockStorageAdapter;
  let storage: StorageService;
  let p1: Pilgrim;
  let p2: Pilgrim;
  let p3: Pilgrim;
  let p4: Pilgrim;
  let familyGroup: PilgrimGroup;
  let friendsGroup: PilgrimGroup;

  beforeEach(async () => {
    document.body.innerHTML = '';
    adapter = new MockStorageAdapter();
    storage = new StorageService(adapter);
    await storage.initialize();

    p1 = await storage.savePilgrim({
      fullName: 'Venkateswara Rao',
      age: 52,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1111 2222 3333',
    });

    p2 = await storage.savePilgrim({
      fullName: 'Padmavathi Ammavaru',
      age: 48,
      gender: 'female',
      idType: 'aadhaar',
      idNumber: '4444 5555 6666',
    });

    p3 = await storage.savePilgrim({
      fullName: 'Govinda Krishna',
      age: 25,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '7777 8888 9999',
    });

    p4 = await storage.savePilgrim({
      fullName: 'Srinivasa Ramanujan',
      age: 32,
      gender: 'male',
      idType: 'passport',
      idNumber: 'A1234567',
    });

    familyGroup = await storage.saveGroup({
      name: 'Family Tirupati Trip',
      description: 'Immediate family',
      pilgrimIds: [p1.id, p2.id, p3.id],
    });

    friendsGroup = await storage.saveGroup({
      name: 'Office Friends',
      description: 'Colleagues',
      pilgrimIds: [p4.id],
    });
  });

  // ============================================================
  // SCENARIO 1: Group resolution by ID
  // ============================================================
  it('1. correctly resolves group by ID with exact member count and details', async () => {
    const resolution = await storage.resolveGroup(familyGroup.id);
    expect(resolution).not.toBeNull();
    expect(resolution!.group.id).toBe(familyGroup.id);
    expect(resolution!.resolvedPilgrims).toHaveLength(3);
    expect(resolution!.missingIds).toHaveLength(0);
    expect(resolution!.isValid).toBe(true);
    expect(resolution!.resolvedPilgrims.map((p) => p.id)).toEqual([p1.id, p2.id, p3.id]);
  });

  // ============================================================
  // SCENARIO 2: Preservation of exact stored order
  // ============================================================
  it('2. preserves exact stored group order when filling into TTD rows (Row 1 -> P1, Row 2 -> P2, Row 3 -> P3)', async () => {
    const dom = createSyntheticTTDDOM(3);
    document.body.appendChild(dom);

    const domAdapter = new RealTTDDOMAdapter();
    const resolution = await storage.resolveGroup(familyGroup.id);
    const pilgrimsToFill = resolution!.resolvedPilgrims;

    // Verify ordering
    expect(pilgrimsToFill[0].id).toBe(p1.id);
    expect(pilgrimsToFill[1].id).toBe(p2.id);
    expect(pilgrimsToFill[2].id).toBe(p3.id);

    const autofillResult = await domAdapter.fillRows(pilgrimsToFill);

    expect(autofillResult.success).toBe(true);
    expect(autofillResult.filledCount).toBe(3);

    // Verify Row 0 (P1)
    const name0 = (document.querySelector('input[name="name_0"]') as HTMLInputElement).value;
    const age0 = (document.querySelector('input[name="age_0"]') as HTMLInputElement).value;
    const gender0 = (document.querySelector('select[name="gender_0"]') as HTMLSelectElement).value;
    expect(name0).toBe('Venkateswara Rao');
    expect(age0).toBe('52');
    expect(gender0).toBe('Male');

    // Verify Row 1 (P2)
    const name1 = (document.querySelector('input[name="name_1"]') as HTMLInputElement).value;
    const age1 = (document.querySelector('input[name="age_1"]') as HTMLInputElement).value;
    const gender1 = (document.querySelector('select[name="gender_1"]') as HTMLSelectElement).value;
    expect(name1).toBe('Padmavathi Ammavaru');
    expect(age1).toBe('48');
    expect(gender1).toBe('Female');

    // Verify Row 2 (P3)
    const name2 = (document.querySelector('input[name="name_2"]') as HTMLInputElement).value;
    const age2 = (document.querySelector('input[name="age_2"]') as HTMLInputElement).value;
    const gender2 = (document.querySelector('select[name="gender_2"]') as HTMLSelectElement).value;
    expect(name2).toBe('Govinda Krishna');
    expect(age2).toBe('25');
    expect(gender2).toBe('Male');
  });

  // ============================================================
  // SCENARIO 3: Rejects fill if pilgrim profile is missing/deleted
  // ============================================================
  it('3. safely rejects autofill and aborts before DOM mutation if any pilgrim in group is missing', async () => {
    const executeAutofillMock = vi.fn();

    // Inject a dangling / missing pilgrim ID into the group
    await storage.updateGroup(familyGroup.id, {
      pilgrimIds: [p1.id, 'deleted-pilgrim-id-999', p3.id],
    });

    const pageStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 3,
      availableRows: 3,
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 3, age: 3, gender: 3, photoIdProof: 3, photoIdNumber: 3 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus,
      isFilling: false,
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('MISSING_PILGRIMS');
    expect(outcome.missingIds).toContain('deleted-pilgrim-id-999');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 4: Rejects empty group
  // ============================================================
  it('4. rejects autofill if the target group has zero members', async () => {
    const executeAutofillMock = vi.fn();
    const emptyGroup = await storage.saveGroup({
      name: 'Empty Pilgrims Group',
      description: 'No one added yet',
      pilgrimIds: [],
    });

    const pageStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 2,
      availableRows: 2,
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 2, age: 2, gender: 2, photoIdProof: 2, photoIdNumber: 2 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: emptyGroup.id,
      storage,
      pageStatus,
      isFilling: false,
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('EMPTY_GROUP');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 5: Row count limitation check
  // ============================================================
  it('5. rejects autofill before any DOM mutation if group size exceeds detected available rows', async () => {
    const executeAutofillMock = vi.fn();

    // Family group has 3 pilgrims, but TTD page only opened with 2 rows
    const pageStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 2,
      availableRows: 2, // Only 2 rows available!
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 2, age: 2, gender: 2, photoIdProof: 2, photoIdNumber: 2 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus,
      isFilling: false,
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('ROW_COUNT_EXCEEDED');
    expect(outcome.message).toContain('TTD form only has 2 row(s)');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 6: Non-TTD domain rejection
  // ============================================================
  it('6. rejects autofill if active tab is not an official TTD domain', async () => {
    const executeAutofillMock = vi.fn();

    const nonTTDStatus: TTDPageStatus = {
      isTTDDomain: false,
      formDetected: false,
      detected: false,
      pilgrimRows: 0,
      availableRows: 0,
      isPilgrimDetailsPage: false,
      isContentScriptAvailable: false,
      isTTDPilgrimFormDetected: false,
      fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus: nonTTDStatus,
      isFilling: false,
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('NOT_TTD_DOMAIN');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 7: TTD domain but form not detected
  // ============================================================
  it('7. rejects autofill if on TTD domain but Pilgrim Details form is not yet rendered', async () => {
    const executeAutofillMock = vi.fn();

    const pendingFormStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: false,
      detected: false,
      pilgrimRows: 0,
      availableRows: 0,
      isPilgrimDetailsPage: false,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: false,
      fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus: pendingFormStatus,
      isFilling: false,
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('FORM_NOT_DETECTED');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 8: Valid group dispatches ordered Pilgrim[] to autofill
  // ============================================================
  it('8. dispatches complete ordered Pilgrim[] to autofill pipeline when all validations pass', async () => {
    const dom = createSyntheticTTDDOM(3);
    document.body.appendChild(dom);

    const domAdapter = new RealTTDDOMAdapter();
    const executeAutofill = (pilgrims: Pilgrim[]) => domAdapter.fillRows(pilgrims);

    const readyStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 3,
      availableRows: 3,
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 3, age: 3, gender: 3, photoIdProof: 3, photoIdNumber: 3 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus: readyStatus,
      isFilling: false,
      executeAutofill,
    });

    expect(outcome.success).toBe(true);
    expect(outcome.result.success).toBe(true);
    expect(outcome.result.filledCount).toBe(3);
    expect(outcome.result.fieldErrors).toHaveLength(0);
    expect(outcome.filledPilgrims!.map((p) => p.fullName)).toEqual([
      'Venkateswara Rao',
      'Padmavathi Ammavaru',
      'Govinda Krishna',
    ]);
  });

  // ============================================================
  // SCENARIO 9: Independence of Group A vs Group B
  // ============================================================
  it('9. clicking Add This Group on Friends Group fills only Friends (P4), never Family (P1-P3)', async () => {
    const dom = createSyntheticTTDDOM(1);
    document.body.appendChild(dom);

    const domAdapter = new RealTTDDOMAdapter();
    const executeAutofill = (pilgrims: Pilgrim[]) => domAdapter.fillRows(pilgrims);

    const readyStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 1,
      availableRows: 1,
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 1, age: 1, gender: 1, photoIdProof: 1, photoIdNumber: 1 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: friendsGroup.id, // Target only Friends group
      storage,
      pageStatus: readyStatus,
      isFilling: false,
      executeAutofill,
    });

    expect(outcome.success).toBe(true);
    expect(outcome.filledPilgrims!).toHaveLength(1);
    expect(outcome.filledPilgrims![0].fullName).toBe('Srinivasa Ramanujan');

    const filledName = (document.querySelector('input[name="name_0"]') as HTMLInputElement).value;
    expect(filledName).toBe('Srinivasa Ramanujan');
    expect(filledName).not.toBe('Venkateswara Rao');
  });

  // ============================================================
  // SCENARIO 10: Single authoritative lock prevents concurrent execution
  // ============================================================
  it('10. prevents concurrent or duplicate clicks while an autofill operation is in progress', async () => {
    const executeAutofillMock = vi.fn();

    const readyStatus: TTDPageStatus = {
      isTTDDomain: true,
      formDetected: true,
      detected: true,
      pilgrimRows: 3,
      availableRows: 3,
      isPilgrimDetailsPage: true,
      isContentScriptAvailable: true,
      isTTDPilgrimFormDetected: true,
      fields: { name: 3, age: 3, gender: 3, photoIdProof: 3, photoIdNumber: 3 },
    };

    const outcome = await simulateAddGroupToTTD({
      groupId: familyGroup.id,
      storage,
      pageStatus: readyStatus,
      isFilling: true, // Currently locked!
      executeAutofill: executeAutofillMock,
    });

    expect(outcome.error).toBe('ALREADY_FILLING');
    expect(executeAutofillMock).not.toHaveBeenCalled();
  });

  // ============================================================
  // SCENARIO 11: Individual selection regression testing
  // ============================================================
  it('11. preserves individual pilgrim selection and autofill independently of group operations', async () => {
    const dom = createSyntheticTTDDOM(2);
    document.body.appendChild(dom);

    const domAdapter = new RealTTDDOMAdapter();

    // User chooses 2 pilgrims individually across groups
    const individualPilgrims = [p2, p4];
    const result = await domAdapter.fillRows(individualPilgrims);

    expect(result.success).toBe(true);
    expect(result.filledCount).toBe(2);

    const name0 = (document.querySelector('input[name="name_0"]') as HTMLInputElement).value;
    const name1 = (document.querySelector('input[name="name_1"]') as HTMLInputElement).value;
    expect(name0).toBe('Padmavathi Ammavaru');
    expect(name1).toBe('Srinivasa Ramanujan');
  });
});
