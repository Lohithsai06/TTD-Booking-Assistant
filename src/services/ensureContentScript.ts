/**
 * TTD Booking Assistant — Content Script Availability & Injection
 *
 * Solves the critical issue where a TTD tab was already open before the
 * extension was installed, reloaded, or updated in Chrome.
 *
 * Ported from reference implementation (popup.js ensureContentScript).
 */

export async function ensureContentScript(tabId: number): Promise<boolean> {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return false;
  }

  // Step 1: Send lightweight ping to check if already active
  try {
    const pong = await chrome.tabs.sendMessage(tabId, {
      type: 'TTD_HELPER_PING',
      action: 'TTD_HELPER_PING',
    });
    if (pong?.ok) {
      return true;
    }
  } catch (_) {
    // Expected error if page was opened before extension loaded
  }

  // Step 2: Inject content.js dynamically using chrome.scripting
  try {
    if (chrome.scripting && chrome.scripting.executeScript) {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });

      // Step 3: Wait briefly for content script listener to initialize
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Step 4: Ping again to verify response
      const pong = await chrome.tabs.sendMessage(tabId, {
        type: 'TTD_HELPER_PING',
        action: 'TTD_HELPER_PING',
      });

      return Boolean(pong?.ok);
    }
  } catch (err) {
    console.warn('[TTD Assistant] Content script injection failed:', err);
  }

  return false;
}
