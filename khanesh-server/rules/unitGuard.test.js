import test from "node:test";
import assert from "node:assert/strict";
import { ADULT_REFS, getUnit } from "./refs.js";
import { unitAllowed, hasUnitRule, isUnitGuardTarget, looksLikeUnitToken } from "./unitGuard.js";

const UNITLESS = new Set(["INR", "PH", "SEMEN_PH"]);

test("every reference-table marker has an explicit unit policy", () => {
  for (const key of Object.keys(ADULT_REFS)) {
    assert.equal(hasUnitRule(key), !UNITLESS.has(key), key);
  }
});

test("every canonical unit is accepted and an unrelated unit is rejected", () => {
  for (const key of Object.keys(ADULT_REFS)) {
    if (!hasUnitRule(key)) continue;
    const canonical = getUnit(key);
    if (canonical) assert.equal(unitAllowed(key, canonical), true, `${key}=${canonical}`);
    assert.equal(unitAllowed(key, "definitely-not-a-unit"), false, key);
  }
});

test("the guarded markers, not the conversion/print-only ones, get the new row-level guard", () => {
  for (const key of ["FSH", "LH", "PDW", "RDW_CV", "P_LCR", "RBC", "TSH", "FERRITIN"]) {
    assert.equal(isUnitGuardTarget(key), true, key);
  }
  for (const key of ["K", "WBC", "PLT", "T3", "CRP_Q", "HCT", "ALDO"]) {
    assert.equal(isUnitGuardTarget(key), false, key);
  }
});

test("valid, equivalent, and incompatible printed units", () => {
  const cases = [
    ["FSH", "mIU/mL", true], ["FSH", "IU/L", true], ["FSH", "ng/mL", false], ["FSH", "IU/mL", false],
    ["LH", "mIU/mL", true], ["LH", "ng/mL", false],
    ["PDW", "fL", true], ["PDW", "%", true], ["PDW", "mcg/L", false],
    ["RDW_CV", "%", true], ["RDW_CV", "mcg/L", false], ["RDW_CV", "fL", false],
    ["P_LCR", "%", true], ["P_LCR", "mcg/L", false], ["P_LCR", "10³/L", false],
    ["RBC", "10*6/µL", true], ["RBC", "Mil/µL", true], ["RBC", "x1000000/µl", true], ["RBC", "10^3/µL", false], ["RBC", "%", false],
    ["WBC", "10*3/µL", true], ["WBC", "10^9/L", true], ["WBC", "/Cumm", true], ["WBC", "µL", false],
    ["PLT", "10*3/µL", true], ["PLT", "1000/µL", true], ["PLT", "10*3", false],
    ["HCT", "%", true], ["HCT", "Per Cent", true], ["HCT", "L/L", true], ["HCT", "mg/dL", false],
    ["MCHC", "g/dL", true], ["MCHC", "%", true], ["MCHC", "g/L", true], ["MCHC", "mg/L", false],
    ["TSH", "µIU/mL", true], ["TSH", "mIU/L", true], ["TSH", "mIU/mL", false], ["TSH", "ml/12 hrs", false],
    ["FERRITIN", "ng/mL", true], ["FERRITIN", "µg/L", true], ["FERRITIN", "mg/dL", false],
    ["DDIMER", "mg/L FEU", true], ["DDIMER", "µg/mL FEU", true], ["DDIMER", "ng/mL", true], ["DDIMER", "ml/12 hrs", false],
    ["AMH", "ng/mL", true], ["AMH", "pmol/L", true], ["LPA", "mg/dL", true], ["LPA", "nmol/L", true],
    ["ZPP", "µmol/mol heme", true], ["ZPP", "µg/dL", true], ["STFR", "nmol/L", true],
    ["MMA", "nmol/L", true], ["IGF1", "nmol/L", true], ["HBA1C", "mmol/mol", true], ["HBA1C", "KU/L", false],
    ["PCT_SEPSIS", "ng/mL", true], ["PCT_SEPSIS", "mcg/L", true], ["PCT_SEPSIS", "U/L", false],
  ];
  for (const [key, unit, want] of cases) assert.equal(unitAllowed(key, unit), want, `${key} ${unit}`);
});

test("values notes after the number are not turned into units", () => {
  assert.equal(looksLikeUnitToken("fasting"), false);
  assert.equal(looksLikeUnitToken("isomorphic"), false);
  assert.equal(looksLikeUnitToken("ng/mL"), true);
  assert.equal(looksLikeUnitToken("10*6/µL"), true);
  assert.equal(looksLikeUnitToken("mcg/L"), true);
  assert.equal(looksLikeUnitToken("µL"), true);
});
