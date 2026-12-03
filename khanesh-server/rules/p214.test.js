// P214 — برگهٔ S28 (تومورمارکرِ طبیعی): HE4 خوانده نمی‌شد، متنِ طبیعی بلند و پرهشدار بود، و «با پزشک مطرح کنید» می‌گفت.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';
import { tumorMarkerRows } from './tumor_markers.js';

const row = (name, value, unit, reference) => ({ name, value, unit, reference });
const S28 = [row('CEA', '1.8', 'ng/mL', '< 5'), row('CA 125', '18', 'U/mL', '< 35'), row('CA 15-3', '14', 'U/mL', '< 31'),
  row('CA 19-9', '11', 'U/mL', '< 37'), row('AFP', '3.0', 'ng/mL', '< 8.5'), row('HE4', '48', 'pmol/L', '< 70')];
function run(tests, patient = { sex: 'زن', age: '47' }) {
  const e = runEngine({ patient, tests }, { diagnostics: true });
  const p = runPatterns(e);
  return { e, p, recs: buildEngineRecommendations(p, e), text: p.findings.map((f) => f.must_say).join(' ') };
}

test('P214-1: HE4 خوانده می‌شود، ردیفِ جدول دارد و هشدارِ «تفسیرنشده» نمی‌گیرد', () => {
  const r = run(S28);
  assert.deepEqual(r.e.unread ?? [], []);
  const he4 = tumorMarkerRows(r.e).find((x) => x.key === 'HE4');
  assert.ok(he4 && he4.verdict === 'within', JSON.stringify(he4));
  const hi = run([row('HE4', '160', 'pmol/L', '< 70')]);
  assert.equal(hi.p.overall_urgency, 'this_week');
  assert.ok(hi.text.includes('کنارِ CA 125'), hi.text);
});

test('P214-2/4: همه طبیعی ⇒ متنِ کوتاه، بی جمله‌های شرطی', () => {
  const r = run(S28);
  assert.ok(r.text.startsWith('هر ۶ نشانگرِ تومورالِ این برگه داخلِ محدودهٔ چاپ‌شدهٔ برگه‌اند.'), r.text);
  for (const x of ['سیروز', 'Lewis', 'بدونِ محدودهٔ چاپی', 'روی برگهٔ شما']) assert.ok(!r.text.includes(x), x);
});

test('P214-3: همه طبیعی ⇒ فوریت none و دستورِ بی‌پیگیری؛ یک نشانگرِ بالا ⇒ مثلِ پیش', () => {
  const r = run(S28);
  assert.equal(r.p.overall_urgency, 'none');
  assert.ok(r.recs[0].startsWith('اقدامِ خاصی لازم نیست.'), r.recs[0]);
  const hi = run([...S28.slice(0, 3), row('CA 19-9', '90', 'U/mL', '< 37')]);
  assert.equal(hi.p.overall_urgency, 'this_week');
  assert.ok(hi.text.includes('انسدادِ صفراوی') && !hi.text.includes('Lewis') && !hi.text.includes('سیروز'), hi.text);
});

test('P214-6: کنارِ یافتهٔ دیگر «اقدامِ خاصی لازم نیست» نمی‌آید؛ یک نشانگر ⇒ مفرد', () => {
  const r = run([row('CEA', '1.8', 'ng/mL', '< 5'), row('Hemoglobin', '11', 'g/dL', '12 - 16')]);
  assert.ok(!r.recs.join(' ').includes('اقدامِ خاصی لازم نیست'), r.recs.join(' | '));
  const one = run([row('CEA', '1.8', 'ng/mL', '< 5')]);
  assert.ok(one.text.includes('این آزمایش برای غربالگریِ سرطان') && one.recs[0].includes('اگر پزشک این آزمایش را'), one.text);
});

test('P214-5: استثناها متنِ کامل را نگه می‌دارند (AFP در بارداری، CA 125 روی مرد، بازهٔ چاپ‌نشده)', () => {
  assert.ok(run([row('AFP', '3.0', 'ng/mL', '< 8.5')], { sex: 'زن', age: '30', pregnant: true }).text.includes('در بارداری AFP'));
  assert.ok(run([row('CA 125', '18', 'U/mL', '< 35')], { sex: 'مرد', age: '50' }).text.includes('جنسِ ثبت‌شده'));
  const nr = run([row('CEA', '1.8', 'ng/mL', '')]);
  assert.notEqual(nr.p.overall_urgency, 'none');
  assert.ok(nr.text.includes('بدونِ محدودهٔ چاپی'), nr.text);
});
