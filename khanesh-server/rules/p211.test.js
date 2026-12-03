// P211 — برگهٔ S26 (شکِ لوپوس): بخشِ ایمنی ۱۷ جمله‌ی تکراری بود و توصیه‌ها متخصص را نام نمی‌بردند.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';
import { buildExpertView } from './expert.js';
import { autoAbRows } from './tumor_markers.js';

const row = (name, value, reference) => ({ name, value, reference });
const urine = (name, value, reference) => ({ name, value, reference, section: 'Urine Analysis' });
const ANA = row('ANA (IFA)', '1/640 Homogeneous', '< 1/80');
const DS = row('Anti ds-DNA', '180 IU/mL', '< 30');
const C3 = row('C3', '58 mg/dL', '90 - 180');
const C4 = row('C4', '6 mg/dL', '10 - 40');
const APL = row('Anti Phospholipid IgG', '8 U/mL', '< 12');
const WBC = row('WBC', '3.2 10*3/µL', '4.0 - 11.0');
const HGB = row('Hemoglobin', '10.8 g/dL', '12 - 16');
const PLT = row('Platelet', '128 10*3/µL', '150 - 450');
const UR = [urine('Protein', '2+', 'Negative'), urine('RBC', '10-12 /HPF', '0 - 2')];
const CR = row('Creatinine', '0.8 mg/dL', '0.5 - 0.9');
const S26 = [ANA, DS, C3, C4, APL, WBC, HGB, PLT, ...UR, CR];

function run(tests, patient = { sex: 'زن', age: '26' }) {
  const engineOut = runEngine({ patient, tests }, { diagnostics: true });
  const patternOut = runPatterns(engineOut);
  const recs = buildEngineRecommendations(patternOut, engineOut);
  const by = Object.fromEntries(patternOut.findings.map((f) => [f.pattern, f]));
  return { engineOut, patternOut, by, recs, all: recs.join('\n'), text: patternOut.findings.map((f) => f.must_say).join(' ') };
}
const immune = (r) => ['ana_family_result', 'complement_result', 'lupus_activity_link'].map((id) => r.by[id].must_say).join(' ');

test('P211-1: زیرِ جمع‌بندیِ لوپوس عدد یک بار گفته می‌شود و «تشخیص نیست» فقط یک بار', () => {
  const t = immune(run(S26));
  assert.ok(t.startsWith('ANA مثبت است (1/640، الگوی Homogeneous). anti-dsDNA بالاست (180؛ مرزِ برگه کمتر از 30).'), t);
  assert.ok(t.includes('C3 و C4 هر دو پایین‌اند (58 و 6).'), t);
  assert.ok(t.includes('یافته‌های ایمنیِ این برگه کنارِ خون و پروتئین در ادرار و کم‌بودنِ گلبول سفید، هموگلوبین و پلاکت'), t);
  assert.equal(t.split('تشخیص نیست').length - 1, 1, t);
  for (const bad of ['EULAR', 'امتیاز', 'AC-1', 'بی‌علامت', 'روی برگهٔ شما', 'به‌تنهایی']) assert.ok(!t.includes(bad), bad + ' | ' + t);
});

test('P211-2: تیترها فقط چیزی را که آزمایش شده نام می‌برند؛ جملهٔ «ANAِ منفی» با ANAِ مثبت نمی‌آید', () => {
  const r = run([ANA, DS, C3, C4]);   // بی کلیه و خون ⇒ بی جمع‌بندی
  assert.equal(r.by.lupus_activity_link, undefined);
  assert.equal(r.by.ana_family_result.headline, 'آنتی‌بادیِ اختصاصیِ هسته‌ای (anti-dsDNA) در آزمایش شما مثبت یا بالاتر از مرز است');
  assert.equal(r.by.complement_result.headline, 'کمپلمان C3 و C4 شما پایین‌تر از محدودهٔ چاپ‌شده است');
  assert.ok(!r.text.includes('ANAِ منفی'), r.text);
  assert.equal(run([C4]).by.complement_result.headline, 'کمپلمان C4 شما پایین‌تر از محدودهٔ چاپ‌شده است');
});

test('P211-3: معیارهای برداشته‌شده در نمای تخصصی‌اند', () => {
  const r = run(S26);
  assert.match(JSON.stringify(buildExpertView(r.engineOut, r.patternOut).findings.map((f) => f.pro)), /EULAR\/ACR/);
});

test('P211-4: توصیهٔ اول متخصص‌ها را نام می‌برد؛ ارجاعِ تکراری و تکهٔ بی‌فعل نمی‌آید؛ بارداری گفته می‌شود', () => {
  const r = run(S26);
  // P223 (مورد ۱۰): درگیریِ احتمالیِ کلیه ⇒ ۲۴ تا ۴۸ ساعت.
  assert.ok(r.recs[0].startsWith('در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، با متخصص روماتولوژی و کلیه (نفرولوژی) مطرح کنید'), r.recs[0]);
  assert.ok(!r.all.includes('احتمالاً نفرولوژی'), r.all);
  assert.ok(!r.all.includes('بررسی توسط متخصص روماتولوژی'), r.all);
  assert.ok(r.all.includes('اگر باردار هستید یا قصدش را دارید'), r.all);
  assert.ok(!run(S26, { sex: 'مرد', age: '26' }).all.includes('اگر باردار هستید'));
});

test('P211-5: زیرِ اورژانس، ارجاعِ روماتولوژی و نفرولوژی گم نمی‌شود', () => {
  const r = run(S26.map((t) => (t === PLT ? row('Platelet', '15 10*3/µL', '150 - 450') : t)));
  assert.equal(r.patternOut.overall_urgency, 'emergency');
  assert.match(r.all, /روماتولوژی/);
  assert.match(r.all, /نفرولوژی/);
});

test('P211-6: کنارِ الگوی لوپوس، «موقتی»، «مغز استخوان» و هپارین نمی‌آید؛ بی آن مثلِ پیش', () => {
  const r = run(S26);
  const said = r.text + ' ' + r.all;
  for (const bad of ['اغلب موقت', 'مغز استخوان', 'فقط پیگیری', 'هپارین']) assert.ok(!said.includes(bad), bad);
  assert.ok(r.by.leukopenia.must_say.includes('کنارِ یافته‌های ایمنی'));
  assert.ok(r.by.thrombocytopenia.must_say.includes('کاهشِ پلاکت را پزشک کنارِ یافته‌های ایمنی'));
  const plain = run([WBC, PLT]);
  assert.ok(plain.text.includes('مغز استخوان') && plain.text.includes('فقط پیگیری'));
  assert.ok(plain.all.includes('هپارین'));
});

test('P211-9: بی درگیریِ کلیه هم توصیهٔ اول متخصصِ روماتولوژی را نام می‌برد و ارجاع تکرار نمی‌شود', () => {
  for (const tests of [[ANA, DS, C3, WBC, HGB, PLT], [ANA, DS, C3, HGB], [ANA, DS, C3, PLT]]) {
    const r = run(tests);
    assert.ok(r.recs[0].startsWith('این هفته با متخصص روماتولوژی مطرح کنید و'), r.all);
    assert.ok(!r.all.includes('بررسی توسط متخصص روماتولوژی'), r.all);
  }
});

test('P211-10: باردارِ معلوم «اگر باردار هستید» نمی‌خواند', () => {
  const r = run(S26, { sex: 'زن', age: '26', pregnant: true });
  assert.ok(!r.all.includes('اگر باردار هستید یا قصدش را دارید'), r.all);
  assert.ok(r.all.includes('بگویید باردارید'), r.all);
});

test('P211-11: غربالگریِ کلیِ آنتی‌فسفولیپیدِ مثبت — «این هفته»، با قیدِ غیرِ معیار بودن', () => {
  const r = run([row('Anti Phospholipid IgG', '40 U/mL', '< 12')]);
  assert.equal(r.patternOut.overall_urgency, 'this_week');
  assert.ok(r.text.includes('جزو سه آزمایشِ معیار'), r.text);
});

test('P211-12: وقتی کارتِ دیگری دستورِ اول را دارد، متخصص در فهرست می‌ماند', () => {
  const r = run([...S26, row('CRP', '28 mg/L', '< 6'), row('FBS', '180 mg/dL', '70 - 100')]);
  assert.match(r.all, /با متخصص روماتولوژی و کلیه/);
  assert.ok(!r.recs.some((x) => x.startsWith('این برگه را همراه ببرید')), r.all);
});

test('P211-13: «Phospholipids» (چربی) آنتی‌بادی خوانده نمی‌شود', () => {
  for (const n of ['Phospholipids', 'Phospholipid']) assert.equal(run([row(n, '220 mg/dL', '150 - 250')]).engineOut.ungraded.APL, undefined, n);
  assert.ok(run([row('Anti Phospholipid Ab', '8 U/mL', '< 12')]).engineOut.ungraded.APL);
});

test('P211-7: «Anti Phospholipid IgG» خوانده می‌شود، کلیدِ خودش را دارد و کاردیولیپین فرض نمی‌شود', () => {
  const r = run([APL]);
  assert.ok(r.engineOut.ungraded.APL_IGG);
  assert.equal(r.engineOut.ungraded.ACL_IGG, undefined);
  assert.equal(r.patternOut.overall_urgency, 'routine');
  assert.ok(r.text.includes('جزو سه آزمایشِ معیار'), r.text);
  assert.equal(autoAbRows(r.engineOut)[0].name, 'آنتی‌فسفولیپید IgG');
});

test('P211-8: ردیفِ تیترِ ANA بازهٔ چاپیِ برگه را دارد', () => {
  const ana = autoAbRows(run([ANA]).engineOut).find((x) => x.key === 'ANA');
  assert.equal(ana.range, '< 1/80');
  assert.equal(ana.titreText, '1/640 Homogeneous');
});
