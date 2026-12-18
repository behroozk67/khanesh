// P204 — برگهٔ S17 (دیابت و کلیه): eGFRِ چاپ‌شدهٔ ۵۸ تفسیر نمی‌شد؛ به مردِ ۶۱ ساله «قاعدگی» گفته می‌شد.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';

const ACR = { name: 'Urine Albumin/Creatinine Ratio', value: '186 mg/g', reference: '< 30' };
const CR = { name: 'Creatinine', value: '1.3 mg/dL', reference: '0.7 - 1.3' };
const EGFR = (value) => ({ name: 'eGFR', value, reference: '> 60' });
function run(tests, patient = { sex: 'مرد', age: '61' }) {
  const e = runEngine({ patient, tests }, { diagnostics: true });
  const p = runPatterns(e);
  return { e, p, find: (id) => p.findings.find((f) => f.rule_id === id) };
}

test('P204-1: eGFRِ ۵۸ گفته می‌شود، از «تفسیرنشده» بیرون است و فوریت را عوض نمی‌کند', () => {
  const { e, p, find } = run([CR, EGFR('58 mL/min/1.73m2'), ACR]);
  assert.match(find('egfr_printed_low').must_say, /eGFR روی برگه 58 و کمتر از 60.*یا دفعِ آلبومین/);
  assert.deepEqual(e.unmapped, []);
  assert.doesNotMatch(find('albuminuria_pattern').must_say, /سه ماه ادامه/);
  assert.equal(p.overall_urgency, run([CR, ACR]).p.overall_urgency);
  const noAcr = run([CR, EGFR('52')]).find('egfr_printed_low').must_say;
  assert.doesNotMatch(noAcr, /آلبومین/);
  assert.match(run([CR, EGFR('<15')]).find('egfr_printed_low').must_say, /کمتر از 15 است/);
});

test('P204-1: eGFRِ ۶۰ به بالا در بزرگسال یادداشتِ طبیعی می‌گیرد (P241)؛ کودک و بارداری همچنان «تفسیرنشده»', () => {
  for (const value of ['72', '> 60']) {
    const { e, find } = run([CR, EGFR(value)]);
    assert.equal(find('egfr_printed_low'), undefined, value);
    assert.ok(find('egfr_printed_normal'), value);
    assert.deepEqual(e.unmapped, []);
  }
  for (const [value, patient] of [['58', { sex: 'پسر', age: '9' }], ['58', { sex: 'زن', age: '30', pregnant: true }]]) {
    const { e, find } = run([CR, EGFR(value)], patient);
    assert.equal(find('egfr_printed_low'), undefined, value);
    assert.equal(find('egfr_printed_normal'), undefined, value);
    assert.deepEqual(e.unmapped, ['eGFR']);
  }
});

test('P204-1: وقتی برگه eGFR دارد، کارتِ کراتینین عددِ حساب‌شده را «روی برگه نیست» نمی‌خواند', () => {
  const high = { name: 'Creatinine', value: '1.7 mg/dL', reference: '0.7 - 1.3' };
  assert.match(run([high, ACR]).find('kidney').must_say, /روی برگه نیست/);
  const withRow = run([high, EGFR('43'), ACR]);
  assert.doesNotMatch(withRow.find('kidney').must_say, /حساب شده/);
  assert.equal(withRow.find('kidney').urgency, run([high, ACR]).find('kidney').urgency);
});

test('P204-2: «قاعدگی» به مرد گفته نمی‌شود؛ برای زنِ در سنِ قاعدگی می‌ماند', () => {
  assert.doesNotMatch(run([ACR]).find('albuminuria_pattern').must_say, /قاعدگی/);
  assert.match(run([ACR], { sex: 'زن', age: '35' }).find('albuminuria_pattern').must_say, /عفونت ادراری، قاعدگی و قند/);
});

test('P204-2: هشدارِ کم‌خونیِ تنها هم «قاعدگی» را به مرد نمی‌گوید', () => {
  const hb = [{ name: 'Hemoglobin', value: '9.5 g/dL', reference: '12 - 17' }];
  const warn = (patient) => run(hb, patient).find('anemia_hb_alone').warnings.join(' ');
  assert.doesNotMatch(warn(), /قاعدگی/);
  assert.match(warn({ sex: 'زن', age: '35' }), /مدفوعِ سیاه، قاعدگیِ بسیار زیاد/);
});

test('P204-3: املا و علامت‌های ردیف: «Estimated GFR»، «e GFR»، «L <15»، «HOMA IR»', () => {
  for (const name of ['Estimated GFR', 'e GFR', 'Estimated Glomerular Filtration Rate']) {
    assert.ok(run([CR, { name, value: '45' }]).find('egfr_printed_low'), name);
  }
  for (const value of ['L <15', 'Less than 15']) {
    assert.match(run([CR, EGFR(value)]).find('egfr_printed_low').must_say, /کمتر از 15 است/);
  }
  const fbs = { name: 'Fasting Blood Sugar', value: '108 mg/dL', reference: '70 - 99' };
  const homa = (value) => run([fbs, { name: 'HOMA IR', value, reference: '< 2.5' }]).find('homa_ir_flagged');
  assert.ok(homa('5.9'));
  assert.equal(homa(' <5.9'), undefined);
});

test('P204-4: کنارِ eGFRِ چاپ‌شدهٔ پایین، کارتِ کراتینین «بیماریِ کلیه حساب نمی‌شود» نمی‌گوید', () => {
  const high = { name: 'Creatinine', value: '1.7 mg/dL', reference: '0.7 - 1.3' };
  assert.doesNotMatch(run([high, EGFR('43')]).find('kidney').must_say, /بیماری کلیه حساب نمی‌شود/);
  assert.match(run([high, EGFR('72')]).find('kidney').must_say, /بیماری کلیه حساب نمی‌شود/);
});
