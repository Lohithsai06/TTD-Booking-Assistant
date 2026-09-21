// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { RealTTDDOMAdapter, autofillEngine } from '@/services/autofillEngine';
import { Pilgrim } from '@/types';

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
      </select>
      <input name="${idPrefix}_idNumber" placeholder="Photo ID Number" />
    </div>
  `;
}

describe('TTD Dynamic Form Detection & Optional General Details Autofill (20 Comprehensive Tests)', () => {
  let adapter: RealTTDDOMAdapter;

  beforeEach(() => {
    document.body.innerHTML = '';
    adapter = new RealTTDDOMAdapter();
    autofillEngine.setAdapter(adapter);
  });

  // 1. Detect General Details container
  it('1. Detect General Details container', () => {
    document.body.innerHTML = `
      <div class="card general-details-box">
        <h3>General Details</h3>
        <input name="email" placeholder="Email Address" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.availableRows).toBe(1);
  });

  // 2. Detect Email field
  it('2. Detect Email field', () => {
    document.body.innerHTML = `
      <div class="booking-section">
        <h3>Booking Details</h3>
        <label>Email Address</label>
        <input id="emailInput" type="email" placeholder="devotee@example.com" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
  });

  // 3. Detect City field
  it('3. Detect City field', () => {
    document.body.innerHTML = `
      <div class="booking-section">
        <h3>Contact Details</h3>
        <input name="city" placeholder="Enter City" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.city).toBe(true);
  });

  // 4. Detect State field
  it('4. Detect State field', () => {
    document.body.innerHTML = `
      <div class="booking-section">
        <h3>General Information</h3>
        <select name="state">
          <option value="">Select State</option>
          <option value="Andhra Pradesh">Andhra Pradesh</option>
        </select>
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.state).toBe(true);
  });

  // 5. Detect Country field
  it('5. Detect Country field', () => {
    document.body.innerHTML = `
      <div class="booking-section">
        <h3>General Details</h3>
        <select name="country">
          <option value="">Select Country</option>
          <option value="India">India</option>
        </select>
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.country).toBe(true);
  });

  // 6. Detect Pincode field
  it('6. Detect Pincode field', () => {
    document.body.innerHTML = `
      <div class="booking-section">
        <h3>General Details</h3>
        <input name="pincode" placeholder="Postal Code / Pincode" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.pincode).toBe(true);
  });

  // 7. Do not detect pilgrim-row fields as General Details
  it('7. Do not detect pilgrim-row fields as General Details', () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.availableRows).toBe(1);
    expect(status.hasGeneralDetails).toBe(false);
    expect(status.generalFields?.email).toBe(false);
    expect(status.generalFields?.city).toBe(false);
    expect(status.generalFields?.state).toBe(false);
    expect(status.generalFields?.country).toBe(false);
    expect(status.generalFields?.pincode).toBe(false);
  });

  // 8. Fill all five General Details fields
  it('8. Fill all five General Details fields', async () => {
    document.body.innerHTML = `
      <div class="general-details">
        <h3>General Details</h3>
        <input id="email" name="email" placeholder="Email Address" />
        <input id="city" name="city" placeholder="City" />
        <select id="state" name="state">
          <option value="">Select State</option>
          <option value="Andhra Pradesh">Andhra Pradesh</option>
        </select>
        <select id="country" name="country">
          <option value="">Select Country</option>
          <option value="India">India</option>
        </select>
        <input id="pincode" name="pincode" placeholder="Pincode" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const pilgrim = createPilgrim({
      email: 'bhakta@tirumala.org',
      city: 'Tirupati',
      state: 'Andhra Pradesh',
      country: 'India',
      pincode: '517501',
    });

    const result = await adapter.fillRows([pilgrim]);
    expect(result.success).toBe(true);
    expect(result.generalFieldsFilled).toBe(5);
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('bhakta@tirumala.org');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Tirupati');
    expect((document.getElementById('state') as HTMLSelectElement).value).toBe('Andhra Pradesh');
    expect((document.getElementById('country') as HTMLSelectElement).value).toBe('India');
    expect((document.getElementById('pincode') as HTMLInputElement).value).toBe('517501');

    expect(result.generalDetailsResult).toEqual({
      email: 'filled',
      city: 'filled',
      state: 'filled',
      country: 'filled',
      pincode: 'filled',
    });
  });

  // 9. Fill only fields that exist
  it('9. Fill only fields that exist', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input id="email" name="email" placeholder="Email Address" />
        <input id="city" name="city" placeholder="City" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const pilgrim = createPilgrim();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.generalFieldsFilled).toBe(2);
    expect(result.generalDetailsResult?.email).toBe('filled');
    expect(result.generalDetailsResult?.city).toBe('filled');
    expect(result.generalDetailsResult?.state).toBe('not_present');
    expect(result.generalDetailsResult?.country).toBe('not_present');
    expect(result.generalDetailsResult?.pincode).toBe('not_present');
  });

  // 10. Skip General Details when section does not exist
  it('10. Skip General Details when section does not exist', async () => {
    document.body.innerHTML = `
      <div class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </div>
    `;

    const pilgrim = createPilgrim();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.generalFieldsFilled).toBe(0);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldsFilled).toBe(5);
  });

  // 11. Skip a field when profile value is empty
  it('11. Skip a field when profile value is empty', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input id="emailInput" name="email" placeholder="Email Address" value="" />
        <input id="cityInput" name="city" placeholder="City" value="" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    // email is empty string, city is valid
    const pilgrim = createPilgrim({
      email: '',
      city: 'Nellore',
    });

    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.generalFieldsFilled).toBe(1);
    expect(result.generalDetailsResult?.email).toBe('skipped_empty');
    expect(result.generalDetailsResult?.city).toBe('filled');

    // Input should NOT have 'undefined' or 'null' written into it
    const emailEl = document.getElementById('emailInput') as HTMLInputElement;
    expect(emailEl.value).toBe('');
  });

  // 12. Multiple pilgrims use only first selected pilgrim for General Details
  it('12. Multiple pilgrims use only first selected pilgrim for General Details', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input id="emailInput" name="email" placeholder="Email Address" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
      </section>
    `;

    const p1 = createPilgrim({ id: 'p-1', fullName: 'Primary', email: 'primary@test.com' });
    const p2 = createPilgrim({ id: 'p-2', fullName: 'Secondary', email: 'secondary@test.com' });

    const result = await adapter.fillRows([p1, p2]);
    expect(result.success).toBe(true);

    const emailEl = document.getElementById('emailInput') as HTMLInputElement;
    expect(emailEl.value).toBe('primary@test.com');
  });

  // 13. Each pilgrim row receives its own correct data
  it('13. Each pilgrim row receives its own correct data', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('card-0')}
        ${renderPilgrimCardHtml('card-1')}
      </section>
    `;

    const p1 = createPilgrim({ id: 'p-1', fullName: 'First Devotee', age: 25, gender: 'male', idNumber: '1111' });
    const p2 = createPilgrim({ id: 'p-2', fullName: 'Second Devotee', age: 50, gender: 'female', idNumber: '2222' });

    const result = await adapter.fillRows([p1, p2]);
    expect(result.success).toBe(true);

    const card0Inputs = document.querySelectorAll('#card-0 input, #card-0 select');
    const card1Inputs = document.querySelectorAll('#card-1 input, #card-1 select');

    expect((card0Inputs[0] as HTMLInputElement).value).toBe('First Devotee');
    expect((card0Inputs[1] as HTMLInputElement).value).toBe('25');
    expect((card0Inputs[2] as HTMLSelectElement).value).toBe('male');
    expect((card0Inputs[4] as HTMLInputElement).value).toBe('1111');

    expect((card1Inputs[0] as HTMLInputElement).value).toBe('Second Devotee');
    expect((card1Inputs[1] as HTMLInputElement).value).toBe('50');
    expect((card1Inputs[2] as HTMLSelectElement).value).toBe('female');
    expect((card1Inputs[4] as HTMLInputElement).value).toBe('2222');
  });

  // 14. Group autofill fills General Details once, then fills every group member
  it('14. Group autofill fills General Details once, then fills every group member', async () => {
    document.body.innerHTML = `
      <div class="general-details">
        <h3>General Details</h3>
        <input id="email" name="email" placeholder="Email Address" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('c0')}
        ${renderPilgrimCardHtml('c1')}
        ${renderPilgrimCardHtml('c2')}
      </section>
    `;

    const groupMembers = [
      createPilgrim({ id: 'g-1', fullName: 'Group Leader', email: 'leader@group.com' }),
      createPilgrim({ id: 'g-2', fullName: 'Member Two', email: 'two@group.com' }),
      createPilgrim({ id: 'g-3', fullName: 'Member Three', email: 'three@group.com' }),
    ];

    const result = await adapter.fillRows(groupMembers);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(3);
    expect(result.generalFieldsFilled).toBe(1);
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('leader@group.com');
  });

  // 15. Small viewport General Details detection works
  it('15. Small viewport General Details detection works', () => {
    document.body.innerHTML = `
      <div class="container-fluid d-md-none">
        <div class="general-info-mobile">
          <h4>General Details</h4>
          <input name="emailMobile" placeholder="Email Address" />
          <input name="cityMobile" placeholder="City" />
        </div>
        <section class="pilgrim-details">
          <h2>Pilgrim Details</h2>
          ${renderPilgrimCardHtml('m0')}
        </section>
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);
    expect(status.availableRows).toBe(1);
  });

  // 16. Large viewport General Details detection works
  it('16. Large viewport General Details detection works', () => {
    document.body.innerHTML = `
      <div class="container d-none d-md-block">
        <div class="panel general-details">
          <h2>General Details</h2>
          <input name="desktopEmail" placeholder="Email Address" />
          <input name="desktopPincode" placeholder="Pincode" />
        </div>
        <table class="table pilgrim-table">
          <tbody>
            <tr>
              <td><input name="dName" placeholder="Devotee Name" /></td>
              <td><input name="dAge" placeholder="Age" /></td>
              <td><select name="dGender"><option value="male">Male</option></select></td>
              <td><select name="dProof"><option value="aadhaar">Aadhaar Card</option></select></td>
              <td><input name="dId" placeholder="Photo ID Number" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.pincode).toBe(true);
    expect(status.availableRows).toBe(1);
  });

  // 17. Missing optional General Details field does not fail complete autofill
  it('17. Missing optional General Details field does not fail complete autofill', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input name="email" placeholder="Email Address" />
        <input name="city" placeholder="City" />
        <input name="pincode" placeholder="Pincode" />
      </div>
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    // Devotee has email and city, but no pincode
    const devotee = createPilgrim({
      email: 'devotee@ttd.org',
      city: 'Chennai',
      pincode: undefined,
    });

    const result = await adapter.fillRows([devotee]);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(2); // email and city filled, pincode skipped
    expect(result.fieldErrors).toHaveLength(0);
  });

  // 18. Existing ID Proof / ID Number mapping remains correct
  it('18. Existing ID Proof / ID Number mapping remains correct', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        <div class="pilgrim-card">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select name="gender"><option value="male">Male</option></select>
          <select id="proofSelect" name="proof">
            <option value="">Select ID</option>
            <option value="aadhaar">Aadhaar Card</option>
            <option value="passport">Passport</option>
          </select>
          <input id="idInput" name="id" placeholder="Photo ID Number" />
        </div>
      </section>
    `;

    const passportPilgrim = createPilgrim({
      idType: 'passport',
      idNumber: 'L9876543',
    });

    const result = await adapter.fillRows([passportPilgrim]);
    expect(result.success).toBe(true);

    const proofEl = document.getElementById('proofSelect') as HTMLSelectElement;
    const idEl = document.getElementById('idInput') as HTMLInputElement;

    expect(proofEl.value).toBe('passport');
    expect(idEl.value).toBe('L9876543');
  });

  // 19. Existing Gender mapping remains correct
  it('19. Existing Gender mapping remains correct', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        <div class="pilgrim-card">
          <input name="name" placeholder="Devotee Name" />
          <input name="age" placeholder="Age" />
          <select id="genderSelect" name="gender">
            <option value="">Select Gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
          <select name="proof"><option value="aadhaar">Aadhaar Card</option></select>
          <input name="id" placeholder="Photo ID Number" />
        </div>
      </section>
    `;

    const femalePilgrim = createPilgrim({
      gender: 'female',
    });

    const result = await adapter.fillRows([femalePilgrim]);
    expect(result.success).toBe(true);

    const genderEl = document.getElementById('genderSelect') as HTMLSelectElement;
    expect(genderEl.value).toBe('female');
  });

  // 20. Existing group ordering remains correct
  it('20. Existing group ordering remains correct', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
        ${renderPilgrimCardHtml('row-2')}
      </section>
    `;

    const pA = createPilgrim({ id: 'p-a', fullName: 'Pilgrim Alpha', age: 10 });
    const pB = createPilgrim({ id: 'p-b', fullName: 'Pilgrim Beta', age: 20 });
    const pC = createPilgrim({ id: 'p-c', fullName: 'Pilgrim Gamma', age: 30 });

    const result = await adapter.fillRows([pA, pB, pC]);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(3);

    const row0Name = (document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement).value;
    const row1Name = (document.querySelector('#row-1 input[placeholder="Devotee Name"]') as HTMLInputElement).value;
    const row2Name = (document.querySelector('#row-2 input[placeholder="Devotee Name"]') as HTMLInputElement).value;

    expect(row0Name).toBe('Pilgrim Alpha');
    expect(row1Name).toBe('Pilgrim Beta');
    expect(row2Name).toBe('Pilgrim Gamma');
  });
});
