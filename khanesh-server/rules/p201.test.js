// P201 — برگهٔ S14 (دیابتِ تازه‌کشف): پنج ایرادِ خروجیِ سرور.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './grade.js';
import { GroupedText } from './groups.js';
import { RULES, alreadyMeasured } from './patterns.js';

const gly = RULES.find((r) => r.id === 'glycosuria_pattern')
  .build({ graded: [{ test: 'GLU_F', value: 138, abnormal: true, dir: 'high' }], ungraded: {}, qual: {} });
const dx = (t) => RULES.find((r) => r.id === 'glycemia')
  .build({ graded: Object.entries(t).map(([test, value]) => ({ test, value, abnormal: true, dir: 'high' })), ungraded: {}, qual: {}, patient: {} }).must_say;

test('P201-1: قندِ دو ساعتهٔ چاپ‌شده دوباره پیشنهاد نمی‌شود', () => {
  const s = 'قند دو ساعته در صورت صلاحدید پزشک';
  assert.equal(alreadyMeasured(s, new Set(['GLU_2H'])), true);
  assert.equal(alreadyMeasured(s, new Set(['GLU_F'])), false);
});

test('P201-2: «قند ناشتای همین برگه»', () => {
  assert.match(gly.must_say, /قند ناشتای همین برگه 138/);
  assert.doesNotMatch(gly.must_say, /کنترل‌نشده/);
});

test('P201-3: قند ناشتا ≥ ۱۲۶ «بالاتر»، زیرِ آن «کمی»؛ level دست‌نخورده', () => {
  const g = evaluate('GLU_F', 138, 70, 99);
  assert.equal(g.fa, 'بالاتر از حد طبیعی');
  assert.equal(g.level, 'mild');
  assert.equal(evaluate('GLU_F', 125, 70, 99).fa, 'کمی بالاتر از حد طبیعی');
});

test('P201-4: متنِ قندِ ادرار در پاراگرافِ ادرار یک‌تکه می‌ماند', () => {
  const sugar = 'قند خون شما در محدودهٔ دیابت است.';
  const gt = new GroupedText([{ rule_id: 'glycosuria_pattern', must_say: gly.must_say }, { rule_id: 'glycemia', must_say: sugar }]);
  gt.fromModel([{ group: 'urine', text: gly.must_say }, { group: 'glucose', text: sugar }]);
  assert.equal(gt.texts.urine, gly.must_say);
  assert.equal(gt.meta.relocated, 0);
});

test('P201-5: سه شاهد ⇒ «دست‌کم دو»؛ دو شاهد همان متنِ قبلی', () => {
  assert.match(dx({ GLU_F: 138, GLU_2H: 236, HBA1C: 7.1 }), /چون دست‌کم دو آزمایشِ مستقل در محدودهٔ دیابت هستند،/);
  assert.match(dx({ GLU_F: 138, HBA1C: 7.1 }), /چون دو آزمایشِ مستقل هر دو در محدودهٔ دیابت هستند،/);
});
