// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { RealTTDDOMAdapter, autofillEngine } from '@/services/autofillEngine';
import { Pilgrim, BookingGeneralDetails } from '@/types';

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

describe('TTD Position-Agnostic General Details & Pilgrim Form Autofill', () => {
  let adapter: RealTTDDOMAdapter;

  beforeEach(() => {
    document.body.innerHTML = '';
    adapter = new RealTTDDOMAdapter();
    autofillEngine.setAdapter(adapter);
  });

  // A. General Details ABOVE Pilgrim Details (Separate containers)
  it('A. Detects and fills when General Details is ABOVE Pilgrim Details', async () => {
    document.body.innerHTML = `
      <div class="general-section">
        <h3>General Details</h3>
        <input id="email" name="email" placeholder="Email Address" />
        <input id="city" name="city" placeholder="City" />
        <input id="state" name="state" placeholder="State" />
        <input id="country" name="country" placeholder="Country" />
        <input id="pincode" name="pincode" placeholder="Pincode" />
      </div>
      <section class="pilgrim-section">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields).toEqual({
      email: true,
      city: true,
      state: true,
      country: true,
      pincode: true,
    });
    expect(status.availableRows).toBe(1);

    const pilgrim = createPilgrim();
    const generalDetails: BookingGeneralDetails = {
      email: 'lead@tirumala.org',
      city: 'Tirupati',
      state: 'Andhra Pradesh',
      country: 'India',
      pincode: '517501',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(5);
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('lead@tirumala.org');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Tirupati');
  });

  // A2. General Details ABOVE Pilgrim Details inside a SHARED <form>
  it('A2. Detects and fills when General Details is ABOVE Pilgrim Details inside a shared <form>', async () => {
    document.body.innerHTML = `
      <form class="main-booking-form">
        <div class="general-section">
          <h3>General Details</h3>
          <input id="email" type="email" placeholder="Email Address" />
          <input id="city" name="city" placeholder="City" />
          <input id="state" name="state" placeholder="State" />
          <input id="country" name="country" placeholder="Country" />
          <input id="pincode" name="pincode" placeholder="Pincode" />
        </div>
        <div class="pilgrim-details">
          <h2>Pilgrim Details</h2>
          ${renderPilgrimCardHtml('row-0')}
        </div>
      </form>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);
    expect(status.availableRows).toBe(1);

    const pilgrim = createPilgrim();
    const generalDetails: BookingGeneralDetails = {
      email: 'shared.above@tirumala.org',
      city: 'Chittoor',
      state: 'Andhra Pradesh',
      country: 'India',
      pincode: '517001',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(5);
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('shared.above@tirumala.org');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Chittoor');
  });

  // B. General Details BELOW Pilgrim Details (Separate containers)
  it('B. Detects and fills when General Details is BELOW Pilgrim Details', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-section">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
      <div class="general-section">
        <h3>General Details</h3>
        <input id="email" name="email" placeholder="Email Address" />
        <input id="city" name="city" placeholder="City" />
        <input id="state" name="state" placeholder="State" />
        <input id="country" name="country" placeholder="Country" />
        <input id="pincode" name="pincode" placeholder="Pincode" />
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields).toEqual({
      email: true,
      city: true,
      state: true,
      country: true,
      pincode: true,
    });
    expect(status.availableRows).toBe(1);

    const pilgrim = createPilgrim({
      fullName: 'Suresh Babu',
      age: 45,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1111 2222 3333',
    });

    const generalDetails: BookingGeneralDetails = {
      email: 'suresh@domain.com',
      city: 'Vijayawada',
      state: 'Andhra Pradesh',
      country: 'India',
      pincode: '520001',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(5);

    // Verify pilgrim values in row 0
    expect((document.querySelector('#row-0 input[name="row-0_name"]') as HTMLInputElement).value).toBe('Suresh Babu');
    expect((document.querySelector('#row-0 input[name="row-0_age"]') as HTMLInputElement).value).toBe('45');

    // Verify General Details values filled at bottom
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('suresh@domain.com');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Vijayawada');
    expect((document.getElementById('pincode') as HTMLInputElement).value).toBe('520001');
  });

  // B2. General Details BELOW Pilgrim Details inside a SHARED <form>
  it('B2. Detects and fills when General Details is BELOW Pilgrim Details inside a shared <form>', async () => {
    document.body.innerHTML = `
      <form id="sevaBookingForm">
        <div class="pilgrim-details">
          <h2>Pilgrim Details</h2>
          ${renderPilgrimCardHtml('row-0')}
        </div>
        <div class="general-section">
          <h3>General Information</h3>
          <input id="email" type="email" placeholder="devotee@example.com" />
          <input id="city" placeholder="City" />
          <input id="state" placeholder="State" />
          <input id="country" placeholder="Country" />
          <input id="pincode" placeholder="Postal / Pincode" />
        </div>
      </form>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);
    expect(status.generalFields?.state).toBe(true);
    expect(status.generalFields?.country).toBe(true);
    expect(status.generalFields?.pincode).toBe(true);

    const pilgrim = createPilgrim({ fullName: 'Ramesh Reddy' });
    const generalDetails: BookingGeneralDetails = {
      email: 'ramesh@reddy.org',
      city: 'Kadapa',
      state: 'Andhra Pradesh',
      country: 'India',
      pincode: '516001',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(5);
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('ramesh@reddy.org');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Kadapa');
    expect((document.getElementById('pincode') as HTMLInputElement).value).toBe('516001');
  });

  // C. General Details completely absent (₹300 Special Entry Darshan / SED)
  it('C. General Details completely absent skips general details cleanly without error', async () => {
    document.body.innerHTML = `
      <section class="sed-pilgrim-section">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(false);
    expect(status.generalFields).toEqual({
      email: false,
      city: false,
      state: false,
      country: false,
      pincode: false,
    });

    const pilgrim = createPilgrim();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldsFilled).toBe(5);
    expect(result.generalFieldsFilled).toBe(0);
    expect(result.fieldErrors).toHaveLength(0);
  });

  // D. Only SOME General Details fields present (e.g. City + State + Country; Email & Pincode absent)
  it('D. Only some General Details fields present fills only available fields', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
      </section>
      <div class="general-section">
        <h3>Contact Location</h3>
        <input id="city" placeholder="City" />
        <input id="state" placeholder="State" />
        <input id="country" placeholder="Country" />
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.detected).toBe(true);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(false);
    expect(status.generalFields?.city).toBe(true);
    expect(status.generalFields?.state).toBe(true);
    expect(status.generalFields?.country).toBe(true);
    expect(status.generalFields?.pincode).toBe(false);

    const pilgrim = createPilgrim();
    const generalDetails: BookingGeneralDetails = {
      email: 'will.be.skipped@test.com',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      pincode: '500001',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.generalFieldsFilled).toBe(3);
    expect(result.generalDetailsResult).toEqual({
      email: 'not_present',
      city: 'filled',
      state: 'filled',
      country: 'filled',
      pincode: 'not_present',
    });

    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Hyderabad');
    expect((document.getElementById('state') as HTMLInputElement).value).toBe('Telangana');
    expect((document.getElementById('country') as HTMLInputElement).value).toBe('India');
  });

  // E. Multiple pilgrim rows with General Details BELOW Pilgrim Details
  it('E. Multiple pilgrim rows with General Details BELOW Pilgrim Details', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        ${renderPilgrimCardHtml('row-0')}
        ${renderPilgrimCardHtml('row-1')}
        ${renderPilgrimCardHtml('row-2')}
      </section>
      <div class="general-section">
        <h3>General Details</h3>
        <input id="email" placeholder="Email Address" />
        <input id="city" placeholder="City" />
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.availableRows).toBe(3);
    expect(status.hasGeneralDetails).toBe(true);

    const pilgrims = [
      createPilgrim({ id: 'p1', fullName: 'Pilgrim One', age: 30 }),
      createPilgrim({ id: 'p2', fullName: 'Pilgrim Two', age: 28 }),
      createPilgrim({ id: 'p3', fullName: 'Pilgrim Three', age: 5 }),
    ];

    const generalDetails: BookingGeneralDetails = {
      email: 'lead.pilgrim@example.com',
      city: 'Nellore',
    };

    const result = await adapter.fillRows(pilgrims, generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(3);
    expect(result.generalFieldsFilled).toBe(2);

    expect((document.querySelector('#row-0 input[name="row-0_name"]') as HTMLInputElement).value).toBe('Pilgrim One');
    expect((document.querySelector('#row-1 input[name="row-1_name"]') as HTMLInputElement).value).toBe('Pilgrim Two');
    expect((document.querySelector('#row-2 input[name="row-2_name"]') as HTMLInputElement).value).toBe('Pilgrim Three');

    expect((document.getElementById('email') as HTMLInputElement).value).toBe('lead.pilgrim@example.com');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Nellore');
  });

  // F. Small browser viewport with General Details BELOW Pilgrim Details
  it('F. Small browser viewport card layout with General Details BELOW Pilgrim Details', async () => {
    document.body.innerHTML = `
      <div class="mobile-container d-md-none">
        <div class="pilgrim-card" id="card-0">
          <input name="name_0" placeholder="Devotee Name" />
          <input name="age_0" placeholder="Age" />
          <select name="gender_0"><option value="female">Female</option></select>
          <select name="proof_0"><option value="aadhaar">Aadhaar Card</option></select>
          <input name="id_0" placeholder="Photo ID Number" />
        </div>
        <div class="general-card card p-2">
          <h4>General Details</h4>
          <input name="email" placeholder="Email Address" />
          <input name="city" placeholder="City" />
        </div>
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.availableRows).toBe(1);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);

    const devotee = createPilgrim({ gender: 'female' });
    const generalDetails: BookingGeneralDetails = {
      email: 'mobile.below@domain.com',
      city: 'Kurnool',
    };

    const result = await adapter.fillRows([devotee], generalDetails);
    expect(result.success).toBe(true);
    expect((document.querySelector('input[placeholder="Email Address"]') as HTMLInputElement).value).toBe('mobile.below@domain.com');
    expect((document.querySelector('input[placeholder="City"]') as HTMLInputElement).value).toBe('Kurnool');
  });

  // G. Large browser viewport desktop table with General Details BELOW Pilgrim Details
  it('G. Large browser viewport desktop table with General Details BELOW Pilgrim Details', async () => {
    document.body.innerHTML = `
      <div class="desktop-view">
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
        <div class="panel general-details-panel">
          <h3>General Information</h3>
          <input name="desktopEmail" placeholder="Email Address" />
          <input name="desktopCity" placeholder="City" />
          <input name="desktopPincode" placeholder="Pincode" />
        </div>
      </div>
    `;

    const status = adapter.detectForm();
    expect(status.availableRows).toBe(1);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);
    expect(status.generalFields?.pincode).toBe(true);

    const devotee = createPilgrim();
    const generalDetails: BookingGeneralDetails = {
      email: 'desktop.lead@tirumala.org',
      city: 'Warangal',
      pincode: '506001',
    };

    const result = await adapter.fillRows([devotee], generalDetails);
    expect(result.success).toBe(true);
    expect((document.querySelector('input[name="desktopEmail"]') as HTMLInputElement).value).toBe('desktop.lead@tirumala.org');
    expect((document.querySelector('input[name="desktopCity"]') as HTMLInputElement).value).toBe('Warangal');
    expect((document.querySelector('input[name="desktopPincode"]') as HTMLInputElement).value).toBe('506001');
  });

  // H. General Details in a table row above or below does NOT get treated as a pilgrim row
  it('H. General Details in a table row is NOT treated as a pilgrim row', async () => {
    document.body.innerHTML = `
      <table>
        <tbody>
          <tr class="general-row">
            <td><input name="email" placeholder="Email Address" /></td>
            <td><input name="city" placeholder="City" /></td>
          </tr>
          <tr class="pilgrim-row" id="pRow0">
            <td><input name="pName0" placeholder="Devotee Name" /></td>
            <td><input name="pAge0" placeholder="Age" /></td>
            <td><select name="pGender0"><option value="male">Male</option></select></td>
            <td><select name="pProof0"><option value="aadhaar">Aadhaar Card</option></select></td>
            <td><input name="pId0" placeholder="Photo ID Number" /></td>
          </tr>
        </tbody>
      </table>
    `;

    const status = adapter.detectForm();
    // Only 1 pilgrim row detected, NOT 2!
    expect(status.availableRows).toBe(1);
    expect(status.hasGeneralDetails).toBe(true);
    expect(status.generalFields?.email).toBe(true);
    expect(status.generalFields?.city).toBe(true);

    const pilgrim = createPilgrim({ fullName: 'Table Devotee' });
    const generalDetails: BookingGeneralDetails = {
      email: 'table.lead@test.com',
      city: 'Guntur',
    };

    const result = await adapter.fillRows([pilgrim], generalDetails);
    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);

    // Verify pilgrim name went into pilgrim row, not the general details table row
    expect((document.querySelector('input[name="pName0"]') as HTMLInputElement).value).toBe('Table Devotee');
    expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('table.lead@test.com');
    expect((document.querySelector('input[name="city"]') as HTMLInputElement).value).toBe('Guntur');
  });

  // I. Strict Isolation: General Details never receives pilgrim identity fields
  it('I. Strict Isolation: General Details never receives pilgrim identity fields', async () => {
    document.body.innerHTML = `
      <div class="general-details">
        <input name="email" placeholder="Email Address" />
        <input name="city" placeholder="City" />
      </div>
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
      </section>
    `;

    const pilgrim = createPilgrim({
      fullName: 'Strict Devotee',
      email: '',
      city: '',
    });

    // No general details provided
    const result = await adapter.fillRows([pilgrim]);
    expect(result.success).toBe(true);

    // General details inputs remain empty, never filled with pilgrim name/idNumber
    expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('');
    expect((document.querySelector('input[name="city"]') as HTMLInputElement).value).toBe('');

    // Pilgrim row was properly filled
    expect((document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement).value).toBe('Strict Devotee');
  });

  // J. Proven 5-field mapping preservation
  it('J. Proven 5-field mapping remains 100% intact', async () => {
    document.body.innerHTML = `
      <section class="pilgrim-details">
        ${renderPilgrimCardHtml('row-0')}
      </section>
      <div class="general-section">
        <input name="email" placeholder="Email Address" />
      </div>
    `;

    const pilgrim = createPilgrim({
      fullName: 'Ananth Sharma',
      age: 52,
      gender: 'male',
      idType: 'passport',
      idNumber: 'P1234567',
    });

    const result = await adapter.fillRows([pilgrim]);
    expect(result.success).toBe(true);

    const nameEl = document.querySelector('#row-0 input[placeholder="Devotee Name"]') as HTMLInputElement;
    const ageEl = document.querySelector('#row-0 input[placeholder="Age"]') as HTMLInputElement;
    const genderEl = document.querySelector('#row-0 select[name="row-0_gender"]') as HTMLSelectElement;
    const proofEl = document.querySelector('#row-0 select[name="row-0_proof"]') as HTMLSelectElement;
    const idEl = document.querySelector('#row-0 input[placeholder="Photo ID Number"]') as HTMLInputElement;

    expect(nameEl.value).toBe('Ananth Sharma');
    expect(ageEl.value).toBe('52');
    expect(genderEl.value).toBe('male');
    expect(proofEl.value).toBe('passport');
    expect(idEl.value).toBe('P1234567');
  });
});
