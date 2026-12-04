// P228: آنتی‌بادیِ HSV، CMV و توکسوپلاسما — پیش‌تر «تفسیر نشدند» (بات بازبینی، تفسیرهای de8f4a15/4b42c2ff/cea13841).
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const REF_G = "Negative: Less than 0.8\nBorderline: 0.8-1.2\nPositive: More than 1.2";
const REF_M = "Negative : Less than 0.9\nBorderline : 0.9-1.1\nPositive : More than 1.1";
const run = (tests, patient = { sex: "F", age: 35 }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id || x.pattern === id);

test("P228-۱ — برگهٔ واقعیِ HSV (I+II): IgG ۴٫۸ مثبت، IgM ۰٫۲؛ دیگر «تفسیر نشدند» نیست", () => {
  const { e, p } = run([
    { name: "HSV (I+II) Antibody (IgG)", value: "4.80", unit: "Index", reference: REF_G },
    { name: "HSV (I+II) Antibody (IgM)", value: "0.20", unit: "Index", reference: REF_M },
  ]);
  assert.deepEqual(e.unmapped, []);
  const h = f(p, "hsv_antibody_result");
  assert.ok(h, "یافتهٔ HSV");
  assert.equal(h.urgency, "routine");
  assert.match(h.must_say, /\(مثبت\)/);
  assert.match(h.must_say, /نوعِ ۱ و ۲ را از هم جدا نمی‌کند/);
  assert.match(h.must_say, /IgMِ تبخال مفید نیست/);
});

test("P228-۲ — مقدارِ مرزی و مرزِ چاپ‌نشده", () => {
  const { p } = run([{ name: "HSV-2 IgG", value: "1.0", reference: REF_G }]);
  assert.match(f(p, "hsv_antibody_result").must_say, /محدودهٔ مرزی/);
  const noRef = run([{ name: "CMV IgG", value: "25" }]);
  assert.ok(noRef.e.unmapped.includes("CMV IgG"));   // عددِ بی‌مرزِ چاپی حدس زده نمی‌شود (C1)
  assert.ok(!f(noRef.p, "cmv_antibody_result"));
});

test("P228-۳ — CMV IgMِ مثبت: فقط در بارداری this_week", () => {
  const rows = [{ name: "CMV IgG", value: "Positive" }, { name: "CMV IgM", value: "3.1", reference: REF_M }];
  const a = f(run(rows).p, "cmv_antibody_result");
  assert.equal(a.urgency, "routine");
  assert.match(a.must_say, /آویدیتیِ پایینِ IgG/);
  const b = f(run(rows, { sex: "F", age: 30, pregnant: true }).p, "cmv_antibody_result");
  assert.equal(b.urgency, "this_week");
});

test("P228-۴ — توکسوپلاسما: IgG+ IgM− در بارداری this_week؛ شیرخوار بی‌حکم", () => {
  const rows = [{ name: "Toxoplasma IgG", value: "Positive" }, { name: "Toxoplasma IgM", value: "Negative" }];
  assert.equal(f(run(rows).p, "toxo_antibody_result").urgency, "routine");
  assert.equal(f(run(rows, { sex: "F", age: 30, pregnant: true }).p, "toxo_antibody_result").urgency, "this_week");
  assert.match(f(run(rows, { sex: "M", age: 0.5 }).p, "toxo_antibody_result").must_say, /حکم نمی‌دهیم/);
  // آویدیتی خواننده ندارد
  assert.ok(run([{ name: "Herpes Zoster IgG", value: "Positive" }]).e.unmapped.includes("Herpes Zoster IgG"));   // زونا HSV نیست
  assert.ok(run([{ name: "Toxoplasma IgG Avidity", value: "45 %" }]).e.unmapped.includes("Toxoplasma IgG Avidity"));
});
