// P217 (۲۰۲۶-۱۲-۰۳): نام‌های چاپیِ واقعیِ امروز که «تفسیر نشد» شدند، در حالی که موتور خودِ تست را دارد.
//   راهِ حلِ عمومی و بی‌فازی (N2): قیدِ خنثیِ محدود به هدف + املاهای دیده‌شده روی کلِ کلید.
import test from "node:test";
import assert from "node:assert/strict";
import { keyForName, runEngine, NAME_MAP, OBSERVED_SPELLINGS } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const male40 = { sex: "male", age: 40 };

test("P217-1: املاهای ویتامین D و «(Cell Indices)» به کلیدِ موجود می‌رسند", () => {
  for (const n of ["25-OH Vit.D3", "Vitamin D3 (25-OH)", "25-Hydroxy Vitamin D3", "Total Vitamin D"]) assert.equal(keyForName(n), "VIT_D", n);
  assert.equal(keyForName("M.C.V (Cell Indices)"), "MCV");
  assert.equal(keyForName("M.C.H (Cell Indices)"), "MCH");
  assert.equal(keyForName("M.C.H.C (Cell Indices)"), "MCHC");
  assert.equal(keyForName("zin"), "ZINC");
});

test("P217-2: قیدِ خنثی هویت نمی‌سازد — کلسیتریول، قیدِ تنها، بیلی‌روبینِ مستقیم", () => {
  for (const n of ["1,25-(OH)2 Vitamin D", "1,25 Dihydroxy Vitamin D", "Indices", "25-OH", "Cell Indices"]) assert.equal(keyForName(n), null, n);
  assert.equal(keyForName("Bilirubin (Direct)"), "BILI_D");
  // «indices» فقط شاخصِ گلبولِ قرمز را می‌پذیرد
  assert.equal(keyForName("Glucose (Cell Indices)"), null);
});

test("P217-3: املای دیده‌شده هیچ نامِ موجودی را جابه‌جا نمی‌کند", () => {
  for (const [from, to] of Object.entries(OBSERVED_SPELLINGS)) {
    assert.equal(NAME_MAP[from], undefined, `${from} خودش نامِ موجود است`);
    assert.notEqual(from, to);
  }
});

test("P217-4: برگهٔ ادرارِ امروز — Keton/Appereance/Glucose in Urine خوانده می‌شوند", () => {
  const e = runEngine({ tests: [
    { name: "Color", value: "Yellow" }, { name: "Appereance", value: "Clear" },
    { name: "Keton", value: "Negative" }, { name: "Glucose in Urine", value: "Negative" }, { name: "Nitrite", value: "Negative" },
  ], patient: male40 });
  assert.deepEqual(e.unmapped ?? [], []);
  assert.equal(Object.keys(e.qual).length, 5);
});

test("P217-4b: «Keton 2+» یافتهٔ کتونوری می‌گیرد، درست مثلِ «Ketone 2+» (N1، هر دو جهت)", () => {
  const ids = (name) => {
    const e = runEngine({ tests: [
      { name: "Color", value: "Yellow", section: "Urine Analysis" }, { name: "Nitrite", value: "Negative", section: "Urine Analysis" },
      { name, value: "2+", section: "Urine Analysis" },
    ], patient: male40 });
    return runPatterns(e).findings.map((f) => f.rule_id);
  };
  assert.deepEqual(ids("Keton"), ids("Ketone"));
  assert.ok(ids("Keton").includes("ketonuria_pattern"));
});

test("P217-5: ویتامین D ۱۸ با نامِ پرانتزدار سنجیده می‌شود و صاحبِ یافته دارد (N1)", () => {
  const e = runEngine({ tests: [{ name: "Vitamin D3 (25-OH)", value: "18", unit: "ng/ml" }], patient: male40 });
  const g = e.graded.find((x) => x.test === "VIT_D");
  assert.ok(g?.abnormal && g.dir === "low");
  const ids = runPatterns(e).findings.map((f) => f.rule_id);
  assert.ok(ids.includes("vitamin_d_abnormal"), ids.join());
  assert.ok(!ids.includes("unmatched_abnormal"), ids.join());
});
