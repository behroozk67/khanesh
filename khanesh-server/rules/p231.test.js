// P231: برگهٔ جنسِ دیگر با پروفایل (کاربر «ادامه بده» زده) — قاعده‌های محورِ جنسی حکم نمی‌دهند.
//   بازپخشِ برگهٔ واقعی: پروفایل «مرد ۴۶»، برگه «زن»، تستوسترون ۰٫۴۰ ng/ml (بازهٔ چاپیِ زنانه)؛
//   موتور با بازهٔ مرد «کمبودِ تستوسترون» می‌ساخت. مقدار از برگهٔ جنسِ دیگر آمده است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { renderGroupedMustSay } from "./groups.js";

const row = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });
const fires = (p, id) => p.findings.some((f) => f.pattern === id);

test("P231-۱ — مرد/برگهٔ زن: تستوسترونِ پایین حکمِ کمبود نمی‌گیرد؛ بی‌مغایرت همان قبلی", () => {
  const tests = [row("Testosterone", "0.40", "ng/ml", "0.084 - 0.481")];
  const mixed = runEngine({ tests, patient: { sex: "مرد", age: 46 }, sheetSex: "زن" });
  assert.equal(mixed.sheetSex, "F");
  assert.ok(!fires(runPatterns(mixed), "male_gonadal_axis"), "با برگهٔ زن نباید کمبودِ تستوسترون بسازد");
  const same = runEngine({ tests, patient: { sex: "مرد", age: 46 } });
  assert.ok(fires(runPatterns(same), "male_gonadal_axis"), "رفتارِ پیشین بی‌مغایرت");
});

test("P231-۲ — زن/برگهٔ مرد: محورِ تخمدان (AMH) حکم نمی‌دهد؛ بی‌مغایرت همان قبلی", () => {
  const tests = [row("AMH", "0.5", "ng/mL", "")];
  const mixed = runEngine({ tests, patient: { sex: "زن", age: 30 }, sheetSex: "مرد" });
  assert.ok(!fires(runPatterns(mixed), "amh_level"));
  const same = runEngine({ tests, patient: { sex: "زن", age: 30 } });
  assert.ok(fires(runPatterns(same), "amh_level"));
});

test("P231-۳ — عنوانِ گروهِ باروری «بارداری» را به مرد نسبت نمی‌دهد", () => {
  const tests = [row("Testosterone", "0.40", "ng/ml", "0.084 - 0.481")];
  const p = runPatterns(runEngine({ tests, patient: { sex: "مرد", age: 46 } }));
  const text = renderGroupedMustSay(p.findings);
  assert.match(text, /هورمون‌های جنسی/);
  assert.doesNotMatch(text, /بارداری/);
});
