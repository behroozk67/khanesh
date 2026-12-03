// P213 — موارد بازماندهٔ S27: بارداری با ماکروسیتیک، دستورِ هم‌زمان با متن، B12ِ مرزی، یک هشدارِ آهن، نوجوان و جنسِ نامعلوم.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';

const row = (name, value, reference) => ({ name, value, reference });
const FOL = (v = '3.1') => row('Folic Acid', v + ' ng/mL', '4.6 - 18.7');
const B12 = (v) => row('Vitamin B12', v + ' pg/mL', '200 - 900');
const HGB = (v = '10') => row('Hemoglobin', v + ' g/dL', '12 - 16');
const MCV = (v) => row('MCV', v + ' fL', '80 - 100');
const FERR = (v) => row('Ferritin', v + ' ng/mL', '13 - 150');
const CRP = row('CRP', '40 mg/L', '< 6');
const W = { sex: 'زن', age: '29' }, P = { ...W, pregnant: true };

function run(tests, patient = W) {
  const e = runEngine({ patient, tests }, { diagnostics: true });
  const p = runPatterns(e);
  const recs = buildEngineRecommendations(p, e);
  return { recs, all: recs.join('\n'), text: p.findings.map((f) => f.must_say).join(' ') };
}
const times = (s, x) => s.split(x).length - 1;
const ironWarnings = (r) => r.recs.filter((x) => /(قرص آهن|قرصِ آهن|بالای آهن)/.test(x));

test('P213-1: باردار با کم‌خونیِ ماکروسیتیک و B12ِ طبیعی — جملهٔ فولات و یک پرسشِ دوز', () => {
  const r = run([HGB(), MCV('108'), FOL(), B12('600')], P);
  assert.ok(r.text.includes('شروعش را عقب نیندازید.'), r.text);
  assert.equal(times(r.all, 'دوزش را از پزشک بپرسید'), 1, r.all);
});

test('P213-2: متنِ «همین هفته» و دستور یکی می‌گویند؛ مرد دستورِ قبلی را دارد', () => {
  const w = run([FOL()]);
  assert.ok(w.recs[0].includes('اگر باردار هستید یا قصدش را دارید، کمبودِ فولات را همین هفته مطرح کنید.'), w.recs[0]);
  // توصیهٔ غیرِنهایی هم جملهٔ کامل می‌ماند.
  const n = run([HGB('10.2'), MCV('72'), FERR('7'), FOL()]);
  assert.ok(n.all.includes('کمبودِ فولات را همین هفته مطرح کنید'), n.all);
  const m = run([FOL()], { sex: 'مرد', age: '29' });
  assert.ok(m.recs[0].startsWith('در نوبتِ عادی با پزشک مطرح کنید و پیش از شروعِ هر مکملی'), m.recs[0]);
});

test('P213-3: باردار با B12ِ مرزی — «دوباره بررسی شود»، نه «برای آزمایشِ B12»', () => {
  const r = run([FOL(), B12('250')], P);
  assert.ok(r.text.includes('دوباره بررسی شود'), r.text);
  assert.ok(!r.text.includes('برای آزمایشِ B12'), r.text);
});

test('P213-6: B12ِ نسنجیده — «B12 سنجیده شود» یک بار', () => {
  const r = run([FOL()]);
  assert.equal(times(r.text, 'سنجیده شود'), 1, r.text);
});

test('P213-4: کنارِ التهاب فقط یک هشدارِ آهن؛ بی کم‌خونی هشدارِ خودِ کارتِ ذخیره می‌ماند', () => {
  const anemic = run([HGB(), MCV('72'), FERR('40'), CRP]);
  assert.equal(ironWarnings(anemic).length, 1, anemic.all);
  const notAnemic = run([HGB('13'), FERR('40'), CRP]);
  assert.equal(ironWarnings(notAnemic).length, 1, notAnemic.all);
});

test('P213-5: ۱۳ساله و جنسِ نامعلوم — «احتمالِ بارداری»، بی «قصد»', () => {
  for (const patient of [{ sex: 'زن', age: '13' }, {}]) {
    const r = run([FOL('1.5')], patient);
    assert.ok(r.text.includes('اگر احتمالِ بارداری هست'), r.text);
    assert.ok(!(r.text + r.all).includes('قصد'), r.all);
  }
});
