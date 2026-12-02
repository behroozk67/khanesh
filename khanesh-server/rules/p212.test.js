// P212 — برگهٔ S27 (سلیاک): کمبودها به tTGِ مثبتِ همان برگه وصل نمی‌شدند، آهن دو بار توضیح داده می‌شد، و فولاتِ پایین بارداری را نمی‌دید.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';

const row = (name, value, reference) => ({ name, value, reference });
const TTG = row('Anti tTG IgA', '120 U/mL', '< 10');
const IGA = row('Total IgA', '210 mg/dL', '70 - 400');
const B27 = row('HLA-B27', 'Negative');
const HGB = (v = '10.2') => row('Hemoglobin', v + ' g/dL', '12 - 16');
const MCV = row('MCV', '72 fL', '80 - 100');
const FERR = row('Ferritin', '7 ng/mL', '13 - 150');
const FOL = row('Folic Acid', '3.1 ng/mL', '4.6 - 18.7');
const VITD = row('Vitamin D (25-OH)', '16 ng/mL', '30 - 100');
const S27 = [TTG, IGA, B27, HGB(), MCV, FERR, FOL, VITD];

function run(tests, patient = { sex: 'زن', age: '29' }) {
  const e = runEngine({ patient, tests }, { diagnostics: true });
  const p = runPatterns(e);
  const recs = buildEngineRecommendations(p, e);
  return { p, recs, all: recs.join('\n'), text: p.findings.map((f) => f.must_say).join(' '), by: Object.fromEntries(p.findings.map((f) => [f.pattern, f])) };
}
const times = (s, x) => s.split(x).length - 1;
const GI = 'این هفته با پزشک، ترجیحاً متخصص گوارش، مطرح کنید.';

test('P212-1: توصیهٔ اول متخصصِ گوارش و سلیاک را نام می‌برد، یک بار، و پرسشِ خونریزی می‌ماند', () => {
  const r = run(S27);
  assert.ok(r.recs[0].startsWith(GI), r.recs[0]);
  assert.ok(r.recs[0].includes('tTG-IgA برابرِ 120') && r.recs[0].includes('آهن و فولات') && r.recs[0].includes('مدفوعِ سیاه'), r.recs[0]);
  assert.equal(times(r.all, 'متخصص گوارش'), 1, r.all);
  assert.ok(r.text.includes('سلیاک جذبِ آهن را کم می‌کند'));
  assert.ok(r.text.includes('جذبِ فولات'));
});

test('P212-2: بی سلیاکِ مثبت، دستورِ آهن مثلِ پیش', () => {
  const r = run([row('Anti tTG IgA', '3 U/mL', '< 10'), IGA, HGB(), MCV, FERR]);
  assert.ok(!r.all.includes('متخصص گوارش، مطرح'), r.all);
  assert.ok(!r.text.includes('سلیاک جذب'), r.text);
});

test('P212-3: یک هشدارِ آهن، یک توضیحِ علت، پرسشِ خونریزی یک بار', () => {
  const r = run([HGB(), MCV, FERR]);
  assert.equal(times(r.all, 'خودسرانه قرصِ آهن شروع نکنید'), 1, r.all);
  assert.ok(!r.all.includes('اگر علت آهن نباشد') && !r.all.includes('دوز بالای آهن'), r.all);
  assert.equal(times(r.text, 'شایع‌ترین علت'), 1, r.text);
  assert.equal((r.all.match(/قاعدگی/g) ?? []).length, 1, r.all);
});

test('P212-4: زیرِ Hb ≤ ۸٫۵ پرسشِ خونریزی گم نمی‌شود', () => {
  assert.match(run([HGB('8.2'), MCV, FERR]).all, /خون‌ریزی گوارشی یا قاعدگی سنگین/);
});

test('P212-5: ویتامین D، سلیاک و HLA-B27 کنارِ سلیاکِ مثبت', () => {
  const r = run(S27);
  assert.ok(!r.text.includes('معمولاً جدی نیست'), r.text);
  assert.ok(r.text.includes('سلیاک جذبِ ویتامین D را کم می‌کند'));
  assert.ok(r.text.includes('کمبودِ آهنِ همین برگه را هم به پزشک نشان دهید'));
  assert.ok(!r.text.includes('کم‌خونیِ فقرِ آهن، یا'));
  assert.ok(r.text.includes('HLA-B27 آزمایشِ سلیاک نیست'));
  assert.ok(run([VITD]).text.includes('معمولاً جدی نیست'));
});

test('P212-6: باردار با فولاتِ پایین — این هفته، بی «شروع نکنید»', () => {
  const r = run([FOL], { sex: 'زن', age: '29', pregnant: true });
  assert.equal(r.by.folate_deficiency.urgency, 'this_week');
  assert.ok(r.text.includes('شروعش را برای آزمایشِ B12 عقب نیندازید'), r.text);
  assert.ok(!r.all.includes('خودسرانه اسید فولیک شروع نکنید'), r.all);
  assert.ok(!r.text.includes('پیش از مصرفِ اسید فولیک باید B12'), r.text);
});

test('P212-7: زنِ ممکن‌البارداری «منتظر نمانید» می‌شنود (بی عددِ دوز)؛ مرد نه', () => {
  const w = run([FOL]);
  assert.ok(w.text.includes('دوز را پزشک تعیین می‌کند'), w.text);
  assert.ok(!w.text.includes('میلی‌گرم'), w.text);
  assert.ok(w.all.includes('اگر قصدِ بارداری دارید، منتظر نمانید'), w.all);
  const m = run([FOL], { sex: 'مرد', age: '29' });
  assert.ok(!m.text.includes('بارداری'), m.text);
  assert.ok(m.all.includes('خودسرانه اسید فولیک شروع نکنید'), m.all);
});

test('P212-8: B12ِ آشکارا پایین کنارِ بارداری — ترتیبِ «اول B12» می‌ماند', () => {
  const r = run([FOL, row('Vitamin B12', '90 pg/mL', '200 - 900')], { sex: 'زن', age: '29', pregnant: true });
  assert.ok(!r.text.includes('عقب نیندازید'), r.text);
});

test('P212-10: کم‌خونیِ ماکروسیتیک با فولاتِ پایین — هشدارِ «تا B12 بررسی نشده شروع نکنید» می‌ماند', () => {
  const r = run([HGB('10'), row('MCV', '108 fL', '80 - 100'), row('Folic Acid', '2 ng/mL', '4.6 - 18.7')], { sex: 'زن', age: '30' });
  assert.ok(r.all.includes('خودسرانه اسید فولیک شروع نکنید'), r.all);
});

test('P212-11: سلیاک و فقرِ آهن با فولاتِ طبیعی — «فولات» در forbid می‌ماند', () => {
  const f = run([TTG, IGA, HGB(), MCV, FERR]).by.microcytic_ida_likely;
  assert.ok(f.forbid.includes('فولات'), f.forbid.join());
  assert.ok(!run(S27).by.microcytic_ida_likely.forbid.includes('فولات'));
});

test('P212-12: HbFِ بالا — کارتِ ذخیرهٔ آهن علت و پیوندِ سلیاک را نگه می‌دارد', () => {
  const HBF = row('HbF', '6 %', '< 2');
  assert.ok(run([HGB('10'), MCV, FERR, HBF]).by.iron_deficiency.must_say.includes('شایع‌ترین علت'));
  assert.ok(run([TTG, IGA, HGB('10'), MCV, FERR, HBF]).by.iron_deficiency.must_say.includes('سلیاک جذبِ آهن'));
});

test('P212-13: B12ِ طبیعی روی برگه — «B12 سنجیده شود» نمی‌آید', () => {
  const B12 = row('Vitamin B12', '600 pg/mL', '200 - 900');
  for (const patient of [{ sex: 'زن', age: '29' }, { sex: 'زن', age: '29', pregnant: true }]) {
    const r = run([FOL, B12], patient);
    assert.ok(r.text.includes('عقب'), r.text);
    assert.ok(!r.text.includes('سنجیده شود'), r.text);
  }
});

test('P212-14: باردار با B12ِ مرزی — «پیش از مصرف رد کند» کنارِ «عقب نیندازید» نمی‌آید', () => {
  const r = run([FOL, row('Vitamin B12', '250 pg/mL', '200 - 900')], { sex: 'زن', age: '29', pregnant: true });
  assert.ok(r.text.includes('عقب نیندازید'), r.text);
  assert.ok(!r.text.includes('پیش از مصرفِ اسید فولیک'), r.text);
});

test('P212-9: متنِ فولات حدِ پایینِ برگه را می‌گوید', () => {
  assert.ok(run([FOL]).text.includes('(4.6 ng/mL)'), run([FOL]).text);
});
