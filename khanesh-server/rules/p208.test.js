// P208 — برگهٔ S22 (هاشیموتو، زن ۳۳): FT4 خلافِ برگه «طبیعی»، توصیهٔ اول استاتین، توصیهٔ بی‌مرجع، بی‌جملهٔ بارداری، Anti-Tg غایب از فهرست.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';
import * as tm from './tumor_markers.js';
import { buildExpertView } from './expert.js';

const row = (name, value, reference) => ({ name, value, reference });
const WOMAN = { sex: 'زن', age: '33' };
function run({ tsh = '12.4', ft4 = '0.7 ng/dL', ft4Ref = '0.8 - 1.8', patient = WOMAN, extra = [] } = {}) {
  const e = runEngine({ patient, tests: [row('TSH', tsh + ' µIU/mL', '0.4 - 4.2'), row('Free T4', ft4, ft4Ref), ...extra] }, { diagnostics: true });
  const p = runPatterns(e);
  return { e, p, ft4: e.graded.find((g) => g.test === 'FT4'), ids: p.findings.map((f) => f.pattern) };
}

test('P208-1: FT4ِ بزرگسال با بازهٔ چاپیِ برگه سنجیده می‌شود', () => {
  const r = run();
  assert.equal(r.ft4.dir, 'low');
  assert.equal(r.ft4.range, '0.8–1.8');
  assert.ok(r.ids.includes('thyroid_hypo_overt'));
});

test('P208-2: بازهٔ برگه فقط وقتی امن است — pmol/L، غلط‌خوانی، یک‌طرفه، کودک، بارداری', () => {
  for (const ft4 of ['15.2 pmol/L', '15.2']) assert.equal(run({ ft4, ft4Ref: '12 - 22' }).ft4.abnormal, false, ft4);
  for (const o of [{ ft4Ref: '8 - 18' }, { ft4Ref: '< 1.8' }, { ft4Ref: '' }, { patient: { ...WOMAN, pregnant: true } }])
    assert.equal(run({ ft4: '0.75 ng/dL', ...o }).ft4.range, '0.7–2', JSON.stringify(o));
  assert.notEqual(run({ patient: { sex: 'زن', age: '10' } }).ft4.range, '0.8–1.8');
});

const LIPID = [row('Cholesterol', '232 mg/dL', '< 200'), row('LDL Cholesterol', '148 mg/dL', '< 130')];
const recs = (o) => buildEngineRecommendations(...((r) => [r.p, r.e])(run(o))).join(' | ');
const THYROID_FIRST = /اول تیروئید بررسی شود/;

test('P208-3: کنارِ TSHِ بالا توصیهٔ اول تیروئید است، نه استاتین؛ و جملهٔ بی‌مرجع نمی‌آید', () => {
  const s = recs({ extra: LIPID });
  assert.match(s.split(' | ')[0], THYROID_FIRST);
  assert.doesNotMatch(s, /استاتین|به هر دو یافته/);
});

test('P208-4: LDL ≥ ۱۹۰، دیابت و TSHِ طبیعی توصیهٔ چربیِ پیشین را می‌گیرند', () => {
  const high = [row('Cholesterol', '280 mg/dL', '< 200'), row('LDL Cholesterol', '195 mg/dL', '< 130')];
  for (const o of [{ extra: high }, { extra: [...LIPID, row('HbA1c', '7.2 %', '< 5.7')] }, { extra: LIPID, tsh: '2', ft4: '1.2 ng/dL' }])
    assert.doesNotMatch(recs(o), THYROID_FIRST, JSON.stringify(o));
});

const PLAN = /منتظرِ تکرارِ آزمایش نمانید/;
const say = (o) => run({ ft4: '1.2 ng/dL', ...o }).p.findings.map((f) => f.must_say).join(' ');
test('P208-5: کم‌کاریِ تحت‌بالینی با TPOِ مثبت یا TSH ≥ ۱۰ ⇒ جملهٔ قصدِ بارداری', () => {
  assert.match(say(), PLAN);
  assert.match(say({ tsh: '6', extra: [row('Anti TPO', '480 IU/mL', '< 34')] }), PLAN);
  assert.doesNotMatch(say({ tsh: '6' }), PLAN);
  for (const patient of [{ sex: 'مرد', age: '33' }, { sex: 'زن', age: '70' }, { ...WOMAN, pregnant: true }])
    assert.doesNotMatch(say({ patient }), PLAN, JSON.stringify(patient));
});

test('P208-6: Anti-Tg با همان حکمِ متن در فهرستِ نتایج می‌آید', () => {
  const tg = (v) => tm.thyroidAbRows(run({ extra: [row('Anti Thyroglobulin', v + ' IU/mL', '< 115')] }).e);
  const [high] = tg('210');
  assert.deepEqual([high.key, high.value, high.range, high.abnormal, high.dir], ['ANTI_TG', 210, '< 115', true, 'high']);
  assert.equal(tg('20')[0].abnormal, false);
  assert.deepEqual(tm.thyroidAbRows(run().e), []);
});

test('P208-7: نمای تخصصی همان حکمِ Anti-Tg را می‌گوید', () => {
  const r = run({ extra: [row('Anti Thyroglobulin', '210 IU/mL', '< 115')] });
  const x = buildExpertView(r.e, r.p, null).tests.find((t) => /Anti-Tg/.test(t.name));
  assert.deepEqual([x.status_fa, x.printed_range], ['بالاتر از محدودهٔ چاپ‌شده', '< 115']);
});

test('P208-8: با TSHِ طبیعی بازهٔ برگه FT4 را غیرطبیعی نمی‌کند', () => {
  for (const o of [{ tsh: '2', ft4: '0.85 ng/dL', ft4Ref: '0.89 - 1.76' }, { tsh: '2', ft4: '1.9 ng/dL' }]) {
    const r = run(o);
    assert.deepEqual([r.ft4.range, r.ft4.abnormal, r.ids.length], ['0.7–2', false, 0], JSON.stringify(o));
  }
  assert.equal(run({ tsh: '0.01', ft4: '1.9 ng/dL' }).ft4.dir, 'high');
});

test('P208-9: TSH و FT4ِ هر دو بالا ⇒ نه «کم‌کاری چربی را بالا برده»، نه «اول تیروئید»', () => {
  const o = { ft4: '1.85 ng/dL', extra: LIPID };
  assert.ok(!run(o).ids.includes('hypothyroid_dyslipidemia_link'));
  assert.doesNotMatch(recs(o), THYROID_FIRST);
});
