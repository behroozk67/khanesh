// P209 — برگهٔ S24 (گریوز، زن ۲۷): بی‌حرفی از بارداری، دستورِ نهاییِ بی‌نامِ تیروئید، اشاره به کبدِ هنوز گفته‌نشده.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';

const row = (name, value, reference) => ({ name, value, reference });
const SHEET = [row('TSH', '0.01 µIU/mL', '0.4 - 4.2'), row('Free T4', '3.1 ng/dL', '0.8 - 1.8'), row('Free T3', '9.8 pg/mL', '2.0 - 4.4'),
  row('WBC', '5.1 10*3/µL', '4.0 - 11.0'), row('SGPT (ALT)', '36 U/L', '< 31'), row('Alkaline Phosphatase', '320 U/L', '64 - 306')];
function run(patient = {}, tests = SHEET) {
  const e = runEngine({ patient: { sex: 'زن', age: '27', ...patient }, tests }, { diagnostics: true });
  const p = runPatterns(e);
  return { recs: buildEngineRecommendations(p, e), text: p.findings.map((f) => f.must_say).join(' ') };
}
const all = (o) => run(o).recs.join(' | ');
const PREG = /پیش از شروعِ هر درمان به پزشک بگویید/;

test('P209-1: پرکاریِ آشکار و امکانِ بارداری ⇒ هشدارِ بارداری؛ باردار متنِ خودش', () => {
  assert.match(all(), PREG);
  assert.match(all({ pregnant: true }), /پیش از شروع یا تغییرِ هر دارو بگویید باردارید/);
  for (const o of [{ sex: 'مرد' }, { age: '70' }]) assert.doesNotMatch(all(o), PREG, JSON.stringify(o));
  assert.doesNotMatch(run({}, [row('TSH', '0.01 µIU/mL', '0.4 - 4.2'), row('Free T4', '1.2 ng/dL', '0.8 - 1.8')]).recs.join(), PREG);
});

test('P209-2: دستورِ نهایی تیروئید را نام می‌برد، یک بار', () => {
  const { recs } = run();
  assert.match(recs[0], /برای پرکاریِ تیروئید وقت بگیرید، ترجیحاً با متخصص غدد/);
  assert.equal(recs.join().match(/فهرستِ کامل داروها|لیست کامل داروها/g).length, 1);
});

test('P209-3: عددِ پایه پیش از دارو خودش را معرفی می‌کند', () => {
  const { text } = run();
  assert.ok(text.includes('آنزیم‌های کبدِ همین برگه (که بالاتر از حد طبیعی‌اند) و شمارشِ گلبول‌های سفیدِ همین برگه را به پزشک نشان دهید'));
  assert.doesNotMatch(text, /این آنزیم‌های کبد را/);
});

test('P209-4: پاراگرافِ کبد یک زمان می‌دهد و فعلِ جمع دارد', () => {
  const { text } = run();
  assert.doesNotMatch(text, /فقط همین یک نتیجهٔ آنزیم‌های کبد/);
  assert.ok(text.includes('پس از کنترلِ تیروئید'));
  assert.ok(text.includes('320 (حد طبیعی 64–306) بالاتر از حد طبیعی هستند'));
});

test('P209-5: پرکاریِ «فقط FT3» هم هشدارِ بارداری و دستورِ تیروئید می‌گیرد', () => {
  const s = run({}, [row('TSH', '0.01 µIU/mL', '0.4 - 4.2'), row('Free T4', '1.2 ng/dL', '0.8 - 1.8'), row('Free T3', '9.8 pg/mL', '2.0 - 4.4')]).recs.join(' | ');
  assert.match(s, PREG);
  assert.match(s, /برای پرکاریِ تیروئید وقت بگیرید/);
});

test('P209-6: بارداریِ اوایل با hCGِ بالا — توصیه‌ها «واضح» نمی‌گویند و متخصصِ غدد یک بار می‌آید', () => {
  const s = run({ age: '29', pregnant: true, gestWeeks: 10 }, [row('TSH', '0.05 mIU/L', '0.4 - 4.2'), row('Free T4', '2.6 ng/dL', '0.8 - 1.8'), row('Beta HCG', '98000 mIU/mL')]).recs.join(' | ');
  assert.doesNotMatch(s, /واضح است|رادیواکتیو/);
  assert.equal(s.match(/متخصص غدد/g).length, 1);
});
