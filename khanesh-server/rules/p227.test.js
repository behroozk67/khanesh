// P227: برگهٔ «زن» با پروفایلِ «مرد» (کاربر «ادامه بده» زد) — بازهٔ چاپیِ زنانه نباید عددِ مرد را «طبیعی» کند.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";

const tests = [
  { name: "Hemoglobin", value: "12.6", unit: "g/dL", reference: "12 - 15" },
  { name: "HCT", value: "38", unit: "%", reference: "36 - 46" },
  { name: "WBC", value: "7.7", unit: "10^3/uL", reference: "4 - 11" },
];
const g = (e, k) => e.graded.find((x) => x.test === k);

test("P227-۱ — جنسِ برگه ≠ پروفایل: Hb و Hctِ مرد با بازهٔ مرد، نه بازهٔ زنانهٔ چاپی", () => {
  const e = runEngine({ tests, patient: { sex: "مرد", age: 48 }, sheetSex: "زن" });
  for (const k of ["HGB", "HCT"]) {
    assert.equal(g(e, k).abnormal, true, k);
    assert.notEqual(g(e, k).refSource, "بازهٔ چاپ‌شدهٔ همین برگه", k);
    assert.ok(!e.printedRanges?.[k], k);
  }
  assert.equal(e.printedRanges?.WBC, "4–11");   // بازهٔ بی‌جنس دست نمی‌خورد
});

test("P227-۲ — بی‌مغایرت یا بازهٔ برچسب‌دار: رفتارِ قبلی", () => {
  const same = runEngine({ tests, patient: { sex: "زن", age: 48 }, sheetSex: "زن" });
  assert.equal(g(same, "HCT").abnormal, false);
  const labelled = runEngine({ tests: [{ name: "Hemoglobin", value: "13.2", unit: "g/dL", reference: "Male: 13 - 17  Female: 12 - 15" }],
    patient: { sex: "مرد", age: 48 }, sheetSex: "زن" });
  assert.equal(g(labelled, "HGB").abnormal, false);   // P116 با بازهٔ مردانهٔ خودِ برگه، مثلِ پیش
});
