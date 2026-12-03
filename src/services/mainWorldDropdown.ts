export interface MainWorldPickRequest {
  selector: string;
  index: number;
  value: string;
  fieldKey: string;
}

export interface MainWorldPickResult {
  ok: boolean;
  already: boolean;
  availableOptions?: string[];
  reason?: string;
}

/**
 * Self-contained MAIN-world dropdown selector executed via `chrome.scripting.executeScript({ world: 'MAIN' })`.
 * Must NOT reference any external imports or module-level variables because Chrome serializes `func.toString()`.
 */
export async function pickDropdownInMainWorld(
  picks: MainWorldPickRequest[]
): Promise<MainWorldPickResult[]> {
  const norm = (s: unknown): string =>
    String(s ?? '')
      .toLowerCase()
      .replace(/[._-]+/g, ' ')
      .replace(/[^a-z0-9 ]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  const isOptionMatch = (candidateRaw: unknown, wantedRaw: string): boolean => {
    const t = norm(candidateRaw);
    const w = norm(wantedRaw);
    if (!t || !w) return false;
    if (w.length === 1) return t === w;
    if (t === w) return true;

    if (w === 'male' && (t === 'male' || t === 'm')) return true;
    if (w === 'female' && (t === 'female' || t === 'f')) return true;
    if ((w === 'other' || w === 'transgender') && (t === 'other' || t === 'transgender' || t === 'others' || t === 't')) {
      return true;
    }
    if ((w === 'aadhaar' || w === 'aadhaar card' || w === 'aadhar') && (t === 'aadhaar' || t === 'aadhaar card' || t === 'aadhar' || t === 'aadhar card')) {
      return true;
    }
    if ((w === 'pan' || w === 'pan card') && (t === 'pan' || t === 'pan card')) {
      return true;
    }
    if ((w === 'voter id' || w === 'voter id card') && (t === 'voter id' || t === 'voter id card' || t === 'epic')) {
      return true;
    }
    if ((w === 'driving license' || w === 'driving licence') && (t === 'driving license' || t === 'driving licence' || t === 'dl')) {
      return true;
    }
    return w.length >= 4 && t.startsWith(w) && t.length <= w.length + 15;
  };

  const findReactDropdownProps = (el: HTMLElement): { selectedItem: (opt: any) => void; list: any[] } | null => {
    const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    let fiber = fiberKey ? (el as any)[fiberKey] : null;
    for (let hop = 0; fiber && hop < 10; hop++, fiber = fiber.return) {
      const props = fiber.memoizedProps;
      if (props && typeof props.selectedItem === 'function' && Array.isArray(props.list)) {
        return props;
      }
    }
    return null;
  };

  const results: MainWorldPickResult[] = [];

  for (const pick of picks) {
    if (!pick.selector) {
      results.push({ ok: false, already: false, reason: 'NO_SELECTOR' });
      continue;
    }

    const all = Array.from(document.querySelectorAll<HTMLElement>(pick.selector));
    const shown = all.filter((e) => e.getClientRects().length > 0);
    const el = (shown.length ? shown : all)[pick.index];

    if (!el) {
      results.push({ ok: false, already: false, reason: 'ELEMENT_NOT_FOUND' });
      continue;
    }

    // 1. Native <select>
    if (el instanceof HTMLSelectElement) {
      const realOpts = Array.from(el.options).filter((o) => {
        const tc = norm(o.text);
        return !o.disabled && tc !== '' && tc !== 'select' && !tc.startsWith('select ');
      });

      const cur = el.selectedOptions[0];
      if (cur && (isOptionMatch(cur.text, pick.value) || isOptionMatch(cur.value, pick.value))) {
        results.push({ ok: true, already: true });
        continue;
      }

      const match = realOpts.find((o) => isOptionMatch(o.text, pick.value) || isOptionMatch(o.value, pick.value));
      if (!match) {
        results.push({
          ok: false,
          already: false,
          availableOptions: realOpts.map((o) => o.text.trim()).slice(0, 12),
          reason: 'DROPDOWN_OPTION_NOT_FOUND',
        });
        continue;
      }

      el.value = match.value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));

      let verified = el.selectedOptions[0]?.text === match.text || el.value === match.value;
      if (!verified) {
        await wait(20);
        verified = el.selectedOptions[0]?.text === match.text || el.value === match.value;
      }
      results.push({
        ok: verified,
        already: false,
        reason: verified ? undefined : 'SELECTION_DID_NOT_PERSIST',
      });
      continue;
    }

    // 2. React Custom Dropdown (<input readonly> or combobox)
    const currentVal = (el as HTMLInputElement).value ?? el.textContent ?? '';
    if (isOptionMatch(currentVal, pick.value)) {
      results.push({ ok: true, already: true });
      continue;
    }

    const comp = findReactDropdownProps(el);
    if (!comp) {
      results.push({ ok: false, already: false, reason: 'REACT_COMPONENT_NOT_FOUND' });
      continue;
    }

    const option = comp.list.find((o: any) => {
      const label = o?.title ?? o?.label ?? o?.name ?? '';
      const id = o?.id ?? o?.value ?? '';
      return isOptionMatch(label, pick.value) || isOptionMatch(id, pick.value);
    });

    if (!option) {
      const availableOptions = comp.list
        .map((o: any) => String(o?.title ?? o?.label ?? o?.name ?? o?.id ?? '').trim())
        .filter(Boolean)
        .slice(0, 12);
      results.push({
        ok: false,
        already: false,
        availableOptions,
        reason: 'DROPDOWN_OPTION_NOT_FOUND',
      });
      continue;
    }

    try {
      comp.selectedItem(option);
    } catch {
      results.push({ ok: false, already: false, reason: 'CALLBACK_THREW' });
      continue;
    }

    const expectedTitle = String(option.title ?? option.label ?? option.name ?? pick.value);
    const checkUpdated = () => {
      const updated = (el as HTMLInputElement).value ?? el.textContent ?? '';
      return isOptionMatch(updated, expectedTitle) || isOptionMatch(updated, pick.value);
    };

    // Earliest-success verification: check synchronously, then microtask, then bounded 15ms poll (up to 300ms)
    let verified = checkUpdated();
    if (!verified) {
      await Promise.resolve();
      verified = checkUpdated();
    }
    for (let attempt = 0; attempt < 20 && !verified; attempt++) {
      await wait(15);
      verified = checkUpdated();
    }

    results.push({
      ok: verified,
      already: false,
      reason: verified ? undefined : 'SELECTION_DID_NOT_PERSIST',
    });
  }

  return results;
}

/**
 * Content-script helper to request MAIN-world dropdown selection via background service worker.
 * Returns null if Chrome runtime messaging is unavailable (e.g., JSDOM unit tests).
 */
export function requestMainWorldDropdownPicks(
  picks: MainWorldPickRequest[],
  timeoutMs = 1500
): Promise<MainWorldPickResult[] | null> {
  if (
    picks.length === 0 ||
    typeof chrome === 'undefined' ||
    !chrome.runtime ||
    typeof chrome.runtime.sendMessage !== 'function'
  ) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    try {
      chrome.runtime.sendMessage({ action: 'TTD_PICK_DROPDOWN', picks }, (response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (chrome.runtime.lastError || !response || !Array.isArray(response.results)) {
          resolve(null);
          return;
        }
        resolve(response.results as MainWorldPickResult[]);
      });
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    }
  });
}
