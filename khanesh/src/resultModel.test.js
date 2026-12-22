// آزمون واحد مدل نمایشی و هندسهٔ نمودار مشترک (ResultDashboard + ResultReport + Mobile sync)
import test from "node:test";
import assert from "node:assert/strict";
import { chartGeometry, normTest, defaultAsText } from "./resultModel.js";

test("نمودار دوگانه در اختلاف بازهٔ آزمایشگاه و آزمایار اپ (Hb 17.2: 13–17 vs 13.7–17.5)", () => {
  const row = normTest({
    key: "HGB",
    name: "هموگلوبین",
    value: 17.2,
    unit: "g/dL",
    range: "13.7–17.5",
    abnormal: null,
    verdict: "context",
    fa: "بالاتر از بازهٔ چاپ‌شدهٔ آزمایشگاه (در محدودهٔ آزمایار اپ)",
    ranges: {
      lab: { low: 13, high: 17, lowInclusive: true, highInclusive: true, label: "13–17", valid: true, status: "high", statusFa: "بالاتر از بازهٔ چاپ‌شدهٔ آزمایشگاه" },
      engine: { low: 13.7, high: 17.5, lowInclusive: true, highInclusive: true, label: "13.7–17.5", valid: true, status: "normal", statusFa: "در محدودهٔ مرجع آزمایار اپ" },
      discordant: true,
      chartable: true,
      chartReason: null,
    },
    clinicalThresholds: [{ id: "who_pv_screen_hgb", name: "آستانهٔ غربالگری", valueText: ">16.5 g/dL", low: 16.5, high: null, statusFa: "بالاتر" }],
  }, 0, defaultAsText);

  assert.equal(row.state, "discordant");
  assert.ok(row.chart, "اختلاف دو بازه نباید نمودار را حذف کند");
  assert.equal(row.chart.dual, true);
  assert.equal(row.chart.discordant, true);
  // نشانگر 17.2 باید بیرونِ سمت راستِ بازهٔ آزمایشگاه (17) و داخلِ بازهٔ آزمایار اپ (17.5) باشد
  const labEnd = row.chart.lab.startPct + row.chart.lab.widthPct;
  const engEnd = row.chart.engine.startPct + row.chart.engine.widthPct;
  assert.ok(row.chart.markerPct > labEnd, "نشانگر 17.2 باید بیرون از 13–17 باشد");
  assert.ok(row.chart.markerPct > row.chart.engine.startPct && row.chart.markerPct < engEnd, "نشانگر 17.2 باید داخل 13.7–17.5 باشد");
  assert.equal(row.chart.thresholds.length, 1);
});

test("بازهٔ یک‌طرفهٔ PSA (<3.5 با مقدار 3.0) بدون ساخت حد پایین جعلی و بدون 40-49", () => {
  const row = normTest({
    key: "PSA_TOTAL",
    name: "PSA کل",
    value: 3.0,
    unit: "ng/mL",
    range: "<3.5",
    abnormal: false,
    verdict: "within",
    fa: "داخلِ محدودهٔ چاپ‌شده",
    ranges: {
      lab: { low: null, high: 3.5, lowInclusive: null, highInclusive: false, label: "<3.5", valid: true, status: "normal", statusFa: "داخلِ محدودهٔ چاپ‌شده" },
      engine: { low: null, high: null, valid: false, status: "unknown", statusFa: "نامشخص" },
      discordant: false,
      chartable: true,
      chartReason: null,
    },
  }, 0, defaultAsText);

  assert.equal(row.state, "normal");
  assert.ok(row.chart);
  assert.equal(row.chart.dual, false);
  assert.equal(row.chart.lab.openLow, true);
  assert.equal(row.chart.lab.low, null);
  assert.ok(row.chart.markerPct < row.chart.lab.startPct + row.chart.lab.widthPct);
});

test("مقدار خیلی خارج از بازه هرگز داخل بازه برش نمی‌خورد", () => {
  const ch = chartGeometry({
    ranges: {
      lab: { low: null, high: null, valid: false },
      engine: { low: 4.5, high: 11, lowInclusive: true, highInclusive: true, label: "4.5–11", valid: true, status: "high" },
      discordant: false,
      chartable: true,
    },
  }, 100);
  assert.ok(ch);
  assert.ok(ch.markerPct > ch.engine.startPct + ch.engine.widthPct);
});

test("نبود هیچ بازهٔ معتبر ⇒ نمودار null و دلیل شفاف", () => {
  const row = normTest({
    key: "PSA_TOTAL",
    name: "PSA کل",
    value: 3.0,
    unit: "ng/mL",
    range: "see comment",
    abnormal: null,
    verdict: "unreadable",
    fa: "محدودهٔ چاپ‌شده خوانده نشد",
    ranges: {
      lab: { low: null, high: null, valid: false, status: "not_evaluable" },
      engine: { low: null, high: null, valid: false, status: "unknown" },
      discordant: false,
      chartable: false,
      chartReason: "محدودهٔ چاپ‌شده خوانده نشد",
    },
  }, 0, defaultAsText);

  assert.equal(row.chart, null);
  assert.equal(row.chartReason, "محدودهٔ چاپ‌شده خوانده نشد");
  assert.equal(row.state, "unknown");
});
