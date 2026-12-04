// P224 (برگهٔ S33، ۲۰۲۶-۱۲-۰۴): «ایراد سی و سه اصلاح کن». کریستالِ سنگ کنارِ خونِ ادرارِ همین برگه: شرطِ «اگر … خون در ادرار
// دارید» نه، تکرارِ دومِ آزمایشِ ادرار نه، «تکرار این موارد: ادرار» ⇒ «آزمایش ادرار»، و جملهٔ مایعات (NIDDK) برای اسید اوریک/اگزالات.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations, condenseRecommendations } from "./prompt.js";

const row = (name, value, unit, reference, section) => ({ name, value, unit, reference, section });
const U = "Urine Analysis", B = "Biochemistry";
const run = (tests, patient = { age: 42, sex: "M" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);
const S33 = () => [row("Specific Gravity", "1.030", "", "1.005 - 1.030", U), row("pH", "5.0", "", "5.0 - 8.0", U), row("Blood", "2+", "", "Negative", U),
  row("RBC", "15-20", "/HPF", "0 - 2", U), row("WBC", "2-4", "/HPF", "0 - 5", U), row("Nitrite", "Negative", "", "Negative", U),
  row("Crystals", "Uric Acid (Many)", "", "", U), row("Uric Acid", "8.9", "mg/dL", "3.5 - 7.2", B), row("Calcium", "9.6", "mg/dL", "8.6 - 10.2", B),
  row("Creatinine", "1.1", "mg/dL", "0.7 - 1.3", B), row("Urea", "34", "mg/dL", "15 - 45", B)];
const FLUIDS = /نوشیدنِ مایعاتِ کافی، بیشتر آب، مهم‌ترین کار برای پیشگیری از سنگِ کلیه است، مگر اینکه پزشک گفته باشد مایعات را محدود کنید/;

test("P224-1: S33 — خونِ ادرار روی برگه ⇒ شرطِ «یا خون در ادرار» نه؛ فقط یک تکرارِ آزمایشِ ادرار", () => {
  const { e, p } = run(S33());
  assert.ok(f(p, "hematuria_pattern"));
  const all = condenseRecommendations(buildEngineRecommendations(p, e)).join(" | ");
  assert.ok(!/یا خون در ادرار دارید/.test(all), all);
  assert.match(all, /اگر دردِ پهلو دارید، زودتر مراجعه کنید/);
  assert.ok(!/کامل ادرار.{0,12}— تکرار پس از چند روز/.test(all), all);
  assert.match(all, /تکرار این موارد را بخواهد: آزمایش ادرار\./);
  const c = f(p, "urine_crystals").must_say;
  assert.match(c, /کنارِ خونی که در همین ادرار دیده شده، پزشک احتمالِ سنگ را هم در نظر می‌گیرد/);
  assert.match(c, FLUIDS);
});

test("P224-2: خون روی برگه ولی یافتهٔ خون به سیلندرِ گلبولِ قرمز واگذار شده ⇒ باز هم شرطِ «خون در ادرار» نه", () => {
  const { e, p } = run([row("Blood", "2+", "", "Negative", U), row("RBC", "15-20", "/HPF", "0 - 2", U), row("Casts", "RBC Cast (Few)", "", "", U),
    row("Crystals", "Uric Acid (Many)", "", "", U)]);
  assert.ok(!f(p, "hematuria_pattern"));
  const all = buildEngineRecommendations(p, e).join(" | ");
  assert.ok(!/یا خون در ادرار دارید/.test(all), all);
});

test("P224-5: نوارِ مثبت، میکروسکوپ بی‌گلبول ⇒ کریستال «خونی که دیده شده» نمی‌گوید؛ شرطِ «خون در ادرار» هم نه", () => {
  const { e, p } = run([row("Blood", "2+", "", "Negative", U), row("RBC", "0-1", "/HPF", "0 - 2", U), row("Crystals", "Uric Acid (Many)", "", "", U)]);
  assert.ok(f(p, "hematuria_pattern"));
  assert.ok(!/خونی که در همین ادرار دیده شده/.test(f(p, "urine_crystals").must_say));
  assert.ok(!/یا خون در ادرار دارید/.test(buildEngineRecommendations(p, e).join(" | ")));
});

test("P224-3: بی‌خون ⇒ همان شرط و همان تکرار؛ مایعات فقط برای اسید اوریک/اگزالات، نه تریپل‌فسفات", () => {
  const { e, p } = run([row("Crystals", "Ca Oxalate (Few)", "", "", U)]);
  const all = buildEngineRecommendations(p, e).join(" | ");
  assert.match(all, /اگر دردِ پهلو یا خون در ادرار دارید/);
  assert.match(all, /کامل ادرار.{0,12}— تکرار پس از چند روز/);
  assert.match(f(p, "urine_crystals").must_say, FLUIDS);
  const { p: q } = run([row("Crystals", "Triple Phosphate (Few)", "", "", U)]);
  assert.ok(!FLUIDS.test(f(q, "urine_crystals").must_say));
});

test("P224-4: «تکرار این موارد» — «آزمایش» فقط برای نامِ خالیِ نمونه می‌ماند", () => {
  const out = condenseRecommendations(["درخواست تکرار آزمایش ادرار از پزشک", "درخواست تکرار آزمایش پتاسیم از پزشک", "درخواست آزمایش کشت ادرار از پزشک"]);
  assert.match(out[0], /تکرار این موارد را بخواهد: آزمایش ادرار، پتاسیم\./);
  // زن در سنِ قاعدگی: پیشنهاد «… (در خانم‌ها …)» دارد؛ «قند خون» و «خونِ مخفی» نامِ خالیِ نمونه نیستند.
  const w = condenseRecommendations(["درخواست تکرار آزمایش ادرار (در خانم‌ها بهتر است خارج از دوره قاعدگی) از پزشک",
    "درخواست تکرار آزمایش قند خون از پزشک", "درخواست آزمایش کشت ادرار از پزشک"]);
  assert.match(w[0], /تکرار این موارد را بخواهد: آزمایش ادرار \(در خانم‌ها بهتر است خارج از دوره قاعدگی\)، قند خون\./);
});
