// P203 — برگهٔ S16 (پیش‌دیابت): HOMA-IR بی‌حرف و انسولینِ «طبیعی»، نکتهٔ «پیش‌دیابت یا طبیعی»، توضیحِ نقرس بدونِ جایگاهِ عدد.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { normalRangeParagraph } from './printed.js';

const SHEET = [
  { name: 'Fasting Blood Sugar', value: '108 mg/dL', reference: '70 - 99' },
  { name: 'HbA1c', value: '5.9 %', reference: '4.0 - 5.6' },
  { name: 'Insulin (Fasting)', value: '22 µIU/mL', reference: '2.6 - 24.9' },
  { name: 'HOMA-IR', value: '5.9', reference: '< 2.5' },
  { name: 'Uric Acid', value: '6.3 mg/dL', reference: '2.6 - 6.0' },
];
function run(tests = SHEET) {
  const e = runEngine({ patient: { sex: 'زن', age: '36' }, tests }, { diagnostics: true });
  const { findings } = runPatterns(e);
  return { e, find: (id) => findings.find((f) => f.rule_id === id) };
}
const swap = (name, value) => SHEET.map((t) => (t.name === name ? { ...t, value } : t));

test('P203-1: HOMA-IRِ بالای حدِ آزمایشگاه گفته می‌شود و انسولین در فهرستِ «طبیعی» نیست', () => {
  const { e, find } = run();
  assert.match(find('homa_ir_flagged').must_say, /HOMA-IR شما \(5\.9\).*کمتر از 2\.5.*مقاومت به انسولین/);
  assert.deepEqual(e.unmapped, []);
  assert.doesNotMatch(normalRangeParagraph(e), /انسولین/);
});

test('P203-1: HOMA-IRِ داخلِ حدِ آزمایشگاه، یا بی‌حد، مثلِ قبل می‌ماند', () => {
  for (const tests of [swap('HOMA-IR', '1.8'), SHEET.map((t) => (t.name === 'HOMA-IR' ? { name: t.name, value: t.value } : t))]) {
    const { e, find } = run(tests);
    assert.equal(find('homa_ir_flagged'), undefined);
    assert.deepEqual(e.unmapped, ['HOMA-IR']);
    assert.match(normalRangeParagraph(e), /انسولین/);
  }
});

test('P203-2: با HbA1cِ ۵٫۹ نکتهٔ ناشتایی از «پیش‌دیابت یا طبیعی» حرف نمی‌زند؛ با HbA1cِ طبیعی می‌ماند', () => {
  const high = run().find('glycemia').warnings.join(' ');
  assert.match(high, /۸ ساعت/);
  assert.doesNotMatch(high, /تفاوتِ/);
  assert.match(run(swap('HbA1c', '5.3 %')).find('glycemia').warnings.join(' '), /تفاوتِ/);
});

test('P203-3: اسید اوریکِ زیرِ ۶٫۸ می‌گوید عدد زیرِ حدِ بلورسازی است؛ بالای آن نه', () => {
  assert.match(run().find('hyperuricemia').must_say, /عددِ شما زیرِ این حد است/);
  assert.doesNotMatch(run(swap('Uric Acid', '7.4 mg/dL')).find('hyperuricemia').must_say, /زیرِ این حد/);
});
