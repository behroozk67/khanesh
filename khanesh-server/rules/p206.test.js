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
  assert.match(run().say, /از جمله استاتین‌ها/);
});

test('P206-4: CKِ طبیعی در بازهٔ چاپیِ برگه اعلام می‌شود؛ بیرون از آن نه', () => {
  assert.match(run().say, PRINTED);
  assert.match(run({ alt: '20', ast: '20' }).say, PRINTED);
  assert.doesNotMatch(run({ ckRef: '55 - 170' }).say, /را چاپ کرده/);
  assert.doesNotMatch(run({ ckRef: '' }).say, /را چاپ کرده/);
  // کارت‌هایی که نتیجه‌شان از «CK بالاست» می‌آید («منشأ عضلانی») جملهٔ خلافِ آن را کنارش ندارند.
  assert.doesNotMatch(run({ alt: '20', ast: '60' }).say, PRINTED);
  assert.equal(run({ alt: '100', ast: '60' }).say.split('را چاپ کرده').length - 1, 1);
  assert.match(run({ ckRef: '< 308' }).say, /برگهٔ شما حدِ بالای 308 را چاپ کرده/);
});
