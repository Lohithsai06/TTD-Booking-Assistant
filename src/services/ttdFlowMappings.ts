import { Pilgrim, BookingGeneralDetails } from '@/types';
import { normalizeAadhaarNumber } from '@/utils/validators';
import {
  findNameControls,
  findAgeControls,
  findGenderControls,
  findPhotoIdProofControls,
  findPhotoIdNumberControls,
  findGeneralEmailControl,
  findGeneralCityControl,
  findGeneralStateControl,
  findGeneralCountryControl,
  findGeneralPincodeControl,
  findPilgrimRowContainers,
  getPilgrimDetailsRoot,
  isElementVisible,
  getElementMeta,
} from './autofillEngine';

export type TTDFlowId =
  | 'sed'
  | 'spat'
  | 'arjitha_seva'
  | 'seva_dip'
  | 'srivani'
  | 'srivari_seva'
  | 'generic';

export type FillFieldKey =
  | 'name'
  | 'age'
  | 'gender'
  | 'photoIdType'
  | 'photoIdNumber'
  | 'email'
  | 'city'
  | 'state'
  | 'country'
  | 'pincode';

export interface FlowFieldRule {
  key: FillFieldKey;
  label: string;
  selector: string;
  kind: 'text' | 'dropdown';
  scope: 'pilgrim' | 'contact';
}

export interface HybridFillPlanItem {
  row: number; // 0-based pilgrim index (0 for contact)
  key: FillFieldKey;
  label: string;
  kind: 'text' | 'dropdown';
  scope: 'pilgrim' | 'contact';
  value: string;
  selector?: string;
  element: HTMLElement | null;
  strategy: 'flow-selector' | 'row-scoped' | 'generic-fallback' | 'not-found';
}

/**
 * Fields that must NEVER be touched by autofill (security & booking safety boundary).
 */
export const SENSITIVE_EXCLUSION_RE =
  /captcha|\botp\b|verification|security.?code|password|cvv|card.?no|upi|ifsc|bank|account|payment|netbanking|confirm|submit|date|slot|laddu|hundi|ticket/i;

/**
 * Verified per-flow selector configurations for TTD portals.
 */
export const FLOW_MAPPINGS: Record<Exclude<TTDFlowId, 'generic'>, FlowFieldRule[]> = {
  sed: [
    { key: 'name', label: 'Name', selector: 'input[name="fname"], input[name="name"]', kind: 'text', scope: 'pilgrim' },
    { key: 'age', label: 'Age', selector: 'input[name="age"]', kind: 'text', scope: 'pilgrim' },
    { key: 'gender', label: 'Gender', selector: 'input[name="gender"], select[name="gender"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'input[name="photoIdType"], input[name="idType"], select[name="photoIdType"], select[name="idType"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name="idProofNumber"], input[name="idNumber"], input[name="photoIdNumber"]', kind: 'text', scope: 'pilgrim' },
    { key: 'email', label: 'Email', selector: 'input[name="emailId"]', kind: 'text', scope: 'contact' },
    { key: 'city', label: 'City', selector: 'input[name="city"]', kind: 'text', scope: 'contact' },
    { key: 'state', label: 'State', selector: 'input[name="state"], select[name="state"]', kind: 'text', scope: 'contact' },
    { key: 'country', label: 'Country', selector: 'input[name="country"], select[name="country"]', kind: 'text', scope: 'contact' },
    { key: 'pincode', label: 'Pincode', selector: 'input[name="pincode"]', kind: 'text', scope: 'contact' },
  ],
  spat: [
    { key: 'name', label: 'Name', selector: 'input[name="fname"], input[name="name"]', kind: 'text', scope: 'pilgrim' },
    { key: 'age', label: 'Age', selector: 'input[name="age"]', kind: 'text', scope: 'pilgrim' },
    { key: 'gender', label: 'Gender', selector: 'input[name="gender"], select[name="gender"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'input[name="photoIdType"], input[name="idType"], select[name="photoIdType"], select[name="idType"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name="idProofNumber"], input[name="idNumber"], input[name="photoIdNumber"]', kind: 'text', scope: 'pilgrim' },
  ],
  arjitha_seva: [
    { key: 'name', label: 'Name', selector: 'input[name="name"]', kind: 'text', scope: 'pilgrim' },
    { key: 'age', label: 'Age', selector: 'input[name="age"]', kind: 'text', scope: 'pilgrim' },
    { key: 'gender', label: 'Gender', selector: 'input[name="gender"], select[name="gender"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'input[name="idType"], select[name="idType"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name="idNumber"]', kind: 'text', scope: 'pilgrim' },
    { key: 'email', label: 'Email', selector: 'input[name="pilgrimEmail"]', kind: 'text', scope: 'contact' },
    { key: 'city', label: 'City', selector: 'input[name="pilgrimCity"]', kind: 'text', scope: 'contact' },
    { key: 'state', label: 'State', selector: 'input[name="pilgrimState"]', kind: 'text', scope: 'contact' },
    { key: 'country', label: 'Country', selector: 'input[name="pilgrimCountry"]', kind: 'text', scope: 'contact' },
    { key: 'pincode', label: 'Pincode', selector: 'input[name="pilgrimPincode"]', kind: 'text', scope: 'contact' },
  ],
  seva_dip: [
    { key: 'name', label: 'Name', selector: 'input[name="name"]', kind: 'text', scope: 'pilgrim' },
    { key: 'age', label: 'Age', selector: 'input[name="age"]', kind: 'text', scope: 'pilgrim' },
    { key: 'gender', label: 'Gender', selector: 'input[name="gender"], select[name="gender"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'input[name="idType"], select[name="idType"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name="idNumber"]', kind: 'text', scope: 'pilgrim' },
    { key: 'email', label: 'Email', selector: 'input[name="pilgrimEmail"]', kind: 'text', scope: 'contact' },
    { key: 'city', label: 'City', selector: 'input[name="pilgrimCity"]', kind: 'text', scope: 'contact' },
    { key: 'state', label: 'State', selector: 'input[name="pilgrimState"], select[name="pilgrimState"]', kind: 'dropdown', scope: 'contact' },
    { key: 'country', label: 'Country', selector: 'input[name="pilgrimCountry"]', kind: 'text', scope: 'contact' },
    { key: 'pincode', label: 'Pincode', selector: 'input[name="pilgrimPincode"]', kind: 'text', scope: 'contact' },
  ],
  srivani: [
    { key: 'name', label: 'Name', selector: 'input[name^="fName"]', kind: 'text', scope: 'pilgrim' },
    { key: 'age', label: 'Age', selector: 'input[name^="age"]', kind: 'text', scope: 'pilgrim' },
    { key: 'gender', label: 'Gender', selector: 'select[name^="gender"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'select[name^="proofS"]', kind: 'dropdown', scope: 'pilgrim' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name^="proofId"]', kind: 'text', scope: 'pilgrim' },
  ],
  srivari_seva: [
    { key: 'name', label: 'Name', selector: 'input[name="sevakName"]', kind: 'text', scope: 'contact' },
    { key: 'email', label: 'Email', selector: 'input[name="email"]', kind: 'text', scope: 'contact' },
    { key: 'state', label: 'State', selector: 'input[name="state"], select[name="state"]', kind: 'dropdown', scope: 'contact' },
    { key: 'city', label: 'City', selector: 'input[name="city"]', kind: 'text', scope: 'contact' },
    { key: 'country', label: 'Country', selector: 'input[name="country"]', kind: 'text', scope: 'contact' },
    { key: 'pincode', label: 'Pincode', selector: 'input[name="pincode"]', kind: 'text', scope: 'contact' },
    { key: 'photoIdType', label: 'Photo ID Proof', selector: 'input[name="idType"], select[name="idType"]', kind: 'dropdown', scope: 'contact' },
    { key: 'photoIdNumber', label: 'Photo ID Number', selector: 'input[name="idNumber"]', kind: 'text', scope: 'contact' },
  ],
};

/**
 * Detects the active TTD booking flow from URL and document title.
 */
export function detectTTDFlow(url: string, title = ''): TTDFlowId {
  const u = (url || '').toLowerCase();
  const t = (title || '').toLowerCase();
  if (u.includes('/spat') || u.includes('flow=spat')) return 'spat';
  if (u.includes('/sed') || u.includes('flow=sed') || u.includes('specialentry') || t.includes('special entry')) return 'sed';
  if (u.includes('srivani') || t.includes('srivani')) return 'srivani';
  if (u.includes('/seva-dip') || u.includes('flow=seva-dip') || t.includes('electronic dip')) return 'seva_dip';
  if (u.includes('/srivari-seva') || t.includes('srivari seva')) return 'srivari_seva';
  if (u.includes('/arjitha')) return 'arjitha_seva';
  return 'generic';
}

/**
 * Checks whether an element is safe to fill (not a sensitive/excluded field).
 */
export function isSafeToFillElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.tagName === 'A' || el.closest('a[href]')) return false;
  if (el instanceof HTMLInputElement) {
    if (['hidden', 'file', 'submit', 'button', 'password', 'checkbox', 'radio'].includes(el.type)) {
      return false;
    }
  }
  const meta = getElementMeta(el);
  return !SENSITIVE_EXCLUSION_RE.test(meta);
}

/**
 * Resolves the Nth visible element matching a CSS selector, deduplicating against already-claimed elements.
 */
function resolveByFlowSelector(
  root: Document | Element,
  selector: string,
  index: number,
  claimed: Set<Element>
): HTMLElement | null {
  if (!root || !root.querySelectorAll) return null;
  const all = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(isElementVisible);
  const candidate = all[index] || null;
  if (candidate && !claimed.has(candidate) && isSafeToFillElement(candidate)) {
    return candidate;
  }
  return null;
}

/**
 * Normalizes pilgrim ID number preserving full 12-digit string for Aadhaar.
 */
export function formatPilgrimIdForFill(pilgrim: Pilgrim): string {
  const idType = (pilgrim.idType || (pilgrim as any).photoIdProof || '').toLowerCase();
  const raw = String(pilgrim.idNumber || (pilgrim as any).photoIdNumber || '');
  if (idType === 'aadhaar' || idType.includes('aadhaar')) {
    return normalizeAadhaarNumber(raw);
  }
  return raw.trim();
}

/**
 * Normalizes pilgrim age as a clean string without numeric coercion bugs.
 */
export function formatPilgrimAgeForFill(pilgrim: Pilgrim): string {
  if (pilgrim.age === undefined || pilgrim.age === null) return '';
  const digits = String(pilgrim.age).trim().replace(/\D/g, '');
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (isNaN(n) || n < 1 || n > 120) return String(pilgrim.age).trim();
  return String(n);
}

/**
 * Builds a hybrid fill plan combining verified flow mappings with row-scoped and generic fallback detection.
 * Guarantees each DOM element is claimed at most once and preserves deterministic pilgrim ordering.
 */
export function buildHybridFillPlan(
  flowId: TTDFlowId,
  pilgrims: Pilgrim[],
  generalDetails?: BookingGeneralDetails,
  doc: Document = document,
  cachedRowContainers?: Element[]
): HybridFillPlanItem[] {
  const plan: HybridFillPlanItem[] = [];
  const claimed = new Set<Element>();
  const flowRules = flowId !== 'generic' ? FLOW_MAPPINGS[flowId] : undefined;

  const rowContainers =
    cachedRowContainers && cachedRowContainers.length > 0
      ? cachedRowContainers
      : findPilgrimRowContainers((() => {
          const r = getPilgrimDetailsRoot();
          return r === doc ? doc : r;
        })());

  // Pre-cache generic document-level lookups once per session
  let cachedNames: HTMLInputElement[] | null = null;
  let cachedAges: HTMLInputElement[] | null = null;
  let cachedGenders: HTMLElement[] | null = null;
  let cachedProofs: HTMLElement[] | null = null;
  let cachedIdNums: HTMLInputElement[] | null = null;

  const claimIfFree = (el: HTMLElement | null): HTMLElement | null => {
    if (!el || claimed.has(el) || !isSafeToFillElement(el)) return null;
    claimed.add(el);
    return el;
  };

  const resolvePilgrimField = (
    row: number,
    key: FillFieldKey,
    rowContainer: Element | null
  ): { element: HTMLElement | null; strategy: HybridFillPlanItem['strategy']; selector?: string } => {
    const rule = flowRules?.find((r) => r.key === key && r.scope === 'pilgrim');
    if (rule) {
      const scoped = rowContainer ? resolveByFlowSelector(rowContainer, rule.selector, 0, claimed) : null;
      const byFlow = scoped || resolveByFlowSelector(doc, rule.selector, row, claimed);
      if (claimIfFree(byFlow)) {
        return { element: byFlow, strategy: 'flow-selector', selector: rule.selector };
      }
    }

    // Row-scoped fallback, then document-index fallback
    const pickFrom = (rowFinder: (r: Element) => HTMLElement[], docList: () => HTMLElement[]) => {
      if (rowContainer) {
        const candidates = rowFinder(rowContainer);
        const firstUnclaimed = candidates.find((c) => !claimed.has(c) && isSafeToFillElement(c)) || null;
        const hit = claimIfFree(firstUnclaimed);
        if (hit) return { element: hit, strategy: 'row-scoped' as const };
      }
      const docHit = claimIfFree(docList()[row] || null);
      if (docHit) return { element: docHit, strategy: 'generic-fallback' as const };
      return { element: null, strategy: 'not-found' as const };
    };

    switch (key) {
      case 'name':
        return pickFrom(findNameControls, () => (cachedNames ??= findNameControls(doc)));
      case 'age':
        return pickFrom(findAgeControls, () => (cachedAges ??= findAgeControls(doc)));
      case 'gender':
        return pickFrom(findGenderControls, () => (cachedGenders ??= findGenderControls(doc)));
      case 'photoIdType':
        return pickFrom(findPhotoIdProofControls, () => (cachedProofs ??= findPhotoIdProofControls(doc)));
      case 'photoIdNumber':
        return pickFrom(findPhotoIdNumberControls, () => (cachedIdNums ??= findPhotoIdNumberControls(doc)));
      default:
        return { element: null, strategy: 'not-found' };
    }
  };

  // 1. Pilgrim Rows (deterministic order)
  pilgrims.forEach((p, row) => {
    const rowContainer = rowContainers[row] || null;
    const nameVal = (p.fullName || (p as any).name || '').trim();
    const ageVal = formatPilgrimAgeForFill(p);
    const genderVal = (p.gender || '').trim();
    const idTypeVal = (p.idType || (p as any).photoIdProof || '').trim();
    const idNumVal = formatPilgrimIdForFill(p);

    const fields: Array<{ key: FillFieldKey; label: string; kind: 'text' | 'dropdown'; value: string }> = [
      { key: 'name', label: 'Name', kind: 'text', value: nameVal },
      { key: 'age', label: 'Age', kind: 'text', value: ageVal },
      { key: 'gender', label: 'Gender', kind: 'dropdown', value: genderVal },
      { key: 'photoIdType', label: 'Photo ID Proof', kind: 'dropdown', value: idTypeVal },
      { key: 'photoIdNumber', label: 'Photo ID Number', kind: 'text', value: idNumVal },
    ];

    for (const f of fields) {
      const resolved = resolvePilgrimField(row, f.key, rowContainer);
      plan.push({
        row,
        key: f.key,
        label: f.label,
        kind: f.kind,
        scope: 'pilgrim',
        value: f.value,
        selector: resolved.selector,
        element: resolved.element,
        strategy: resolved.strategy,
      });
    }
  });

  // 2. General Details (contact scope, filled ONCE from generalDetails or pilgrim 0)
  const contactSource: BookingGeneralDetails = {
    email: generalDetails?.email?.trim() || pilgrims[0]?.email?.trim() || '',
    city: generalDetails?.city?.trim() || pilgrims[0]?.city?.trim() || '',
    state: generalDetails?.state?.trim() || pilgrims[0]?.state?.trim() || '',
    country: generalDetails?.country?.trim() || pilgrims[0]?.country?.trim() || '',
    pincode: generalDetails?.pincode?.trim() || pilgrims[0]?.pincode?.trim() || '',
  };

  const contactDefs: Array<{ key: FillFieldKey; label: string; value: string; finder: () => HTMLElement | null }> = [
    { key: 'email', label: 'Email', value: contactSource.email || '', finder: () => findGeneralEmailControl(doc) },
    { key: 'city', label: 'City', value: contactSource.city || '', finder: () => findGeneralCityControl(doc) },
    { key: 'state', label: 'State', value: contactSource.state || '', finder: () => findGeneralStateControl(doc) },
    { key: 'country', label: 'Country', value: contactSource.country || '', finder: () => findGeneralCountryControl(doc) },
    { key: 'pincode', label: 'Pincode', value: contactSource.pincode || '', finder: () => findGeneralPincodeControl(doc) },
  ];

  for (const c of contactDefs) {
    const rule = flowRules?.find((r) => r.key === c.key && r.scope === 'contact');
    let el = rule ? resolveByFlowSelector(doc, rule.selector, 0, claimed) : null;
    let strategy: HybridFillPlanItem['strategy'] = el ? 'flow-selector' : 'not-found';
    if (!el) {
      el = c.finder();
      if (el) strategy = 'generic-fallback';
    }
    const claimedEl = claimIfFree(el);
    const isSelectLike =
      claimedEl &&
      (claimedEl.tagName === 'SELECT' ||
        claimedEl.getAttribute('role') === 'combobox' ||
        claimedEl.tagName.toLowerCase() === 'mat-select');

    plan.push({
      row: 0,
      key: c.key,
      label: c.label,
      kind: isSelectLike || rule?.kind === 'dropdown' ? 'dropdown' : 'text',
      scope: 'contact',
      value: c.value,
      selector: rule?.selector,
      element: claimedEl,
      strategy: claimedEl ? strategy : 'not-found',
    });
  }

  return plan;
}
