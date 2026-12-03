import { storageService } from '@/storage/storageService';
import { ensureContentScript } from '@/services/ensureContentScript';
import { pickDropdownInMainWorld } from '@/services/mainWorldDropdown';

/**
 * TTD Booking Assistant — Background Service Worker
 *
 * Handles extension lifecycle, storage initialization, and background message coordination.
 */

// Extension Lifecycle: onInstalled
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[TTD Assistant SW] Installed / updated:', details.reason);
  try {
    // Seed initial data and verify storage version
    await storageService.initialize();
    console.log('[TTD Assistant SW] Storage initialized successfully.');
  } catch (error) {
    console.error('[TTD Assistant SW] Failed to initialize storage:', error);
  }
});

// Runtime Message Listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[TTD Assistant SW] Received message:', message.type || message.action, 'from:', sender.tab?.url || 'extension');

  if (message.type === 'PING') {
    sendResponse({ status: 'PONG', timestamp: new Date().toISOString() });
    return false;
  }

  if (message.type === 'GET_PILGRIMS') {
    storageService
      .getPilgrims()
      .then((pilgrims) => sendResponse({ success: true, pilgrims }))
      .catch((error) => sendResponse({ success: false, error: String(error) }));
    return true; // Keep channel open for async response
  }

  // Execute dropdown selection inside the page's MAIN world (for React-controlled dropdowns)
  const action = message.action || message.type;
  if (action === 'TTD_PICK_DROPDOWN') {
    const tabId = sender.tab?.id;
    if (!tabId || sender.id !== chrome.runtime.id || !Array.isArray(message.picks)) {
      sendResponse({ results: [] });
      return false;
    }

    chrome.scripting
      .executeScript({
        target: { tabId, frameIds: [sender.frameId ?? 0] },
        world: 'MAIN',
        func: pickDropdownInMainWorld,
        args: [message.picks],
      })
      .then((injectionResults) => {
        sendResponse({ results: injectionResults?.[0]?.result ?? [] });
      })
      .catch((err) => {
        console.warn('[TTD Assistant SW] MAIN-world dropdown execution failed:', err);
        sendResponse({ results: [] });
      });
    return true;
  }

  // Forward autofill messages to active tab's content script if requested via background
  if (
    action === 'GET_TTD_FORM_STATUS' ||
    action === 'FILL_PILGRIMS' ||
    action === 'TTD_HELPER_PING'
  ) {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab || !activeTab.id) {
        sendResponse({
          detected: false,
          formDetected: false,
          availableRows: 0,
          pilgrimRows: 0,
          message: 'No active browser tab detected.',
        });
        return;
      }

      // Ensure content script is present
      const isReady = await ensureContentScript(activeTab.id);
      if (!isReady) {
        sendResponse({
          detected: false,
          formDetected: false,
          availableRows: 0,
          pilgrimRows: 0,
          message: 'Unable to communicate with TTD page. Please refresh the page.',
        });
        return;
      }

      chrome.tabs.sendMessage(activeTab.id, message, (response) => {
        if (chrome.runtime.lastError || !response) {
          sendResponse({
            detected: false,
            formDetected: false,
            availableRows: 0,
            pilgrimRows: 0,
            message: 'Content script did not respond.',
          });
        } else {
          sendResponse(response);
        }
      });
    });
    return true; // Keep message channel open for async response
  }

  return false;
});

// Keyboard Command Listener (Alt+Shift+P)
if (typeof chrome !== 'undefined' && chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle-paste-assistant') {
      try {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!activeTab || !activeTab.id || !activeTab.url) return;

        const isTTD =
          activeTab.url.includes('tirupatibalaji.ap.gov.in') ||
          activeTab.url.includes('ttdevasthanams.ap.gov.in');
        if (!isTTD) return;

        const isReady = await ensureContentScript(activeTab.id);
        if (isReady) {
          chrome.tabs.sendMessage(activeTab.id, { action: 'TOGGLE_QUICK_COPY' });
        }
      } catch (err) {
        console.warn('[TTD Assistant SW] Command toggle error:', err);
      }
    }
  });
}
