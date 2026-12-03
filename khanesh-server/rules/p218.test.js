// P218 (۲۰۲۶-۱۲-۰۳): صفِ گزارشِ unread-report — «Plateletes»، «Eosi %/#»، و ردیف‌های غیرقابلِ تفسیر («C.B.C.»، گروهِ خونی).
import test from "node:test";
import assert from "node:assert/strict";
import { keyForName, runEngine, NAME_MAP } from "./adapter.js";

const run = (tests) => runEngine({ tests, patient: { sex: "male", age: 40 } });

test("P218-1: «Plateletes» و «Eosi %/#» سنجیده می‌شوند", () => {
  assert.equal(keyForName("Plateletes"), "PLT");
  assert.equal(keyForName("Eosi %"), "EOS_PCT");
  const e = run([{ name: "WBC", value: "7", unit: "10^3/uL" }, { name: "Plateletes", value: "95", unit: "10^3/uL" }, { name: "Eosi #", value: "0.63", unit: "10^3/uL" }]);
  const g = Object.fromEntries(e.graded.map((x) => [x.test, x]));
  assert.ok(g.PLT?.abnormal && g.PLT.dir === "low");
  assert.ok(g.EOS_ABS?.abnormal && g.EOS_ABS.dir === "high");
  assert.deepEqual(e.unmapped, []);
});

test("P218-2: «C.B.C.» و گروهِ خونی در «تفسیر نشدند» نمی‌آیند", () => {
  const e = run([{ name: "Hemoglobin", value: "14", unit: "g/dL" }, { name: "C.B.C.", value: "" }, { name: "Blood Group", value: "A Rh+" },
    { name: "ABO/Rh", value: "O+" }, { name: "گروه خونی", value: "B" }, { name: "Rh", value: "Positive" }]);
  assert.deepEqual(e.unmapped, []);
});

test("P218-3: لنگرِ کلِ نام — «Rh factor» همان RF، «CBC Comment» و «Rh Antibody» دست‌نخورده", () => {
  assert.equal(NAME_MAP.rhfactor, "RF");
  const e = run([{ name: "Rh factor", value: "25", unit: "IU/mL" }, { name: "CBC Comment", value: "x" }, { name: "Rh Antibody", value: "Negative" }]);
  assert.ok(e.graded.some((g) => g.test === "RF") || e.qual?.["Rh factor"] != null || Object.keys(e.ungraded ?? {}).includes("RF"), "RF افتاد");
  assert.ok(!e.unmapped.includes("Rh factor"));
});
