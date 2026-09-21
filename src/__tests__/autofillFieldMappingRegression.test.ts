// @vitest-environment jsdom
/**
 * Regression tests for the Photo ID Proof -> Photo ID Number value swap bug.
 *
 * REGRESSION: findPhotoIdNumberControls() was returning the Photo ID Proof combobox element
 * because formcontrolname="photoidproof" matched the old regex \bphotoid\d*\b.
 * This caused profile.idNumber to be written to the Proof control instead of the ID Number input.
 *
 * 13 tests lock down the correct behavior so this regression cannot silently reappear.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  findPhotoIdNumberControls,
  findPhotoIdProofControls,
  waitForIdFieldForRow,
  RealTTDDOMAdapter,
} from "@/services/autofillEngine";
import { Pilgrim } from "@/types";

function makeInput(attrs: Record<string, string>): HTMLInputElement {
  const el = document.createElement("input");
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function makeMatSelect(attrs: Record<string, string>, labelText: string): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "mat-form-field";
  const lbl = document.createElement("mat-label");
  lbl.textContent = labelText;
  wrapper.appendChild(lbl);
  const sel = document.createElement("mat-select");
  sel.setAttribute("role", "combobox");
  for (const [k, v] of Object.entries(attrs)) sel.setAttribute(k, v);
  sel.getBoundingClientRect = () =>
    ({ width: 200, height: 40, top: 0, bottom: 40, left: 0, right: 200, x: 0, y: 0, toJSON: () => {} } as DOMRect);
  wrapper.appendChild(sel);
  return wrapper;
}

/**
 * Adds a mat-select inside a properly-scoped field-group div so that
 * getElementMeta's containerText is scoped to only that field's label.
 */
function addScopedMatSelect(parent: HTMLElement, labelText: string, attrs: Record<string, string>): HTMLElement {
  const group = document.createElement("div");
  group.className = "field-group";
  const lbl = document.createElement("label");
  lbl.textContent = labelText;
  group.appendChild(lbl);
  const sel = document.createElement("mat-select");
  sel.setAttribute("role", "combobox");
  for (const [k, v] of Object.entries(attrs)) sel.setAttribute(k, v);
  sel.style.width = "200px";
  sel.style.height = "40px";
  sel.style.display = "block";
  sel.getBoundingClientRect = () =>
    ({ width: 200, height: 40, top: 0, bottom: 40, left: 0, right: 200, x: 0, y: 0, toJSON: () => {} } as DOMRect);
  group.appendChild(sel);
  parent.appendChild(group);
  return sel;
}

/**
 * Builds a TTD responsive card DOM where each field is scoped in its own
 * div.field-group. This is CRITICAL: without per-field scoping, all inputs
 * share the same parent (the card), so containerText = entire card text =
 * all labels mixed, causing every field detector to match every input.
 */
function buildTTDCardDOM(count: number): HTMLElement {
  const root = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = "Pilgrim Details";
  root.appendChild(heading);

  for (let i = 0; i < count; i++) {
    const card = document.createElement("div");
    card.className = "pilgrim-card";
    card.setAttribute("data-pilgrim-row", String(i));

    // Name field — scoped in its own div.field-group
    const nameGroup = document.createElement("div");
    nameGroup.className = "field-group";
    const nameLabel = document.createElement("label");
    nameLabel.setAttribute("for", "name_" + i);
    nameLabel.textContent = "Name *";
    nameGroup.appendChild(nameLabel);
    const nameInput = makeInput({ type: "text", id: "name_" + i, name: "pilgrimName_" + i, placeholder: "Enter Name" });
    nameGroup.appendChild(nameInput);
    card.appendChild(nameGroup);

    // Age field — scoped
    const ageGroup = document.createElement("div");
    ageGroup.className = "field-group";
    const ageLabel = document.createElement("label");
    ageLabel.setAttribute("for", "age_" + i);
    ageLabel.textContent = "Age *";
    ageGroup.appendChild(ageLabel);
    const ageInput = makeInput({ type: "number", id: "age_" + i, name: "pilgrimAge_" + i, placeholder: "Age" });
    ageGroup.appendChild(ageInput);
    card.appendChild(ageGroup);

    // Gender field — scoped mat-select
    addScopedMatSelect(card, "Gender *", { formcontrolname: "gender_" + i, name: "pilgrimGender_" + i });

    // Photo ID Proof — scoped mat-select
    addScopedMatSelect(card, "Photo ID Proof *", { formcontrolname: "photoidproof_" + i, name: "pilgrimProof_" + i });

    // Photo ID Number — scoped input
    const idGroup = document.createElement("div");
    idGroup.className = "field-group";
    const idLabel = document.createElement("label");
    idLabel.setAttribute("for", "id_number_" + i);
    idLabel.textContent = "Photo ID Number *";
    idGroup.appendChild(idLabel);
    const idInput = makeInput({ type: "text", id: "id_number_" + i, name: "pilgrimIdNumber_" + i, placeholder: "Enter Photo ID Number" });
    idGroup.appendChild(idInput);
    card.appendChild(idGroup);

    root.appendChild(card);
  }
  return root;
}

const basePilgrim = (overrides: Partial<Pilgrim> = {}): Pilgrim => ({
  id: "p1", fullName: "Test Pilgrim", age: 30, gender: "male",
  idType: "aadhaar", idNumber: "123456789012", isActive: true,
  createdAt: "", updatedAt: "", ...overrides,
});

describe("Autofill Field Mapping Regression — Proof->Number Value Swap", () => {
  beforeEach(() => { document.body.innerHTML = ""; });
  afterEach(() => { document.body.innerHTML = ""; });

  // ── Test 1: Regex must NOT match formcontrolname="photoidproof" ─────────────
  it("1. findPhotoIdNumberControls does NOT match formcontrolname=photoidproof", () => {
    const el = makeInput({ type: "text", formcontrolname: "photoidproof", placeholder: "Select ID Proof" });
    document.body.appendChild(el);
    expect(findPhotoIdNumberControls(document)).toHaveLength(0);
  });

  // ── Test 2: Regex MUST match a genuine ID number input ─────────────────────
  it("2. findPhotoIdNumberControls identifies name=pilgrimIdNumber", () => {
    const el = makeInput({ type: "text", name: "pilgrimIdNumber", placeholder: "Enter Photo ID Number" });
    document.body.appendChild(el);
    const found = findPhotoIdNumberControls(document);
    expect(found).toHaveLength(1);
    expect(found[0]).toBe(el);
  });

  // ── Test 3: Regex must NOT match name="pilgrimProof" ───────────────────────
  it("3. findPhotoIdNumberControls does NOT match name=pilgrimProof", () => {
    const el = makeInput({ type: "text", name: "pilgrimProof", placeholder: "Select Photo ID Proof" });
    document.body.appendChild(el);
    expect(findPhotoIdNumberControls(document)).toHaveLength(0);
  });

  // ── Test 4: waitForIdFieldForRow ignores non-INPUT mat-select elements ─────
  it("4. waitForIdFieldForRow returns null when only a mat-select matches photo-id pattern", async () => {
    const card = document.createElement("div");
    card.className = "pilgrim-card";
    // Add a mat-select labelled as photo-id (the old bug scenario)
    const group = document.createElement("div");
    group.className = "field-group";
    const lbl = document.createElement("label");
    lbl.textContent = "Photo ID Number *";
    group.appendChild(lbl);
    const sel = document.createElement("mat-select");
    sel.setAttribute("role", "combobox");
    sel.setAttribute("name", "photoidproof");
    sel.style.width = "200px";
    sel.style.height = "40px";
    sel.style.display = "block";
    sel.getBoundingClientRect = () =>
      ({ width: 200, height: 40, top: 0, bottom: 40, left: 0, right: 200, x: 0, y: 0, toJSON: () => {} } as DOMRect);
    group.appendChild(sel);
    card.appendChild(group);
    document.body.appendChild(card);
    const result = await waitForIdFieldForRow(0, card, 80);
    expect(result).toBeNull();
  });

  // ── Test 5: waitForIdFieldForRow MUST return an INPUT element ──────────────
  it("5. waitForIdFieldForRow returns an INPUT for a genuine photo-id-number input", async () => {
    const card = document.createElement("div");
    card.className = "pilgrim-card";
    const group = document.createElement("div");
    group.className = "field-group";
    const lbl = document.createElement("label");
    lbl.textContent = "Photo ID Number *";
    group.appendChild(lbl);
    const el = makeInput({ type: "text", name: "pilgrimIdNumber", placeholder: "Enter Photo ID Number" });
    group.appendChild(el);
    card.appendChild(group);
    document.body.appendChild(card);
    const result = await waitForIdFieldForRow(0, card, 200);
    expect(result).not.toBeNull();
    expect(result?.tagName).toBe("INPUT");
  });

  // ── Test 6: Core regression — idType→Proof, idNumber→ID Number (never swapped)
  it("6. RealTTDDOMAdapter: profile.idNumber fills ID Number field, never profile.idType", async () => {
    const fixture = buildTTDCardDOM(1);
    document.body.appendChild(fixture);
    const adapter = new RealTTDDOMAdapter();
    await adapter.fillRows([basePilgrim({ idType: "aadhaar", idNumber: "987654321098" })]);
    const v = (document.getElementById("id_number_0") as HTMLInputElement).value;
    expect(v).toBe("987654321098");
    expect(v).not.toBe("Aadhaar Card");
    expect(v).not.toBe("aadhaar");
  });

  // ── Test 7: Passport type — correct mapping ────────────────────────────────
  it("7. Passport type: profile.idNumber fills ID Number field, not Passport string", async () => {
    const fixture = buildTTDCardDOM(1);
    document.body.appendChild(fixture);
    const adapter = new RealTTDDOMAdapter();
    await adapter.fillRows([basePilgrim({ idType: "passport", idNumber: "Z9876543" })]);
    const v = (document.getElementById("id_number_0") as HTMLInputElement).value;
    expect(v).toBe("Z9876543");
    expect(v).not.toBe("Passport");
  });

  // ── Test 8: Name and Age always correct ───────────────────────────────────
  it("8. profile.fullName and profile.age always land in the correct fields", async () => {
    const fixture = buildTTDCardDOM(1);
    document.body.appendChild(fixture);
    const adapter = new RealTTDDOMAdapter();
    await adapter.fillRows([basePilgrim({ fullName: "Venkata Subramaniam", age: 55 })]);
    expect((document.getElementById("name_0") as HTMLInputElement).value).toBe("Venkata Subramaniam");
    expect((document.getElementById("age_0") as HTMLInputElement).value).toBe("55");
  });

  // ── Test 9: Aadhaar normalized to raw digits ───────────────────────────────
  it("9. Aadhaar number is normalized to raw digits in the ID Number field", async () => {
    const fixture = buildTTDCardDOM(1);
    document.body.appendChild(fixture);
    const adapter = new RealTTDDOMAdapter();
    await adapter.fillRows([basePilgrim({ idType: "aadhaar", idNumber: "1234 5678 9012" })]);
    const v = (document.getElementById("id_number_0") as HTMLInputElement).value;
    expect(v).toBe("123456789012");
    expect(v).not.toContain(" ");
  });

  // ── Test 10: Multi-pilgrim — each row gets its own values ─────────────────
  it("10. Multi-pilgrim: each row gets its own idNumber without cross-contamination", async () => {
    const fixture = buildTTDCardDOM(2);
    document.body.appendChild(fixture);
    const adapter = new RealTTDDOMAdapter();
    const pilgrims: Pilgrim[] = [
      basePilgrim({ id: "p1", fullName: "Rama", idNumber: "111122223333" }),
      basePilgrim({ id: "p2", fullName: "Sita", idType: "passport", idNumber: "A1234567" }),
    ];
    await adapter.fillRows(pilgrims);
    const id0 = (document.getElementById("id_number_0") as HTMLInputElement).value;
    const id1 = (document.getElementById("id_number_1") as HTMLInputElement).value;
    expect(id0).toBe("111122223333");
    expect(id1).toBe("A1234567");
    expect(id0).not.toBe("A1234567");
    expect(id1).not.toBe("111122223333");
  });

  // ── Test 11: findPhotoIdProofControls does NOT return the Gender combobox ──
  it("11. findPhotoIdProofControls does not return the Gender combobox when both are mat-selects", () => {
    const root = document.createElement("div");
    const genderWrapper = makeMatSelect({ formcontrolname: "gender", name: "pilgrimGender" }, "Gender *");
    const proofWrapper = makeMatSelect({ formcontrolname: "photoidproof", name: "pilgrimProof" }, "Photo ID Proof *");
    root.appendChild(genderWrapper);
    root.appendChild(proofWrapper);
    document.body.appendChild(root);

    // Get direct references to the mat-select elements (inside their wrappers)
    const genderMatSel = genderWrapper.querySelector("mat-select") as HTMLElement;
    const proofMatSel = proofWrapper.querySelector("mat-select") as HTMLElement;

    const proofControls = findPhotoIdProofControls(root);

    // The Gender mat-select must NOT be in the proof controls
    expect(proofControls).not.toContain(genderMatSel);
    // The Proof mat-select SHOULD be found
    expect(proofControls.some(el => el === proofMatSel || el.contains(proofMatSel) || proofMatSel.contains(el))).toBe(true);
  });

  // ── Test 12: findPhotoIdProofControls returns the proof combobox ───────────
  it("12. findPhotoIdProofControls returns proof combobox (formcontrolname has proof)", () => {
    const root = document.createElement("div");
    root.appendChild(makeMatSelect({ formcontrolname: "photoidproof", name: "pilgrimProof" }, "Photo ID Proof *"));
    document.body.appendChild(root);
    const proofControls = findPhotoIdProofControls(root);
    expect(proofControls.length).toBeGreaterThan(0);
    expect(proofControls[0].tagName).not.toBe("INPUT");
  });

  // ── Test 13: Missing ID Number field causes correct error ──────────────────
  it("13. RealTTDDOMAdapter reports Photo ID Number error when field is missing", async () => {
    const root = document.createElement("div");
    const heading = document.createElement("h2");
    heading.textContent = "Pilgrim Details";
    root.appendChild(heading);
    const card = document.createElement("div");
    card.className = "pilgrim-card";
    card.setAttribute("data-pilgrim-row", "0");

    // Name
    const ng = document.createElement("div"); ng.className = "field-group";
    const nl = document.createElement("label"); nl.textContent = "Name *"; ng.appendChild(nl);
    ng.appendChild(makeInput({ type: "text", name: "pilgrimName_0", placeholder: "Enter Name" }));
    card.appendChild(ng);

    // Age
    const ag = document.createElement("div"); ag.className = "field-group";
    const al = document.createElement("label"); al.textContent = "Age *"; ag.appendChild(al);
    ag.appendChild(makeInput({ type: "number", name: "pilgrimAge_0", placeholder: "Age" }));
    card.appendChild(ag);

    // Gender mat-select (scoped)
    const genderSel = document.createElement("mat-select");
    genderSel.setAttribute("role", "combobox");
    genderSel.setAttribute("formcontrolname", "gender_0");
    genderSel.style.width = "200px"; genderSel.style.height = "40px"; genderSel.style.display = "block";
    genderSel.getBoundingClientRect = () => ({ width: 200, height: 40, top: 0, bottom: 40, left: 0, right: 200, x: 0, y: 0, toJSON: () => {} } as DOMRect);
    const gg = document.createElement("div"); gg.className = "field-group";
    const gl = document.createElement("label"); gl.textContent = "Gender *"; gg.appendChild(gl);
    gg.appendChild(genderSel); card.appendChild(gg);

    // Proof mat-select (scoped)
    const proofSel = document.createElement("mat-select");
    proofSel.setAttribute("role", "combobox");
    proofSel.setAttribute("formcontrolname", "photoidproof_0");
    proofSel.setAttribute("name", "pilgrimProof_0");
    proofSel.style.width = "200px"; proofSel.style.height = "40px"; proofSel.style.display = "block";
    proofSel.getBoundingClientRect = () => ({ width: 200, height: 40, top: 0, bottom: 40, left: 0, right: 200, x: 0, y: 0, toJSON: () => {} } as DOMRect);
    const pg = document.createElement("div"); pg.className = "field-group";
    const pl = document.createElement("label"); pl.textContent = "Photo ID Proof *"; pg.appendChild(pl);
    pg.appendChild(proofSel); card.appendChild(pg);

    // NO id_number field — intentionally omitted to trigger error

    root.appendChild(card);
    document.body.appendChild(root);

    const adapter = new RealTTDDOMAdapter();
    const result = await adapter.fillRows([basePilgrim({ idNumber: "999988887777" })]);
    expect(result.fieldErrors?.find(e => e.field === "Photo ID Number")).toBeDefined();
    expect(result.filledPilgrims).toBe(0);
  });
});
