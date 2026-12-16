// ============================================================
// P238 — رگرسیونِ باگ‌های بازبینیِ روزانه و ۲۴ ساعته (۲۰۲۶-۱۲-۱۶، کدهای 228edae7، 036bb10f، d7442caa، 4f4304bb، 0ad16b07)
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

test("P238-1 (228edae7): پرولاکتینِ ۳۱۵ با واحدِ اشتباهِ ng/mL و بازهٔ چاپیِ mIU/L (۳۳–۴۱۳) طبیعی تفسیر می‌شود و هشدارِ هیپوفیز نمی‌دهد", () => {
  const e = runEngine({
    patient: { sex: "F", age: 39 },
    tests: [
      { name: "Prolactin", value: "315.0", unit: "ng/mL", reference: "Men: 31-433 Woman 118-555 Women (Not pregnant): 33-413" },
    ],
  });
  const prl = e.graded.find((g) => g.test === "PRL");
  assert.ok(prl, "PRL باید درجه‌بندی شود");
  assert.equal(prl.abnormal, false, "315 mIU/L ≈ 14.9 ng/mL باید طبیعی باشد");
  assert.ok(prl.value > 10 && prl.value < 20, `مقدار تبدیل‌شده باید حدود 14.9 باشد، بود: ${prl.value}`);
  const p = runPatterns(e);
  assert.equal(p.findings.find((f) => f.rule_id === "hyperprolactinemia"), undefined);
});

test("P238-2 (228edae7): AMH 0.25 بی‌واحد با بازهٔ چاپیِ برگه به‌عنوان ذخیرهٔ تخمدانِ پایین تفسیر می‌شود (بدون شکستنِ M108e)", () => {
  const e = runEngine({
    patient: { sex: "F", age: 39 },
    tests: [
      { name: "Anti Mullerian Hormone", value: "0.25", unit: "", reference: "Female: 20-29 years 1.3-9.6 30-39 Years 0.7-7.6 40-50 Years 0.1-4.3" },
    ],
  });
  const p = runPatterns(e);
  const amh = p.findings.find((f) => f.rule_id === "amh_level");
  assert.ok(amh, "amh_level باید برای 0.25 با بازهٔ چاپی فعال شود");
  assert.match(amh.headline, /پایین/);
  assert.match(amh.must_say, /هر دو واحد/);
});

test("P238-3 (0ad16b07): دیفرانسیلِ WBC با شمارشِ مطلقِ ×10³/µL که OCR واحدش را % خوانده (مجموع = WBC) بازیابی می‌شود", () => {
  const e = runEngine({
    patient: { sex: "F", age: 47 },
    tests: [
      { name: "WBC", value: "8.51", unit: "10e3/uL", reference: "4.00-10.0" },
      { name: "NEU", value: "5.45", unit: "%", reference: "39.3-73.7" },
      { name: "LYM", value: "1.73", unit: "%", reference: "18.0-48.3" },
      { name: "MONO", value: ".869", unit: "%", reference: "4.40-12.7" },
      { name: "EOS", value: ".380", unit: "%", reference: ".600-7.30" },
      { name: "BASO", value: ".082", unit: "%", reference: "0.00-1.70" },
    ],
  });
  assert.equal(e.diffFailed, false, "diff نباید failed شود");
  assert.equal(e.graded.find((g) => g.test === "NEUT_ABS")?.value, 5450);
  assert.equal(e.graded.find((g) => g.test === "LYMPH_ABS")?.value, 1730);
  assert.equal(e.graded.find((g) => g.test === "MONO_ABS")?.value, 869);
  assert.equal(e.graded.find((g) => g.test === "EOS_ABS")?.value, 380);
  assert.equal(e.graded.find((g) => g.test === "BASO_ABS")?.value, 82);
});

test("P238-4 (228edae7, d7442caa, 4f4304bb): املاهای Platlate، 25 (OH) Vitamin \"D\"TOTAL، Alkalin phosphatase، S.gravity، Consistancy و Ova of worms شناخته می‌شوند", () => {
  const e = runEngine({
    patient: { sex: "M", age: 39 },
    tests: [
      { name: "Platlate", value: "423.0", unit: "", reference: "150-450" },
      { name: "25 (OH) Vitamin \"D\"TOTAL", value: "36.0", unit: "ng/mL", reference: "30-100" },
      { name: "Alkalin phosphatase", value: "212", unit: "IU/L", reference: "80-306" },
      { name: "S.gravity", value: "1.030", unit: "" },
      { name: "Consistancy", value: "Formed", unit: "" },
      { name: "Ova of worms", value: "Not seen", unit: "" },
    ],
  });
  assert.ok(e.graded.some((g) => g.test === "PLT"), "Platlate → PLT");
  assert.ok(e.graded.some((g) => g.test === "VIT_D"), "25 (OH) Vitamin \"D\"TOTAL → VIT_D");
  assert.ok(e.graded.some((g) => g.test === "ALP"), "Alkalin phosphatase → ALP");
  assert.deepEqual(e.unmapped, [], `هیچ‌کدام نباید unmapped بمانند: ${e.unmapped.join(", ")}`);
});

test("P238-5 (4f4304bb): bilirubin_direct_high پنج جملهٔ تکراری «روی این برگه نیست» را در یک جمله ادغام می‌کند", () => {
  const e = runEngine({
    patient: { sex: "M", age: 39 },
    tests: [{ name: "Bilirubin Direct", value: "0.39", unit: "mg/dL", reference: "<0.3" }],
  });
  const p = runPatterns(e);
  const f = p.findings.find((x) => x.rule_id === "bilirubin_direct_high");
  assert.ok(f);
  assert.equal((f.must_say.match(/روی این برگه نیست/g) ?? []).length, 1, f.must_say);
  assert.match(f.must_say, /بیلی‌روبین تام، ALP، GGT، ALT و AST روی این برگه نیستند/);
});

test("P238-6 (d7442caa): سدیم خفیف (147، routine) لحنِ آرام دارد و از ورم مغز و تشنج نمی‌گوید، ولی سدیم 152 (urgent) همچنان هشدار دارد", () => {
  const mild = runPatterns(runEngine({
    patient: { sex: "M", age: 39 },
    tests: [{ name: "Sodium(Na)", value: "147", unit: "mEq/L", reference: "134-154" }],
  })).findings.find((f) => f.rule_id === "sodium_critical");
  assert.ok(mild);
  assert.equal(mild.urgency, "routine");
  assert.doesNotMatch(mild.must_say, /تشنج|ورم/);

  const urgent = runPatterns(runEngine({
    patient: { sex: "M", age: 39 },
    tests: [{ name: "Sodium(Na)", value: "152", unit: "mEq/L" }],
  })).findings.find((f) => f.rule_id === "sodium_critical");
  assert.ok(urgent);
  assert.equal(urgent.urgency, "this_week");
  assert.match(urgent.must_say, /تشنج/);
});
