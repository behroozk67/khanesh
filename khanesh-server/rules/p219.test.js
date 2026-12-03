// P219 (برگهٔ S30، ۲۰۲۶-۱۲-۰۳): تیکِ «سرطان / شیمی‌درمانی» فقط درجهٔ CTCAE را عوض می‌کرد؛ متن همان متنِ بیمارِ بی‌سرطان بود.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, buildEngineRecommendations } from "./prompt.js";
import { CHEMO_COUNTS_FA, CHEMO_FEVER_WARNING, ONCO_ACTION_WEEK, TM_CANCER_FA } from "./oncology.js";

const r = (name, value, unit, reference) => ({ name, value, unit, reference });
const S30 = [r("WBC", "3.1", "10*3/µL", "4.0 - 11.0"), r("Neutrophils", "48", "%", "40 - 70"), r("Hemoglobin", "10.4", "g/dL", "12 - 16"),
  r("Platelet", "132", "10*3/µL", "150 - 450"), r("SGPT (ALT)", "52", "U/L", "< 31"), r("Creatinine", "0.9", "mg/dL", "0.5 - 0.9"),
  r("Magnesium", "1.5", "mg/dL", "1.6 - 2.6"), r("CA 15-3", "48", "U/mL", "< 31"), r("CEA", "6.2", "ng/mL", "< 5")];
const run = (tests, conditions = ["cancer"]) => { const e = runEngine({ tests, patient: { age: 55, sex: "F", conditions } }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);

test("P219-1: S30 با تیکِ سرطان — کاهشِ سلول‌ها بی «عفونتِ ویروسی/مغزِ استخوان»، با جملهٔ شیمی‌درمانی و دستورِ انکولوژیست؛ فوریت همان", () => {
  const { e, p } = run(S30);
  assert.equal(p.overall_urgency, "this_week");
  for (const id of ["leukopenia", "thrombocytopenia", "anemia_hb_alone"]) {
    const x = f(p, id);
    assert.ok(x.must_say.includes(CHEMO_COUNTS_FA), id);
    assert.doesNotMatch(x.must_say, /ویروسی|مغز استخوان/, id);
    assert.deepEqual(x.applied_conditions, ["cancer"], id);
  }
  const recs = buildEngineRecommendations(p, e);
  assert.equal(recs[0], ONCO_ACTION_WEEK);
  assert.equal(recs[1], CHEMO_FEVER_WARNING);
  assert.ok(!recs.some((s) => /او عدد را/.test(s)), "دستورِ تومورمارکر نیمه نمی‌ماند");
});

test("P219-2: تومورمارکرِ بالا با تیکِ سرطان — جملهٔ پایش به‌جای «غربالگری نیست» و «تشخیصِ سرطان نیست»", () => {
  const { p } = run(S30);
  const tm = f(p, "tumor_markers_result");
  assert.ok(tm.must_say.includes(TM_CANCER_FA));
  assert.doesNotMatch(tm.must_say, /غربالگری|تشخیصِ سرطان نیست|تشخیصِ زودهنگام/);
  const only = run([r("CA 15-3", "48", "U/mL", "< 31")]);
  assert.equal(engineSummary(only.e, only.p), "CA 15-3 روی برگهٔ شما بالاتر از محدودهٔ چاپ‌شده است. در بیمارِ شناخته‌شدهٔ سرطان، تفسیرِ این عدد با پزشکِ معالج و کنارِ نتایجِ قبلی است.");
  const normal = run([r("CA 15-3", "20", "U/mL", "< 31")]);
  assert.doesNotMatch(f(normal.p, "tumor_markers_result").must_say, /غربالگری/);
});

test("P219-3: بی‌تیکِ سرطان متن همان قبلی است (عفونتِ ویروسی، غربالگری، بی هشدارِ تبِ شیمی‌درمانی)", () => {
  const { e, p } = run(S30, []);
  assert.match(f(p, "leukopenia").must_say, /عفونت ویروسی/);
  assert.match(f(p, "tumor_markers_result").must_say, /تشخیصِ سرطان نیست/);
  const recs = buildEngineRecommendations(p, e);
  assert.ok(!recs.includes(CHEMO_FEVER_WARNING) && !recs.includes(ONCO_ACTION_WEEK));
  assert.ok(!p.findings.some((x) => x.applied_conditions?.includes("cancer")));
});

test("P219-4: نوتروپنیِ خفیف با WBCِ طبیعی زیرِ تیکِ سرطان — هشدارِ تب حتی در فوریتِ routine (۱۶۰۰)", () => {
  const { e, p } = run([r("WBC", "4.5", "10*3/µL", "4.0 - 11.0"), r("Neutrophils #", "1.6", "10*3/µL", "1.8 - 7.8")]);
  const n = f(p, "mild_neutropenia");
  assert.ok(n, p.findings.map((x) => x.rule_id).join());
  assert.ok(n.must_say.includes(CHEMO_COUNTS_FA));
  assert.ok(buildEngineRecommendations(p, e).includes(CHEMO_FEVER_WARNING));
});
