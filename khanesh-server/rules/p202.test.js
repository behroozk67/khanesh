// P202 — برگهٔ S15 (دیابتِ کنترل‌شده، تیکِ dm2): قندِ دو ساعتهٔ خوانده‌نشده، نکتهٔ «پیش‌دیابت»، سرتیتر، آلبومینِ ادرار، نمای تخصصی.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine, keyForName, splitUrineAlbumin } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildExpertView } from './expert.js';

const SHEET = [
  { name: 'Fasting Blood Sugar', value: '112 mg/dL', reference: '70 - 99' },
  { name: '2 Hours Post Prandial Glucose', value: '152 mg/dL', reference: '< 140' },
  { name: 'HbA1c', value: '6.4 %', reference: '4.0 - 5.6' },
  { name: 'Urine Albumin (Microalbumin)', value: '12 mg/L', reference: '< 20' },
  { name: 'Albumin/Creatinine Ratio', value: '14 mg/g', reference: '< 30' },
];
function run(conditions, tests = SHEET) {
  const e = runEngine({ patient: { sex: 'زن', age: '58', conditions }, tests }, { diagnostics: true });
  const p = runPatterns(e);
  return { e, p, gly: p.findings.find((f) => f.rule_id === 'glycemia') };
}

test('P202-1: «2 Hours …» (جمع) خوانده و در متن گفته می‌شود', () => {
  assert.equal(keyForName('2 Hours Post Prandial Glucose'), 'GLU_2H');
  assert.equal(keyForName('Glucose 2 Hours PP'), 'GLU_2H');
  const text = run(['dm2']).gly.must_say;
  assert.match(text, /قندِ دو ساعتهٔ شما 152/);
  assert.match(text, /این عددها برای تشخیص نیستند؛ نشان می‌دهند .* پزشک آن‌ها را/);
});

test('P202-2: نکتهٔ ناشتایی برای دیابتی حرفی از پیش‌دیابت نمی‌زند؛ برای دیگران می‌ماند', () => {
  const dm = run(['dm2']).gly.warnings.join(' ');
  assert.match(dm, /دستِ‌کم ۸ ساعت/);
  assert.doesNotMatch(dm, /پیش‌دیابت/);
  // P203: برای غیردیابتی هم فقط وقتی HbA1c خودش ≥ ۵٫۷ نیست می‌ماند.
  assert.match(run([], SHEET.filter((t) => t.name !== 'HbA1c')).gly.warnings.join(' '), /پیش‌دیابت/);
});

test('P202-3: سرتیترِ دیابتیِ داخلِ هدف', () => {
  assert.equal(run(['dm2']).gly.headline, 'HbA1c شما در محدودهٔ هدفِ رایجِ درمان است');
  assert.equal(run([]).gly.headline, 'بررسی قند ناشتا یا میانگین قند خون نیاز به پیگیری دارد');
});

test('P202-5: غلظتِ آلبومینِ ادرار کنارِ ACR «نخوانده» نیست؛ بی ACR، سرم، و ۲۴ساعته همان', () => {
  const acr = [{ test: 'ACR' }];
  const names = ['Urine Albumin (Microalbumin)', 'Microalbumin', 'آلبومین ادرار', 'Foo', 'Urine Albumin 24h'];
  assert.deepEqual(splitUrineAlbumin(names, acr).rest, ['Foo', 'Urine Albumin 24h']);
  assert.deepEqual(splitUrineAlbumin(['Serum Albumin X'], acr).covered, []);
  assert.deepEqual(splitUrineAlbumin(names, []).covered, []);
});

test('P202-6: نمای تخصصیِ دیابتی افتراقیِ «پیش‌دیابت» ندارد', () => {
  const view = (c) => { const { e, p } = run(c); return JSON.stringify(buildExpertView(e, p, null).findings); };
  assert.doesNotMatch(view(['dm2']), /دیابتِ نوعِ دو|تشخیصِ دیابت در فردِ/);
  assert.match(view(['dm2']), /HbA1c در کم‌خونیِ فقرِ آهن/);
  assert.match(view([]), /دیابتِ نوعِ دو/);
});
