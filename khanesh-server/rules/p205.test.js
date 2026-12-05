// P205 — برگهٔ S18 (چربیِ مخلوط): «LDL Cholesterol (Direct)» خوانده نمی‌شد و متن می‌گفت «LDL روی این برگه نیست».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine, keyForName, splitNonHdl } from './adapter.js';
import { runPatterns } from './patterns.js';

const row = (name, value, reference) => ({ name, value, reference });
const SHEET = [
  row('Cholesterol Total', '248 mg/dL', '< 200'), row('Triglyceride', '310 mg/dL', '< 150'),
  row('HDL Cholesterol', '34 mg/dL', '> 40'), row('LDL Cholesterol (Direct)', '156 mg/dL', '< 130'),
  row('Non-HDL Cholesterol', '214 mg/dL', '< 130'),
];
function run(tests = SHEET) {
  const e = runEngine({ patient: { sex: 'مرد', age: '45' }, tests }, { diagnostics: true });
  const p = runPatterns(e);
  const lipid = p.findings.find((f) => /منهای HDL|LDL|تری‌گلیسرید/.test(f.must_say));
  return { e, p, lipid, text: p.findings.map((f) => [f.must_say, ...(f.warnings ?? [])].join(' ')).join(' ') };
}

test('P205-1: املاهای LDL/HDL با «Direct» و «Calc» خوانده می‌شوند؛ بیلی‌روبینِ مستقیم همان می‌ماند', () => {
  for (const n of ['LDL Cholesterol (Direct)', 'LDL (Direct)', 'Direct LDL', 'LDL Direct', 'LDL-C (Direct)', 'LDL (Calculated)', 'LDL (Calc)', 'LDL مستقیم']) {
    assert.equal(keyForName(n), 'LDL', n);
  }
  for (const n of ['HDL Cholesterol (Direct)', 'HDL (Direct)', 'Direct HDL']) assert.equal(keyForName(n), 'HDL', n);
  assert.equal(keyForName('Bilirubin (Direct)'), 'BILI_D');
  assert.equal(keyForName('Direct Bilirubin'), 'BILI_D');
  assert.equal(keyForName('Non-HDL Cholesterol'), null);
  const { text } = run();
  assert.match(text, /کلسترول بد \(LDL\) 156/);
  assert.doesNotMatch(text, /روی این برگه نیست و اندازه‌گیریِ آن/);
});

test('P205-2: Non-HDLِ هم‌خوان و توضیح‌داده‌شده «تفسیرنشده» نیست؛ ناهم‌خوان یا بی‌توضیح می‌ماند', () => {
  const left = (tests) => { const { e, p } = run(tests); return splitNonHdl(e.unmapped, e, p.findings); };
  assert.deepEqual(left(SHEET), []);
  assert.deepEqual(left(SHEET.map((t) => (t.name.startsWith('Non') ? row(t.name, '180 mg/dL') : t))), ['Non-HDL Cholesterol']);
  assert.deepEqual(left([row('Non-HDL Cholesterol', '214 mg/dL')]), ['Non-HDL Cholesterol']);
});

test('P205-3: با تری‌گلیسریدِ بالا شرطی گفته نمی‌شود', () => {
  assert.match(run().text, /به‌ویژه که تری‌گلیسیریدِ شما هم بالاست/);
  const normalTg = run(SHEET.map((t) => (t.name === 'Triglyceride' ? row(t.name, '120 mg/dL', '< 150') : t)));
  // P229 ردیفِ ۵۲: TGِ نه‌بالای همین برگه ⇒ «یا تری‌گلیسرید بالا» گفته نمی‌شود.
  assert.match(normalTg.text, /به‌ویژه اگر دیابت داشته باشید/);
  assert.doesNotMatch(normalTg.text, /یا تری‌گلیسرید بالا/);
});

test('P205-5: با TG ≥ ۵۰۰ هم LDLِ مستقیمِ بالا گفته می‌شود؛ محاسبه‌ای و طبیعی نه', () => {
  const sheet = (name, ldl) => SHEET.map((t) => (t.name === 'Triglyceride' ? row(t.name, '600 mg/dL', '< 150') : t.name.startsWith('LDL') ? row(name, ldl) : t));
  assert.match(run(sheet('LDL (Direct)', '156 mg/dL')).text, /مستقیم اندازه‌گیری شده 156/);
  assert.doesNotMatch(run(sheet('LDL', '156 mg/dL')).text, /مستقیم اندازه‌گیری شده/);
  assert.doesNotMatch(run(sheet('LDL (Direct)', '90 mg/dL')).text, /مستقیم اندازه‌گیری شده/);
});

test('P205-4: با TG بالای ۴۰۰، LDLِ مستقیم «محاسبه‌ای و غیرقابل‌اعتماد» خوانده نمی‌شود', () => {
  const tg = (name) => SHEET.map((t) => (t.name === 'Triglyceride' ? row(t.name, '450 mg/dL', '< 150') : t.name.startsWith('LDL') ? row(name, '156 mg/dL') : t));
  assert.doesNotMatch(run(tg('LDL Cholesterol (Direct)')).text, /محاسبه‌ای است/);
  assert.match(run(tg('LDL Cholesterol')).text, /محاسبه‌ای است/);
  assert.match(run([...tg('LDL Cholesterol (Direct)'), row('LDL (Calculated)', '190 mg/dL')]).text, /محاسبه‌ای است/);
});
