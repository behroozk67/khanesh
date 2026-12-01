// P189 — job 2bbaed80: عددِ ردیفِ TIBC (۳۲۳) جلوی «Fe (Iron)» با بازهٔ ۴۰–۱۲۰ خوانده شد و TIBC ناخوانا ماند ⇒ «آهن ۳۲۳ بالا».
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";

const eng = (rows) => runEngine({ patient: { sex: "مرد", age: "26" }, tests: [{ name: "Ferritin", value: "190.8 ng/ml", reference: "20 - 300" }, ...rows] });
const iron = (e) => e.graded.find((g) => g.test === "IRON");

test("P189-1 آهنِ جابه‌جاشده از ردیفِ TIBCِ ناخوانا تفسیر نمی‌شود و در «تفسیر نشدند» می‌آید", () => {
  const e = eng([{ name: "Fe (Iron)", value: "323 mcg/dl", reference: "40 - 120" }, { name: "T.I.B.C.", value: null }]);
  assert.equal(iron(e), undefined);
  assert.deepEqual(e.unmapped, ["Fe (Iron)"]);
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
