// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  RealTTDDOMAdapter,
  scrollElementIntoView,
  findPilgrimRowContainers,
  selectTTDDropdown,
  smallestExactText,
  waitForExactOption,
  waitForIdFieldForRow,
  openTTDDropdown,
} from '@/services/autofillEngine';
import { Pilgrim } from '@/types';

/**
 * Creates a responsive, small-viewport card-based DOM layout simulating
 * the compact reflow of the TTD Special Entry Darshan Pilgrim Details page.
 */
function createResponsiveTTDCardDOM(devoteeCount: number): HTMLElement {
  const container = document.createElement('div');
  container.className = 'ttd-responsive-container';
  container.innerHTML = `
    <div class="header-section">
      <h2>Pilgrim Details</h2>
      <p class="subtitle">Enter details for Special Entry Darshan</p>
    </div>
    <div class="pilgrim-cards-wrapper" style="display: flex; flex-direction: column; width: 360px;">
      ${Array.from({ length: devoteeCount })
        .map(
          (_, i) => `
        <div class="pilgrim-card" data-pilgrim-row="${i}" style="margin-bottom: 16px; padding: 12px; border: 1px solid #ccc;">
          <div class="card-header">
            <h4>Devotee ${i + 1}</h4>
          </div>
          <div class="field-group">
            <label for="name_${i}">Name *</label>
            <input type="text" id="name_${i}" name="pilgrimName_${i}" placeholder="Enter Name" />
          </div>
          <div class="field-group">
            <label for="age_${i}">Age *</label>
            <input type="number" id="age_${i}" name="pilgrimAge_${i}" placeholder="Age" />
          </div>
          <div class="field-group">
            <label id="lbl_gender_${i}">Gender *</label>
            <mat-select role="combobox" aria-labelledby="lbl_gender_${i}" name="pilgrimGender_${i}" class="mat-select-trigger" style="width: 100%; height: 36px;">
              <span class="mat-select-value-text">Select Gender</span>
              <input type="hidden" name="gender_val_${i}" value="" />
            </mat-select>
          </div>
          <div class="field-group">
            <label id="lbl_proof_${i}">Photo ID Proof *</label>
            <mat-select role="combobox" aria-labelledby="lbl_proof_${i}" name="pilgrimProof_${i}" class="mat-select-trigger" style="width: 100%; height: 36px;">
              <span class="mat-select-value-text">Select Photo ID Proof</span>
              <input type="hidden" name="proof_val_${i}" value="" />
            </mat-select>
          </div>
          <div class="field-group id-number-group" id="id_number_group_${i}">
            <label for="id_number_${i}">Photo ID Number *</label>
            <input type="text" id="id_number_${i}" name="pilgrimIdNumber_${i}" placeholder="Enter ID Number" />
          </div>
        </div>
      `
        )
        .join('')}
    </div>
    <div class="footer-actions">
      <button id="btn-continue" type="button">Continue</button>
    </div>
  `;
  return container;
}

describe('TTD Booking Assistant — Responsive & Small Viewport Autofill Test Suite', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('1. scrollElementIntoView centers elements with block: center and inline: nearest without fixed pixel coordinates', () => {
    const input = document.createElement('input');
    const scrollMock = vi.fn();
    input.scrollIntoView = scrollMock;
    document.body.appendChild(input);

    scrollElementIntoView(input);

    expect(scrollMock).toHaveBeenCalledTimes(1);
    expect(scrollMock).toHaveBeenCalledWith(
      expect.objectContaining({
        block: 'center',
        inline: 'nearest',
      })
    );
  });

  it('2. findPilgrimRowContainers correctly isolates compact responsive card containers', () => {
    const fixture = createResponsiveTTDCardDOM(3);
    document.body.appendChild(fixture);

    const containers = findPilgrimRowContainers(fixture);
    expect(containers).toHaveLength(3);
    expect(containers[0].classList.contains('pilgrim-card')).toBe(true);
    expect(containers[0].getAttribute('data-pilgrim-row')).toBe('0');
    expect(containers[1].getAttribute('data-pilgrim-row')).toBe('1');
    expect(containers[2].getAttribute('data-pilgrim-row')).toBe('2');
  });

  it('3. smallestExactText, waitForExactOption, and openTTDDropdown match options inside wide responsive overlay containers', async () => {
    const overlay = document.createElement('div');
    overlay.className = 'cdk-overlay-pane';
    overlay.style.width = '650px';

    const optMale = document.createElement('mat-option');
    optMale.setAttribute('role', 'option');
    optMale.innerHTML = '<span class="mat-option-text">Male</span>';
    optMale.getBoundingClientRect = () => ({
      width: 600,
      height: 40,
      top: 100,
      bottom: 140,
      left: 10,
      right: 610,
      x: 10,
      y: 100,
      toJSON: () => {},
    });

    overlay.appendChild(optMale);
    document.body.appendChild(overlay);

    const hit = smallestExactText('Male', document);
    expect(hit).not.toBeNull();
    expect(hit?.textContent).toContain('Male');

    const polled = await waitForExactOption('Male', 100);
    expect(polled).not.toBeNull();

    const trigger = document.createElement('div');
    trigger.className = 'mat-select-trigger';
    const focusSpy = vi.fn();
    trigger.focus = focusSpy;
    document.body.appendChild(trigger);
    await openTTDDropdown(trigger);
    expect(focusSpy).toHaveBeenCalled();
  });

  it('3b. selectTTDDropdown successfully selects option from wide responsive overlay without pixel bounds', async () => {
    const trigger = document.createElement('div');
    trigger.className = 'mat-select-trigger';
    document.body.appendChild(trigger);

    const overlay = document.createElement('div');
    overlay.className = 'cdk-overlay-pane';
    overlay.style.width = '550px';

    const opt = document.createElement('mat-option');
    opt.setAttribute('role', 'option');
    opt.innerHTML = '<span class="mat-option-text">Aadhaar Card</span>';
    opt.onclick = () => {
      trigger.textContent = 'Aadhaar Card';
    };
    overlay.appendChild(opt);
    document.body.appendChild(overlay);

    const ok = await selectTTDDropdown(trigger, 'Aadhaar Card');
    expect(ok).toBe(true);
    expect(trigger.textContent).toBe('Aadhaar Card');
  });

  it('4. RealTTDDOMAdapter fills responsive vertical card layouts with dynamic re-querying across all 5 fields', async () => {
    const fixture = createResponsiveTTDCardDOM(2);
    document.body.appendChild(fixture);

    const adapter = new RealTTDDOMAdapter();
    const pilgrims: Pilgrim[] = [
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
      {
        id: 'p2',
        fullName: 'Sita Devi',
        age: 22,
        gender: 'female',
        idType: 'passport',
        idNumber: 'Z1234567',
        isActive: true,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const result = await adapter.fillRows(pilgrims);

    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(2);
    expect(result.fieldsFilled).toBe(10);
    expect(result.fieldErrors).toHaveLength(0);

    const name0 = (document.getElementById('name_0') as HTMLInputElement).value;
    const age0 = (document.getElementById('age_0') as HTMLInputElement).value;
    const id0 = (document.getElementById('id_number_0') as HTMLInputElement).value;
    expect(name0).toBe('Lohith Sai');
    expect(age0).toBe('24');
    expect(id0).toBe('123456789012');

    const name1 = (document.getElementById('name_1') as HTMLInputElement).value;
    const age1 = (document.getElementById('age_1') as HTMLInputElement).value;
    const id1 = (document.getElementById('id_number_1') as HTMLInputElement).value;
    expect(name1).toBe('Sita Devi');
    expect(age1).toBe('22');
    expect(id1).toBe('Z1234567');
  });

  it('5. waitForIdFieldForRow polls and finds dynamically rendered Photo ID Number field', async () => {
    const card = document.createElement('div');
    card.className = 'pilgrim-card';
    document.body.appendChild(card);

    const idPromise = waitForIdFieldForRow(0, card, 500);

    setTimeout(() => {
      const dynamicInput = document.createElement('input');
      dynamicInput.name = 'photoIdNumber_0';
      dynamicInput.placeholder = 'Enter Photo ID Number';
      card.appendChild(dynamicInput);
    }, 50);

    const found = await idPromise;
    expect(found).not.toBeNull();
    expect(found?.placeholder).toBe('Enter Photo ID Number');
  });

  it('6. RealTTDDOMAdapter captures field-level errors when a specific control is disabled or missing', async () => {
    const fixture = createResponsiveTTDCardDOM(1);
    document.body.appendChild(fixture);

    const nameInput = document.getElementById('name_0') as HTMLInputElement;
    nameInput.disabled = true;

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([
      {
        id: 'p1',
        fullName: 'Krishna Veni',
        age: 30,
        gender: 'female',
        idType: 'aadhaar',
        idNumber: '9999 8888 7777',
        isActive: true,
        createdAt: '',
        updatedAt: '',
      },
    ]);

    expect(result.success).toBe(false);
    expect(result.filledPilgrims).toBe(0);
    expect(result.fieldErrors.length).toBeGreaterThan(0);
    expect(result.fieldErrors[0].field).toBe('Name');
    expect(result.fieldErrors[0].row).toBe(1);
    expect(result.fieldErrors[0].pilgrimName).toBe('Krishna Veni');
  });

  it('7. guarantees FILL ONLY: never clicks continue button on responsive layout', async () => {
    const fixture = createResponsiveTTDCardDOM(1);
    document.body.appendChild(fixture);

    const continueBtn = document.getElementById('btn-continue') as any;
    let continueClicked = false;
    continueBtn.onclick = () => {
      continueClicked = true;
    };

    const adapter = new RealTTDDOMAdapter();
    await adapter.fillRows([
      {
        id: 'p1',
        fullName: 'Radha Rani',
        age: 26,
        gender: 'female',
        idType: 'aadhaar',
        idNumber: '5555 6666 7777',
        isActive: true,
        createdAt: '',
        updatedAt: '',
      },
    ]);

    expect(continueClicked).toBe(false);
  });
});
