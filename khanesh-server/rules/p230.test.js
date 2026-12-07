// P230: نام‌های بلندِ LDL و GGT روی برگه‌های واقعیِ production (بات‌بازبینی ۲۰۲۶-۱۲-۰۶) خوانده نمی‌شدند.
//   «LOW DENSITY LIPOPROTEIN(LDL)» با ۱۳۲ و ۱۶۵ و «GAMMA GLUTAMYL TRANSFERASE» با ۵۵ در «تفسیر نشدند»
//   می‌ماندند؛ متنِ چربی هم می‌گفت «LDL روی این برگه نیست» در حالی که همان ردیف با عدد چاپ شده بود.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine, keyForName } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const row = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });

test("P230-۱ — «LOW DENSITY LIPOPROTEIN(LDL)» نگاشت می‌شود و متنِ چربی دیگر «روی این برگه نیست» نمی‌گوید", () => {
  assert.equal(keyForName("LOW DENSITY LIPOPROTEIN(LDL)"), "LDL");
  assert.equal(keyForName("LOW DENSITY LIPOPROTEIN"), "LDL");
  const e = runEngine({
    tests: [row("CHOLESTEROL", 225, "mg/dl", "<200"), row("HDL", 59, "mg/dl", ">50"),
      row("TRIGLYCERIDE", 75, "mg/dl", "<150"), row("LOW DENSITY LIPOPROTEIN(LDL)", 132, "mg/dl", "<130")],
    patient: { sex: "مرد", age: 46 },
  });
  const ldl = e.graded.find((x) => x.test === "LDL");
  assert.ok(ldl, "LDL باید درجه‌بندی شود");
  assert.equal(ldl.value, 132);
  assert.equal(ldl.abnormal, true);
  assert.ok(!e.unmapped.includes("LOW DENSITY LIPOPROTEIN(LDL)"));
  const f = runPatterns(e).findings.find((x) => x.pattern === "dyslipidemia");
  assert.ok(f, "dyslipidemia باید فعال باشد");
  assert.doesNotMatch(f.must_say, /LDL\) روی این برگه نیست/);
  assert.match(f.must_say, /LDL\) 132/);
});

test("P230-۲ — «GAMMA GLUTAMYL TRANSFERASE» درجه‌بندی می‌شود و ggt_isolated را فعال می‌کند", () => {
  assert.equal(keyForName("GAMMA GLUTAMYL TRANSFERASE"), "GGT");
  const e = runEngine({ tests: [row("GAMMA GLUTAMYL TRANSFERASE", 55, "U/L", "9-52")],
    patient: { sex: "مرد", age: 46 } });
  const ggt = e.graded.find((x) => x.test === "GGT");
  assert.ok(ggt, "GGT باید درجه‌بندی شود");
  assert.equal(ggt.value, 55);
  assert.equal(ggt.abnormal, true);
  assert.ok(!e.unmapped.includes("GAMMA GLUTAMYL TRANSFERASE"));
  assert.ok(runPatterns(e).findings.some((x) => x.pattern === "ggt_isolated"), "ggt_isolated");
});
