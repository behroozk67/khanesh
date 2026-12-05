// P189 — job 2bbaed80: عددِ ردیفِ TIBC (۳۲۳) جلوی «Fe (Iron)» با بازهٔ ۴۰–۱۲۰ خوانده شد و TIBC ناخوانا ماند ⇒ «آهن ۳۲۳ بالا».
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";

const eng = (rows) => runEngine({ patient: { sex: "مرد", age: "26" }, tests: [{ name: "Ferritin", value: "190.8 ng/ml", reference: "20 - 300" }, ...rows] });
const iron = (e) => e.graded.find((g) => g.test === "IRON");

// P229 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۵): نگهبانِ P189 برداشته شد — آهنِ بالا کنارِ TIBCِ خالی هم تفسیر می‌شود.
test("P189-1/P229 آهنِ ۳۲۳ کنارِ ردیفِ TIBCِ خالی «بالا» تفسیر می‌شود و در «تفسیر نشدند» نیست", () => {
  const e = eng([{ name: "Fe (Iron)", value: "323 mcg/dl", reference: "40 - 120" }, { name: "T.I.B.C.", value: null }]);
  assert.equal(iron(e)?.dir, "high");
  assert.ok(!e.unmapped.includes("Fe (Iron)"));
});

test("P189-2 بی‌ردیفِ ناخوانای TIBC، یا با TIBCِ خوانده‌شده، آهن مثلِ قبل سنجیده می‌شود", () => {
  for (const rows of [
    [{ name: "Fe (Iron)", value: "323", unit: "mcg/dl", reference: "40 - 120" }],
    [{ name: "Fe (Iron)", value: "323", unit: "mcg/dl", reference: "40 - 120" }, { name: "TIBC", value: "330", reference: "250 - 450" }],
  ]) assert.equal(iron(eng(rows))?.dir, "high");
});

test("P189-3 آهنِ محدودهٔ مسمومیت (≥ ۳۵۰، کودک)، آهنِ طبیعی و UIBCِ جای‌نگهدار (اشباع) دست نمی‌خورند", () => {
  const child = (rows) => runEngine({ patient: { sex: "مرد", age: "3" }, tests: rows });
  for (const v of ["350", "450", "800"]) assert.equal(iron(child([{ name: "Serum Iron", value: v, unit: "µg/dL", reference: "50 - 120" }, { name: "TIBC", value: "" }]))?.value, Number(v));
  assert.equal(iron(eng([{ name: "Iron", value: "90", unit: "µg/dL", reference: "60 - 170" }, { name: "TIBC", value: null }]))?.value, 90);
  assert.equal(iron(eng([{ name: "Iron", value: "300", unit: "µg/dL", reference: "60 - 120" }, { name: "UIBC", value: "---.-" }]))?.value, 300);
});

test("P189-4 آهنِ خوانده‌شده کنارِ TIBCِ خالی دوباره «آهن سرم» پیشنهاد نمی‌شود؛ بی‌ردیفِ آهن هنوز پیشنهاد می‌شود (N8)", async () => {
  const { runPatterns } = await import("./patterns.js");
  const base = [{ name: "Hb", value: "10.1", unit: "g/dL", reference: "13.5-17.5" }, { name: "MCV", value: "72", reference: "80-100" },
    { name: "MCH", value: "23", reference: "27-33" }, { name: "T.I.B.C.", value: null }];
  const sugg = (rows) => runPatterns(runEngine({ patient: { sex: "مرد", age: "40" }, tests: [...base, ...rows] })).findings.flatMap((f) => f.suggest ?? []);
  assert.ok(!sugg([{ name: "Fe (Iron)", value: "323 mcg/dl", reference: "40 - 120" }]).includes("آهن سرم"));
  assert.ok(sugg([]).includes("آهن سرم"));
});
