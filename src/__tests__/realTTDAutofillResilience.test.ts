// @vitest-environment jsdom
/**
 * Real TTD Autofill Resilience Test Suite
 *
 * Validates fixes for:
 * 1. Name auto-uppercasing (TTD portal transforms input to uppercase on input/change)
 * 2. Table-based structures where labels come from <th> headers rather than direct attributes
 * 3. Two-dropdown rows (Gender is #1, Photo ID Proof is #2)
 * 4. ID Proof dropdowns that start with only '--Select--' and dynamically populate options
 * 5. Full 5/5 fields successful autofill without any false-positive verification errors
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  RealTTDDOMAdapter,
  findPhotoIdProofControls,
  getElementMeta,
} from '@/services/autofillEngine';
import { Pilgrim } from '@/types';

describe('Real TTD Autofill Resilience', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  it('1. getElementMeta captures table header <th> text for cells in a <tbody> table', () => {
    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Sl No</th>
            <th>Devotee Name</th>
            <th>Age</th>
            <th>Gender</th>
            <th>Photo ID Proof</th>
            <th>Photo ID Number</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td><input class="form-control" type="text" /></td>
            <td><input class="form-control" type="text" /></td>
            <td>
              <select class="form-control">
                <option value="">--Select--</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </td>
            <td>
              <select class="form-control" name="selectedProof1">
                <option value="">--Select--</option>
                <option value="1">Aadhaar Card</option>
                <option value="2">Passport</option>
              </select>
            </td>
            <td><input class="form-control" type="text" /></td>
          </tr>
        </tbody>
      </table>
    `;

    const inputs = container.querySelectorAll('input');
    const selects = container.querySelectorAll('select');

    expect(getElementMeta(inputs[0])).toContain('devotee name');
    expect(getElementMeta(inputs[1])).toContain('age');
    expect(getElementMeta(selects[0])).toContain('gender');
    expect(getElementMeta(selects[1])).toContain('photo id proof');
    expect(getElementMeta(inputs[2])).toContain('photo id number');
  });

  it('2. Correctly finds Photo ID Proof control when ID proof is the 2nd dropdown in a row', () => {
    container.innerHTML = `
      <div class="card devotee-card">
        <h4>Devotee 1</h4>
        <div class="row">
          <div class="col-md-6"><input placeholder="Name" /></div>
          <div class="col-md-6"><input placeholder="Age" /></div>
          <div class="col-md-6">
            <select name="gen1">
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </div>
          <div class="col-md-6">
            <select name="pr1">
              <option value="">--Select--</option>
            </select>
          </div>
          <div class="col-md-6"><input placeholder="ID Card Number" /></div>
        </div>
      </div>
    `;

    const row = container.querySelector('.devotee-card')!;
    const proofControls = findPhotoIdProofControls(row);
    expect(proofControls.length).toBe(1);
    expect(proofControls[0].getAttribute('name')).toBe('pr1');
  });

  it('3. Fills 1 devotee completely (5/5) even when TTD auto-uppercases Name input', async () => {
    container.innerHTML = `
      <div class="pilgrim-details">
        <h2>Pilgrim Details</h2>
        <div class="pilgrim-row">
          <input id="pName" placeholder="Devotee Name" />
          <input id="pAge" placeholder="Age" />
          <select id="pGender">
            <option value="">--Select--</option>
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
          <select id="pProof">
            <option value="">--Select--</option>
            <option value="1">Aadhaar Card</option>
            <option value="2">Passport</option>
          </select>
          <input id="pIdNo" placeholder="Photo ID Number" />
        </div>
      </div>
    `;

    const nameInput = container.querySelector('#pName') as HTMLInputElement;
    // Simulate real TTD uppercase behavior: on input or change, converts value to uppercase
    nameInput.addEventListener('input', () => {
      nameInput.value = nameInput.value.toUpperCase();
    });

    const pilgrim: Pilgrim = {
      id: 'p1',
      fullName: 'Lohith Sai',
      age: 25,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '9999 8888 7777',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.fieldsFilled).toBe(5);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldErrors.length).toBe(0);
    expect(nameInput.value).toBe('LOHITH SAI');

    const ageInput = container.querySelector('#pAge') as HTMLInputElement;
    expect(ageInput.value).toBe('25');

    const genderSelect = container.querySelector('#pGender') as HTMLSelectElement;
    expect(genderSelect.value).toBe('M');

    const proofSelect = container.querySelector('#pProof') as HTMLSelectElement;
    expect(proofSelect.value).toBe('1');

    const idNoInput = container.querySelector('#pIdNo') as HTMLInputElement;
    expect(idNoInput.value).toBe('999988887777');
  });

  it('4. Handles tabular layout with dynamically populated ID Proof dropdown (700ms polling)', async () => {
    container.innerHTML = `
      <table class="table">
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
          <tr>
            <td><input class="form-control" placeholder="Name" /></td>
            <td><input class="form-control" placeholder="Age" /></td>
            <td>
              <select class="form-control">
                <option value="">--Select--</option>
                <option value="M">Male</option>
              </select>
            </td>
            <td>
              <select class="form-control proof-dyn" name="selectedProof1">
                <option value="">--Select--</option>
              </select>
            </td>
            <td><input class="form-control" placeholder="Photo ID Number" /></td>
          </tr>
        </tbody>
      </table>
    `;

    // Simulate TTD AngularJS populating options after 50ms
    setTimeout(() => {
      const proofSel = container.querySelector('.proof-dyn') as HTMLSelectElement;
      if (proofSel) {
        const opt = document.createElement('option');
        opt.value = 'Aadhaar';
        opt.textContent = 'Aadhaar Card';
        proofSel.appendChild(opt);
      }
    }, 50);

    const pilgrim: Pilgrim = {
      id: 'p1',
      fullName: 'Devotee One',
      age: 30,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.fieldsFilled).toBe(5);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldErrors.length).toBe(0);
  });

  it('5. Name control is NOT disqualified when container text contains the word "ensure" (e.g. Please ensure devotee name matches Aadhaar Card)', async () => {
    container.innerHTML = `
      <div class="pilgrim-card">
        <div class="form-group">
          <small class="text-muted">Please ensure devotee name matches Aadhaar</small>
          <input class="floating-input" label="Name" name="name" type="text" value="" />
        </div>
        <div class="form-group">
          <input class="floating-input" label="Age" name="age" type="text" value="" />
        </div>
        <div class="form-group">
          <select name="gender">
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>
        <div class="form-group">
          <select name="idProof">
            <option value="Aadhaar Card">Aadhaar Card</option>
          </select>
        </div>
        <div class="form-group">
          <input class="floating-input" label="Aadhaar Card Number" name="aadhaarNumber" type="text" value="" />
        </div>
      </div>
    `;

    const nameControls = container.querySelectorAll('input[name="name"]');
    expect(nameControls.length).toBe(1);

    // Verify findNameControls finds it without being filtered out by /sur/
    const foundNames = container.querySelectorAll('input');
    const meta = getElementMeta(foundNames[0]);
    expect(meta).toContain('ensure');

    const pilgrim: Pilgrim = {
      id: 'p1',
      fullName: 'Venkatesh Rao',
      age: 40,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1122 3344 5566',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.fieldsFilled).toBe(5);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldErrors.length).toBe(0);
  });

  it('6. React _valueTracker is properly reset so React-controlled inputs trigger onChange and retain value on blur', async () => {
    container.innerHTML = `
      <div class="pilgrim-card">
        <input id="reactName" class="floating-input" label="Name" name="name" type="text" value="" />
        <input id="reactAge" class="floating-input" label="Age" name="age" type="text" value="" />
        <select id="reactGender" name="gender">
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>
        <select id="reactProof" name="idProof">
          <option value="Aadhaar Card">Aadhaar Card</option>
        </select>
        <input id="reactIdNo" class="floating-input" label="Photo ID Number" name="idNo" type="text" value="" />
      </div>
    `;

    const nameInput = container.querySelector('#reactName') as HTMLInputElement;

    // Simulate React's _valueTracker mechanism
    let trackerValue = '';
    (nameInput as any)._valueTracker = {
      getValue() {
        return trackerValue;
      },
      setValue(v: string) {
        trackerValue = v;
      },
    };

    let reactState = '';
    nameInput.addEventListener('input', () => {
      // React only fires onChange if _valueTracker sees a diff
      if (nameInput.value !== trackerValue) {
        reactState = nameInput.value;
        trackerValue = nameInput.value;
      }
    });

    nameInput.addEventListener('blur', () => {
      // If React state is empty, controlled component reverts DOM to state
      nameInput.value = reactState;
    });

    const pilgrim: Pilgrim = {
      id: 'p1',
      fullName: 'Srinivas Murthy',
      age: 35,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '9876 5432 1098',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.fieldsFilled).toBe(5);
    expect(nameInput.value).toBe('Srinivas Murthy');
    expect(reactState).toBe('Srinivas Murthy');
  });

  it('7. Modern TTD SPA (/spat/pilgrim-details) with custom div/span dropdowns and dynamic Photo ID Number', async () => {
    // Top-level buttons on page (like Continue, Header buttons)
    const headerBtn = document.createElement('button');
    headerBtn.textContent = 'Continue';
    container.appendChild(headerBtn);

    const formDiv = document.createElement('div');
    formDiv.className = 'ttd-spa-pilgrim-form';
    formDiv.innerHTML = `
      <div class="row">
        <div class="col">
          <input class="floating-input" label="Name" name="name" type="text" autocomplete="off" value="" />
        </div>
        <div class="col">
          <input class="floating-input" label="Age" name="age" type="text" autocomplete="off" value="" />
        </div>
        <div class="col dropdown-wrapper">
          <input class="floating-input" label="Gender" name="gender" type="text" readonly value="" />
        </div>
        <div class="col dropdown-wrapper">
          <input class="floating-input" label="Photo ID Proof" name="photoidtype" type="text" readonly value="" />
        </div>
        <div class="col id-number-slot">
          <!-- Dynamically rendered AFTER Photo ID Proof is chosen -->
        </div>
      </div>
    `;
    container.appendChild(formDiv);

    const genderInput = formDiv.querySelector('input[name="gender"]') as HTMLInputElement;
    const proofInput = formDiv.querySelector('input[name="photoidtype"]') as HTMLInputElement;
    const idSlot = formDiv.querySelector('.id-number-slot') as HTMLElement;

    // Simulate custom dropdown overlay opening for Gender
    genderInput.addEventListener('click', () => {
      const existing = document.querySelector('.gender-overlay');
      if (existing) return;
      const overlay = document.createElement('div');
      overlay.className = 'gender-overlay';
      overlay.innerHTML = `
        <div class="select-option"><span>Male</span></div>
        <div class="select-option"><span>Female</span></div>
      `;
      overlay.querySelectorAll('.select-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          genderInput.value = opt.textContent?.trim() || '';
          overlay.remove();
        });
      });
      document.body.appendChild(overlay);
    });

    // Simulate custom dropdown overlay opening for Photo ID Proof
    proofInput.addEventListener('click', () => {
      const existing = document.querySelector('.proof-overlay');
      if (existing) return;
      const overlay = document.createElement('div');
      overlay.className = 'proof-overlay';
      overlay.innerHTML = `
        <div class="select-option"><span>Aadhaar Card</span></div>
        <div class="select-option"><span>Passport</span></div>
      `;
      overlay.querySelectorAll('.select-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          proofInput.value = opt.textContent?.trim() || '';
          overlay.remove();
          // Dynamically mount Photo ID Number input into DOM
          idSlot.innerHTML = `<input class="floating-input" label="Photo ID Number" name="idNumber" type="text" value="" />`;
        });
      });
      document.body.appendChild(overlay);
    });

    const pilgrim: Pilgrim = {
      id: 'p1',
      fullName: 'Raghav Sharma',
      age: 28,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '1234 5678 9012',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([pilgrim]);

    expect(result.success).toBe(true);
    expect(result.fieldsFilled).toBe(5);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldErrors.length).toBe(0);

    const nameInput = formDiv.querySelector('input[name="name"]') as HTMLInputElement;
    expect(nameInput.value).toBe('Raghav Sharma');

    const ageInput = formDiv.querySelector('input[name="age"]') as HTMLInputElement;
    expect(ageInput.value).toBe('28');

    expect(genderInput.value).toBe('Male');
    expect(proofInput.value).toBe('Aadhaar Card');

    const idInput = formDiv.querySelector('input[name="idNumber"]') as HTMLInputElement;
    expect(idInput).not.toBeNull();
    expect(idInput.value).toBe('123456789012');
  });
});

