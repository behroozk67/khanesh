// P234 (بازبینیِ تفسیرهای ۱۴۰۵-۰۹-۱۷ و ۱۴۰۵-۰۹-۱۸ — جاب‌های fca21d32 و cda21e23):
//   ۱. بازهٔ WBC/hpf «5-10» در urine_pyuria_alone عیناً «5-10» نقل می‌شود نه فقط سقف «10».
//   ۲. در حضور درگیریِ کلیه (eGFR < 60 / گلومرولونفریت / کراتینین بالا) توصیهٔ عمومیِ نوشیدنِ آب برای سنگ نمی‌آید؛
//      و کنارِ پیوری، تکرارِ دومِ «کامل ادرار» و هشدارِ تکراریِ «دردِ پهلو» نمی‌آید.
//   ۳. جملهٔ «زمان‌بندیِ پیگیری را یافتهٔ … می‌گوید» از فهرستِ توصیه‌ها حذف می‌شود.
//   ۴. رنگِ قرمز و ظاهرِ کدرِ ادرار در گلومرولونفریت توضیح داده می‌شوند و به هشدارِ «توضیح داده نشده‌اند» نمی‌روند.
//   ۵. نمای تخصصی: eGFR در indices، واحدِ ESR («mm/h»)، منبع و pro برای گلومرولونفریت، و pro اختصاصیِ پرکاری برای تیروئید.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { healthScore } from "./score.js";
import { buildEngineRecommendations, condenseRecommendations } from "./prompt.js";
import { buildExpertView } from "./expert.js";
import { getUnit } from "./refs.js";

const T = (name, value, unit, reference, section) => ({
  name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}), ...(section ? { section } : {}),
});
const U = "Urine Analysis";

const GN_CASE = () => [
  T("E.S.R 1h", "10", "mm/h", "0 - 30"),
  T("Urea", "61", "mg/dL", "10-50"),
  T("Creatinine", "1.94", "mg/dL", "0.5-1.5"),
  T("Sodium", "141.0", "mEq/L", "135 - 145"),
  T("Potassium", "4.30", "mEq/L", "3.5-5.3"),
  T("Color", "Red", "", "", U),
  T("Appereance", "Turbid", "", "", U),
  T("Specific Gravity", "1.025", "", "", U),
  T("PH", "5.0", "", "", U),
  T("Protein", "Positive (1+)", "", "", U),
  T("Glucose", "Negative", "", "", U),
  T("Keton", "Negative", "", "", U),
  T("WBC/hpf", "5-10", "", "", U),
  T("RBC/hpf", "Many", "", "", U),
  T("Epithelial cells/Lpf", "5-6", "", "", U),
  T("Bacteria", "Negative", "", "", U),
  T("Mucous", "Negative", "", "", U),
  T("Casts", "Negative", "", "", U),
  T("Crystals", "Ca-Oxalate : Few", "", "", U),
];

const HYPER_CASE = () => [
  T("TSH", "0.01", "μIU/mL", "0.4 - 4.2"),
  T("Free T4", "3.1", "ng/dL", "0.8 - 1.8"),
  T("Free T3", "9.8", "pg/mL", "2.0 - 4.4"),
  T("TRAb", "8.2", "IU/L", "< 1.75"),
  T("WBC", "5.1", "10*3/μL", "4.0 - 11.0"),
  T("Neutrophils", "52", "%", "40 - 70"),
  T("SGPT (ALT)", "36", "U/L", "< 31"),
  T("Alkaline Phosphatase", "320", "U/L", "64 - 306"),
];

test("P234-1: جاب fca21d32 — بازهٔ 5-10، حذف توصیه‌های تکراری و مایعاتِ سنگ در G4، توضیحِ قرمز/کدر", () => {
  const e = runEngine({ tests: GN_CASE(), patient: { age: 73, sex: "F" } });
  const p = runPatterns(e);
  const s = healthScore(e, p);
  const x = buildExpertView(e, p, s);
  const recs = condenseRecommendations(buildEngineRecommendations(p, e));
  const recsTxt = recs.join(" | ");

  const pyuria = p.findings.find((f) => f.rule_id === "urine_pyuria_alone");
  assert.ok(pyuria);
  assert.match(pyuria.must_say, /5-10 در هر میدانِ میکروسکوپ/);
  assert.doesNotMatch(pyuria.must_say, /گلبولِ سفیدِ ادرار 10 در هر میدان/);

  const crys = p.findings.find((f) => f.rule_id === "urine_crystals");
  assert.ok(crys);
  assert.doesNotMatch(crys.must_say, /نوشیدنِ مایعاتِ کافی، بیشتر آب/);
  assert.match(crys.must_say, /مقدارِ مایعاتِ مناسب را پزشک تعیین می‌کند/);

  assert.doesNotMatch(recsTxt, /زمان‌بندیِ پیگیری را یافتهٔ/);
  assert.equal(recs.filter((r) => /کامل ادرار/.test(r)).length, 1, recsTxt);
  assert.equal(recs.filter((r) => /دردِ? پهلو/.test(r)).length, 1, recsTxt);

  const gn = p.findings.find((f) => f.rule_id === "glomerulonephritis_pattern");
  assert.ok(gn);
  assert.match(gn.must_say, /قرمز و کدر بودنِ ادرار/);

  assert.ok(x.indices.some((i) => /eGFR/.test(i.label) && i.value === 27), JSON.stringify(x.indices));
  assert.equal(getUnit("ESR"), "mm/h");
  assert.equal(x.tests.find((t) => /ESR/.test(t.name))?.graded?.unit, "mm/h");
  const gnX = x.findings.find((f) => /التهاب کلیه/.test(f.label));
  assert.ok(gnX && !gnX.no_source && gnX.pro && gnX.pro.differential.length > 0);
});

test("P234-2: جاب cda21e23 — بخش pro در پرکاریِ واضح تیروئید کم‌کاری/هاشیموتو نمی‌آورد", () => {
  const e = runEngine({ tests: HYPER_CASE(), patient: { age: 27, sex: "F" } });
  const p = runPatterns(e);
  const s = healthScore(e, p);
  const x = buildExpertView(e, p, s);

  const th = x.findings.find((f) => /پرکارتر/.test(f.label));
  assert.ok(th && th.pro);
  const diffTxt = th.pro.differential.join(" | ");
  assert.match(diffTxt, /گریوز/);
  assert.doesNotMatch(diffTxt, /هاشیموتو|کم‌کاری/);
  assert.ok(!th.pro.sources.some((src) => /Hypothyroidism/i.test(src.title)), JSON.stringify(th.pro.sources));
});
