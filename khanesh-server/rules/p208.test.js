// P208 — برگهٔ S22 (هاشیموتو، زن ۳۳): FT4 خلافِ برگه «طبیعی»، توصیهٔ اول استاتین، توصیهٔ بی‌مرجع، بی‌جملهٔ بارداری، Anti-Tg غایب از فهرست.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';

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
