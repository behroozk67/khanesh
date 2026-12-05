// P210 — برگهٔ S25 (روماتوئید): Anti-CCP در «نتایج شما» نبود، توصیه «صبر کن» می‌گفت و روماتولوژی را در فهرستِ «ممکن است» پنهان می‌کرد.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runEngine } from './adapter.js';
import { runPatterns } from './patterns.js';
import { buildEngineRecommendations } from './prompt.js';
import { buildExpertView } from './expert.js';
import { autoAbRows } from './tumor_markers.js';

const row = (name, value, reference) => ({ name, value, reference });
const RF = row('RF (Quantitative)', '86 IU/mL', '< 15');
const CCP = row('Anti CCP', '240 U/mL', '< 20');
const CRP = row('CRP', '28 mg/L', '< 6');
const ESR = row('ESR 1st hr', '52 mm/h', '< 20');
const HGB = row('Hemoglobin', '11.0 g/dL', '12 - 16');
const ANA = row('ANA', 'Negative', 'Negative');
const S25 = [RF, CCP, CRP, ANA, ESR, HGB];

function run(tests) {
  const engineOut = runEngine({ patient: { sex: 'زن', age: '44' }, tests }, { diagnostics: true });
  const patternOut = runPatterns(engineOut);
  const recs = buildEngineRecommendations(patternOut, engineOut);
  return {
    engineOut, patternOut, recs,
    text: patternOut.findings.map((f) => f.must_say).join(' '),
    all: recs.join(' '),
    rows: autoAbRows(engineOut),
  };
}
const times = (s, re) => (s.match(new RegExp(re, 'g')) ?? []).length;
const JOINT = 'صبح‌ها خشک|خشکی صبحگاهی';

test('P210-1: Anti-CCP و ANA هر کدام یک ردیفِ نتیجه دارند، با همان حکمِ متن', () => {
  const { rows } = run(S25);
  const ccp = rows.filter((r) => r.key === 'ANTI_CCP');
  const ana = rows.filter((r) => r.key === 'ANA');
  assert.equal(ccp.length, 1);
  assert.equal(ana.length, 1);
  assert.equal(ccp[0].abnormal, true);
  assert.equal(ccp[0].value, 240);
  assert.equal(ccp[0].fa, 'بالاتر از محدودهٔ چاپ‌شده');
  assert.equal(ana[0].abnormal, false);
  assert.equal(ana[0].fa, 'منفی');
});

test('P210-2: C3ِ پایین «پایین» است؛ بی‌محدوده بی‌حکم؛ تومورمارکر دو بار نمی‌آید', () => {
  const { rows } = run([row('C3', '50 mg/dL', '90 - 180'), row('Anti dsDNA', '120 IU/mL'), row('CEA', '12 ng/mL', '< 5')]);
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(by.C3.dir, 'low');
  assert.equal(by.C3.fa, 'پایین‌تر از محدودهٔ چاپ‌شده');
  assert.equal(by.ANTI_DSDNA.abnormal, null);
  assert.equal(by.ANTI_DSDNA.verdict, 'noref');
  assert.equal(by.CEA, undefined);
});

test('P210-3: نمای تخصصی برای Anti-CCP «بدون حکم» نمی‌گوید و ANA را هم دارد', () => {
  const { engineOut, patternOut } = run(S25);
  const t = buildExpertView(engineOut, patternOut).tests;
  const ccp = t.filter((x) => /Anti-CCP/.test(x.name));
  assert.equal(ccp.length, 1);
  assert.equal(ccp[0].status_fa, 'بالاتر از محدودهٔ چاپ‌شده');
  assert.equal(t.filter((x) => /ANA/.test(x.name) && x.status_fa === 'منفی').length, 1);
});

test('P210-4: توصیهٔ نهایی روماتولوژی است، «کافی است» نمی‌آید و علامتِ مفصل یک بار', () => {
  const { recs, all, patternOut } = run(S25);
  assert.equal(patternOut.overall_urgency, 'this_week');
  assert.ok(recs[0].startsWith('این هفته با پزشک، ترجیحاً متخصص روماتولوژی'), recs[0]);
  assert.ok(!all.includes('کافی است'), all);
  assert.equal(times(all, JOINT), 1, all);
});

// P229 ردیفِ ۳۶ (تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): Anti-CCPِ قوی + RFِ بالا بی CRP هم «این هفته» و روماتولوژی است (پیش‌تر routine).
test('P210-5/P229: فقط RF و Anti-CCPِ قوی — «این هفته» با روماتولوژی و جملهٔ مفصل یک بار', () => {
  const { all, recs, patternOut } = run([RF, CCP]);
  assert.equal(patternOut.overall_urgency, 'this_week');
  assert.ok(recs[0].startsWith('این هفته با پزشک، ترجیحاً متخصص روماتولوژی'), recs[0]);
  assert.equal(times(all, JOINT), 1, all);
});

test('P210-6: Anti-CCPِ قوی با CRPِ طبیعی — جملهٔ مفصل در توصیه‌ها می‌ماند و «کافی است» نه', () => {
  const { all, patternOut } = run([RF, CCP, ESR, row('CRP', '3 mg/L', '< 6')]);
  assert.notEqual(patternOut.overall_urgency, 'emergency');
  assert.ok(!all.includes('کافی است'), all);
  assert.equal(times(all, JOINT), 1, all);
});

test('P210-11: تیترِ ANA در ردیفِ نتیجه «1» نشان داده نمی‌شود', () => {
  for (const v of ['1/640 Homogeneous', '1:320', '۱:۳۲۰']) {
    const r = run([row('ANA', v, '< 1/40')]).rows.find((x) => x.key === 'ANA');
    assert.equal(r.value, "—", v);   // موبایل خودِ value را چاپ می‌کند؛ null «null» می‌شد
    assert.ok(r.fa.includes(v), r.fa);
  }
});

test('P210-10: CRPِ کیفی کنارِ ESRِ طبیعی (کارتِ دیگری دستور می‌دهد) — جملهٔ مفصل گم نمی‌شود', () => {
  const { all } = run([RF, CCP, row('CRP', 'Positive 2+', 'Negative'), row('ESR', '8 mm/h', '< 20')]);
  assert.equal(times(all, JOINT), 1, all);
});

test('P210-7: کارتِ RF با Anti-CCPِ روی برگه آن را «انجام‌نشده» جلوه نمی‌دهد', () => {
  const withCcp = run(S25).text;
  assert.ok(withCcp.includes('Anti-CCP هم روی همین برگه سنجیده شده است.'));
  assert.ok(!withCcp.includes('نه RF تنها'));
  assert.ok(!withCcp.includes('همچنان علتش را مشخص نمی‌کند'));
  const without = run([RF, CRP]).text;
  assert.ok(without.includes('نه RF تنها'));
  assert.ok(without.includes('همچنان علتش را مشخص نمی‌کند'));
});

test('P210-8: با CRPِ بالا بخشی از ESR به کم‌خونی نسبت داده نمی‌شود', () => {
  assert.ok(!run([ESR, HGB, CRP]).text.includes('همان کم‌خونیِ شما توضیح می‌دهد'));
  assert.ok(run([ESR, HGB]).text.includes('همان کم‌خونیِ شما توضیح می‌دهد'));
});

test('P210-9: بی Anti-CCP و RF، توصیه‌های CRP و ESR مثلِ پیش', () => {
  const { all } = run([ESR]);
  assert.ok(all.includes('کافی است'), all);
  assert.ok(run([CRP]).all.includes('منشأ التهاب'));
});
