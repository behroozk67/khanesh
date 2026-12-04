import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

// ═══ P226 — یافته‌های بات بازبینیِ روزانه (۲۰۲۶-۱۲-۰۴)، هر سه از برگهٔ واقعیِ production ═══
const r = (name, value, unit = "", reference = "", section = null) => ({
  name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}), ...(section ? { section } : {}),
});
const run = (tests, age = 22, sex = "M") => {
  const e = runEngine({ tests, patient: { sex, age } });
  const p = runPatterns(e);
  return { e, ids: p.findings.map((f) => f.rule_id) };
};
const CBC = [r("Hb", 14.2, "g/dL", "11-18"), r("WBC", 6.4, "x10^3/uL", "4-10"), r("PLT", 240, "x10^3/uL", "150-450")];
// نوارِ ادرارِ همان برگه: «Qual»/«Quan» ستونِ نوعِ آزمایش است که OCR در جای واحد خوانده
const STRIP = [r("Specific gravity", "1.026", "Quan", "1.005 - 1.030"), r("Nitrite", "Neg", "Qual", "Negative"), r("Protein", "Neg", "Qual", "Negative")];

test("P226-۱: «Protozoa Cyst: Were not seen» منفی است و یافتهٔ انگل نمی‌سازد", () => {
  for (const v of ["Were not seen", "were not seen.", "Was not seen", "Not seen."]) {
    const { ids } = run([...CBC, r("Character", "Soft", "", "", "Stool"), r("Protozoa Cyst", v, "", "", "Stool")]);
    assert.ok(!ids.includes("stool_parasite_found"), `«${v}» نباید انگل بسازد`);
  }
  const pos = run([...CBC, r("Protozoa Cyst", "Giardia lamblia cyst", "", "", "Stool")]);
  assert.ok(pos.ids.includes("stool_parasite_found"), "کیستِ نام‌دار همچنان یافته است");
});

test("P226-۲: «Leukocyte: Neg» روی نوارِ ادرار همان استرازِ لکوسیتی است، نه «تفسیر نشدند»", () => {
  const neg = run([...STRIP, r("Leukocyte", "Neg", "Qual", "Negative")]);
  assert.ok(!neg.e.unmapped.includes("Leukocyte"));
  assert.equal(neg.e.qual["Leukocyte Esterase"], "Neg");
  const pos = run([...STRIP, r("Leukocyte", "2+", "Qual", "Negative")]);
  assert.equal(pos.e.qual["Leukocyte Esterase"], "2+");
  // بیرون از صفحهٔ ادرار، یا با مقدارِ عددی، همان مسیرِ قبلی (N25: لکوسیتِ خون/شمارشِ میکروسکوپی)
  const cbc = run([...CBC, r("Leukocyte", "Neg")]);
  assert.equal(cbc.e.qual["Leukocyte Esterase"], undefined);
  const count = run([...STRIP, r("Leukocyte", "5-6", "/hpf")]);
  assert.equal(count.e.qual["Leukocyte Esterase"], undefined);
});

test("P226-۳: «Urobilinogen: Normal» با ستونِ «Qual» خوانده می‌شود؛ عدد واحدش را نگه می‌دارد", () => {
  const w = run([...STRIP, r("Urobilinogen", "Normal", "Qual", "Normal")]);
  assert.ok(!w.e.unmapped.includes("Urobilinogen"));
  assert.equal(w.e.qual.Urobilinogen, "Normal");
  const n = run([...STRIP, r("Urobilinogen", "4", "mg/dL")]);
  assert.equal(n.e.qual.Urobilinogen, "4 mg/dL");
});
