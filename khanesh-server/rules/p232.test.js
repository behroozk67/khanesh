// P232: «آزمایش‌های زیر را بخواهید» بی‌فهرست در توصیه‌ها (برگهٔ واقعی ۲۰۲۶-۱۲-۰۶، بات‌بازبینی).
//   actionِ قاعده به فهرستی اشاره می‌کرد که در همان جمله نبود و پس از بازنویسیِ توصیه‌ها تنها می‌ماند.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const row = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });

test("P232 — پنلِ RBC/Hctِ پایین: هیچ توصیه‌ای «آزمایش‌های زیر را بخواهید»ِ بی‌فهرست ندارد", () => {
  const e = runEngine({
    tests: [row("RBC", 4.46, "10^6/uL", "4.5-5.9"), row("HGB", 13.8, "g/dL", "13.7-17.5"),
      row("HCT", 39.8, "%", "41-53"), row("WBC", 8.9, "10^3/uL", "4.5-11"),
      row("PLT", 299, "10^3/uL", "140-400"), row("Ferritin", 85.6, "ng/ml", "30-300")],
    patient: { sex: "مرد", age: 46 },
  });
  const p = runPatterns(e);
  assert.ok(p.findings.some((f) => f.pattern === "low_rbc_hct_without_anemia"), "پنل باید قاعده را فعال کند");
  const recs = buildEngineRecommendations(p, e);
  assert.ok(recs.length > 0, "توصیه‌ها خالی نباشد");
  assert.ok(!recs.some((r) => /آزمایش‌های زیر/.test(r)), recs.join("\n"));
  assert.ok(!recs.some((r) => /زیر را بخواهید/.test(r)), recs.join("\n"));
});
