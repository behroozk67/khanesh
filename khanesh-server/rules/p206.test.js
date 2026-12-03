// P206 — برگهٔ S19 (قلبی روی استاتین): متن از «قطع نکنید» و از اینکه برگه CK را طبیعی چاپ کرده حرفی نمی‌زد.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';

const row = (name, value, reference) => ({ name, value, reference });
function run({ alt = '58', ast = '44', ck = '290', ckRef = '39 - 308', age = '66', sex = 'مرد', extra = [], pregnant } = {}) {
  const tests = [row('SGPT (ALT)', alt + ' U/L', '< 41'), row('SGOT (AST)', ast + ' U/L', '< 40'), ...(ck ? [row('CPK', ck + ' U/L', ckRef)] : []), ...extra];
  const f = runPatterns(runEngine({ patient: { sex, age, pregnant }, tests }, { diagnostics: true })).findings;
  return { say: f.map((x) => x.must_say).join(' '), warn: f.flatMap((x) => x.warnings ?? []).join(' ') };
}
const KEEP = /استاتین\) می‌خورید، بدونِ نظرِ پزشک قطعش نکنید/;
const PRINTED = /برگهٔ شما بازهٔ 39 تا 308 را چاپ کرده که این عدد در آن طبیعی است/;

test('P206-1: آنزیمِ کمی‌بالای کبد ⇒ «استاتین را خودسرانه قطع نکنید»', () => {
  assert.match(run().warn, KEEP);
  assert.match(run({ ck: null }).warn, KEEP);
});

test('P206-2: جایی که ادامهٔ دارو امن نیست گفته نمی‌شود', () => {
  assert.doesNotMatch(run({ alt: '130' }).warn, KEEP);
  assert.doesNotMatch(run({ ck: '900' }).warn, KEEP);
  assert.doesNotMatch(run({ age: '12' }).warn, KEEP);
  assert.doesNotMatch(run({ sex: 'زن', age: '30', pregnant: true, ck: null }).warn, KEEP);
  assert.doesNotMatch(run({ extra: [row('Bilirubin Total', '2.0 mg/dL', '0.3 - 1.2')] }).warn, KEEP);
  assert.doesNotMatch(run({ extra: [row('Bilirubin Direct', '1.5 mg/dL', '0 - 0.3')] }).warn, KEEP);
});

test('P206-3: CKِ بالا استاتین را هم علتِ ممکن می‌داند', () => {
  // P223: CKِ ۲۹۰ با بازهٔ چاپیِ 39–308 دیگر «بالا» نیست؛ CKِ بالای سقفِ چاپی همان متن را می‌گیرد.
  assert.match(run({ ck: '400' }).say, /از جمله استاتین‌ها/);
});

// P223 (مورد ۸): جملهٔ «برگه بازهٔ … را چاپ کرده» دیگر لازم نیست؛ CKِ بزرگسال داخلِ سقفِ چاپی خودش طبیعی است (rules/p223.test.js).
test('P206-4 (P223): CKِ داخلِ سقفِ چاپی طبیعی است و «CK بالاست» گفته نمی‌شود؛ بی‌بازهٔ چاپی همان بازهٔ موتور', () => {
  for (const ckRef of ['39 - 308', '< 308']) assert.doesNotMatch(run({ ckRef, alt: '20', ast: '20' }).say, /CK|کراتین کیناز/, ckRef);
  assert.match(run({ ckRef: '', alt: '20', ast: '20' }).say, /CK|کراتین کیناز/);
  assert.doesNotMatch(run().say, PRINTED);
});
