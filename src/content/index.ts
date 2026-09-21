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

import { autofillEngine } from '@/services/autofillEngine';
import { TTD_ACTIONS, TTDFormStatusResponse, FillPilgrimsResponse } from '@/types';

(() => {
  // Prevent duplicate listener registration if re-injected
  const w = window as unknown as { __TTD_BOOKING_ASSISTANT_ACTIVE__?: boolean };
  if (w.__TTD_BOOKING_ASSISTANT_ACTIVE__) {
    console.log('[TTD Assistant] Content script already active on this tab.');
    return;
  }
  w.__TTD_BOOKING_ASSISTANT_ACTIVE__ = true;

  console.log('[TTD Assistant] Content script active on:', window.location.href);

  // Dynamic MutationObserver to monitor Angular / SPA state updates
  let lastDetectedRows = 0;
  if (typeof MutationObserver !== 'undefined' && document.body) {
    const observer = new MutationObserver(() => {
      const status = autofillEngine.getPageStatus(window.location.href);
      if (status.availableRows !== lastDetectedRows) {
        lastDetectedRows = status.availableRows;
        console.log('[TTD Assistant] Detected form update, available slots:', lastDetectedRows);
      }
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

    return false;
  });
})();
