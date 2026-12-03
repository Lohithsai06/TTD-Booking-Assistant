import { Pilgrim, TTDPageStatus, AutofillResult, TTD_ACTIONS, BookingGeneralDetails } from '@/types';
import { ensureContentScript } from './ensureContentScript';
import { storageService } from '@/storage/storageService';

/**
 * Communicates with the active browser tab to determine if it is an official
 * TTD booking portal and queries the live Pilgrim Details form detection status.
 */
export async function getTTDActivePageStatus(): Promise<TTDPageStatus> {
  // If running outside Chrome extension environment (e.g., local dev / unit tests)
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return {
      isTTDDomain: false,
      url: 'http://localhost:5173',
      formDetected: false,
      detected: false,
      pilgrimRows: 0,
      availableRows: 0,
      isPilgrimDetailsPage: false,
      isContentScriptAvailable: false,
      isTTDPilgrimFormDetected: false,
      fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
      domVerified: false,
      message: 'Dev mode: Extension not running in Chrome browser context.',
    };
  }

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!activeTab || !activeTab.id || !activeTab.url) {
      return {
        isTTDDomain: false,
        url: 'Unknown',
        formDetected: false,
        detected: false,
        pilgrimRows: 0,
        availableRows: 0,
        isPilgrimDetailsPage: false,
        isContentScriptAvailable: false,
        isTTDPilgrimFormDetected: false,
        fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
        domVerified: false,
        message: 'Unable to detect active browser tab.',
      };
    }

    const isTTD =
      activeTab.url.includes('tirupatibalaji.ap.gov.in') ||
      activeTab.url.includes('ttdevasthanams.ap.gov.in');

    if (!isTTD) {
      return {
        isTTDDomain: false,
        url: activeTab.url,
        formDetected: false,
        detected: false,
        pilgrimRows: 0,
        availableRows: 0,
        isPilgrimDetailsPage: false,
        isContentScriptAvailable: false,
        isTTDPilgrimFormDetected: false,
        fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
        domVerified: false,
        message: 'Active tab is not a supported TTD booking portal.',
      };
    }

    // Ensure content script is running or injected dynamically
    const scriptReady = await ensureContentScript(activeTab.id);
    if (!scriptReady) {
      return {
        isTTDDomain: true,
        url: activeTab.url || '',
        formDetected: false,
        detected: false,
        pilgrimRows: 0,
        availableRows: 0,
        isPilgrimDetailsPage: false,
        isContentScriptAvailable: false,
        isTTDPilgrimFormDetected: false,
        fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
        domVerified: false,
        message: 'TTD tab active, but content script could not be initialized. Please refresh the page.',
      };
    }

    // Request live form status from content script
    return new Promise<TTDPageStatus>((resolve) => {
      chrome.tabs.sendMessage(
        activeTab.id!,
        { action: TTD_ACTIONS.GET_TTD_FORM_STATUS },
        (response: TTDPageStatus | undefined) => {
          if (chrome.runtime.lastError || !response) {
            resolve({
              isTTDDomain: true,
              url: activeTab.url || '',
              formDetected: false,
              detected: false,
              pilgrimRows: 0,
              availableRows: 0,
              isPilgrimDetailsPage: false,
              isContentScriptAvailable: false,
              isTTDPilgrimFormDetected: false,
              fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
              domVerified: false,
              message: 'TTD page active, but form response timed out.',
            });
          } else {
            resolve(response);
          }
        }
      );
    });
  } catch (err) {
    console.error('[ttdClient] Error checking active tab:', err);
    return {
      isTTDDomain: false,
      url: 'Error',
      formDetected: false,
      detected: false,
      pilgrimRows: 0,
      availableRows: 0,
      isPilgrimDetailsPage: false,
      isContentScriptAvailable: false,
      isTTDPilgrimFormDetected: false,
      fields: { name: 0, age: 0, gender: 0, photoIdProof: 0, photoIdNumber: 0 },
      domVerified: false,
      message: 'Failed to communicate with active browser tab.',
    };
  }
}

/**
 * Dispatches ordered pilgrim profiles to the active tab's content script
 * using the existing Chapter 3 TTD_ACTIONS.FILL_PILGRIMS pipeline.
 */
export async function executeTTDAutofill(
  pilgrims: Pilgrim[],
  generalDetails?: BookingGeneralDetails
): Promise<AutofillResult> {
  if (pilgrims.length === 0) {
    return {
      success: false,
      filledCount: 0,
      totalRequested: 0,
      availableRows: 0,
      requestedPilgrims: 0,
      detectedRows: 0,
      filledPilgrims: 0,
      fieldsFilled: 0,
      totalFieldsExpected: 0,
      statusMessage: 'No pilgrims provided for autofill.',
      message: 'No pilgrims provided for autofill.',
      errors: ['No pilgrims provided for autofill.'],
      fieldErrors: [],
    };
  }

  // If generalDetails is not passed explicitly, load latest from persistent storage
  let resolvedGeneralDetails = generalDetails;
  if (!resolvedGeneralDetails) {
    try {
      resolvedGeneralDetails = await storageService.getGeneralDetails();
    } catch (err) {
      console.warn('[ttdClient] Non-fatal: could not load stored general details:', err);
    }
  }

  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return {
      success: false,
      filledCount: 0,
      totalRequested: pilgrims.length,
      availableRows: 0,
      requestedPilgrims: pilgrims.length,
      detectedRows: 0,
      filledPilgrims: 0,
      fieldsFilled: 0,
      totalFieldsExpected: pilgrims.length * 5,
      statusMessage: 'Dev mode: Real DOM injection requires active Chrome tab with TTD portal open.',
      message: 'Dev mode: Real DOM injection requires active Chrome tab with TTD portal open.',
      errors: [],
      fieldErrors: [],
    };
  }

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!activeTab || !activeTab.id) {
      return {
        success: false,
        filledCount: 0,
        totalRequested: pilgrims.length,
        availableRows: 0,
        requestedPilgrims: pilgrims.length,
        detectedRows: 0,
        filledPilgrims: 0,
        fieldsFilled: 0,
        totalFieldsExpected: pilgrims.length * 5,
        statusMessage: 'No active tab found.',
        message: 'No active tab found.',
        errors: ['No active tab found.'],
        fieldErrors: [],
      };
    }

    const scriptReady = await ensureContentScript(activeTab.id);
    if (!scriptReady) {
      return {
        success: false,
        filledCount: 0,
        totalRequested: pilgrims.length,
        availableRows: 0,
        requestedPilgrims: pilgrims.length,
        detectedRows: 0,
        filledPilgrims: 0,
        fieldsFilled: 0,
        totalFieldsExpected: pilgrims.length * 5,
        statusMessage: 'Cannot communicate with TTD page. Please refresh the TTD tab.',
        message: 'Cannot communicate with TTD page. Please refresh the TTD tab.',
        errors: ['Content script not ready'],
        fieldErrors: [],
      };
    }

    return new Promise<AutofillResult>((resolve) => {
      chrome.tabs.sendMessage(
        activeTab.id!,
        {
          action: TTD_ACTIONS.FILL_PILGRIMS,
          pilgrims,
          generalDetails: resolvedGeneralDetails,
        },
        (response: AutofillResult | undefined) => {
          if (chrome.runtime.lastError || !response) {
            resolve({
              success: false,
              filledCount: 0,
              totalRequested: pilgrims.length,
              availableRows: 0,
              requestedPilgrims: pilgrims.length,
              detectedRows: 0,
              filledPilgrims: 0,
              fieldsFilled: 0,
              totalFieldsExpected: pilgrims.length * 5,
              statusMessage: 'Failed to receive autofill confirmation from content script.',
              message: 'Failed to receive autofill confirmation from content script.',
              errors: [chrome.runtime.lastError?.message || 'Timeout'],
              fieldErrors: [],
            });
          } else {
            resolve(response);
          }
        }
      );
    });
  } catch (err) {
    console.error('[ttdClient] Error executing autofill:', err);
    return {
      success: false,
      filledCount: 0,
      totalRequested: pilgrims.length,
      availableRows: 0,
      requestedPilgrims: pilgrims.length,
      detectedRows: 0,
      filledPilgrims: 0,
      fieldsFilled: 0,
      totalFieldsExpected: pilgrims.length * 5,
      statusMessage: 'Error communicating with TTD page content script.',
      message: 'Error communicating with TTD page content script.',
      errors: [String(err)],
      fieldErrors: [],
    };
  }
}

/**
 * Safely focuses a specific field on the active TTD tab.
 * Does not enter synthetic text or modify values.
 */
export async function focusTTDField(
  rowIndex: number,
  fieldName: string
): Promise<{ success: boolean; field: string; rowIndex: number; error?: string }> {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return { success: false, field: fieldName, rowIndex, error: 'Dev mode: Chrome tabs unavailable' };
  }

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab || !activeTab.id) {
      return { success: false, field: fieldName, rowIndex, error: 'No active tab found' };
    }

    const scriptReady = await ensureContentScript(activeTab.id);
    if (!scriptReady) {
      return { success: false, field: fieldName, rowIndex, error: 'Content script not initialized' };
    }

    return new Promise((resolve) => {
      chrome.tabs.sendMessage(
        activeTab.id!,
        {
          action: TTD_ACTIONS.FOCUS_TTD_FIELD,
          rowIndex,
          fieldName,
        },
        (response) => {
          if (chrome.runtime.lastError || !response) {
            resolve({ success: false, field: fieldName, rowIndex, error: chrome.runtime.lastError?.message || 'Timeout' });
          } else {
            resolve(response);
          }
        }
      );
    });
  } catch (err) {
    return { success: false, field: fieldName, rowIndex, error: String(err) };
  }
}

/**
 * Injects or updates the floating Quick Copy / Paste Assist panel directly on the active TTD tab.
 */
export async function openQuickCopyOnTTD(
  pilgrims: Pilgrim[],
  groupName?: string,
  generalDetails?: BookingGeneralDetails
): Promise<{ success: boolean; mounted?: boolean; count?: number; error?: string }> {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return { success: false, error: 'Dev mode: Chrome tabs unavailable' };
  }

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab || !activeTab.id) {
      return { success: false, error: 'No active tab found' };
    }

    const scriptReady = await ensureContentScript(activeTab.id);
    if (!scriptReady) {
      return { success: false, error: 'Content script not initialized. Please refresh the TTD tab.' };
    }

    let resolvedGeneralDetails = generalDetails;
    if (!resolvedGeneralDetails) {
      try {
        resolvedGeneralDetails = await storageService.getGeneralDetails();
      } catch {
        // ignore
      }
    }

    return new Promise((resolve) => {
      chrome.tabs.sendMessage(
        activeTab.id!,
        {
          action: TTD_ACTIONS.OPEN_QUICK_COPY,
          pilgrims,
          groupName,
          generalDetails: resolvedGeneralDetails,
        },
        (response) => {
          if (chrome.runtime.lastError || !response) {
            resolve({
              success: false,
              error: chrome.runtime.lastError?.message || 'Could not communicate with TTD tab.',
            });
          } else {
            resolve({
              success: true,
              mounted: response.mounted,
              count: response.count,
            });
          }
        }
      );
    });
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

