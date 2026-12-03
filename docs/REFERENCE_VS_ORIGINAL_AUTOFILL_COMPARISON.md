# Reference vs. Original Autofill Engine Comparison

## 1. How the Reference Extension (`D:\All projects\ttd extension(dupe)`) Handles TTD Forms

### A. Gender Selection (`src/mainWorldPick.ts` -> `pickInPage`)
- **SPAT Selector**: `input[name="gender"]` (`type: "autocomplete"`).
- **Why isolated-world clicks fail on TTD SPAT**: TTD's SPAT/SED form uses React-controlled `<input readonly>` dropdowns. An isolated-world content script cannot read React's internal `__reactFiber$` properties on DOM elements, and synthetic clicks in the isolated world do not reliably commit React's dropdown state.
- **Reference Strategy**:
  1. `content.js` sends `{ type: "TDA_PICK", picks: [{ selector, index, value }] }` to `background.js`.
  2. `background.js` runs `chrome.scripting.executeScript({ target: { tabId, frameIds }, world: "MAIN", func: pickInPage, args: [picks] })`.
  3. Inside `MAIN` world, `pickInPage`:
     - Resolves the `index`-th visible element matching `selector`.
     - **Native `<select>`**: matches `o.text` / `o.value` (exact or prefix), sets `el.value`, dispatches `input` + `change`, waits `60ms`, verifies `selectedOptions[0].text`.
     - **React Custom Dropdown (`<input readonly>`)**: walks up `el[__reactFiber$...]` (up to 8 `.return` hops) to find `memoizedProps` where `typeof p.selectedItem === "function" && Array.isArray(p.list)`, matches the option in `comp.list` (`o.title` or `o.id`), calls `comp.selectedItem(option)` directly, and polls `30ms × 10` (`300ms` max) until `el.value` reflects `option.title`.

### B. Photo ID Proof Selection
- **SPAT Selector**: `input[name="photoIdType"]` (`type: "autocomplete"`).
- **Workflow**: Uses the exact same `TDA_PICK` -> `world: "MAIN"` `pickInPage` flow.
- **Retry**: In `quickFill()`, if any pick fails on Pass 1, it retries failed picks once after `insertFill()` finishes (so dependent dropdowns like `photoIdType` enabled after `gender` get a second pass).

### C. Photo ID Number Detection & Dependent Field Handling
- **SPAT Selector**: `input[name="idProofNumber"]` (`type: "text"`).
- **Dependent Flow**: On TTD forms, `idProofNumber` may be disabled or dynamically mounted until `photoIdType` is selected. After `TDA_PICK` retries succeed, the reference engine re-runs `insertFill(..., probeMs = 0)` so newly enabled `idProofNumber` fields are populated, and attaches `watchWipes()` (`150ms` after `<select>` changes) to recover fields cleared by framework updates.

---

## 2. What Our Original Extension Currently Does Differently

| Area | Original Extension (Current) | Reference Extension | Gap / Root Cause of Failure |
|---|---|---|---|
| **Custom React Dropdowns** | Isolated-world `selectTTDDropdown` (DOM click + portal `<ul><li>` query) | `chrome.scripting.executeScript({ world: "MAIN" })` -> React Fiber `selectedItem(option)` + native `<select>` handling | TTD SPAT `<input readonly name="gender">` and `<input readonly name="photoIdType">` ignore isolated-world synthetic clicks / DOM value writes, causing `DROPDOWN_OPTION_NOT_FOUND`. |
| **MAIN-World Bridge** | None | `TDA_PICK` message handled in `background.ts` | Content script cannot inspect React Fiber props in the page's MAIN world without a background `chrome.scripting.executeScript` bridge. |
| **Photo ID Number Resolution** | `buildHybridFillPlan` resolved elements before `photoIdType` was selected; `waitForIdFieldForRow` only used `findPhotoIdNumberControls` (not `input[name="idProofNumber"]` directly) | Re-queries `nthField(doc, selector, index)` after `TDA_PICK` completes | When `idProofNumber` is disabled/unmounted before `photoIdType` is chosen, stale `null` or generic mismatch causes `FIELD_NOT_FOUND`. |
| **SPAT Dropdown -> ID Number Dependency** | `executeAutofillWithRetry` only waited `120ms` after `photoIdType` and didn't re-query `item.selector` | Retries failed picks once, then re-runs text fill on newly enabled fields | Dependent `idProofNumber` fields need re-querying by `input[name="idProofNumber"]` after `photoIdType` succeeds. |

---

## 3. Exact Changes Required in Our Original Extension
1. **Add MAIN-World Dropdown Picker (`src/background/index.ts` + `src/services/mainWorldDropdown.ts`)**:
   - Register a `TTD_PICK_DROPDOWN` message handler in `src/background/index.ts` that validates `sender.id === chrome.runtime.id` and `sender.tab?.id`, then calls `chrome.scripting.executeScript({ target: { tabId, frameIds }, world: "MAIN", func: pickDropdownInMainWorld, args: [picks] })`.
   - Inside `pickDropdownInMainWorld`, handle native `<select>` separately and React custom dropdowns (`__reactFiber$` -> `selectedItem(option)` + `list` matching with safe Gender & Photo ID Proof normalization/aliases + `30ms × 10` verification) separately, returning `{ ok, already, availableOptions, reason }`.
2. **Integrate MAIN-World Picker with Safe DOM Fallback in `src/services/autofillEngine.ts`**:
   - For dropdowns (`gender`, `photoIdType`, and dropdown `contact` fields), try `pickDropdownsInMainWorld` (via `chrome.runtime.sendMessage({ action: 'TTD_PICK_DROPDOWN', picks })`) when running in Chrome extension context, and fall back to our existing isolated-world `selectTTDDropdown` (for JSDOM tests or non-React custom dropdowns).
   - Retry failed dropdowns once (in case `photoIdType` was waiting on `gender`).
3. **Fix SPAT Photo ID Number Re-Querying**:
   - After `photoIdType` selection succeeds (and after `dynamicMountWait`), re-query `item.selector` (`input[name="idProofNumber"], input[name="idNumber"], input[name="photoIdNumber"]`) directly for each row before falling back to `waitForIdFieldForRow`.
4. **Keep Diagnostics Clean & Manual Paste Assistant Closed**:
   - Log structured single-line/multi-line `[TTD AUTOFILL DIAGNOSTIC]` entries (`Row X | Field | CODE | Reason | Attempt | Verified`) without `[object Object]` or PII.
   - Ensure `quickCopyPanel` remains closed until the user clicks `OPEN PASTE ASSISTANT`.
