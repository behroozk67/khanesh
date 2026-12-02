// P200 — برگهٔ S11: کلسترولِ ۲۶۷ در جدول «کمی بالاتر از حد طبیعی» بود، در حالی که NCEP از ۲۴۰ «بالا» می‌داند.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './grade.js';

test('P200: کلسترول ≥ ۲۴۰ و TG ≥ ۲۰۰ «بالاتر از حد طبیعی»، زیرِ آن «کمی بالاتر»؛ درجه/level دست‌نخورده', () => {
  const c267 = evaluate('CHOL', 267, 0, 200);
  assert.equal(c267.fa, 'بالاتر از حد طبیعی');
  assert.equal(c267.level, 'mild');
  assert.equal(evaluate('CHOL', 220, 0, 200).fa, 'کمی بالاتر از حد طبیعی');
  assert.equal(evaluate('TG', 250, 0, 150).fa, 'بالاتر از حد طبیعی');
  assert.equal(evaluate('TG', 180, 0, 150).fa, 'کمی بالاتر از حد طبیعی');
  // بیمارِ سرطانی: برچسبِ CTCAE همان می‌ماند
  assert.equal(evaluate('CHOL', 267, 0, 200, true).fa, 'کمی بالاتر از حد طبیعی');
});
