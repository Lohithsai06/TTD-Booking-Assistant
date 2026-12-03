/**
 * TTD Booking Assistant — Content Script Engine
 *
 * Runs strictly on supported TTD portals (*.tirupatibalaji.ap.gov.in, *.ttdevasthanams.ap.gov.in).
 * Provides messaging bridge between popup UI and TTD web page.
 *
 * Adheres to:
 * - Dynamic rendering support via MutationObserver.
 * - Standard typed messaging protocol: TTD_HELPER_PING, GET_TTD_FORM_STATUS, FILL_PILGRIMS.
 * - Guardrail: Ported from proven legacy reference implementation.
 */

import {
  autofillEngine,
  executeAutofillWithRetry,
  injectFrameworkValue,
  injectDropdownValue,
} from '@/services/autofillEngine';
import { TTD_ACTIONS, TTDFormStatusResponse, FillPilgrimsResponse } from '@/types';
import { quickCopyPanel } from './quickCopyPanel';

(() => {
  // Prevent duplicate listener registration if re-injected
  const w = window as unknown as {
    __TTD_BOOKING_ASSISTANT_ACTIVE__?: boolean;
    executeAutofillWithRetry?: typeof executeAutofillWithRetry;
    injectFrameworkValue?: typeof injectFrameworkValue;
    injectDropdownValue?: typeof injectDropdownValue;
  };
  if (w.__TTD_BOOKING_ASSISTANT_ACTIVE__) {
    console.log('[TTD Assistant] Content script already active on this tab.');
    return;
  }
  w.__TTD_BOOKING_ASSISTANT_ACTIVE__ = true;
  w.executeAutofillWithRetry = executeAutofillWithRetry;
  w.injectFrameworkValue = injectFrameworkValue;
  w.injectDropdownValue = injectDropdownValue;

  console.log('[TTD Assistant] Content script active on:', window.location.href);

  // Dynamic MutationObserver to monitor Angular / SPA state updates (debounced)
  let lastDetectedRows = 0;
  let mutationDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  if (typeof MutationObserver !== 'undefined' && document.body) {
    const observer = new MutationObserver(() => {
      if (mutationDebounceTimer) clearTimeout(mutationDebounceTimer);
      mutationDebounceTimer = setTimeout(() => {
        const status = autofillEngine.getPageStatus(window.location.href);
        if (status.availableRows !== lastDetectedRows) {
          lastDetectedRows = status.availableRows;
          console.log('[TTD Assistant] Detected form update, available slots:', lastDetectedRows);
        }
      }, 300);
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Runtime Message Listener
  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (!request) return false;

    // 1. TTD_HELPER_PING
    if (
      request.type === 'TTD_HELPER_PING' ||
      request.action === 'TTD_HELPER_PING' ||
      request.action === TTD_ACTIONS.TTD_HELPER_PING
    ) {
      sendResponse({ ok: true, version: '1.0.0' });
      return true;
    }

    // 2. GET_TTD_FORM_STATUS (or legacy GET_PAGE_STATUS / PING)
    if (
      request.action === TTD_ACTIONS.GET_TTD_FORM_STATUS ||
      request.action === 'GET_TTD_FORM_STATUS' ||
      request.action === 'GET_PAGE_STATUS' ||
      request.type === 'GET_PAGE_STATUS'
    ) {
      const status = autofillEngine.getPageStatus(window.location.href);
      const response: TTDFormStatusResponse = {
        detected: status.formDetected,
        formDetected: status.formDetected,
        pilgrimRows: status.availableRows,
        availableRows: status.availableRows,
        pageTitle: typeof document !== 'undefined' ? document.title : '',
        url: window.location.href,
        isTTDDomain: status.isTTDDomain,
        isPilgrimDetailsPage: status.isPilgrimDetailsPage,
        isContentScriptAvailable: true,
        isTTDPilgrimFormDetected: status.formDetected,
        fields: status.fields,
        hasGeneralDetails: status.hasGeneralDetails,
        generalFields: status.generalFields,
        pageType: status.pageType,
        domVerified: status.domVerified,
        missingFields: status.missingFields,
        details: status.details,
        message: status.message,
      };

      sendResponse(response);
      return true;
    }

    // 3. FILL_PILGRIMS (or legacy TTD_FILL_PROFILE)
    if (
      request.action === TTD_ACTIONS.FILL_PILGRIMS ||
      request.action === 'FILL_PILGRIMS' ||
      request.type === 'TTD_FILL_PROFILE'
    ) {
      // Handle both standard pilgrims array and legacy profile.pilgrims format
      const pilgrims = request.pilgrims || request.profile?.pilgrims || [];
      const generalDetails = request.generalDetails || request.profile?.generalDetails;

      Promise.resolve(autofillEngine.executeAutofill(pilgrims, generalDetails))
        .then((result) => {
          const response: FillPilgrimsResponse & {
            filledCount: number;
            totalRequested: number;
            availableRows: number;
            statusMessage: string;
            errors: any[];
            ok: boolean;
            filled: number;
            filledRows?: number;
            totalRows?: number;
          } = {
            ok: result.success,
            success: result.success,
            filled: result.filledCount,
            filledRows: result.filledCount,
            filledCount: result.filledCount,
            totalRows: result.totalRequested,
            totalRequested: result.totalRequested,
            availableRows: result.availableRows,
            requestedPilgrims: result.requestedPilgrims,
            detectedRows: result.detectedRows,
            filledPilgrims: result.filledPilgrims,
            fieldsFilled: result.fieldsFilled,
            generalFieldsFilled: result.generalFieldsFilled,
            generalDetailsResult: result.generalDetailsResult,
            totalFieldsExpected: result.totalFieldsExpected,
            statusMessage: result.statusMessage,
            message: result.statusMessage,
            fieldErrors: result.fieldErrors,
            errors: result.errors,
            mode: result.mode,
            ms: result.ms,
          };
          sendResponse(response);
        })
        .catch((error) => {
          sendResponse({
            ok: false,
            success: false,
            filled: 0,
            filledRows: 0,
            filledCount: 0,
            totalRows: pilgrims.length,
            totalRequested: pilgrims.length,
            availableRows: 0,
            requestedPilgrims: pilgrims.length,
            detectedRows: 0,
            filledPilgrims: 0,
            fieldsFilled: 0,
            totalFieldsExpected: pilgrims.length * 5,
            statusMessage: `Autofill execution error: ${error instanceof Error ? error.message : 'Unknown error'}`,
            message: `Autofill execution error: ${error instanceof Error ? error.message : 'Unknown error'}`,
            fieldErrors: [],
            errors: [],
          });
        });
      return true; // Keep message channel open for async response
    }

    // 4. FOCUS_TTD_FIELD (User-Assisted Fill focus support)
    if (
      request.action === TTD_ACTIONS.FOCUS_TTD_FIELD ||
      request.action === 'FOCUS_TTD_FIELD'
    ) {
      const rowIndex = typeof request.rowIndex === 'number' ? request.rowIndex : 0;
      const fieldName = String(request.fieldName || '');
      const focusResult = autofillEngine.focusField(rowIndex, fieldName);
      sendResponse(typeof focusResult === 'boolean' ? { success: focusResult, field: fieldName, rowIndex } : focusResult);
      return true;
    }

    // 5. OPEN_QUICK_COPY / SYNC_QUICK_COPY
    if (
      request.action === TTD_ACTIONS.OPEN_QUICK_COPY ||
      request.action === 'OPEN_QUICK_COPY' ||
      request.action === TTD_ACTIONS.SYNC_QUICK_COPY ||
      request.action === 'SYNC_QUICK_COPY'
    ) {
      const pilgrims = request.pilgrims || request.profile?.pilgrims || [];
      const groupName = request.groupName || request.group?.name;
      const generalDetails = request.generalDetails || request.profile?.generalDetails;
      quickCopyPanel.mount(pilgrims, groupName, generalDetails);
      sendResponse({ ok: true, mounted: true, count: pilgrims.length });
      return true;
    }

    // 6. TOGGLE_QUICK_COPY
    if (
      request.action === TTD_ACTIONS.TOGGLE_QUICK_COPY ||
      request.action === 'TOGGLE_QUICK_COPY'
    ) {
      if (!quickCopyPanel.hasPilgrims() && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['ttd_booking_assistant_data'], (res) => {
          try {
            const stored = res?.ttd_booking_assistant_data;
            if (stored && Array.isArray(stored.pilgrims)) {
              let selected: any[] = [];
              if (Array.isArray(stored.selectedPilgrimIds) && stored.selectedPilgrimIds.length > 0) {
                selected = stored.selectedPilgrimIds
                  .map((id: string) => stored.pilgrims.find((p: any) => p.id === id))
                  .filter(Boolean);
              }
              if (selected.length === 0) {
                selected = stored.pilgrims;
              }
              if (selected.length > 0) {
                quickCopyPanel.mount(selected, undefined, stored.generalDetails);
              } else {
                quickCopyPanel.toggle();
              }
            } else {
              quickCopyPanel.toggle();
            }
          } catch {
            quickCopyPanel.toggle();
          }
          sendResponse({ ok: true });
        });
        return true;
      }

      quickCopyPanel.toggle();
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });

  // Manual Paste Assistant must NOT open automatically on page load.
  // It opens only when the user explicitly clicks "OPEN PASTE ASSISTANT" or uses the toggle shortcut.
})();
