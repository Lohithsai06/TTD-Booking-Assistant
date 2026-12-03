// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  executeAutofillWithRetry,
  fillTextBatch,
  stopDependentFieldRecovery,
  sleep,
} from '@/services/autofillEngine';
import {
  detectTTDFlow,
  buildHybridFillPlan,
  formatPilgrimIdForFill,
  formatPilgrimAgeForFill,
} from '@/services/ttdFlowMappings';
import { pickDropdownInMainWorld } from '@/services/mainWorldDropdown';
import { quickCopyPanel } from '@/content/quickCopyPanel';
import { Pilgrim, BookingGeneralDetails } from '@/types';

function createSedDom(rows: number, withGeneral = true): void {
  const rowHtml = Array.from({ length: rows })
    .map(
      (_, i) => `
      <tr class="pilgrim-row" data-row="${i}">
        <td><input type="text" name="fname" id="fname_${i}" /></td>
        <td><input type="text" name="age" id="age_${i}" /></td>
        <td>
          <select name="gender" id="gender_${i}">
            <option value="">Select</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </td>
        <td>
          <select name="photoIdType" id="proof_${i}">
            <option value="">Select</option>
            <option value="Aadhaar Card">Aadhaar Card</option>
            <option value="Passport">Passport</option>
          </select>
        </td>
        <td><input type="text" name="idProofNumber" id="idnum_${i}" /></td>
      </tr>
    `
    )
    .join('');

  const generalHtml = withGeneral
    ? `
      <div class="general-details">
        <h3>General Details</h3>
        <input type="email" name="emailId" id="emailId" />
        <input type="text" name="city" id="city" />
        <input type="text" name="state" id="state" />
        <input type="text" name="country" id="country" />
        <input type="text" name="pincode" id="pincode" />
      </div>
    `
    : '';

  document.body.innerHTML = `
    <h2>Pilgrim Details</h2>
    <table><tbody>${rowHtml}</tbody></table>
    ${generalHtml}
  `;
}

const dummyPilgrims: Pilgrim[] = [
  {
    id: 'p1',
    fullName: 'Arjun Sharma',
    age: 34,
    gender: 'male',
    idType: 'aadhaar',
    idNumber: '9876 5432 1098',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'p2',
    fullName: 'Meera Nair',
    age: 31,
    gender: 'female',
    idType: 'passport',
    idNumber: 'P9876543',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'p3',
    fullName: 'Raghav Rao',
    age: 62,
    gender: 'male',
    idType: 'aadhaar',
    idNumber: '1122-3344-5566',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

const dummyGeneral: BookingGeneralDetails = {
  email: 'devotee.test@example.com',
  city: 'Tirupati',
  state: 'Andhra Pradesh',
  country: 'India',
  pincode: '517501',
};

describe('Hybrid Autofill Engine Upgrade Suite (Tests A-I)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    stopDependentFieldRecovery();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn(async () => {}),
      },
    });
  });

  afterEach(() => {
    stopDependentFieldRecovery();
    quickCopyPanel.unmount();
    vi.restoreAllMocks();
  });

  it('Test A: Single pilgrim — fills all 5 fields and reports structured sessionReport', async () => {
    createSedDom(1, false);
    const result = await executeAutofillWithRetry([dummyPilgrims[0]], 1);

    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(1);
    expect(result.fieldsFilled).toBe(5);
    expect(result.sessionReport?.successfullyFilled).toBe(5);
    expect(result.sessionReport?.failedFields).toBe(0);
    expect((document.getElementById('fname_0') as HTMLInputElement).value).toBe('Arjun Sharma');
    expect((document.getElementById('age_0') as HTMLInputElement).value).toBe('34');
    expect((document.getElementById('gender_0') as HTMLSelectElement).value).toBe('Male');
    expect((document.getElementById('proof_0') as HTMLSelectElement).value).toBe('Aadhaar Card');
    expect((document.getElementById('idnum_0') as HTMLInputElement).value).toBe('987654321098');
  });

  it('Test B: Multiple pilgrims — 3 pilgrims map to exact 3 rows in deterministic order', async () => {
    createSedDom(3, false);
    const result = await executeAutofillWithRetry(dummyPilgrims, 1);

    expect(result.success).toBe(true);
    expect(result.filledPilgrims).toBe(3);
    expect(result.fieldsFilled).toBe(15);

    expect((document.getElementById('fname_0') as HTMLInputElement).value).toBe('Arjun Sharma');
    expect((document.getElementById('fname_1') as HTMLInputElement).value).toBe('Meera Nair');
    expect((document.getElementById('fname_2') as HTMLInputElement).value).toBe('Raghav Rao');
    expect((document.getElementById('age_1') as HTMLInputElement).value).toBe('31');
    expect((document.getElementById('idnum_2') as HTMLInputElement).value).toBe('112233445566');
  });

  it('Test C: General Details — Email, City, State, Country, Pincode filled once', async () => {
    createSedDom(2, true);
    const result = await executeAutofillWithRetry(dummyPilgrims.slice(0, 2), 1, dummyGeneral);

    expect(result.success).toBe(true);
    expect(result.generalFieldsFilled).toBe(5);
    expect(result.generalDetailsResult).toEqual({
      email: 'filled',
      city: 'filled',
      state: 'filled',
      country: 'filled',
      pincode: 'filled',
    });
    expect((document.getElementById('emailId') as HTMLInputElement).value).toBe('devotee.test@example.com');
    expect((document.getElementById('city') as HTMLInputElement).value).toBe('Tirupati');
    expect((document.getElementById('state') as HTMLInputElement).value).toBe('Andhra Pradesh');
    expect((document.getElementById('country') as HTMLInputElement).value).toBe('India');
    expect((document.getElementById('pincode') as HTMLInputElement).value).toBe('517501');
  });

  it('Test D: Aadhaar & Age integrity — preserves all 12 digits as string and clean age string', () => {
    expect(formatPilgrimIdForFill(dummyPilgrims[0])).toBe('987654321098');
    expect(formatPilgrimIdForFill(dummyPilgrims[0]).length).toBe(12);
    expect(formatPilgrimIdForFill(dummyPilgrims[2])).toBe('112233445566');
    expect(formatPilgrimAgeForFill(dummyPilgrims[0])).toBe('34');
    expect(detectTTDFlow('https://ttdevasthanams.ap.gov.in/sed/pilgrim-details?flow=sed')).toBe('sed');
    expect(detectTTDFlow('https://ttdevasthanams.ap.gov.in/spat/pilgrim-details?flow=spat')).toBe('spat');
  });

  it('Test E: Dependent-field recovery — refills only cleared field after select change', async () => {
    createSedDom(1, false);
    const result = await executeAutofillWithRetry([dummyPilgrims[0]], 1);
    expect(result.success).toBe(true);

    const ageEl = document.getElementById('age_0') as HTMLInputElement;
    const genderEl = document.getElementById('gender_0') as HTMLSelectElement;

    // Simulate TTD wiping Age when Gender changes
    ageEl.value = '';
    genderEl.dispatchEvent(new Event('change', { bubbles: true }));

    await sleep(40);
    expect(ageEl.value).toBe('34');
  });

  it('Test F: Early verification aborts on INPUT_REJECTED and dropdown failures are reported', async () => {
    createSedDom(1, false);
    const fname0 = document.getElementById('fname_0') as HTMLInputElement;
    // Simulate framework/isTrusted guard rejecting programmatic writes by resetting value
    Object.defineProperty(fname0, 'value', {
      get: () => '',
      set: () => {},
      configurable: true,
    });

    const plan = buildHybridFillPlan('sed', [dummyPilgrims[0]], undefined, document);
    const batch = await fillTextBatch(plan.filter((p) => p.kind === 'text'), { probeMs: 5 });

    expect(batch.earlyAborted).toBe(true);
    expect(batch.results[0].errorCode).toBe('INPUT_REJECTED');

    // Also test unsupported dropdown option
    document.body.innerHTML = `
      <h2>Pilgrim Details</h2>
      <table><tbody><tr class="pilgrim-row">
        <td><input type="text" name="fname" /></td>
        <td><input type="text" name="age" /></td>
        <td><select name="gender"><option value="">Select</option></select></td>
        <td><select name="photoIdType"><option value="">Select</option></select></td>
        <td><input type="text" name="idProofNumber" /></td>
      </tr></tbody></table>
    `;
    const dropRes = await executeAutofillWithRetry([dummyPilgrims[0]], 1);
    expect(dropRes.success).toBe(false);
    expect(dropRes.fieldErrors.some((e) => e.errorCode === 'DROPDOWN_OPTION_NOT_FOUND')).toBe(true);
  });

  it('Test G: Overlay lifecycle — open, close, reopen, dock left/right, repeat without duplicates', () => {
    for (let i = 0; i < 3; i++) {
      quickCopyPanel.mount(dummyPilgrims, 'Test Group', dummyGeneral);
      expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);
      quickCopyPanel.dockLeft();
      expect(document.getElementById('ttd-quick-copy-root')?.style.left).toBe('16px');
      quickCopyPanel.dockRight();
      quickCopyPanel.hide();
      expect(document.getElementById('ttd-quick-copy-root')?.style.display).toBe('none');
    }
    quickCopyPanel.show();
    expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);
  });

  it('Test H: Performance — measures actual batch execution duration for 3 pilgrims', async () => {
    createSedDom(3, true);
    const result = await executeAutofillWithRetry(dummyPilgrims, 1, dummyGeneral);
    expect(result.success).toBe(true);
    expect(typeof result.ms).toBe('number');
    expect(result.sessionReport?.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('Test I: Privacy — no Aadhaar, ID numbers, names, or emails appear in console.warn or diagnostics', async () => {
    document.body.innerHTML = `
      <h2>Pilgrim Details</h2>
      <table><tbody><tr class="pilgrim-row">
        <td><input type="text" name="fname" disabled /></td>
        <td><input type="text" name="age" /></td>
        <td><select name="gender"><option value="Male">Male</option></select></td>
        <td><select name="photoIdType"><option value="Aadhaar Card">Aadhaar Card</option></select></td>
        <td><input type="text" name="idProofNumber" disabled /></td>
      </tr></tbody></table>
    `;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await executeAutofillWithRetry([dummyPilgrims[0]], 1);

    expect(res.fieldErrors.length).toBeGreaterThan(0);
    const allLogged = JSON.stringify(warnSpy.mock.calls);
    const allDiag = JSON.stringify(res.fieldErrors.map((e) => e.diagnostics));

    expect(allLogged).not.toContain('Arjun Sharma');
    expect(allLogged).not.toContain('987654321098');
    expect(allDiag).not.toContain('Arjun Sharma');
    expect(allDiag).not.toContain('987654321098');
  });

  it('Test J: 3-pilgrim custom readonly dropdowns + portal options + sibling-label Photo Id Number *', async () => {
    // Simulate TTD SPAT-like React custom dropdowns (<input readonly> opening portal <ul><li>)
    // and sibling-label "Photo Id Number *" without name="idProofNumber"
    document.body.innerHTML = `
      <h2>Pilgrim Details</h2>
      <div class="pilgrim-cards">
        ${[0, 1, 2]
          .map(
            (i) => `
          <div class="pilgrim-row" data-row="${i}">
            <div><label>Name *</label><div><input type="text" id="c_name_${i}" /></div></div>
            <div><label>Age *</label><div><input type="text" id="c_age_${i}" /></div></div>
            <div><label>Gender *</label><div><input type="text" readonly id="c_gender_${i}" placeholder="Select Gender" /></div></div>
            <div><label>Photo ID Proof *</label><div><input type="text" readonly id="c_proof_${i}" placeholder="Select Proof" /></div></div>
            <div><label>Photo Id Number *</label><div><input type="text" id="c_idnum_${i}" placeholder="Enter Number" /></div></div>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    // Wire single-click portal dropdown behavior (no double-toggle!)
    const portal = document.createElement('div');
    portal.id = 'dropdown-portal';
    document.body.appendChild(portal);

    const wireDropdown = (inputId: string, options: string[]) => {
      const inp = document.getElementById(inputId) as HTMLInputElement;
      inp.addEventListener('click', () => {
        if (portal.dataset.openFor === inputId) {
          portal.innerHTML = '';
          delete portal.dataset.openFor;
          return;
        }
        portal.dataset.openFor = inputId;
        portal.innerHTML = `<ul>${options.map((o) => `<li role="option">${o}</li>`).join('')}</ul>`;
        portal.querySelectorAll('li').forEach((li) => {
          li.addEventListener('click', () => {
            inp.value = li.textContent || '';
            portal.innerHTML = '';
            delete portal.dataset.openFor;
          });
        });
      });
    };

    for (let i = 0; i < 3; i++) {
      wireDropdown(`c_gender_${i}`, ['Male', 'Female', 'Transgender']);
      wireDropdown(`c_proof_${i}`, ['Aadhaar Card', 'Passport', 'PAN Card']);
    }

    const mixedPilgrims: Pilgrim[] = [
      { ...dummyPilgrims[0], gender: 'male', idType: 'aadhaar', idNumber: '9876 5432 1098' },
      { ...dummyPilgrims[1], gender: 'female', idType: 'passport', idNumber: '00123456' }, // leading zeros
      { ...dummyPilgrims[2], gender: 'transgender', idType: 'pan', idNumber: 'ABCDE1234F' },
    ];

    const res = await executeAutofillWithRetry(mixedPilgrims, 1);

    expect(res.success).toBe(true);
    expect(res.filledPilgrims).toBe(3);
    expect(res.fieldsFilled).toBe(15);

    expect((document.getElementById('c_gender_0') as HTMLInputElement).value).toBe('Male');
    expect((document.getElementById('c_gender_1') as HTMLInputElement).value).toBe('Female');
    expect((document.getElementById('c_gender_2') as HTMLInputElement).value).toBe('Transgender');

    expect((document.getElementById('c_proof_0') as HTMLInputElement).value).toBe('Aadhaar Card');
    expect((document.getElementById('c_proof_1') as HTMLInputElement).value).toBe('Passport');
    expect((document.getElementById('c_proof_2') as HTMLInputElement).value).toBe('PAN Card');

    expect((document.getElementById('c_idnum_0') as HTMLInputElement).value).toBe('987654321098');
    expect((document.getElementById('c_idnum_1') as HTMLInputElement).value).toBe('00123456');
    expect((document.getElementById('c_idnum_2') as HTMLInputElement).value).toBe('ABCDE1234F');
  });

  it('Test K: Diagnostics format cleanly as readable strings without [object Object] and Paste Assistant stays closed on failure', async () => {
    document.body.innerHTML = `
      <h2>Pilgrim Details</h2>
      <table><tbody><tr class="pilgrim-row">
        <td><input type="text" name="fname" /></td>
        <td><input type="text" name="age" /></td>
        <td><select name="gender"><option value="">Select</option><option value="Female">Female</option></select></td>
        <td><select name="photoIdType"><option value="">Select</option></select></td>
        <td><input type="text" name="idProofNumber" /></td>
      </tr></tbody></table>
    `;

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await executeAutofillWithRetry([dummyPilgrims[0]], 1);

    expect(res.success).toBe(false);
    // Paste Assistant must NOT open automatically
    expect(document.getElementById('ttd-quick-copy-root')).toBeNull();

    const logOutput = warnSpy.mock.calls.map((args) => args.join(' ')).join('\n');
    expect(logOutput).not.toContain('[object Object]');
    expect(logOutput).toContain('[TTD AUTOFILL DIAGNOSTIC]');
    expect(logOutput).toContain('Code: DROPDOWN_OPTION_NOT_FOUND');
    expect(logOutput).toContain('Available options: Female');
  });

  it('Test L: MAIN-world React Fiber picker selects Gender & Photo ID Proof and unlocks delayed idProofNumber', async () => {
    document.body.innerHTML = `
      <h2>Pilgrim Details</h2>
      <table><tbody>
        ${[0, 1, 2]
          .map(
            (i) => `
          <tr class="pilgrim-row">
            <td><input type="text" name="fname" id="mw_name_${i}" /></td>
            <td><input type="text" name="age" id="mw_age_${i}" /></td>
            <td><input type="text" readonly name="gender" id="mw_gender_${i}" /></td>
            <td><input type="text" readonly name="photoIdType" id="mw_proof_${i}" /></td>
            <td><input type="text" name="idProofNumber" id="mw_idnum_${i}" disabled /></td>
          </tr>
        `
          )
          .join('')}
      </tbody></table>
    `;

    // Attach __reactFiber$ props on each readonly dropdown and unlock idProofNumber on proof selection
    for (let i = 0; i < 3; i++) {
      const genderEl = document.getElementById(`mw_gender_${i}`) as HTMLInputElement;
      const proofEl = document.getElementById(`mw_proof_${i}`) as HTMLInputElement;
      const idNumEl = document.getElementById(`mw_idnum_${i}`) as HTMLInputElement;

      (genderEl as any).__reactFiber$test = {
        memoizedProps: {
          list: [
            { id: 'M', title: 'Male' },
            { id: 'F', title: 'Female' },
            { id: 'T', title: 'Transgender' },
          ],
          selectedItem: (opt: { title: string }) => {
            genderEl.value = opt.title;
          },
        },
      };

      (proofEl as any).__reactFiber$test = {
        memoizedProps: {
          list: [
            { id: 'AADHAAR', title: 'Aadhaar Card' },
            { id: 'PASSPORT', title: 'Passport' },
          ],
          selectedItem: (opt: { title: string }) => {
            proofEl.value = opt.title;
            idNumEl.disabled = false;
          },
        },
      };
    }

    // Mock chrome.runtime.sendMessage to route TTD_PICK_DROPDOWN directly to pickDropdownInMainWorld
    (globalThis as any).chrome = {
      runtime: {
        lastError: undefined,
        sendMessage: (msg: any, cb: (res: any) => void) => {
          if (msg?.action === 'TTD_PICK_DROPDOWN') {
            pickDropdownInMainWorld(msg.picks).then((results) => cb({ results }));
          }
        },
      },
    };

    try {
      const threePilgrims: Pilgrim[] = [
        { ...dummyPilgrims[0], gender: 'male', idType: 'aadhaar', idNumber: '987654321098' },
        { ...dummyPilgrims[1], gender: 'female', idType: 'passport', idNumber: 'P9876543' },
        { ...dummyPilgrims[2], gender: 'transgender', idType: 'aadhaar', idNumber: '112233445566' },
      ];

      const res = await executeAutofillWithRetry(threePilgrims, 1);

      expect(res.success).toBe(true);
      expect(res.filledPilgrims).toBe(3);
      expect(res.fieldsFilled).toBe(15);

      for (let i = 0; i < 3; i++) {
        expect((document.getElementById(`mw_name_${i}`) as HTMLInputElement).value).toBe(threePilgrims[i].fullName);
        expect((document.getElementById(`mw_age_${i}`) as HTMLInputElement).value).toBe(String(threePilgrims[i].age));
      }
      expect((document.getElementById('mw_gender_0') as HTMLInputElement).value).toBe('Male');
      expect((document.getElementById('mw_gender_1') as HTMLInputElement).value).toBe('Female');
      expect((document.getElementById('mw_gender_2') as HTMLInputElement).value).toBe('Transgender');
      expect((document.getElementById('mw_proof_0') as HTMLInputElement).value).toBe('Aadhaar Card');
      expect((document.getElementById('mw_proof_1') as HTMLInputElement).value).toBe('Passport');
      expect((document.getElementById('mw_proof_2') as HTMLInputElement).value).toBe('Aadhaar Card');
      expect((document.getElementById('mw_idnum_0') as HTMLInputElement).value).toBe('987654321098');
      expect((document.getElementById('mw_idnum_1') as HTMLInputElement).value).toBe('P9876543');
      expect((document.getElementById('mw_idnum_2') as HTMLInputElement).value).toBe('112233445566');
    } finally {
      delete (globalThis as any).chrome;
    }
  });

  it('Test M: 5-run 3-pilgrim performance benchmark with stage timing breakdown', async () => {
    const durations: number[] = [];
    const stageSamples: Array<NonNullable<NonNullable<Awaited<ReturnType<typeof executeAutofillWithRetry>>['sessionReport']>['timings']>> = [];

    (globalThis as any).chrome = {
      runtime: {
        lastError: undefined,
        sendMessage: (msg: any, cb: (res: any) => void) => {
          if (msg?.action === 'TTD_PICK_DROPDOWN') {
            pickDropdownInMainWorld(msg.picks).then((results) => cb({ results }));
          }
        },
      },
    };

    try {
      for (let run = 0; run < 5; run++) {
        document.body.innerHTML = `
          <h2>Pilgrim Details</h2>
          <table><tbody>
            ${[0, 1, 2]
              .map(
                (i) => `
              <tr class="pilgrim-row">
                <td><input type="text" name="fname" id="bench_name_${i}" /></td>
                <td><input type="text" name="age" id="bench_age_${i}" /></td>
                <td><input type="text" readonly name="gender" id="bench_gender_${i}" /></td>
                <td><input type="text" readonly name="photoIdType" id="bench_proof_${i}" /></td>
                <td><input type="text" name="idProofNumber" id="bench_idnum_${i}" disabled /></td>
              </tr>
            `
              )
              .join('')}
          </tbody></table>
        `;

        for (let i = 0; i < 3; i++) {
          const genderEl = document.getElementById(`bench_gender_${i}`) as HTMLInputElement;
          const proofEl = document.getElementById(`bench_proof_${i}`) as HTMLInputElement;
          const idNumEl = document.getElementById(`bench_idnum_${i}`) as HTMLInputElement;
          (genderEl as any).__reactFiber$bench = {
            memoizedProps: {
              list: [
                { id: 'M', title: 'Male' },
                { id: 'F', title: 'Female' },
                { id: 'T', title: 'Transgender' },
              ],
              selectedItem: (opt: { title: string }) => {
                genderEl.value = opt.title;
              },
            },
          };
          (proofEl as any).__reactFiber$bench = {
            memoizedProps: {
              list: [
                { id: 'AADHAAR', title: 'Aadhaar Card' },
                { id: 'PASSPORT', title: 'Passport' },
              ],
              selectedItem: (opt: { title: string }) => {
                proofEl.value = opt.title;
                idNumEl.disabled = false;
              },
            },
          };
        }

        const t0 = performance.now();
        const res = await executeAutofillWithRetry(dummyPilgrims, 1);
        const elapsed = Math.round((performance.now() - t0) * 100) / 100;

        expect(res.success).toBe(true);
        expect(res.filledPilgrims).toBe(3);
        expect(res.fieldsFilled).toBe(15);
        expect(res.fieldErrors).toHaveLength(0);
        expect(res.sessionReport?.timings).toBeDefined();

        durations.push(elapsed);
        stageSamples.push(res.sessionReport!.timings!);
      }

      const minMs = Math.min(...durations);
      const maxMs = Math.max(...durations);
      const avgMs = Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 100) / 100;

      console.log(
        `[TTD Benchmark 5-Run Summary] min=${minMs}ms, avg=${avgMs}ms, max=${maxMs}ms, runs=[${durations.join(', ')}]`,
        stageSamples[0]
      );

      expect(avgMs).toBeLessThan(1000);
    } finally {
      delete (globalThis as any).chrome;
    }
  });
});
