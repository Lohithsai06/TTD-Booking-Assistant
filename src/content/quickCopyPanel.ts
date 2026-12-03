/**
 * TTD Booking Assistant — Floating Quick Copy / Paste Assist Panel
 *
 * Injected natively onto supported TTD booking portals (ttdevasthanams.ap.gov.in / tirupatibalaji.ap.gov.in).
 * Provides a draggable, compact, collapsible overlay on the booking page.
 * Allows devotees to 1-click copy Name, Age, Photo ID Number, or use sequential "Copy Next"
 * and paste directly (Ctrl+V) into active TTD fields.
 *
 * Safety & Privacy:
 * - Pure DOM creation using safe createElement / textContent (zero unescaped innerHTML).
 * - Copies only requested values via Clipboard API.
 * - Zero external communication, telemetry, or silent background clipboard hijacking.
 * - Never clicks submit, pay, or navigation links.
 */

import { Pilgrim, BookingGeneralDetails } from '@/types';
import { formatIdType, maskIdNumber } from '@/utils/validators';

export interface QuickCopyState {
  pilgrims: Pilgrim[];
  activePilgrimIndex: number;
  groupName?: string;
  generalDetails?: BookingGeneralDetails;
  isMinimized: boolean;
  isVisible: boolean;
  sequenceStep: number; // Index in the sequential copy queue
  copiedKey: string | null;
}

function perfLog(operation: string, startMs: number, extraMeta?: string): void {
  if (typeof performance === 'undefined') return;
  const elapsed = Math.round((performance.now() - startMs) * 100) / 100;
  const meta = extraMeta ? ` (${extraMeta})` : '';
  console.log(`[TTD Performance] ${operation}${meta}: ${elapsed}ms`);
}

export class QuickCopyPanel {
  private static instance: QuickCopyPanel | null = null;
  private container: HTMLDivElement | null = null;
  private state: QuickCopyState = {
    pilgrims: [],
    activePilgrimIndex: 0,
    groupName: undefined,
    generalDetails: undefined,
    isMinimized: false,
    isVisible: true,
    sequenceStep: 0,
    copiedKey: null,
  };

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private panelLeft = 16;
  private panelTop = 100;
  private dockPosition: 'left' | 'right' | 'custom' = 'left';
  private copiedTimeout: ReturnType<typeof setTimeout> | null = null;

  public static getInstance(): QuickCopyPanel {
    if (!QuickCopyPanel.instance) {
      QuickCopyPanel.instance = new QuickCopyPanel();
    }
    return QuickCopyPanel.instance;
  }

  private constructor() {
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  public hasPilgrims(): boolean {
    return this.state.pilgrims.length > 0;
  }

  public getDockPosition(): 'left' | 'right' | 'custom' {
    return this.dockPosition;
  }

  /**
   * Instantly docks the overlay near the left edge of the visible page.
   */
  public dockLeft(): void {
    const t0 = performance.now();
    this.panelLeft = 16;
    this.dockPosition = 'left';
    if (this.container) {
      this.container.style.left = `${this.panelLeft}px`;
    }
    try {
      sessionStorage.setItem('ttd_qc_dock', 'left');
      sessionStorage.setItem('ttd_qc_panel_left', String(this.panelLeft));
    } catch (_) {}
    perfLog('Dock Left', t0);
  }

  /**
   * Instantly docks the overlay near the right edge of the visible page.
   */
  public dockRight(): void {
    const t0 = performance.now();
    if (typeof window !== 'undefined') {
      const panelWidth = 320;
      this.panelLeft = Math.max(window.innerWidth - panelWidth - 16, 16);
      this.dockPosition = 'right';
      if (this.container) {
        this.container.style.left = `${this.panelLeft}px`;
      }
      try {
        sessionStorage.setItem('ttd_qc_dock', 'right');
        sessionStorage.setItem('ttd_qc_panel_left', String(this.panelLeft));
      } catch (_) {}
    }
    perfLog('Dock Right', t0);
  }

  private handleResize(): void {
    if (!this.container || typeof window === 'undefined') return;
    const panelWidth = 320;
    if (this.dockPosition === 'right') {
      this.panelLeft = Math.max(window.innerWidth - panelWidth - 16, 16);
      this.container.style.left = `${this.panelLeft}px`;
    } else if (this.dockPosition === 'left') {
      this.panelLeft = 16;
      this.container.style.left = `${this.panelLeft}px`;
    } else {
      const maxX = Math.max(window.innerWidth - panelWidth - 16, 16);
      const maxY = Math.max(window.innerHeight - 120, 16);
      this.panelLeft = Math.min(Math.max(this.panelLeft, 16), maxX);
      this.panelTop = Math.min(Math.max(this.panelTop, 16), maxY);
      this.container.style.left = `${this.panelLeft}px`;
      this.container.style.top = `${this.panelTop}px`;
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.state.isVisible || this.state.isMinimized) return;

    // Alt+C: Copy Next sequential field
    if (e.altKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      this.copyNext();
      return;
    }

    // Alt+[ or Alt+ArrowLeft: Dock Left
    if (e.altKey && (e.key === '[' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      this.dockLeft();
      return;
    }

    // Alt+] or Alt+ArrowRight: Dock Right
    if (e.altKey && (e.key === ']' || e.key === 'ArrowRight')) {
      e.preventDefault();
      this.dockRight();
      return;
    }
  }

  /**
   * Initializes or updates the Quick Copy Panel on the page.
   */
  public mount(
    pilgrims: Pilgrim[],
    groupName?: string,
    generalDetails?: BookingGeneralDetails
  ): void {
    if (typeof document === 'undefined') return;

    if (pilgrims && pilgrims.length > 0) {
      this.state.pilgrims = pilgrims;
    }
    if (groupName !== undefined) {
      this.state.groupName = groupName;
    }
    if (generalDetails !== undefined) {
      this.state.generalDetails = generalDetails;
    }
    this.state.isVisible = true;
    this.state.isMinimized = false;

    if (this.state.activePilgrimIndex >= this.state.pilgrims.length) {
      this.state.activePilgrimIndex = 0;
    }

    // Restore docking preference from session
    try {
      const savedDock = sessionStorage.getItem('ttd_qc_dock');
      if (savedDock === 'right') {
        const panelWidth = 320;
        this.panelLeft = typeof window !== 'undefined' ? Math.max(window.innerWidth - panelWidth - 16, 16) : 20;
        this.dockPosition = 'right';
      } else if (savedDock === 'left') {
        this.panelLeft = 16;
        this.dockPosition = 'left';
      } else if (savedDock === 'custom') {
        const savedLeft = parseInt(sessionStorage.getItem('ttd_qc_panel_left') || '', 10);
        const savedTop = parseInt(sessionStorage.getItem('ttd_qc_panel_top') || '', 10);
        if (!isNaN(savedLeft)) this.panelLeft = savedLeft;
        if (!isNaN(savedTop)) this.panelTop = savedTop;
        this.dockPosition = 'custom';
      }
    } catch (_) {}

    // Ensure root exists in DOM and is attached to document.body
    let existingRoot = document.getElementById('ttd-quick-copy-root') as HTMLDivElement | null;
    if (!existingRoot || !document.body.contains(existingRoot)) {
      if (existingRoot && existingRoot.parentElement) {
        existingRoot.parentElement.removeChild(existingRoot);
      }
      existingRoot = document.createElement('div');
      existingRoot.id = 'ttd-quick-copy-root';
      existingRoot.style.position = 'fixed';
      existingRoot.style.zIndex = '999999';
      existingRoot.style.left = `${this.panelLeft}px`;
      existingRoot.style.top = `${this.panelTop}px`;
      existingRoot.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      existingRoot.style.fontSize = '12px';
      existingRoot.style.color = '#1e293b';
      existingRoot.style.boxSizing = 'border-box';
      document.body.appendChild(existingRoot);
    }

    // Keep within current viewport bounds
    if (typeof window !== 'undefined') {
      const maxX = Math.max(window.innerWidth - 330, 10);
      const maxY = Math.max(window.innerHeight - 150, 10);
      this.panelLeft = Math.min(Math.max(this.panelLeft, 10), maxX);
      this.panelTop = Math.min(Math.max(this.panelTop, 10), maxY);
      existingRoot.style.left = `${this.panelLeft}px`;
      existingRoot.style.top = `${this.panelTop}px`;

      // Attach resize and keyboard listeners safely
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('keydown', this.handleKeyDown);
      window.addEventListener('resize', this.handleResize);
      window.addEventListener('keydown', this.handleKeyDown);
    }

    existingRoot.style.display = 'block';
    this.container = existingRoot;
    this.render();
  }

  public show(): void {
    this.state.isVisible = true;
    this.state.isMinimized = false;
    if (this.container) {
      if (!document.body.contains(this.container)) {
        document.body.appendChild(this.container);
      }
      this.container.style.display = 'block';
    }
    this.render();
  }

  public hide(): void {
    this.state.isVisible = false;
    if (this.container) {
      this.container.style.display = 'none';
    }
  }

  public toggle(): void {
    if (this.state.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  public destroy(): void {
    if (this.container && this.container.parentElement) {
      this.container.parentElement.removeChild(this.container);
    }
    this.container = null;
    this.state.activePilgrimIndex = 0;
    this.state.sequenceStep = 0;
    this.state.copiedKey = null;
    this.state.isMinimized = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('mouseup', this.handleMouseUp);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('keydown', this.handleKeyDown);
    }
  }

  public unmount(): void {
    this.destroy();
  }

  /**
   * Copies text securely to clipboard using Async Clipboard API with resilient textarea fallback.
   * Returns true only when clipboard writing succeeds.
   */
  public async copyToClipboard(
    key: string,
    text: string,
    opts?: { skipRender?: boolean }
  ): Promise<boolean> {
    const t0 = performance.now();
    if (text === undefined || text === null || text === '') {
      return false;
    }
    const cleanText = String(text);
    let copied = false;

    // Strategy 1: Async Clipboard API
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(cleanText);
        copied = true;
      } catch (_) {
        // Fall back to Strategy 2 if Clipboard API throws (e.g. document not focused)
        copied = false;
      }
    }

    // Strategy 2: Offscreen textarea execCommand fallback
    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = cleanText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '0';
        textarea.style.width = '2em';
        textarea.style.height = '2em';
        textarea.style.padding = '0';
        textarea.style.border = 'none';
        textarea.style.outline = 'none';
        textarea.style.boxShadow = 'none';
        textarea.style.background = 'transparent';
        textarea.style.opacity = '0.01';
        textarea.style.zIndex = '-1';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, cleanText.length);
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch (err) {
        console.warn('[TTD Quick Copy] Clipboard fallback error:', err);
      }
    }

    if (copied) {
      this.state.copiedKey = key;
      if (this.copiedTimeout) clearTimeout(this.copiedTimeout);
      this.copiedTimeout = setTimeout(() => {
        this.state.copiedKey = null;
        this.render();
      }, 1200);

      if (!opts?.skipRender) {
        this.render();
      }
      perfLog('Copy to clipboard (success)', t0);
      return true;
    }

    // Both strategies failed (e.g. extreme browser restrictions)
    this.state.copiedKey = `${key}_failed`;
    if (this.copiedTimeout) clearTimeout(this.copiedTimeout);
    this.copiedTimeout = setTimeout(() => {
      this.state.copiedKey = null;
      this.render();
    }, 1500);
    if (!opts?.skipRender) {
      this.render();
    }
    perfLog('Copy to clipboard (failed)', t0);
    return false;
  }

  /**
   * Returns sequential copy list:
   * P1 Name -> P1 Age -> P1 ID Number -> P2 Name -> P2 Age -> P2 ID Number ...
   */
  private getSequenceItems(): Array<{
    pilgrimIndex: number;
    pilgrim: Pilgrim;
    field: 'name' | 'age' | 'idNumber';
    label: string;
    value: string;
    key: string;
  }> {
    const items: Array<{
      pilgrimIndex: number;
      pilgrim: Pilgrim;
      field: 'name' | 'age' | 'idNumber';
      label: string;
      value: string;
      key: string;
    }> = [];

    this.state.pilgrims.forEach((p, pIdx) => {
      // 1. Name
      items.push({
        pilgrimIndex: pIdx,
        pilgrim: p,
        field: 'name',
        label: `Row ${pIdx + 1} — Name`,
        value: (p.fullName || (p as any).name || '').trim(),
        key: `seq_${p.id}_name`,
      });

      // 2. Age (strictly validated numeric string)
      const cleanAge = String(p.age ?? '').trim().replace(/\D/g, '');
      const parsedAge = parseInt(cleanAge, 10);
      const isAgeValid = !isNaN(parsedAge) && parsedAge >= 1 && parsedAge <= 120;
      items.push({
        pilgrimIndex: pIdx,
        pilgrim: p,
        field: 'age',
        label: `Row ${pIdx + 1} — Age`,
        value: isAgeValid ? String(parsedAge) : cleanAge,
        key: `seq_${p.id}_age`,
      });

      // 3. ID Number (normalized pure 12 digits for Aadhaar, no spaces/hyphens)
      const isAadhaar = (p.idType || '').toLowerCase() === 'aadhaar';
      const cleanDigits = (p.idNumber || (p as any).photoIdNumber || '').replace(/\D/g, '');
      const idVal = isAadhaar ? cleanDigits : (p.idNumber || (p as any).photoIdNumber || '').trim();
      items.push({
        pilgrimIndex: pIdx,
        pilgrim: p,
        field: 'idNumber',
        label: `Row ${pIdx + 1} — ${isAadhaar ? '12-digit Aadhaar' : formatIdType(p.idType)}`,
        value: idVal,
        key: `seq_${p.id}_idNumber`,
      });
    });

    return items;
  }

  /**
   * Executes the "Copy Next" action in the deterministic sequence.
   */
  public async copyNext(): Promise<void> {
    const t0 = performance.now();
    const seq = this.getSequenceItems();
    if (seq.length === 0) return;

    if (this.state.sequenceStep >= seq.length) {
      this.state.sequenceStep = 0;
    }

    const currentItem = seq[this.state.sequenceStep];
    // Use skipRender: true so we don't render twice in the same tick
    const success = await this.copyToClipboard(currentItem.key, currentItem.value, { skipRender: true });
    if (success) {
      // Sync active pilgrim tab with current item
      this.state.activePilgrimIndex = currentItem.pilgrimIndex;
      this.state.sequenceStep = (this.state.sequenceStep + 1) % seq.length;
      this.render();
      perfLog('copyNext step completed', t0);
    } else {
      this.render();
      perfLog('copyNext step failed', t0);
    }
  }

  public resetSequence(): void {
    this.state.sequenceStep = 0;
    this.state.copiedKey = null;
    this.render();
  }

  // ==========================================
  // DRAG & DROP IMPLEMENTATION
  // ==========================================

  private handleMouseDown(e: MouseEvent): void {
    // Only drag from header elements, not buttons
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('select') || target.closest('input')) {
      return;
    }

    this.isDragging = true;
    this.dragStartX = e.clientX - this.panelLeft;
    this.dragStartY = e.clientY - this.panelTop;

    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    e.preventDefault();
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isDragging || !this.container) return;
    const maxX = Math.max(window.innerWidth - 300, 10);
    const maxY = Math.max(window.innerHeight - 100, 10);

    this.panelLeft = Math.min(Math.max(e.clientX - this.dragStartX, 10), maxX);
    this.panelTop = Math.min(Math.max(e.clientY - this.dragStartY, 10), maxY);

    this.container.style.left = `${this.panelLeft}px`;
    this.container.style.top = `${this.panelTop}px`;
  }

  private handleMouseUp(): void {
    this.isDragging = false;
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
  }

  // ==========================================
  // SAFE DOM RENDERING
  // ==========================================

  public render(): void {
    if (!this.container) return;
    this.container.innerHTML = '';

    if (!this.state.isVisible) {
      this.container.style.display = 'none';
      return;
    }
    this.container.style.display = 'block';

    // 1. MINIMIZED STATE: Compact floating badge
    if (this.state.isMinimized) {
      const badge = document.createElement('div');
      badge.style.display = 'flex';
      badge.style.alignItems = 'center';
      badge.style.gap = '8px';
      badge.style.padding = '8px 12px';
      badge.style.background = '#d97706';
      badge.style.color = '#ffffff';
      badge.style.borderRadius = '9999px';
      badge.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.2), 0 4px 6px -4px rgba(0,0,0,0.1)';
      badge.style.cursor = 'pointer';
      badge.style.fontWeight = '600';
      badge.style.userSelect = 'none';

      const icon = document.createElement('span');
      icon.textContent = '📋';
      badge.appendChild(icon);

      const title = document.createElement('span');
      title.textContent = `TTD Quick Copy (${this.state.pilgrims.length})`;
      badge.appendChild(title);

      badge.onclick = () => {
        this.state.isMinimized = false;
        this.render();
      };

      this.container.appendChild(badge);
      return;
    }

    // 2. EXPANDED PANEL
    const panel = document.createElement('div');
    panel.style.width = '320px';
    panel.style.background = '#ffffff';
    panel.style.borderRadius = '12px';
    panel.style.border = '1px solid #cbd5e1';
    panel.style.boxShadow = '0 20px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)';
    panel.style.overflow = 'hidden';

    // --- Header ---
    const header = document.createElement('div');
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.justifyContent = 'space-between';
    header.style.padding = '10px 14px';
    header.style.background = 'linear-gradient(135deg, #b45309 0%, #d97706 100%)';
    header.style.color = '#ffffff';
    header.style.cursor = 'move';
    header.style.userSelect = 'none';
    header.onmousedown = (e) => this.handleMouseDown(e);

    const headerLeft = document.createElement('div');
    headerLeft.style.display = 'flex';
    headerLeft.style.alignItems = 'center';
    headerLeft.style.gap = '6px';

    const headerIcon = document.createElement('span');
    headerIcon.textContent = '📋';
    headerLeft.appendChild(headerIcon);

    const headerTitle = document.createElement('span');
    headerTitle.style.fontWeight = '700';
    headerTitle.style.fontSize = '13px';
    headerTitle.textContent = 'TTD Quick Copy';
    headerLeft.appendChild(headerTitle);

    if (this.state.groupName) {
      const groupBadge = document.createElement('span');
      groupBadge.style.fontSize = '10px';
      groupBadge.style.background = 'rgba(255,255,255,0.25)';
      groupBadge.style.padding = '2px 6px';
      groupBadge.style.borderRadius = '4px';
      groupBadge.textContent = `${this.state.groupName} (${this.state.pilgrims.length})`;
      headerLeft.appendChild(groupBadge);
    }
    header.appendChild(headerLeft);

    const headerActions = document.createElement('div');
    headerActions.style.display = 'flex';
    headerActions.style.alignItems = 'center';
    headerActions.style.gap = '3px';

    const dockLeftBtn = document.createElement('button');
    dockLeftBtn.type = 'button';
    dockLeftBtn.id = 'ttd-qc-dock-left-btn';
    dockLeftBtn.textContent = '⇤';
    dockLeftBtn.title = 'Dock Left (Alt+[)';
    dockLeftBtn.style.background = 'rgba(255,255,255,0.2)';
    dockLeftBtn.style.border = '1px solid rgba(255,255,255,0.3)';
    dockLeftBtn.style.color = '#ffffff';
    dockLeftBtn.style.cursor = 'pointer';
    dockLeftBtn.style.fontSize = '12px';
    dockLeftBtn.style.fontWeight = '700';
    dockLeftBtn.style.padding = '2px 6px';
    dockLeftBtn.style.borderRadius = '4px';
    dockLeftBtn.style.lineHeight = '1';
    dockLeftBtn.onclick = (e) => {
      e.stopPropagation();
      this.dockLeft();
    };
    headerActions.appendChild(dockLeftBtn);

    const dockRightBtn = document.createElement('button');
    dockRightBtn.type = 'button';
    dockRightBtn.id = 'ttd-qc-dock-right-btn';
    dockRightBtn.textContent = '⇥';
    dockRightBtn.title = 'Dock Right (Alt+])';
    dockRightBtn.style.background = 'rgba(255,255,255,0.2)';
    dockRightBtn.style.border = '1px solid rgba(255,255,255,0.3)';
    dockRightBtn.style.color = '#ffffff';
    dockRightBtn.style.cursor = 'pointer';
    dockRightBtn.style.fontSize = '12px';
    dockRightBtn.style.fontWeight = '700';
    dockRightBtn.style.padding = '2px 6px';
    dockRightBtn.style.borderRadius = '4px';
    dockRightBtn.style.lineHeight = '1';
    dockRightBtn.onclick = (e) => {
      e.stopPropagation();
      this.dockRight();
    };
    headerActions.appendChild(dockRightBtn);

    const headerDivider = document.createElement('span');
    headerDivider.style.width = '1px';
    headerDivider.style.height = '14px';
    headerDivider.style.background = 'rgba(255,255,255,0.3)';
    headerDivider.style.margin = '0 2px';
    headerActions.appendChild(headerDivider);

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.textContent = '—';
    minBtn.style.background = 'transparent';
    minBtn.style.border = 'none';
    minBtn.style.color = '#ffffff';
    minBtn.style.cursor = 'pointer';
    minBtn.style.fontSize = '12px';
    minBtn.style.padding = '2px 6px';
    minBtn.style.borderRadius = '4px';
    minBtn.title = 'Minimize panel';
    minBtn.onclick = (e) => {
      e.stopPropagation();
      this.state.isMinimized = true;
      this.render();
    };
    headerActions.appendChild(minBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.style.background = 'transparent';
    closeBtn.style.border = 'none';
    closeBtn.style.color = '#ffffff';
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.fontSize = '12px';
    closeBtn.style.padding = '2px 6px';
    closeBtn.style.borderRadius = '4px';
    closeBtn.title = 'Close';
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      this.hide();
    };
    headerActions.appendChild(closeBtn);
    header.appendChild(headerActions);
    panel.appendChild(header);

    // --- Content Body ---
    const body = document.createElement('div');
    body.style.padding = '12px';
    body.style.maxHeight = '450px';
    body.style.overflowY = 'auto';

    if (this.state.pilgrims.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.textAlign = 'center';
      emptyMsg.style.padding = '16px';
      emptyMsg.style.color = '#64748b';
      emptyMsg.textContent = 'No pilgrims selected. Please choose pilgrims or a group in the extension popup.';
      body.appendChild(emptyMsg);
      panel.appendChild(body);
      this.container.appendChild(panel);
      return;
    }

    // --- Sequential "Copy Next" Fast-Path ---
    const seq = this.getSequenceItems();
    if (seq.length > 0) {
      const seqCard = document.createElement('div');
      seqCard.style.padding = '10px';
      seqCard.style.background = '#f8fafc';
      seqCard.style.border = '1px solid #e2e8f0';
      seqCard.style.borderRadius = '8px';
      seqCard.style.marginBottom = '12px';

      const currentItem = seq[this.state.sequenceStep] || seq[0];

      const seqHeader = document.createElement('div');
      seqHeader.style.display = 'flex';
      seqHeader.style.alignItems = 'center';
      seqHeader.style.justifyContent = 'space-between';
      seqHeader.style.marginBottom = '6px';

      const seqTitle = document.createElement('span');
      seqTitle.style.fontWeight = '700';
      seqTitle.style.fontSize = '11px';
      seqTitle.style.color = '#334155';
      const pilgrimNum = currentItem.pilgrimIndex + 1;
      const totalPilgrims = this.state.pilgrims.length;
      seqTitle.textContent = `⚡ FAST ASSIST — Pilgrim ${pilgrimNum} of ${totalPilgrims} (Step ${this.state.sequenceStep + 1}/${seq.length})`;
      seqHeader.appendChild(seqTitle);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.textContent = 'Restart';
      resetBtn.style.fontSize = '10px';
      resetBtn.style.background = 'none';
      resetBtn.style.border = 'none';
      resetBtn.style.color = '#b45309';
      resetBtn.style.cursor = 'pointer';
      resetBtn.style.textDecoration = 'underline';
      resetBtn.onclick = () => this.resetSequence();
      seqHeader.appendChild(resetBtn);
      seqCard.appendChild(seqHeader);

      const nextBtn = document.createElement('button');
      nextBtn.id = 'ttd-qc-copynext-btn';
      nextBtn.type = 'button';
      nextBtn.style.width = '100%';
      nextBtn.style.padding = '8px 12px';
      nextBtn.style.background = '#d97706';
      nextBtn.style.color = '#ffffff';
      nextBtn.style.border = 'none';
      nextBtn.style.borderRadius = '6px';
      nextBtn.style.fontWeight = '700';
      nextBtn.style.fontSize = '12px';
      nextBtn.style.cursor = 'pointer';
      nextBtn.style.display = 'flex';
      nextBtn.style.alignItems = 'center';
      nextBtn.style.justifyContent = 'center';
      nextBtn.style.gap = '6px';
      nextBtn.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';

      const isCurrentCopied = this.state.copiedKey === currentItem.key;
      const isAadhaarField = currentItem.field === 'idNumber' && (currentItem.pilgrim.idType || '').toLowerCase() === 'aadhaar';
      const successFeedback = currentItem.field === 'age'
        ? '✓ Age copied!'
        : isAadhaarField
        ? '✓ 12-digit Aadhaar copied!'
        : `✓ Copied ${currentItem.label}!`;
      nextBtn.textContent = isCurrentCopied
        ? successFeedback
        : `⏩ Copy Next: ${currentItem.label} [Alt+C]`;
      if (isCurrentCopied) {
        nextBtn.style.background = '#059669';
      }

      nextBtn.onclick = () => this.copyNext();
      seqCard.appendChild(nextBtn);

      const seqHint = document.createElement('div');
      seqHint.style.fontSize = '10px';
      seqHint.style.color = '#64748b';
      seqHint.style.marginTop = '4px';
      seqHint.style.textAlign = 'center';
      seqHint.textContent = 'Press Alt+C to copy next • Ctrl+V to paste in field';
      seqCard.appendChild(seqHint);

      body.appendChild(seqCard);
    }

    // --- Pilgrim Tabs Selector (for Multi-Devotee Groups) ---
    if (this.state.pilgrims.length > 1) {
      const tabsWrapper = document.createElement('div');
      tabsWrapper.style.display = 'flex';
      tabsWrapper.style.gap = '4px';
      tabsWrapper.style.marginBottom = '10px';
      tabsWrapper.style.overflowX = 'auto';
      tabsWrapper.style.paddingBottom = '4px';

      this.state.pilgrims.forEach((p, idx) => {
        const tabBtn = document.createElement('button');
        tabBtn.type = 'button';
        tabBtn.style.padding = '4px 8px';
        tabBtn.style.fontSize = '11px';
        tabBtn.style.borderRadius = '6px';
        tabBtn.style.border = '1px solid';
        tabBtn.style.cursor = 'pointer';
        tabBtn.style.whiteSpace = 'nowrap';

        const isActive = this.state.activePilgrimIndex === idx;
        tabBtn.style.background = isActive ? '#fef3c7' : '#f1f5f9';
        tabBtn.style.borderColor = isActive ? '#d97706' : '#cbd5e1';
        tabBtn.style.color = isActive ? '#92400e' : '#475569';
        tabBtn.style.fontWeight = isActive ? '700' : '500';

        tabBtn.textContent = `Row ${idx + 1}: ${p.fullName.split(' ')[0]}`;
        tabBtn.onclick = () => {
          this.state.activePilgrimIndex = idx;
          this.render();
        };
        tabsWrapper.appendChild(tabBtn);
      });

      body.appendChild(tabsWrapper);
    }

    // --- Active Pilgrim Card ---
    const activePilgrim = this.state.pilgrims[this.state.activePilgrimIndex];
    if (activePilgrim) {
      const devoteeCard = document.createElement('div');
      devoteeCard.style.border = '1px solid #e2e8f0';
      devoteeCard.style.borderRadius = '8px';
      devoteeCard.style.padding = '10px';
      devoteeCard.style.background = '#ffffff';

      // Card Header
      const cardHeader = document.createElement('div');
      cardHeader.style.display = 'flex';
      cardHeader.style.alignItems = 'center';
      cardHeader.style.justifyContent = 'space-between';
      cardHeader.style.marginBottom = '8px';

      const rowLabel = document.createElement('span');
      rowLabel.style.fontWeight = '700';
      rowLabel.style.fontSize = '12px';
      rowLabel.style.color = '#0f172a';
      rowLabel.textContent = `Devotee ${this.state.activePilgrimIndex + 1} of ${this.state.pilgrims.length}: ${activePilgrim.fullName}`;
      cardHeader.appendChild(rowLabel);

      if (this.state.pilgrims.length > 1) {
        const navContainer = document.createElement('div');
        navContainer.style.display = 'flex';
        navContainer.style.gap = '4px';

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.id = 'ttd-qc-prev-devotee-btn';
        prevBtn.textContent = '◀ Prev';
        prevBtn.title = 'Previous Devotee';
        prevBtn.style.fontSize = '10px';
        prevBtn.style.fontWeight = '600';
        prevBtn.style.padding = '2px 6px';
        prevBtn.style.background = '#f1f5f9';
        prevBtn.style.border = '1px solid #cbd5e1';
        prevBtn.style.borderRadius = '4px';
        prevBtn.style.cursor = 'pointer';
        prevBtn.style.color = '#334155';
        prevBtn.onclick = (e) => {
          e.stopPropagation();
          const total = this.state.pilgrims.length;
          this.state.activePilgrimIndex = (this.state.activePilgrimIndex - 1 + total) % total;
          this.render();
        };
        navContainer.appendChild(prevBtn);

        const nextDevoteeBtn = document.createElement('button');
        nextDevoteeBtn.type = 'button';
        nextDevoteeBtn.id = 'ttd-qc-next-devotee-btn';
        nextDevoteeBtn.textContent = 'Next ▶';
        nextDevoteeBtn.title = 'Next Devotee';
        nextDevoteeBtn.style.fontSize = '10px';
        nextDevoteeBtn.style.fontWeight = '600';
        nextDevoteeBtn.style.padding = '2px 6px';
        nextDevoteeBtn.style.background = '#f1f5f9';
        nextDevoteeBtn.style.border = '1px solid #cbd5e1';
        nextDevoteeBtn.style.borderRadius = '4px';
        nextDevoteeBtn.style.cursor = 'pointer';
        nextDevoteeBtn.style.color = '#334155';
        nextDevoteeBtn.onclick = (e) => {
          e.stopPropagation();
          const total = this.state.pilgrims.length;
          this.state.activePilgrimIndex = (this.state.activePilgrimIndex + 1) % total;
          this.render();
        };
        navContainer.appendChild(nextDevoteeBtn);

        cardHeader.appendChild(navContainer);
      }

      devoteeCard.appendChild(cardHeader);

      // --- Field: Name ---
      devoteeCard.appendChild(
        this.createFieldRow({
          label: 'Name',
          value: activePilgrim.fullName,
          copyPayload: activePilgrim.fullName,
          key: `name_${activePilgrim.id}`,
          successLabel: '✓ Name copied',
        })
      );

      // --- Field: Age (Validated Integer String) ---
      const rawAge = activePilgrim.age;
      const cleanAge = String(rawAge ?? '').trim().replace(/\D/g, '');
      const parsedAge = parseInt(cleanAge, 10);
      const isAgeValid = !isNaN(parsedAge) && parsedAge >= 1 && parsedAge <= 120;
      const agePayload = isAgeValid ? String(parsedAge) : '';

      devoteeCard.appendChild(
        this.createFieldRow({
          label: 'Age',
          value: isAgeValid ? `${parsedAge} yrs` : (cleanAge || 'Missing'),
          copyPayload: agePayload,
          key: `age_${activePilgrim.id}`,
          successLabel: '✓ Age copied',
          errorMessage: !isAgeValid ? 'Invalid age' : undefined,
        })
      );

      // --- Field: Gender (Dropdown guidance) ---
      const genderRow = document.createElement('div');
      genderRow.style.display = 'flex';
      genderRow.style.alignItems = 'center';
      genderRow.style.justifyContent = 'space-between';
      genderRow.style.padding = '6px 8px';
      genderRow.style.background = '#f8fafc';
      genderRow.style.borderRadius = '6px';
      genderRow.style.marginBottom = '6px';

      const genderLabel = document.createElement('span');
      genderLabel.style.color = '#64748b';
      genderLabel.textContent = 'Gender:';
      genderRow.appendChild(genderLabel);

      const genderBadge = document.createElement('span');
      genderBadge.style.fontWeight = '700';
      genderBadge.style.fontSize = '11px';
      genderBadge.style.padding = '2px 8px';
      genderBadge.style.borderRadius = '4px';
      genderBadge.style.background = '#e2e8f0';
      genderBadge.style.color = '#334155';
      genderBadge.textContent = `${activePilgrim.gender.toUpperCase()} (Select manually)`;
      genderRow.appendChild(genderBadge);
      devoteeCard.appendChild(genderRow);

      // --- Field: Photo ID Proof (Dropdown guidance) ---
      const proofRow = document.createElement('div');
      proofRow.style.display = 'flex';
      proofRow.style.alignItems = 'center';
      proofRow.style.justifyContent = 'space-between';
      proofRow.style.padding = '6px 8px';
      proofRow.style.background = '#f8fafc';
      proofRow.style.borderRadius = '6px';
      proofRow.style.marginBottom = '6px';

      const proofLabel = document.createElement('span');
      proofLabel.style.color = '#64748b';
      proofLabel.textContent = 'Photo ID Proof:';
      proofRow.appendChild(proofLabel);

      const proofBadge = document.createElement('span');
      proofBadge.style.fontWeight = '700';
      proofBadge.style.fontSize = '11px';
      proofBadge.style.padding = '2px 8px';
      proofBadge.style.borderRadius = '4px';
      proofBadge.style.background = '#e2e8f0';
      proofBadge.style.color = '#334155';
      proofBadge.textContent = `${formatIdType(activePilgrim.idType)} (Select manually)`;
      proofRow.appendChild(proofBadge);
      devoteeCard.appendChild(proofRow);

      // --- Field: Photo ID Number (Normalized 12 digits for Aadhaar, zero spaces/hyphens) ---
      const isAadhaar = (activePilgrim.idType || '').toLowerCase() === 'aadhaar';
      const cleanAadhaar = (activePilgrim.idNumber || '').replace(/\D/g, '');
      const isAadhaarValid = cleanAadhaar.length === 12;
      const copyIdPayload = isAadhaar ? cleanAadhaar : (activePilgrim.idNumber || '').trim();
      const hasIdError = isAadhaar && !isAadhaarValid;

      devoteeCard.appendChild(
        this.createFieldRow({
          label: isAadhaar ? 'Aadhaar (12-Digit)' : formatIdType(activePilgrim.idType),
          value: maskIdNumber(activePilgrim.idType, activePilgrim.idNumber),
          copyPayload: hasIdError ? '' : copyIdPayload,
          key: `idNum_${activePilgrim.id}`,
          buttonLabel: isAadhaar ? 'Copy 12 Digits' : 'Copy',
          successLabel: isAadhaar ? '✓ 12-digit Aadhaar copied' : '✓ ID Number copied',
          errorMessage: hasIdError ? 'Incomplete Aadhaar' : undefined,
        })
      );

      body.appendChild(devoteeCard);
    }

    // --- Optional General Details Section ---
    const gd = this.state.generalDetails;
    if (gd && (gd.email || gd.city || gd.state || gd.pincode)) {
      const gdSection = document.createElement('details');
      gdSection.style.marginTop = '10px';
      gdSection.style.padding = '8px';
      gdSection.style.background = '#f8fafc';
      gdSection.style.border = '1px solid #e2e8f0';
      gdSection.style.borderRadius = '8px';

      const gdSummary = document.createElement('summary');
      gdSummary.style.fontWeight = '600';
      gdSummary.style.fontSize = '11px';
      gdSummary.style.color = '#475569';
      gdSummary.style.cursor = 'pointer';
      gdSummary.textContent = 'General Details (Email, Address, Pin)';
      gdSection.appendChild(gdSummary);

      const gdContent = document.createElement('div');
      gdContent.style.marginTop = '6px';
      gdContent.style.display = 'flex';
      gdContent.style.flexDirection = 'column';
      gdContent.style.gap = '4px';

      if (gd.email) {
        gdContent.appendChild(
          this.createFieldRow({ label: 'Email', value: gd.email, copyPayload: gd.email, key: 'gd_email', successLabel: '✓ Email copied' })
        );
      }
      if (gd.city) {
        gdContent.appendChild(
          this.createFieldRow({ label: 'City', value: gd.city, copyPayload: gd.city, key: 'gd_city', successLabel: '✓ City copied' })
        );
      }
      if (gd.state) {
        gdContent.appendChild(
          this.createFieldRow({ label: 'State', value: gd.state, copyPayload: gd.state, key: 'gd_state', successLabel: '✓ State copied' })
        );
      }
      if (gd.pincode) {
        gdContent.appendChild(
          this.createFieldRow({ label: 'Pincode', value: gd.pincode, copyPayload: gd.pincode, key: 'gd_pin', successLabel: '✓ Pincode copied' })
        );
      }

      gdSection.appendChild(gdContent);
      body.appendChild(gdSection);
    }

    panel.appendChild(body);

    // --- Footer Shortcut Bar ---
    const footer = document.createElement('div');
    footer.style.padding = '6px 12px';
    footer.style.background = '#f8fafc';
    footer.style.borderTop = '1px solid #e2e8f0';
    footer.style.fontSize = '10px';
    footer.style.color = '#64748b';
    footer.style.display = 'flex';
    footer.style.justifyContent = 'space-between';
    footer.style.alignItems = 'center';

    const shortcutText = document.createElement('span');
    shortcutText.innerHTML = '<kbd style="background:#e2e8f0;padding:1px 4px;border-radius:3px;font-family:monospace">Alt+C</kbd> Copy Next • <kbd style="background:#e2e8f0;padding:1px 4px;border-radius:3px;font-family:monospace">Ctrl+V</kbd> Paste';
    footer.appendChild(shortcutText);

    const dockHint = document.createElement('span');
    dockHint.innerHTML = '<kbd style="background:#e2e8f0;padding:1px 4px;border-radius:3px;font-family:monospace">Alt+[</kbd>/<kbd style="background:#e2e8f0;padding:1px 4px;border-radius:3px;font-family:monospace">]</kbd> Dock';
    footer.appendChild(dockHint);

    panel.appendChild(footer);
    this.container.appendChild(panel);
  }

  /**
   * Helper to construct a standard copy field row.
   */
  private createFieldRow(opts: {
    label: string;
    value: string;
    copyPayload: string;
    key: string;
    buttonLabel?: string;
    successLabel?: string;
    errorMessage?: string;
  }): HTMLElement {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.padding = '5px 8px';
    row.style.background = '#f8fafc';
    row.style.borderRadius = '6px';
    row.style.marginBottom = '6px';

    const info = document.createElement('div');
    info.style.overflow = 'hidden';
    info.style.paddingRight = '6px';

    const label = document.createElement('div');
    label.style.fontSize = '10px';
    label.style.color = '#64748b';
    label.textContent = opts.label;
    info.appendChild(label);

    const val = document.createElement('div');
    val.style.fontWeight = '600';
    val.style.fontSize = '11px';
    val.style.color = '#0f172a';
    val.style.textOverflow = 'ellipsis';
    val.style.overflow = 'hidden';
    val.style.whiteSpace = 'nowrap';
    val.textContent = opts.value;
    info.appendChild(val);

    row.appendChild(info);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.style.padding = '4px 8px';
    copyBtn.style.fontSize = '10px';
    copyBtn.style.fontWeight = '700';
    copyBtn.style.borderRadius = '4px';
    copyBtn.style.border = '1px solid #cbd5e1';
    copyBtn.style.cursor = opts.errorMessage ? 'not-allowed' : 'pointer';
    copyBtn.style.whiteSpace = 'nowrap';

    const isCopied = this.state.copiedKey === opts.key;
    const isFailed = this.state.copiedKey === `${opts.key}_failed`;

    if (opts.errorMessage) {
      copyBtn.style.background = '#fef2f2';
      copyBtn.style.color = '#b91c1c';
      copyBtn.style.borderColor = '#fca5a5';
      copyBtn.textContent = opts.errorMessage;
      copyBtn.disabled = true;
    } else if (isCopied) {
      copyBtn.style.background = '#dcfce7';
      copyBtn.style.color = '#15803d';
      copyBtn.style.borderColor = '#86efac';
      copyBtn.textContent = opts.successLabel || '✓ Copied';
    } else if (isFailed) {
      copyBtn.style.background = '#fff7ed';
      copyBtn.style.color = '#c2410c';
      copyBtn.style.borderColor = '#fdba74';
      copyBtn.textContent = 'Copy failed';
    } else {
      copyBtn.style.background = '#ffffff';
      copyBtn.style.color = '#334155';
      copyBtn.style.borderColor = '#cbd5e1';
      copyBtn.textContent = opts.buttonLabel || 'Copy';
    }

    if (!opts.errorMessage) {
      copyBtn.onclick = (e) => {
        e.stopPropagation();
        this.copyToClipboard(opts.key, opts.copyPayload);
      };
    }

    row.appendChild(copyBtn);
    return row;
  }
}

export const quickCopyPanel = QuickCopyPanel.getInstance();
