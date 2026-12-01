// P185 — برگهٔ S04: هورمونِ بارداری در کارتِ تیروئید، بارداریِ اعلام‌نشده، و ردیفِ «طبیعی»ای که متن خارج از مرز خوانده.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import * as printed from "./printed.js";
import { buildExpertView } from "./expert.js";

const TSH = ["TSH", "0.05", "mIU/L", "0.4 - 4.2"];
const FT4_HIGH = ["Free T4", "2.6", "ng/dL", "0.8 - 1.8"];
const FT4_OK = ["Free T4", "1.2", "ng/dL", "0.8 - 1.8"];
const HCG = ["Beta HCG", "98000", "mIU/mL", ""];
const GLU = ["Fasting Blood Sugar", "96", "mg/dL", "70 - 99"];
const run = (rows, patient = {}) => {
  const e = runEngine({ patient: { sex: "زن", age: "29", ...patient }, tests: rows.map(([name, value, unit, reference]) => ({ name, value, unit, reference: reference || null })) });
  return { e, p: runPatterns(e) };
};
const thyroid = (r) => r.p.findings.find((f) => /^thyroid_hyper/.test(f.pattern));
const GRAVES_COMMON = /شایع‌ترین علت آن بیماری خودایمنی گریوز/;
const GTT = /هورمونِ بارداری \(اچ‌سی‌جی\)/;
const DECLARE = /بدونِ اعلامِ بارداری/;
const warningsOf = (r) => r.p.findings.flatMap((f) => f.warnings ?? []).join(" ");

test("P185-1 بارداریِ اعلام‌شده، هفتهٔ ۱۰: هورمونِ بارداری گفته می‌شود و گریوز «شایع‌ترین» نیست", () => {
  const t = thyroid(run([TSH, FT4_HIGH, HCG], { pregnant: true, gestWeeks: 10 }));
  assert.match(t.must_say, GTT);
  assert.match(t.must_say, /مثل بیماری گریوز/);
  assert.match(t.must_say, /باید زود/);
  assert.doesNotMatch(t.must_say, GRAVES_COMMON);
  assert.doesNotMatch(t.must_say, /تستِ بارداریِ روی همین برگه/);
});

test("P185-2 بی اعلام، با hCGِ مثبت: همان متن به‌شرطِ بارداری، و بی «متی‌مازول»", () => {
  const r = run([TSH, FT4_HIGH, HCG]);
  const t = thyroid(r);
  assert.match(t.must_say, /تستِ بارداریِ روی همین برگه مثبت است\. اگر باردار هستید، /);
  assert.match(t.must_say, GTT);
  assert.doesNotMatch(JSON.stringify(r.p.findings), /متی‌مازول/);
  assert.match(warningsOf(r), DECLARE);
});

test("P185-3 تحت‌بالینی (routine): هورمونِ بارداری هست، «زود» نیست", () => {
  const t = thyroid(run([TSH, FT4_OK], { pregnant: true, gestWeeks: 10 }));
  assert.equal(t.urgency, "routine");
  assert.match(t.must_say, GTT);
  assert.doesNotMatch(t.must_say, /باید زود/);
});

test("P185-4 متنِ پیشین می‌ماند: هفتهٔ ۲۰ به بعد، TPOِ بالا، TRAbِ مثبت، و بی نشانِ بارداری", () => {
  for (const r of [
    run([TSH, FT4_HIGH], { pregnant: true, gestWeeks: 20 }),
    run([TSH, FT4_HIGH, ["Anti TPO", "420", "IU/mL", "< 34"]], { pregnant: true, gestWeeks: 10 }),
    run([TSH, FT4_HIGH, ["TRAb", "12", "IU/L", "< 1.75"]], { pregnant: true, gestWeeks: 10 }),
    run([TSH, FT4_HIGH]),
    run([TSH, FT4_HIGH, HCG], { sex: "مرد" }),
  ]) {
    assert.match(thyroid(r).must_say, GRAVES_COMMON);
    assert.doesNotMatch(thyroid(r).must_say, GTT);
  }
  assert.match(JSON.stringify(run([TSH, FT4_HIGH]).p.findings), /متی‌مازول/);
});

test("P185-5 هشدارِ «اعلامِ بارداری» فقط بی اعلام و در سنی که گزینه‌اش هست", () => {
  assert.doesNotMatch(warningsOf(run([HCG], { pregnant: true })), DECLARE);
  for (const age of ["12", "16", "46"]) assert.doesNotMatch(warningsOf(run([HCG], { age })), DECLARE, age);
  for (const age of ["17", "45"]) assert.match(warningsOf(run([HCG], { age })), DECLARE, age);
  assert.doesNotMatch(warningsOf(run([["Beta HCG", "1", "mIU/mL", ""]])), DECLARE);
});

test("P185-6 قندِ ۹۶ در بارداری: برچسبِ جدول و نمای تخصصی «طبیعی» نیست", () => {
  const { e, p } = run([GLU], { pregnant: true, gestWeeks: 10 });
  assert.deepEqual(printed.notNormalKeys(p), ["GLU_F"]);
  const row = buildExpertView(e, p, null).tests.find((t) => t.engine_range && t.graded?.value === 96);
  assert.equal(row.status_fa, printed.NOT_NORMAL_FA);
});
