// specs/029 (P176) — بارداریِ اعلام‌شده (Tietz فصل ۴۴). هر آزمون روی HEADِ پیش از تغییر قرمز بود (N10).
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const t = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });
const u = (name, value) => ({ name, value: String(value), section: "Urinalysis" });
function run(tests, patient = {}) {
  const e = runEngine({ patient: { sex: "F", age: 29, pregnant: true, ...patient }, tests });
  const p = runPatterns(e);
  const ids = p.findings.map((f) => f.rule_id);
  const text = JSON.stringify(p.findings);
  return { e, p, ids, text, f: (id) => p.findings.find((x) => x.rule_id === id) };
}

test("W1 — هفتهٔ ۳۷، بیلی‌روبین ۷٫۲ با AST/ALT بالا ⇒ اورژانسِ زنان، بی «ژیلبر»", () => {
  const r = run([t("Bilirubin Total", 7.2, "mg/dL", "0.2-1.2"), t("AST", 180, "U/L", "5-40"), t("ALT", 140, "U/L", "5-40")], { gestWeeks: 37 });
  assert.equal(r.p.overall_urgency, "emergency");
  assert.equal(r.f("pregnancy_liver")?.urgency, "emergency");
  assert.doesNotMatch(r.text, /ژیلبر/);
  assert.match(r.f("pregnancy_liver").action, /اورژانسِ زنان/);
});

test("W2/Story 2.6 — همان برگه با قندِ ۴۸: هر دو اورژانس می‌آیند", () => {
  const r = run([t("Bilirubin Total", 7.2, "mg/dL", "0.2-1.2"), t("AST", 180, "U/L", "5-40"), t("ALT", 140, "U/L", "5-40"), t("FBS", 48, "mg/dL", "70-100")], { gestWeeks: 37 });
  assert.ok(r.ids.includes("hypoglycemia") && r.f("pregnancy_liver")?.urgency === "emergency");
  assert.match(buildEngineRecommendations(r.p, r.e).join(" "), /اورژانس/);
});

test("W3 — کراتینینِ ۱٫۳ در هفتهٔ ۲۸ ⇒ soon، بی «عضله/گوشت/ورزش»؛ هفتهٔ ۱۲ ⇒ this_week بی نامِ پره‌اکلامپسی", () => {
  const r = run([t("Creatinine", 1.3, "mg/dL", "0.5-1.1")], { gestWeeks: 28 });
  assert.equal(r.f("pregnancy_preeclampsia_labs")?.urgency, "soon");
  assert.ok(!r.ids.includes("kidney"));
  assert.doesNotMatch(r.text, /گوشت|ورزش|عضلانی/);
  const early = run([t("Creatinine", 1.3, "mg/dL", "0.5-1.1")], { gestWeeks: 12 });
  assert.equal(early.f("pregnancy_preeclampsia_labs")?.urgency, "this_week");
  assert.doesNotMatch(early.text, /پره‌اکلامپسی|گوشت|ورزش/);
});

test("W4 — پلاکتِ ۹۰ هزار در هفتهٔ ۳۴ ⇒ soon و پزشکِ زنان، نه HIV/HCV", () => {
  const r = run([t("PLT", 90000, "/uL", "150000-450000")], { gestWeeks: 34 });
  assert.equal(r.p.overall_urgency, "soon");
  assert.ok(!r.ids.includes("isolated_thrombocytopenia"));
  assert.doesNotMatch(r.text, /HIV|HCV/);
});

test("W5 — AST/ALT بیش از دو برابر با پلاکتِ طبیعی ⇒ soon، بی «الکل»", () => {
  const r = run([t("AST", 95, "U/L", "5-40"), t("ALT", 105, "U/L", "5-40"), t("PLT", 210000, "/uL", "150000-450000")], { gestWeeks: 34 });
  assert.equal(r.f("pregnancy_liver")?.urgency, "soon");
  assert.doesNotMatch(r.text, /الکل/);
});

test("W6 — پروتئینِ +۱ تنها ⇒ this_week؛ با یک نشانه ⇒ یک یافتهٔ اورژانس؛ «اگر باردار هستید» نه", () => {
  const a = run([u("Urine Protein", "1+")], { gestWeeks: 30 });
  assert.equal(a.f("pregnancy_preeclampsia_labs")?.urgency, "this_week");
  assert.doesNotMatch(a.text, /اگر باردار هستید/);
  const b = run([u("Urine Protein", "2+"), t("PLT", 95000, "/uL", "150000-450000"), t("Uric Acid", 7.5, "mg/dL", "2.6-6.0")], { gestWeeks: 32 });
  assert.equal(b.f("pregnancy_preeclampsia_labs")?.urgency, "emergency");
  assert.ok(!b.ids.includes("isolated_thrombocytopenia") && !b.ids.includes("proteinuria_pattern") && !b.ids.includes("hyperuricemia"));
  assert.match(b.f("pregnancy_preeclampsia_labs").must_say, /95/);
  assert.match(b.f("pregnancy_preeclampsia_labs").must_say, /7\.5/);
  const trace = run([u("Urine Protein", "Trace")], { gestWeeks: 30 });
  assert.doesNotMatch(trace.text, /اگر باردار هستید/);
});

test("W7 — بی‌کربناتِ بی‌pH در بارداری: «اسیدی شده» نه؛ ۲۰٫۵ جملهٔ بارداری دارد، ۱۷ ندارد (D6)", () => {
  const a = run([t("HCO3", 19, "mmol/L", "22-29"), t("Na", 135, "mmol/L", "136-145"), t("Cl", 106, "mmol/L", "98-107"), t("K", 3.8, "mmol/L", "3.5-5.1")], { gestWeeks: 34 });
  assert.doesNotMatch(a.text, /خون کمی اسیدی شده|کمی به سمت اسیدی رفته/);
  assert.match(run([t("HCO3", 20.5, "mmol/L", "22-29")], { gestWeeks: 34 }).text, /بی‌کربنات در بارداری به‌طورِ طبیعی/);
  assert.doesNotMatch(run([t("HCO3", 17, "mmol/L", "22-29")], { gestWeeks: 34 }).text, /بی‌کربنات در بارداری به‌طورِ طبیعی/);
});

test("W8 — تغییرهای طبیعیِ بارداری گفته می‌شوند؛ CKِ پایین در «توضیح نداریم» نمی‌ماند", () => {
  const r = run([t("Creatinine", 0.45, "mg/dL", "0.6-1.1"), t("Mg", 1.5, "mg/dL", "1.6-2.6"), t("Albumin", 3.1, "g/dL", "3.5-5.2"),
    t("Total Protein", 5.9, "g/dL", "6.4-8.3"), t("CK", 20, "U/L", "26-192")], { gestWeeks: 34 });
  assert.doesNotMatch(r.f("creatinine_low").must_say, /عضله/);
  assert.match(r.f("magnesium_abnormal").must_say, /در بارداری/);
  assert.match(r.f("total_protein_abnormal").must_say, /رقیق‌تر/);
  assert.ok(r.ids.includes("ck_low_pregnancy"));
  assert.doesNotMatch(r.f("unexplained_abnormal")?.must_say ?? "", /CK/);
  const t3 = run([t("T3", 220, "ng/dL", "80-200")], { gestWeeks: 34 });
  assert.match(t3.f("thyroid").must_say, /T3ِ «تام»/);
  const gly = run([u("Urine Glucose", "1+"), t("FBS", 78, "mg/dL", "70-100")], { gestWeeks: 30 });
  assert.match(gly.f("glycosuria_pattern").must_say, /آزمونِ تحملِ گلوکز/);
});

test("Story 4.2/4.3/4.8 — جهتِ مخالف، پروتئینِ ادرار و هفتهٔ ۱۰ جملهٔ اطمینان نمی‌گیرند", () => {
  assert.doesNotMatch(run([t("T3", 220, "ng/dL", "80-200"), t("TSH", 0.01, "mIU/L", "0.4-4")], { gestWeeks: 34 }).text, /T3ِ «تام»/);
  assert.doesNotMatch(run([t("Albumin", 3.1, "g/dL", "3.5-5.2"), t("Total Protein", 5.9, "g/dL", "6.4-8.3"), u("Urine Protein", "2+")], { gestWeeks: 34 }).text, /رقیق‌تر/);
  assert.doesNotMatch(run([t("Albumin", 2.4, "g/dL", "3.5-5.2"), t("Total Protein", 5.0, "g/dL", "6.4-8.3")], { gestWeeks: 34 }).text, /رقیق‌تر/);
  assert.doesNotMatch(run([t("Mg", 1.5, "mg/dL", "1.6-2.6")], { gestWeeks: 10 }).text, /در بارداری، به‌ویژه/);
});

test("W9 — اسید اوریکِ بالا در بارداری: نقرس و دارو نه، پزشکِ زنان", () => {
  const r = run([t("Uric Acid", 7.5, "mg/dL", "2.6-6.0")], { gestWeeks: 32 });
  assert.doesNotMatch(r.f("hyperuricemia").must_say, /نقرس|روماتولوژی/);
  assert.match(r.f("hyperuricemia").action, /پزشکِ زنان/);
});

test("W10 — کبد در هفتهٔ ۹: علتِ اوایلِ بارداری، بی «الکل»، فوریت همان", () => {
  const r = run([t("AST", 80, "U/L", "5-40"), t("ALT", 120, "U/L", "5-40"), t("Bilirubin Total", 1.7, "mg/dL", "0.2-1.2")], { gestWeeks: 9 });
  assert.equal(r.f("pregnancy_liver")?.urgency, "this_week");
  assert.match(r.f("pregnancy_liver").must_say, /ویارِ شدید/);
  assert.doesNotMatch(r.text, /الکل|کبدِ چربِ حاد|ژیلبر/);
});

test("M1/M2 — اسیدهای صفراوی خوانده می‌شود؛ بارداری soon، غیرباردار this_week، بی‌بازه حکم ندارد", () => {
  const a = run([t("Bile Acids", 45, "umol/L", "0-10")], { gestWeeks: 33 });
  assert.equal(a.f("pregnancy_liver")?.urgency, "soon");
  assert.match(a.f("pregnancy_liver").must_say, /کلستازِ بارداری/);
  const n = runPatterns(runEngine({ patient: { sex: "F", age: 40 }, tests: [t("Total Bile Acid", 45, "umol/L", "<10")] }));
  const nb = n.findings.find((f) => f.rule_id === "bile_acids_result");
  assert.equal(nb?.urgency, "this_week");
  assert.doesNotMatch(nb.must_say, /بارداری/);
  const nr = run([t("Bile Acids", 45, "umol/L", "")], { gestWeeks: 33 });
  assert.equal(nr.e.graded.find((g) => g.test === "BILE_ACID"), undefined);
  assert.match(nr.f("bile_acids_result")?.must_say ?? "", /حکمی نمی‌دهیم/);
  assert.equal(run([t("Bile Acids", 6, "umol/L", "0-10")], { gestWeeks: 33 }).ids.length, 0);
});

test("مالکِ واحد — G1: بیلی‌روبین + AST + کراتینین یک یافتهٔ اورژانس؛ HELLP همان قبلی", () => {
  const g1 = run([t("Bilirubin Total", 3, "mg/dL", "0.2-1.2"), t("AST", 150, "U/L", "5-40"), t("Creatinine", 1.3, "mg/dL", "0.5-1.1")], { gestWeeks: 30 });
  assert.deepEqual(g1.ids.filter((i) => /liver|bilirubin|kidney|pregnancy/.test(i)), ["pregnancy_preeclampsia_labs"]);
  assert.equal(g1.p.overall_urgency, "emergency");
  const h = run([t("PLT", 70000, "/uL", "150000-450000"), t("AST", 210, "U/L", "5-40"), t("ALT", 190, "U/L", "5-40"), t("LDH", 900, "U/L", "125-220")], { gestWeeks: 31 });
  assert.ok(h.ids.includes("pregnancy_hellp_severe_features") && !h.ids.includes("pregnancy_preeclampsia_labs"));
});

test("N29 — مالکِ بارداری از یافتهٔ جایگزین‌شده کم‌فوری‌تر نیست (کراتینینِ ۴ و ALT ۹۰۰)", () => {
  const cr = run([t("Creatinine", 4, "mg/dL", "0.5-1.1")], { gestWeeks: 30 });
  assert.equal(cr.p.overall_urgency, "emergency");
  assert.equal(cr.f("pregnancy_preeclampsia_labs")?.urgency, "emergency");
  const alt = run([t("ALT", 900, "U/L", "5-40"), t("AST", 700, "U/L", "5-40")], { gestWeeks: 10 });
  assert.equal(alt.f("pregnancy_liver")?.urgency, "emergency");
  assert.match(alt.f("pregnancy_liver").action, /اورژانس/);
});

test("جاروی SC-003 — هفتهٔ ۱۲: کراتینینِ بالا اسیدهای صفراوی و کبد را بی‌مالک نمی‌گذارد (worse value ⇒ فوریت پایین نمی‌آید)", () => {
  const base = [t("Bile Acids", 40, "umol/L", "0-10"), t("ALT", 90, "U/L", "5-40")];
  const a = run([...base, t("Creatinine", 0.9, "mg/dL", "0.5-1.1")], { gestWeeks: 12 });
  const b = run([...base, t("Creatinine", 1.6, "mg/dL", "0.5-1.1")], { gestWeeks: 12 });
  assert.equal(a.p.overall_urgency, "soon");
  assert.equal(b.p.overall_urgency, "soon");
  assert.ok(b.ids.includes("pregnancy_liver") && b.ids.includes("pregnancy_preeclampsia_labs"));
});

test("FR-002 — بی‌بارداری خروجی همان قبلی است", () => {
  const n = runPatterns(runEngine({ patient: { sex: "F", age: 29 }, tests: [t("Creatinine", 1.3, "mg/dL", "0.5-1.1"), t("PLT", 90000, "/uL", "150000-450000")] }));
  const ids = n.findings.map((f) => f.rule_id);
  assert.ok(ids.includes("kidney") && ids.includes("isolated_thrombocytopenia") && !ids.some((i) => /pregnancy/.test(i)));
});
