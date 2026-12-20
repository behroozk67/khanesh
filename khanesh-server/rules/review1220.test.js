import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const run = (tests, patient) => {
  const e = runEngine({ tests, patient });
  const p = runPatterns(e);
  return { e, p };
};

test("R1220-1: شیرخوار ۹ ماهه — بازهٔ بزرگسال چاپی LYM#/MON# نباید بر بازهٔ اطفال غلبه کند و viral_lymphocytosis کاذب بدهد", () => {
  const { e, p } = run([
    { name: "WBC", value: "13.57", unit: "10^3/uL", reference: "4-10.5" },
    { name: "LYM#", value: "9.1", unit: "10^3/uL", reference: "1.3-4" },
    { name: "MON#", value: "1.6", unit: "10^3/uL", reference: "0.15-0.7" },
    { name: "LYM%", value: "66.9", unit: "%", reference: "21-40" },
    { name: "MON%", value: "11.5", unit: "%", reference: "1-10" },
    { name: "RBC", value: "5.89", unit: "10^6/uL", reference: "4.1-5.3" },
    { name: "HGB", value: "10.1", unit: "g/dL", reference: "11-14" },
    { name: "MCV", value: "52.5", unit: "fL", reference: "70-84" },
  ], { sex: "M", age: 0.75 });
  const lym = e.graded.find((g) => g.test === "LYMPH_ABS");
  const mon = e.graded.find((g) => g.test === "MONO_ABS");
  assert.ok(lym && !lym.abnormal, `LYMPH_ABS 9100 باید در شیرخوار ۹ ماهه طبیعی باشد: ${JSON.stringify(lym)}`);
  assert.equal(lym.range, "4000–10000");
  assert.ok(mon && mon.abnormal && mon.range === "300–1100", `MONO_ABS باید با بازه اطفال 300–1100 سنجیده شود: ${JSON.stringify(mon)}`);
  assert.ok(!p.findings.some((f) => f.pattern === "viral_lymphocytosis"), "نباید الگوی viral_lymphocytosis صادر شود");
});

test("R1220-2: شیرخوار ۹ ماهه — کم‌خونی میکروسیتیک با منتزر < ۱۳ نباید بدون توضیح به تالاسمی نسبت داده شود", () => {
  const { p } = run([
    { name: "RBC", value: "5.89", unit: "10^6/uL", reference: "4.1-5.3" },
    { name: "HGB", value: "10.1", unit: "g/dL", reference: "11-14" },
    { name: "HCT", value: "30.9", unit: "%", reference: "33-41" },
    { name: "MCV", value: "52.5", unit: "fL", reference: "70-84" },
    { name: "MCH", value: "17.1", unit: "pg", reference: "22-30" },
  ], { sex: "M", age: 0.75 });
  const f = p.findings.find((x) => x.pattern === "microcytic_thal_likely");
  assert.ok(f, "یافتهٔ کم‌خونی میکروسیتیک باید حاضر باشد");
  assert.match(f.must_say, /شیرخوارِ زیرِ یک سال/);
  assert.match(f.must_say, /کمبودِ آهن شایع‌ترین علت/);
  assert.doesNotMatch(f.must_say, /بیشتر به سمت صفت تالاسمی می‌خورد/);
});

test("R1220-3: T4 با واحد چاپی متناقض ng/ml و بازه 4.4-11.7 نباید بگوید «واحدش روی برگه چاپ نشده»", () => {
  const { p } = run([
    { name: "T4", value: "7.1", unit: "ng/ml", reference: "4.4-11.7" },
    { name: "TSH", value: "0.31", unit: "mIU/L", reference: "0.36-6.3" },
  ], { sex: "M", age: 24 });
  const f = p.findings.find((x) => x.pattern === "unit_unknown_values");
  assert.ok(f, "یافتهٔ unit_unknown_values باید ساخته شود");
  assert.doesNotMatch(f.must_say, /واحدش روی برگه چاپ نشده/);
  assert.match(f.must_say, /ng\/ml/);
});

test("R1220-4: نسبت R ≤ 2 وقتی ALP طبیعی است نباید الگوی مسیر خروج صفرا اعلام کند", () => {
  const { p } = run([
    { name: "SGPT", value: "47", unit: "U/L", reference: "Up to 41" },
    { name: "SGOT", value: "14", unit: "U/L", reference: "<37" },
    { name: "ALP", value: "177", unit: "U/L", reference: "Male: 80-306" },
  ], { sex: "M", age: 24 });
  const f = p.findings.find((x) => x.rule_id === "liver_pattern" || x.pattern === "liver_pattern");
  assert.ok(f, "یافتهٔ liver_pattern باید حاضر باشد");
  assert.doesNotMatch(f.must_say, /مسیر خروج صفرا/);
});

test("R1220-5: نام‌های مستعار Calcium total، CRP Quantitave و CRP qualitive نگاشت می‌شوند", () => {
  const r1 = run([
    { name: "Calcium total", value: "9.9", unit: "mg/dl", reference: "8.5-10.5" },
    { name: "CRP Quantitave", value: "2.1", unit: "mg/l", reference: "<6" },
  ], { sex: "M", age: 24 });
  assert.ok(r1.e.graded.some((g) => g.test === "CA"), "Calcium total باید به CA نگاشت شود");
  assert.ok(r1.e.graded.some((g) => g.test === "CRP_Q"), "CRP Quantitave باید به CRP_Q نگاشت شود");

  const r2 = run([
    { name: "CRP qualitive", value: "Negative" },
  ], { sex: "M", age: 24 });
  assert.ok(!r2.e.unmapped?.includes("CRP qualitive"), "CRP qualitive نباید در unmapped باشد");
});
