// بازبینیِ جامعِ ۲۰۲۶-۱۲-۰۳ (بازبینِ کد + بازبینِ پزشکی روی P216–P221): هر تست روی c7edeec قرمز بود.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, unreadOutOfRange } from "./prompt.js";
import { cfuOf } from "./patterns_coverage_gaps.js";

const row = (name, value, unit, reference, section) => ({ name, value, unit, reference, section });
const UA = (sec = "Urine Analysis") => [row("Nitrite", "Negative", "", "Negative", sec), row("Leukocyte Esterase", "2+", "", "Negative", sec),
  row("WBC", "25-30", "/HPF", "0 - 5", sec)];
const run = (tests, patient = { age: 28, sex: "F" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);

test("R1203-1: «No contamination, no growth» آلوده نیست؛ «Mixed growth» هنوز آلوده است", () => {
  for (const v of ["No contamination, no growth", "Culture negative, not contaminated", "No growth, no contaminants"]) {
    const { p } = run([...UA(), row("Culture", v, "", "", "Urine Culture")]);
    assert.doesNotMatch(f(p, "uti_pattern").headline, /آلوده/, v);
    assert.doesNotMatch(f(p, "urine_culture_result")?.must_say ?? "", /مخلوط\/آلوده/, v);
  }
  for (const v of ["Mixed growth", "Non-pathogenic contaminants"]) {
    const { p } = run([...UA(), row("Culture", v, "", "", "Urine Culture")]);
    assert.match(f(p, "uti_pattern").headline, /آلوده/, v);
  }
});

test("R1203-2: «CFU/L» به میلی‌لیتر برگردانده می‌شود", () => {
  assert.equal(cfuOf("10^7 CFU/L").n, 1e4);
  assert.equal(cfuOf("> 100000 CFU/mL").n, 1e5);
});

test("R1203-3: بارداری با کلنیِ زیرِ ۱۰⁵ — «درمان می‌شود» کنارِ «قابلِ‌توجه نیست» نمی‌آید؛ ۱۰⁵ هنوز می‌آید", () => {
  const preg = { age: 28, sex: "F", pregnant: true };
  const cult = (n) => [row("Culture", "E. coli", "", "", "Urine Culture"), row("Colony Count", n, "CFU/mL", "", "Urine Culture")];
  const lo = f(run(cult("50000"), preg).p, "urine_culture_result").must_say;
  assert.doesNotMatch(lo, /حتی بدونِ علامت درمان می‌شود/);
  const hi = f(run(cult("> 100000"), preg).p, "urine_culture_result").must_say;
  assert.match(hi, /حتی بدونِ علامت درمان می‌شود/);
});

test("R1203-4: کاندیدا در کشتِ ادرار «باکتریوری» و «آنتی‌بیوگرام» نیست", () => {
  const { p } = run([row("Culture", "Candida albicans", "", "", "Urine Culture"), row("Colony Count", "> 100000", "CFU/mL", "", "Urine Culture")], { age: 60, sex: "F" });
  const c = f(p, "urine_culture_result");
  const text = [c.must_say, ...(c.warnings ?? [])].join(" ");
  assert.doesNotMatch(text, /باکتریوری|آنتی‌بیوگرام|باکتریِ قابلِ‌توجه/, text);
  assert.match(c.must_say, /قارچ/);
});

test("R1203-5: کلسی‌تونینِ > ۱۰۰ — جمع‌بندی ارجاعِ تخصصی می‌گوید، نه دلگرمیِ عمومی", () => {
  const { e, p } = run([{ name: "Calcitonin", value: "450", unit: "pg/mL", reference: "< 10" }], { age: 45, sex: "F" });
  const s = engineSummary(e, p);
  assert.match(s, /ارزیابیِ تخصصی/, s);
  assert.doesNotMatch(s, /در بیماری‌های خوش‌خیم هم دیده می‌شود/, s);
});

test("R1203-6: بازهٔ «150.000-450.000» (نقطهٔ هزارگان) پلاکتِ ۲۵۰۰۰۰ را «بیرون از بازه» نمی‌کند؛ ۱.۰۰۵–۱.۰۳۰ هنوز سنجیده می‌شود", () => {
  assert.deepEqual(unreadOutOfRange(["X"], [{ name: "X", value: "250000", reference: "150.000-450.000" }]), []);
  assert.equal(unreadOutOfRange(["Y"], [{ name: "Y", value: "1.040", reference: "1.005 - 1.030" }]).length, 1);
});
