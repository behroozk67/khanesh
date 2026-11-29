// P182 (گزارشِ کاربر از برگهٔ آزمایشیِ S02، ۲۰۲۶-۱۱-۲۹): الگوی تالاسمی تشخیص داده می‌شد ولی نامش هیچ‌جای گزارش نبود.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const row = (name, value, unit) => ({ name, value: String(value), unit });
const thal = (patient, hb, mcv, rbc, mch) => runPatterns(runEngine({ patient, tests: [
  row("Hemoglobin", hb, "g/dL"), row("MCV", mcv, "fL"), row("RBC", rbc, "10*6/µL"), row("MCH", mch, "pg"),
] })).findings.find((f) => f.rule_id === "thal_trait_no_anemia");

test("P182a: کودک و بزرگسال — «تالاسمی مینور» هم در تیتر است هم در متن، با لحنِ احتمالی", () => {
  for (const f of [thal({ age: 4, sex: "M" }, 11.9, 63, 5.95, 20), thal({ age: 30, sex: "M" }, 15.8, 67.3, 7.13, 22.2)]) {
    assert.match(f.headline, /تالاسمی مینور/);
    assert.match(f.must_say, /احتمالاً به «تالاسمی مینور»/);
    assert.match(f.headline, /تعدادشان زیاد/);
    assert.match(f.must_say, /تعدادشان بیشتر از حد معمول/);
  }
});

test("P182b: منتزرِ زیرِ ۱۳ با گلبولِ قرمزِ طبیعی ⇒ ادعای «تعدادِ زیاد» نمی‌شود", () => {
  const f = thal({ age: 30, sex: "M" }, 13.9, 62, 5.0, 20);
  assert.doesNotMatch(`${f.headline} ${f.must_say}`, /تعدادشان (زیاد|بیشتر)/);
  assert.match(f.headline, /تالاسمی مینور/);
});
