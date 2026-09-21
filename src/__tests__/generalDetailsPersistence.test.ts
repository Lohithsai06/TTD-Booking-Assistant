// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from '@/storage/storageService';
import { IStorageAdapter } from '@/storage/storageAdapter';
import { RealTTDDOMAdapter, autofillEngine } from '@/services/autofillEngine';
import { Pilgrim, BookingGeneralDetails } from '@/types';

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
    fullName: 'Venkat Raman',
    age: 38,
    gender: 'male',
    idType: 'aadhaar',
    idNumber: '9999 8888 7777',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    email: 'venkat@example.com',
    city: 'Tirupati',
    state: 'Andhra Pradesh',
    country: 'India',
    pincode: '517501',
    ...overrides,
  };
}

function renderPilgrimCardHtml(idPrefix: string): string {
  return `
    <div class="pilgrim-card" id="${idPrefix}">
      <input name="${idPrefix}_name" placeholder="Devotee Name" />
      <input name="${idPrefix}_age" placeholder="Age" />
      <select name="${idPrefix}_gender">
        <option value="">Select Gender</option>
        <option value="male">Male</option>
        <option value="female">Female</option>
      </select>
      <select name="${idPrefix}_proof">
        <option value="">Select ID Proof</option>
        <option value="aadhaar">Aadhaar Card</option>
        <option value="passport">Passport</option>
        <option value="voter_id">Voter ID</option>
      </select>
      <input name="${idPrefix}_idNumber" placeholder="Photo ID Number" />
    </div>
  `;
}

describe('TTD General Details Persistence & Autofill (16 Comprehensive Tests)', () => {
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

  // 1. General Details save to storage
  it('1. General Details save to storage', async () => {
    const detailsToSave: BookingGeneralDetails = {
      email: 'booking.lead@example.com',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      pincode: '500001',
    };

    const saved = await storage.saveGeneralDetails(detailsToSave);
    expect(saved.email).toBe('booking.lead@example.com');
    expect(saved.city).toBe('Hyderabad');
    expect(saved.state).toBe('Telangana');
    expect(saved.country).toBe('India');
    expect(saved.pincode).toBe('500001');
  });

  // 2. General Details reload from storage
  it('2. General Details reload from storage', async () => {
    await storage.saveGeneralDetails({
      email: 'reload.test@example.com',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      pincode: '560001',
    });

    // Create fresh storage service instance reading from same backing store
    const freshStorage = new StorageService(mockAdapter);
    const loaded = await freshStorage.getGeneralDetails();

    expect(loaded.email).toBe('reload.test@example.com');
    expect(loaded.city).toBe('Bengaluru');
    expect(loaded.state).toBe('Karnataka');
    expect(loaded.country).toBe('India');
    expect(loaded.pincode).toBe('560001');
  });

  // 3. Email persistence across storage cycles
  it('3. Email persistence across storage cycles', async () => {
    await storage.saveGeneralDetails({ email: 'persist.email@example.com' });
    let current = await storage.getGeneralDetails();
    expect(current.email).toBe('persist.email@example.com');

    // Simulate reopen
    const reopenedStorage = new StorageService(mockAdapter);
    current = await reopenedStorage.getGeneralDetails();
    expect(current.email).toBe('persist.email@example.com');
  });

  // 4. City persistence across storage cycles
  it('4. City persistence across storage cycles', async () => {
    // Also test pilgrim entity persistence of city
    const pilgrim = await storage.savePilgrim({
      fullName: 'Devotee City',
      age: 40,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1111 2222 3333',
      city: 'Vijayawada',
    });

    const pilgrims = await storage.getPilgrims();
    expect(pilgrims.find((p) => p.id === pilgrim.id)?.city).toBe('Vijayawada');

    // Also booking-level city persistence
    await storage.saveGeneralDetails({ city: 'Vijayawada' });
    const loaded = await new StorageService(mockAdapter).getGeneralDetails();
    expect(loaded.city).toBe('Vijayawada');
  });

  // 5. State persistence across storage cycles
  it('5. State persistence across storage cycles', async () => {
    const pilgrim = await storage.savePilgrim({
      fullName: 'Devotee State',
      age: 42,
      gender: 'female',
      idType: 'aadhaar',
      idNumber: '2222 3333 4444',
      state: 'Andhra Pradesh',
    });

    const pilgrims = await storage.getPilgrims();
    expect(pilgrims.find((p) => p.id === pilgrim.id)?.state).toBe('Andhra Pradesh');

    await storage.saveGeneralDetails({ state: 'Andhra Pradesh' });
    const loaded = await new StorageService(mockAdapter).getGeneralDetails();
    expect(loaded.state).toBe('Andhra Pradesh');
  });

  // 6. Country persistence across storage cycles
  it('6. Country persistence across storage cycles', async () => {
    const pilgrim = await storage.savePilgrim({
      fullName: 'Devotee Country',
      age: 45,
      gender: 'male',
      idType: 'passport',
      idNumber: 'Z1234567',
      country: 'India',
    });

    const pilgrims = await storage.getPilgrims();
    expect(pilgrims.find((p) => p.id === pilgrim.id)?.country).toBe('India');

    await storage.saveGeneralDetails({ country: 'India' });
    const loaded = await new StorageService(mockAdapter).getGeneralDetails();
    expect(loaded.country).toBe('India');
  });

  // 7. Pincode persistence across storage cycles
  it('7. Pincode persistence across storage cycles', async () => {
    const pilgrim = await storage.savePilgrim({
      fullName: 'Devotee Pincode',
      age: 33,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '3333 4444 5555',
      pincode: '517507',
    });

    const pilgrims = await storage.getPilgrims();
    expect(pilgrims.find((p) => p.id === pilgrim.id)?.pincode).toBe('517507');

    await storage.saveGeneralDetails({ pincode: '517507' });
    const loaded = await new StorageService(mockAdapter).getGeneralDetails();
    expect(loaded.pincode).toBe('517507');
  });

  // 8. Partial General Details (e.g. Email, City, State present; Country, Pincode absent)
  it('8. Partial General Details (e.g. Email, City, State present; Country, Pincode absent)', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input name="email" placeholder="Email Address" />
        <input name="city" placeholder="City" />
        <input name="state" placeholder="State" />
        <input name="country" placeholder="Country" />
        <input name="pincode" placeholder="Pincode" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const devotee = createPilgrim({
      fullName: 'Partial Devotee',
      email: '',
      city: '',
      state: '',
      country: '',
      pincode: '',
    });

    const partialGeneralDetails: BookingGeneralDetails = {
      email: 'partial@ttd.gov.in',
      city: 'Tirupati',
      state: 'Andhra Pradesh',
      // country and pincode omitted / empty
    };

    const result = await domAdapter.fillRows([devotee], partialGeneralDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalDetailsResult?.email).toBe('filled');
    expect(result.generalDetailsResult?.city).toBe('filled');
    expect(result.generalDetailsResult?.state).toBe('filled');
    expect(result.generalDetailsResult?.country).toBe('skipped_empty');
    expect(result.generalDetailsResult?.pincode).toBe('skipped_empty');

    expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('partial@ttd.gov.in');
    expect((document.querySelector('input[name="city"]') as HTMLInputElement).value).toBe('Tirupati');
    expect((document.querySelector('input[name="state"]') as HTMLInputElement).value).toBe('Andhra Pradesh');
    expect((document.querySelector('input[name="country"]') as HTMLInputElement).value).toBe('');
    expect((document.querySelector('input[name="pincode"]') as HTMLInputElement).value).toBe('');
  });

  // 9. No General Details (SED form skips general details cleanly)
  it('9. No General Details (SED form skips general details cleanly)', async () => {
    // Pure Special Entry Darshan (SED) page without any general details section
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const devotee = createPilgrim();
    const result = await domAdapter.fillRows([devotee]);

    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldsFilled).toBe(5);
    expect(result.generalFieldsFilled).toBe(0);
    expect(result.fieldErrors).toHaveLength(0);
  });

  // 10. General Details filled only once per booking
  it('10. General Details filled only once per booking', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input id="genEmail" name="email" placeholder="Email Address" />
        <input id="genCity" name="city" placeholder="City" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
        ${renderPilgrimCardHtml('row-2')}
      </section>
    `;

    const pilgrims = [
      createPilgrim({ id: 'p1', fullName: 'Pilgrim One' }),
      createPilgrim({ id: 'p2', fullName: 'Pilgrim Two' }),
      createPilgrim({ id: 'p3', fullName: 'Pilgrim Three' }),
    ];

    const generalDetails: BookingGeneralDetails = {
      email: 'booking.once@example.com',
      city: 'Chittoor',
    };

    const result = await domAdapter.fillRows(pilgrims, generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(3);
    // General details filled exactly once, not 3 times
    expect(result.generalFieldsFilled).toBe(2);
    expect(result.generalDetailsResult?.email).toBe('filled');
    expect(result.generalDetailsResult?.city).toBe('filled');

    const emailInput = document.getElementById('genEmail') as HTMLInputElement;
    expect(emailInput.value).toBe('booking.once@example.com');
  });

  // 11. Multiple pilgrim rows remain unaffected (no general details duplicated into devotee rows)
  it('11. Multiple pilgrim rows remain unaffected (no general details duplicated into devotee rows)', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <input name="email" placeholder="Email Address" />
      </div>
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
      </section>
    `;

    const p1 = createPilgrim({ id: 'p1', fullName: 'Devotee First', age: 30 });
    const p2 = createPilgrim({ id: 'p2', fullName: 'Devotee Second', age: 25 });

    const generalDetails: BookingGeneralDetails = {
      email: 'group.lead@example.com',
      city: 'Nellore',
    };

    const result = await domAdapter.fillRows([p1, p2], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(2);

    // Row 0 has devotee 1 values, Row 1 has devotee 2 values
    const r0Name = (document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement).value;
    const r0Age = (document.querySelector('#row-0 input[placeholder="Age"]') as HTMLInputElement).value;
    const r1Name = (document.querySelector('#row-1 input[placeholder="Devotee Name"]') as HTMLInputElement).value;
    const r1Age = (document.querySelector('#row-1 input[placeholder="Age"]') as HTMLInputElement).value;

    expect(r0Name).toBe('Devotee First');
    expect(r0Age).toBe('30');
    expect(r1Name).toBe('Devotee Second');
    expect(r1Age).toBe('25');
  });

  // 12. Group autofill uses booking general details and fills every member
  it('12. Group autofill uses booking general details and fills every member', async () => {
    document.body.innerHTML = `
      <div class="general-box">
        <h3>General Details</h3>
        <input name="email" placeholder="Email Address" />
        <input name="city" placeholder="City" />
        <input name="state" placeholder="State" />
      </div>
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
        ${renderPilgrimCardHtml('row-2')}
        ${renderPilgrimCardHtml('row-3')}
      </section>
    `;

    const groupMembers = [
      createPilgrim({ id: 'm1', fullName: 'Member One', age: 50 }),
      createPilgrim({ id: 'm2', fullName: 'Member Two', age: 48 }),
      createPilgrim({ id: 'm3', fullName: 'Member Three', age: 22 }),
      createPilgrim({ id: 'm4', fullName: 'Member Four', age: 18 }),
    ];

    const generalDetails: BookingGeneralDetails = {
      email: 'family.head@example.com',
      city: 'Visakhapatnam',
      state: 'Andhra Pradesh',
    };

    const result = await autofillEngine.executeAutofill(groupMembers, generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(4);
    expect(result.generalFieldsFilled).toBe(3);

    expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('family.head@example.com');
    expect((document.querySelector('input[name="city"]') as HTMLInputElement).value).toBe('Visakhapatnam');
    expect((document.querySelector('input[name="state"]') as HTMLInputElement).value).toBe('Andhra Pradesh');

    expect((document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement).value).toBe('Member One');
    expect((document.querySelector('#row-1 input[placeholder="Devotee Name"]') as HTMLInputElement).value).toBe('Member Two');
    expect((document.querySelector('#row-2 input[placeholder="Devotee Name"]') as HTMLInputElement).value).toBe('Member Three');
    expect((document.querySelector('#row-3 input[placeholder="Devotee Name"]') as HTMLInputElement).value).toBe('Member Four');
  });

  // 13. Existing five pilgrim fields remain 100% unaffected
  it('13. Existing five pilgrim fields remain 100% unaffected', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const devotee = createPilgrim({
      fullName: 'Srinivasan Raman',
      age: 44,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
    });

    const result = await domAdapter.fillRows([devotee]);
    expect(result.success).toBe(true);

    const nameEl = document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement;
    const ageEl = document.querySelector('#row-0 input[placeholder="Age"]') as HTMLInputElement;
    const genderEl = document.querySelector('#row-0 select[name="row-0_gender"]') as HTMLSelectElement;
    const proofEl = document.querySelector('#row-0 select[name="row-0_proof"]') as HTMLSelectElement;
    const idEl = document.querySelector('#row-0 input[placeholder="Photo ID Number"]') as HTMLInputElement;

    expect(nameEl.value).toBe('Srinivasan Raman');
    expect(ageEl.value).toBe('44');
    expect(genderEl.value).toBe('male');
    expect(proofEl.value).toBe('aadhaar');
    expect(idEl.value).toBe('123456789012');
  });

  // 14. Small viewport General Details detection & autofill remain unaffected
  it('14. Small viewport General Details detection & autofill remain unaffected', async () => {
    document.body.innerHTML = `
      <div class="mobile-layout d-md-none">
        <div class="general-section-mobile">
          <input name="email_mob" placeholder="Email Address" />
          <input name="city_mob" placeholder="City" />
        </div>
        <div class="pilgrim-details-mobile">
          <div class="card p-2">
            <input name="name_0" placeholder="Devotee Name" />
            <input name="age_0" placeholder="Age" />
            <select name="gender_0"><option value="female">Female</option></select>
            <select name="proof_0"><option value="aadhaar">Aadhaar Card</option></select>
            <input name="id_0" placeholder="Photo ID Number" />
          </div>
        </div>
      </div>
    `;

    const status = domAdapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);

    const devotee = createPilgrim({ gender: 'female' });
    const generalDetails: BookingGeneralDetails = {
      email: 'mobile.user@example.com',
      city: 'Kurnool',
    };

    const result = await domAdapter.fillRows([devotee], generalDetails);
    expect(result.success).toBe(true);
    expect((document.querySelector('input[name="email_mob"]') as HTMLInputElement).value).toBe('mobile.user@example.com');
    expect((document.querySelector('input[name="city_mob"]') as HTMLInputElement).value).toBe('Kurnool');
  });

  // 15. Existing ID Proof → ID Number mapping remains correct
  it('15. Existing ID Proof → ID Number mapping remains correct', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <div class="pilgrim-card" id="row-passport">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select name="gender"><option value="female">Female</option></select>
          <select id="passportProof" name="proof">
            <option value="">Select ID Proof</option>
            <option value="aadhaar">Aadhaar Card</option>
            <option value="passport">Passport</option>
          </select>
          <input id="passportIdInput" name="idNumber" placeholder="Photo ID Number" />
        </div>
      </section>
    `;

    const passportDevotee = createPilgrim({
      fullName: 'Padmavathi Rao',
      gender: 'female',
      idType: 'passport',
      idNumber: 'L9876543',
    });

    const result = await domAdapter.fillRows([passportDevotee]);
    expect(result.success).toBe(true);

    const proofEl = document.getElementById('passportProof') as HTMLSelectElement;
    const idEl = document.getElementById('passportIdInput') as HTMLInputElement;

    expect(proofEl.value).toBe('passport');
    expect(idEl.value).toBe('L9876543');
  });

  // 16. Latest saved General Details values are used during autofill
  it('16. Latest saved General Details values are used during autofill', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <input name="email" placeholder="Email Address" />
        <input name="city" placeholder="City" />
      </div>
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    // 1. Initial save
    await storage.saveGeneralDetails({
      email: 'old.email@example.com',
      city: 'Old City',
    });

    // 2. Updated save
    await storage.saveGeneralDetails({
      email: 'updated.latest@example.com',
      city: 'Amaravati',
    });

    // Retrieve latest from storage
    const latestDetails = await storage.getGeneralDetails();
    expect(latestDetails.email).toBe('updated.latest@example.com');
    expect(latestDetails.city).toBe('Amaravati');

    const devotee = createPilgrim();
    const result = await domAdapter.fillRows([devotee], latestDetails);

    expect(result.success).toBe(true);
    expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('updated.latest@example.com');
    expect((document.querySelector('input[name="city"]') as HTMLInputElement).value).toBe('Amaravati');
  });
});
