// P220 (برگهٔ S31، ۲۰۲۶-۱۲-۰۳): «Culture: E. coli» و «Colony Count: > 100000» زیرِ «Urine Culture» نشناخته می‌ماندند و همان کشت دوباره خواسته می‌شد.
// قاعدهٔ کشتِ ادرار بر پایهٔ IDSA 2019 و EAU 2026 (≥10⁵ CFU/mL؛ باکتریوریِ بی‌علامت؛ بارداری؛ پیش از عملِ ادراری).
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, buildEngineRecommendations } from "./prompt.js";
import { cfuOf } from "./patterns_coverage_gaps.js";

const row = (name, value, unit, reference, section) => ({ name, value, unit, reference, section });
const UA = (sec = "Urine Analysis") => [row("Appearance", "Cloudy", "", "Clear", sec), row("Nitrite", "Positive", "", "Negative", sec),
  row("Leukocyte Esterase", "2+", "", "Negative", sec), row("WBC", "25-30", "/HPF", "0 - 5", sec), row("RBC", "4-6", "/HPF", "0 - 2", sec),
  row("Bacteria", "Many", "", "Not Seen", sec), row("Epithelial Cells", "1-2", "/HPF", "", sec)];
const CULT = (count = "> 100000", sec = "Urine Culture") => [row("Culture", "E. coli", "", "", sec), row("Colony Count", count, "CFU/mL", "", sec)];
const run = (tests, patient = { age: 28, sex: "F" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);

test("P220-1: S31 — کشت خوانده می‌شود؛ جمع‌بندی از کشت؛ کشتِ دوباره خواسته نمی‌شود؛ یک هشدارِ آنتی‌بیوتیک", () => {
  const { e, p } = run([...UA(), ...CULT()]);
  assert.deepEqual(e.unmapped, []);
  const c = f(p, "urine_culture_result");
  assert.match(c.must_say, /^کشتِ ادرار «E\. coli» با تعدادِ کلنیِ «> 100000 CFU\/mL» گزارش شده است/);
  assert.match(c.must_say, /با عفونتِ ادراری هم‌خوان است/);
  assert.equal(engineSummary(e, p), "کشتِ ادرار رشدِ «E. coli» با تعدادِ کلنیِ «> 100000 CFU/mL» را نشان می‌دهد و آزمایشِ ادرار هم نشانه‌های عفونت دارد؛ این با عفونتِ ادراری هم‌خوان است.");
  const recs = buildEngineRecommendations(p, e);
  assert.ok(!recs.some((s) => /درخواست آزمایش کشت ادرار|: کشت ادرار/.test(s)), recs.join(" | "));
  assert.equal(recs.filter((s) => /خودسرانه آنتی‌بیوتیک/.test(s)).length, 1, recs.join(" | "));
  assert.doesNotMatch(f(p, "uti_pattern").must_say, /گاهی کشت ادرار/);
  assert.match(f(p, "uti_pattern").must_say, /کدر بودنِ ظاهرِ ادرار/);
});

test("P220-6: بازبینی — کشتِ آلوده (S32) ⇒ متنِ عفونت نمی‌گوید کشت نوعِ باکتری را مشخص کرده", () => {
  const { p } = run([...UA(), row("Culture", "Mixed growth", "", "", "Urine Culture")]);
  // P223 (مورد ۲): متنِ چاپ‌شدهٔ کشت نقل می‌شود؛ قابِ «آلوده» می‌ماند.
  assert.match(p.findings.find((x) => x.rule_id === "urine_culture_result").must_say, /^کشتِ ادرار «Mixed growth» گزارش شده؛ .*آلوده شده/);
  assert.doesNotMatch(f(p, "uti_pattern").must_say, /نوعِ باکتری را مشخص/);
  assert.match(f(p, "uti_pattern").must_say, /نتیجهٔ کشتِ ادرارِ همین برگه در کنارش آمده است/);
});

test("P220-7: بازبینی (S32 روی سرور) — نیتریتِ منفی + کشت روی برگه ⇒ ردیفِ «Bacteria» در متنِ عفونت نام برده می‌شود", () => {
  const sec = "Urine Analysis";
  const { p } = run([row("Nitrite", "Negative", "", "Negative", sec), row("Leukocyte Esterase", "1+", "", "Negative", sec),
    row("WBC", "8-10", "/HPF", "0 - 5", sec), row("Bacteria", "Moderate", "", "", sec), row("Epithelial Cells", "Many", "/HPF", "", sec),
    row("Culture", "Mixed growth", "", "", "Urine Culture")], { age: 35, sex: "F" });
  assert.match(f(p, "uti_pattern").must_say, /باکتریِ گزارش‌شده در میکروسکوپِ ادرار/);
  const { p: p2 } = run([...UA(), ...CULT()]);   // نیتریتِ مثبت خودش «باکتریایی» را می‌گوید ⇒ جملهٔ دوم نه
  assert.doesNotMatch(f(p2, "uti_pattern").must_say, /باکتریِ گزارش‌شده/);
});

test("P220-2: خون در ادرار کنارِ عفونت — متنِ «شایع در عفونت؛ پس از درمان»، بی تصویربرداری و کشت", () => {
  const { e, p } = run([...UA(), ...CULT()]);
  assert.equal(f(p, "hematuria_pattern").must_say, "در عفونتِ ادراری دیدنِ گلبولِ قرمز در ادرار شایع است. اگر پس از درمانِ عفونت هم در آزمایشِ ادرار ادامه داشت، پزشک علت‌های دیگر را بررسی می‌کند.");
  assert.ok(!buildEngineRecommendations(p, e).some((s) => /تصویربرداری/.test(s)));
  const alone = run([row("RBC", "8-10", "/HPF", "0 - 2", "Urine Analysis"), row("Nitrite", "Negative", "", "Negative", "Urine Analysis")]);
  assert.match(f(alone.p, "hematuria_pattern").must_say, /سنگ کلیه/, "بی عفونت متنِ قبلی");
});

test("P220-3: باکتریوریِ ≥10⁵ بی نشانهٔ عفونت — زنِ غیرباردار: «معمولاً درمان نمی‌خواهد» + نمونهٔ دوم؛ باردار: «درمان می‌شود»", () => {
  const neg = [row("Nitrite", "Negative", "", "Negative", "Urine Analysis")];
  const w = f(run([...neg, ...CULT("10^5")]).p, "urine_culture_result").must_say;
  assert.match(w, /باکتریوریِ بی‌علامت/);
  assert.match(w, /نمونهٔ دوم لازم است و در زنِ غیرباردار معمولاً درمان نمی‌خواهد/);
  const pg = run([...neg, ...CULT()], { age: 30, sex: "F", pregnant: true });
  const pc = f(pg.p, "urine_culture_result");
  assert.match(pc.must_say, /در بارداری، باکتری در ادرار حتی بدونِ علامت درمان می‌شود/);
  assert.doesNotMatch(pc.must_say, /معمولاً درمان نمی‌خواهد/);
  assert.equal(pc.action, "این هفته با پزشک یا مامای خود مطرح کنید.");
  const m = f(run([...neg, ...CULT()], { age: 50, sex: "M" }).p, "urine_culture_result").must_say;
  assert.doesNotMatch(m, /نمونهٔ دوم|معمولاً درمان نمی‌خواهد/);
});

test("P220-4: تعدادِ کلنیِ زیرِ ۱۰⁵ «قابلِ‌توجه» نیست؛ «< 1000» تنها منفی است؛ سرتیترِ کشتِ خون ادرار نمی‌شود", () => {
  assert.match(f(run([...UA(), ...CULT("20,000")]).p, "urine_culture_result").must_say, /کمتر از ۱۰۰٬۰۰۰/);
  const only = f(run([row("Colony Count", "< 1000", "CFU/mL", "", "Urine Culture")]).p, "urine_culture_result");
  assert.equal(only.urgency, "routine");
  assert.ok(only.minor_line);
  const blood = run(CULT("> 100000", "Blood Culture"));
  assert.deepEqual(blood.e.unmapped, ["Culture", "Colony Count"]);
});

test("P220-5: cfuOf", () => {
  for (const [s, n, cmp] of [["> 100000", 1e5, ">"], ["100,000 CFU/mL", 1e5, null], ["10^5", 1e5, null], ["10⁵", 1e5, null], ["1×10^5", 1e5, null],
    ["2 x 10^4", 2e4, null], ["< 1000", 1000, "<"], ["بیش از ۱۰۰۰۰۰", 1e5, ">"], ["100.000 CFU/ml", 1e5, null], ["> 100 000", 1e5, ">"]]) assert.deepEqual(cfuOf(s), { n, cmp }, s);
  assert.equal(cfuOf("E. coli"), null);
});
