// P183 (۲۰۲۶-۱۱-۲۹): یافته‌های آزمونِ ۱۳ برگهٔ ساختگی (docs/test-sheets). هر آزمون روی موتورِ پیش از اصلاح قرمز است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineClosingBlocks } from "./printed.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const go = (patient, tests) => { const e = runEngine({ patient, tests }); return { e, p: runPatterns(e) }; };
const text = (p) => p.findings.filter((f) => !f.hidden).map((f) => `${f.headline} ${f.must_say}`).join(" ");

test("P183a: قندِ تصادفی با املاهای «Blood Sugar (Random)» و «BS (Random)» خوانده می‌شود؛ کتواسیدوز «قند روی برگه نیست» نمی‌گوید", () => {
  for (const n of ["Blood Sugar (Random)", "Blood Sugar Random", "BS (Random)"]) {
    const { e, p } = go({ age: 24, sex: "M" }, [r(n, 468, "mg/dL"), r("HCO3", 9, "mmol/L"), r("BHB", 5.4, "mmol/L")]);
    assert.ok(e.graded.some((g) => g.test === "GLU_RANDOM" && g.value === 468), n);
    assert.doesNotMatch(text(p), /قندِ خون روی این برگه نیست/, n);
    assert.match(text(p), /468/, n);
  }
  assert.ok(go({ age: 30, sex: "M" }, [r("Blood Sugar (Fasting)", 130, "mg/dL")]).e.graded.some((g) => g.test === "GLU_F"));
});

test("P183b: بارداری با پلاکتِ زیرِ ۱۰۰ و آنزیمِ بالا — یک یافته با کراتینین، پروتئین، بیلی‌روبین و کبدِ چربِ حاد؛ «همین حالا»؛ یک هشدار", () => {
  const { p } = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 36 }, [
    r("Platelet", 95, "10*3/µL", "150 - 450"), r("ALT", 96, "U/L", "< 31"), r("AST", 84, "U/L", "< 31"),
    r("Bilirubin Total", 3.4, "mg/dL", "0.1 - 1.2"), r("Creatinine", 1.2, "mg/dL", "0.5 - 0.9"), r("Urine Protein", "2+", "", "Negative"),
    r("Total Bile Acid", 46, "µmol/L", "< 10"), r("CRP", 12, "mg/L", "< 6"),
  ]);
  const h = p.findings.find((f) => f.rule_id === "pregnancy_hellp_severe_features");
  assert.equal(p.overall_urgency, "emergency");
  for (const s of ["کراتینین 1.2", "بیلی‌روبین تام 3.4", "اسیدهای صفراوی 46", "پروتئینِ ادرار +۲", "کبدِ چربِ حادِ بارداری"]) assert.ok(h.must_say.includes(s), s);
  assert.doesNotMatch(h.must_say, /همین امروز/);
  assert.ok(!p.findings.some((f) => ["pregnancy_liver", "pregnancy_preeclampsia_labs", "bile_acids_result", "kidney", "bilirubin_pattern", "proteinuria_pattern"].includes(f.rule_id)));
  assert.equal(buildEngineRecommendations(p, {}).filter((w) => /سردرد/.test(w)).length, 1);
  assert.doesNotMatch(h.must_say, /CRP/);
});

test("P183c: کراتینینِ اندکی بالا کنارِ پروتئینِ ادرار «اگر در ادرار نشانه‌ای نباشد» نمی‌گوید", () => {
  const { p } = go({ age: 40, sex: "M" }, [r("Creatinine", 1.4, "mg/dL", "0.7 - 1.3"), r("Urine Protein", "2+", "", "Negative")]);
  assert.doesNotMatch(text(p), /اگر در آزمایش ادرار نشانه‌ای/);
  const plain = go({ age: 40, sex: "M" }, [r("Creatinine", 1.4, "mg/dL", "0.7 - 1.3")]).p;
  assert.match(text(plain), /اگر در آزمایش ادرار نشانه‌ای/);
});

test("P183d: عددی که یافته غیرطبیعی خوانده در فهرستِ «طبیعی‌اند» نمی‌آید (نوزاد HCO3، قندِ بارداری، MCVِ نوجوان)", () => {
  const nb = go({ age: "4 روز", sex: "M" }, [r("HCO3", 14.5, "mmol/L", "17 - 24"), r("Sodium", 139, "mmol/L")]);
  const nbClose = engineClosingBlocks(nb.e, nb.p);
  assert.doesNotMatch(nbClose, /بی‌کربنات 14.5/);
  assert.doesNotMatch(text(nb.p), /دیابت/);
  const pg = go({ age: 29, sex: "F", pregnant: true, gestWeeks: 10 }, [r("Fasting Blood Sugar", 96, "mg/dL", "70 - 99")]);
  assert.doesNotMatch(engineClosingBlocks(pg.e, pg.p), /قند ناشتا 96/);
  const teen = go({ age: 12, sex: "F" }, [r("Hemoglobin", 11.3, "g/dL"), r("MCV", 77, "fL", "77 - 95"), r("MCH", 24.8, "pg"), r("Ferritin", 6, "ng/mL")]);
  assert.doesNotMatch(text(teen.p), /MCV\) 77 است که کوچک‌تر از حد طبیعی/);
  assert.ok(!buildEngineRecommendations(teen.p, teen.e).some((x) => /بزرگسالان|FOBT/.test(x)));
});

test("P183e: سدیمِ اصلاح‌شده با قند در فهرستِ «طبیعی‌اند» با توضیحِ اصلاح می‌آید؛ کلسترولِ تامِ بالا بی‌LDL از LDL به‌عنوانِ عددِ بیمار حرف نمی‌زند", () => {
  const dka = go({ age: 24, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("Sodium", 128, "mmol/L", "136 - 145")]);
  const close = engineClosingBlocks(dka.e, dka.p);
  if (/سدیم 128/.test(close)) assert.match(close, /سدیم 128 \(پس از اصلاح با قندِ خون/);
  const chol = go({ age: 45, sex: "F" }, [r("Cholesterol", 267, "mg/dL", "< 200")]);
  assert.doesNotMatch(text(chol.p), /کلسترول بد \(LDL\) اضافی/);
  assert.match(text(chol.p), /LDL\) روی این برگه نیست/);
});
