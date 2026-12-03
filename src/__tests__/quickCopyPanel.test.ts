// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { quickCopyPanel } from '../content/quickCopyPanel';
import { Pilgrim, BookingGeneralDetails } from '../types';

describe('Floating Quick Copy / Paste Assist Panel Suite', () => {
  let clipboardText = '';

  beforeEach(() => {
    document.body.innerHTML = '';
    clipboardText = '';

    // Mock navigator.clipboard
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn(async (text: string) => {
          clipboardText = text;
        }),
      },
    });
  });

  afterEach(() => {
    quickCopyPanel.unmount();
    vi.restoreAllMocks();
  });

  const samplePilgrims: Pilgrim[] = [
    {
      id: 'p1',
      fullName: 'Venkatesh Rao',
      age: 45,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '123456789012',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'p2',
      fullName: 'Lakshmi Devi',
      age: 42,
      gender: 'female',
      idType: 'passport',
      idNumber: 'Z1234567',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const sampleGeneralDetails: BookingGeneralDetails = {
    email: 'devotee@example.com',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    pincode: '500001',
  };

  it('1. mounts floating panel into DOM with unique root ID #ttd-quick-copy-root', () => {
    quickCopyPanel.mount(samplePilgrims, 'Tirumala Family', sampleGeneralDetails);

    const root = document.getElementById('ttd-quick-copy-root');
    expect(root).not.toBeNull();
    expect(document.body.contains(root)).toBe(true);

    // Title includes group name and count
    expect(root?.textContent).toContain('Tirumala Family (2)');
  });

  it('2. re-mounting with updated data updates existing root without creating duplicates', () => {
    quickCopyPanel.mount([samplePilgrims[0]], 'Single Group');
    expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);

    quickCopyPanel.mount(samplePilgrims, 'Updated Group');
    expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);
    expect(document.getElementById('ttd-quick-copy-root')?.textContent).toContain('Updated Group (2)');
  });

  it('3. renders devotee tab selectors for multi-pilgrim groups and switches active devotee', () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Initial devotee is P1
    expect(root.textContent).toContain('Venkatesh Rao');
    expect(root.textContent).toContain('Row 1: Venkatesh');

    // Find tab for Devotee 2
    const tabs = root.querySelectorAll('button');
    const p2Tab = Array.from(tabs).find((b) => b.textContent?.includes('Row 2: Lakshmi'));
    expect(p2Tab).toBeDefined();

    p2Tab?.click();

    // Now Lakshmi Devi's details should be prominently displayed in the active devotee card
    expect(root.textContent).toContain('Lakshmi Devi');
    expect(root.textContent).toContain('•••• 4567');
  });

  it('4. individual field copy buttons write exact data to clipboard', async () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Find individual copy buttons for Name, Age, ID Number
    const copyButtons = Array.from(root.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Copy') && !b.textContent?.includes('Copy Next')
    );

    expect(copyButtons.length).toBeGreaterThan(0);

    // Click first copy button (Name)
    copyButtons[0].click();
    await new Promise((r) => setTimeout(r, 10));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Venkatesh Rao');
    expect(clipboardText).toBe('Venkatesh Rao');
  });

  it('5. deterministic "Copy Next" engine advances sequentially across devotees and fields', async () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Step 0: Row 1 — Name
    const getCopyNextBtn = () => root.querySelector('#ttd-qc-copynext-btn') as HTMLButtonElement;
    expect(getCopyNextBtn()).not.toBeNull();
    expect(getCopyNextBtn().textContent).toContain('Row 1 — Name');

    // 1st click -> Copies Row 1 Name ('Venkatesh Rao'), advances to Row 1 Age
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('Venkatesh Rao');
    expect(getCopyNextBtn().textContent).toContain('Row 1 — Age');

    // 2nd click -> Copies Row 1 Age ('45'), advances to Row 1 ID
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('45');
    expect(getCopyNextBtn().textContent).toContain('Row 1 — 12-digit Aadhaar');

    // 3rd click -> Copies Row 1 ID ('123456789012'), advances to Row 2 Name
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('123456789012');
    expect(getCopyNextBtn().textContent).toContain('Row 2 — Name');

    // 4th click -> Copies Row 2 Name ('Lakshmi Devi'), advances to Row 2 Age
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('Lakshmi Devi');
    expect(getCopyNextBtn().textContent).toContain('Row 2 — Age');

    // 5th click -> Copies Row 2 Age ('42'), advances to Row 2 ID
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('42');
    expect(getCopyNextBtn().textContent).toContain('Row 2 — Passport');

    // 6th click -> Copies Row 2 ID ('Z1234567'), wraps back to Step 1
    getCopyNextBtn().click();
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('Z1234567');
    expect(getCopyNextBtn().textContent).toContain('Row 1 — Name');

    // Test Reset Button
    const resetBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Restart')
    );
    expect(resetBtn).toBeDefined();
    resetBtn?.click();

    // After reset, sequence returns to Step 1
    expect(getCopyNextBtn().textContent).toContain('Row 1 — Name');
  });

  it('6. provides prominent manual dropdown selection guidance for Gender and Photo ID Proof', () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Must show guidance for MALE and Aadhaar Card
    expect(root.textContent).toContain('MALE (Select manually)');
    expect(root.textContent).toContain('Aadhaar Card (Select manually)');
  });

  it('7. renders collapsible General Details section with copyable fields', async () => {
    quickCopyPanel.mount(samplePilgrims, undefined, sampleGeneralDetails);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Find General Details summary element
    const gdSummary = root.querySelector('summary');
    expect(gdSummary).not.toBeNull();
    expect(gdSummary?.textContent).toContain('General Details');

    expect(root.textContent).toContain('devotee@example.com');
    expect(root.textContent).toContain('Hyderabad');
    expect(root.textContent).toContain('Telangana');
    expect(root.textContent).toContain('500001');

    // Find copy buttons inside the general details section
    const gdDetails = root.querySelector('details')!;
    const gdCopyButtons = Array.from(gdDetails.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Copy')
    );
    expect(gdCopyButtons.length).toBeGreaterThan(0);

    gdCopyButtons[0].click(); // Email copy
    await new Promise((r) => setTimeout(r, 10));
    expect(clipboardText).toBe('devotee@example.com');
  });

  it('8. minimizes into compact floating badge and expands back on click', () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Click minimize button (−)
    const minBtn = root.querySelector('button[title="Minimize panel"]') as HTMLButtonElement;
    expect(minBtn).not.toBeNull();
    minBtn.click();

    // Root should now show minimized badge
    expect(root.textContent).toContain('TTD Quick Copy (2)');

    // Click minimized badge to restore
    const badge = root.firstElementChild as HTMLDivElement;
    badge.click();

    // Should be restored with full controls
    expect(root.querySelector('#ttd-qc-copynext-btn')).not.toBeNull();
  });

  it('9. unmount removes panel completely from DOM', () => {
    quickCopyPanel.mount(samplePilgrims);
    expect(document.getElementById('ttd-quick-copy-root')).not.toBeNull();

    quickCopyPanel.unmount();
    expect(document.getElementById('ttd-quick-copy-root')).toBeNull();
  });

  it('10. repeatedly handles open -> close -> open lifecycle without duplicates or broken state', () => {
    // 1st Mount
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;
    expect(root).not.toBeNull();
    expect(root.style.display).toBe('block');

    // Close panel using close button
    const closeBtn = root.querySelector('button[title="Close"]') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    closeBtn.click();
    expect(root.style.display).toBe('none');

    // 2nd Open / Re-mount
    quickCopyPanel.mount(samplePilgrims);
    expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);
    expect(root.style.display).toBe('block');

    // Close again
    quickCopyPanel.hide();
    expect(root.style.display).toBe('none');

    // 3rd Open via show()
    quickCopyPanel.show();
    expect(root.style.display).toBe('block');
    expect(document.querySelectorAll('#ttd-quick-copy-root').length).toBe(1);
  });

  it('11. normalizes formatted Aadhaar with spaces/dashes to pure 12 digits on copy', async () => {
    const formattedPilgrim: Pilgrim = {
      id: 'p_aadhaar_formatted',
      fullName: 'Srinivasan Raman',
      age: 38,
      gender: 'male',
      idType: 'aadhaar',
      idNumber: '9876 5432 1098', // contains spaces
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    quickCopyPanel.mount([formattedPilgrim]);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Find copy button for ID Number
    const idCopyBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Copy 12 Digits')
    );
    expect(idCopyBtn).toBeDefined();

    idCopyBtn?.click();
    await new Promise((r) => setTimeout(r, 10));

    // Must be exactly 12 continuous digits with no spaces
    expect(clipboardText).toBe('987654321098');
    expect(clipboardText.length).toBe(12);
    expect(/\D/.test(clipboardText)).toBe(false);
  });

  it('12. copies age strictly as clean integer string', async () => {
    const agePilgrim: Pilgrim = {
      id: 'p_age_test',
      fullName: 'Kavitha Devi',
      age: 29,
      gender: 'female',
      idType: 'voter_id',
      idNumber: 'VOT9876543',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    quickCopyPanel.mount([agePilgrim]);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Find age row copy button
    const copyButtons = Array.from(root.querySelectorAll('button')).filter((b) =>
      b.textContent === 'Copy'
    );
    // 2nd copy button corresponds to Age (1st is Name)
    expect(copyButtons.length).toBeGreaterThanOrEqual(2);
    copyButtons[1].click();
    await new Promise((r) => setTimeout(r, 10));

    expect(clipboardText).toBe('29');
    expect(Number.isInteger(Number(clipboardText))).toBe(true);
  });

  it('13. instant Dock Left and Dock Right controls reposition panel without full DOM reload', () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    const dockLeftBtn = root.querySelector('#ttd-qc-dock-left-btn') as HTMLButtonElement;
    const dockRightBtn = root.querySelector('#ttd-qc-dock-right-btn') as HTMLButtonElement;

    expect(dockLeftBtn).not.toBeNull();
    expect(dockRightBtn).not.toBeNull();

    // Click Dock Left
    dockLeftBtn.click();
    expect(root.style.left).toBe('16px');
    expect(quickCopyPanel.getDockPosition()).toBe('left');
    expect(sessionStorage.getItem('ttd_qc_dock')).toBe('left');

    // Click Dock Right
    dockRightBtn.click();
    const expectedRightX = Math.max(window.innerWidth - 320 - 16, 16);
    expect(root.style.left).toBe(`${expectedRightX}px`);
    expect(quickCopyPanel.getDockPosition()).toBe('right');
    expect(sessionStorage.getItem('ttd_qc_dock')).toBe('right');
  });

  it('14. session storage restores docked position on reopen', () => {
    sessionStorage.setItem('ttd_qc_dock', 'left');
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    expect(root.style.left).toBe('16px');
    expect(quickCopyPanel.getDockPosition()).toBe('left');

    // Clean up
    sessionStorage.clear();
  });

  it('15. devotee card Prev and Next buttons switch active devotee', () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    const prevBtn = root.querySelector('#ttd-qc-prev-devotee-btn') as HTMLButtonElement;
    const nextBtn = root.querySelector('#ttd-qc-next-devotee-btn') as HTMLButtonElement;

    expect(prevBtn).not.toBeNull();
    expect(nextBtn).not.toBeNull();

    // Initial devotee is P1 (Venkatesh Rao)
    expect(root.textContent).toContain('Devotee 1 of 2: Venkatesh Rao');

    // Click Next
    nextBtn.click();
    expect(root.textContent).toContain('Devotee 2 of 2: Lakshmi Devi');

    // Click Next again -> wraps around to Devotee 1
    nextBtn.click();
    expect(root.textContent).toContain('Devotee 1 of 2: Venkatesh Rao');

    // Click Prev -> wraps around to Devotee 2
    prevBtn.click();
    expect(root.textContent).toContain('Devotee 2 of 2: Lakshmi Devi');
  });

  it('16. on-page keyboard shortcuts trigger Copy Next (Alt+C) and Docking (Alt+[, Alt+])', async () => {
    quickCopyPanel.mount(samplePilgrims);
    const root = document.getElementById('ttd-quick-copy-root')!;

    // Test Alt+C shortcut to copy next item
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', altKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 10));

    expect(clipboardText).toBe('Venkatesh Rao');

    // Test Alt+[ to dock left
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[', altKey: true, bubbles: true }));
    expect(root.style.left).toBe('16px');
    expect(quickCopyPanel.getDockPosition()).toBe('left');

    // Test Alt+] to dock right
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ']', altKey: true, bubbles: true }));
    const expectedRightX = Math.max(window.innerWidth - 320 - 16, 16);
    expect(root.style.left).toBe(`${expectedRightX}px`);
    expect(quickCopyPanel.getDockPosition()).toBe('right');
  });
});
