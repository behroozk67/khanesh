// ============================================================
// پروفایلِ بیمار (specs/011): نام، جنس، سن، بارداری، بیماری‌های زمینه‌ای.
//
// ⚠️ فقط با AUTH_REQUIRED=true سمتِ سرور ذخیره می‌شود. در حالتِ خاموش همهٔ درخواست‌ها
//    userId=1اند (auth.js، ANON_USER)، پس ذخیرهٔ *نام* اینجا یعنی بیمارِ بعدی نامِ بیمارِ قبلی
//    را می‌بیند. در آن حالت 409 «local_only» برمی‌گردد و فرانت پروفایل را فقط روی دستگاه نگه می‌دارد.
// ⚠️ نام هرگز از این ماژول به مسیرِ تحلیل یا مدل نمی‌رود — فقط سن/جنس/بارداری/شناسهٔ بیماری.
// ============================================================

import express from 'express';
import { requireAuth, AUTH_REQUIRED } from './auth.js';
import {
  getProfile, upsertProfile, listFamilyMembers, getFamilyMember, createFamilyMember, updateFamilyMember, deleteFamilyMember,
} from './database.js';
import { planAllows, requirePlanFeature } from './plans.js';
import { CONDITIONS, NONE_ID } from './rules/conditions.js';

const router = express.Router();
const IDS = new Set(CONDITIONS.map((c) => c.id));

// بازهٔ هر واحدِ سن (data-model.md). «روز» تا ۶۰ و «ماه» تا ۲۳ — بعد از آن واحدِ بزرگ‌تر.
const AGE_RANGE = { year: [1, 120], month: [1, 23], day: [0, 60] };
const GEST_RANGE = [1, 42];   // هفتهٔ بارداری — همان بازهٔ GEST_WEEKS_RANGE در rules/adapter.js و profileStore.js

export function ageInYears(value, unit) {
  if (value == null || !unit) return null;
  return unit === 'year' ? value : unit === 'month' ? value / 12 : value / 365.25;
}

// بازبینیِ کد #1: سنِ «۱۰ روز» دو ماه بعد هنوز «۱۰ روز» بود و برگهٔ شیرخوار با بازهٔ نوزادی سنجیده می‌شد.
//   سنِ روز/ماهی که بیش از ۷ روز پیش ثبت شده دوباره پرسیده می‌شود (همان قاعدهٔ profileStore.js در فرانت).
export const STALE_INFANT_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export function ageIsStale(p, now = Date.now()) {
  if (p?.ageUnit !== 'day' && p?.ageUnit !== 'month') return false;
  return !p.ageRecordedAt || now - p.ageRecordedAt > STALE_INFANT_AGE_MS;
}

export function intakeStep(p) {
  if (!p?.firstName || !p?.lastName) return 'name';
  if (!p.sex) return 'sex';
  if (p.ageValue == null || !p.ageUnit || ageIsStale(p)) return 'age';
  if (!p.conditionsAnswered) return 'conditions';
  return 'done';
}

const faDigits = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

const latin = (s) => String(s ?? '')
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/** بدنهٔ PATCH را با پروفایلِ موجود می‌سنجد. { patch } یا { error } (جملهٔ فارسی). */
export function validatePatch(body, current) {
  const patch = {};
  const b = body ?? {};
  for (const [k, fa] of [['firstName', 'نام'], ['lastName', 'نام خانوادگی']]) {
    if (!(k in b)) continue;
    const v = String(b[k] ?? '').trim();
    if (!v) return { error: `${fa} را وارد کنید.` };
    if (v.length > 50) return { error: `${fa} حداکثر ۵۰ حرف است.` };
    patch[k] = v;
  }
  if ('sex' in b) {
    if (b.sex !== 'male' && b.sex !== 'female') return { error: 'جنسیت را انتخاب کنید.' };
    patch.sex = b.sex;
  }
  if ('ageValue' in b || 'ageUnit' in b) {
    const unit = b.ageUnit ?? current?.ageUnit;
    const raw = 'ageValue' in b ? latin(b.ageValue).trim() : current?.ageValue;
    const n = typeof raw === 'number' ? raw : /^\d+$/.test(String(raw ?? '')) ? Number(raw) : NaN;
    const range = AGE_RANGE[unit];
    if (!range) return { error: 'واحدِ سن را انتخاب کنید (سال، ماه یا روز).' };
    if (!Number.isInteger(n) || n < range[0] || n > range[1]) {
      return { error: `سن باید عددی بین ${faDigits(range[0])} و ${faDigits(range[1])} ${unit === 'year' ? 'سال' : unit === 'month' ? 'ماه' : 'روز'} باشد.` };
    }
    patch.ageValue = n;
    patch.ageUnit = unit;
    patch.ageRecordedAt = Date.now();
  }
  if ('conditions' in b) {
    const list = Array.isArray(b.conditions) ? b.conditions.map(String) : null;
    if (!list) return { error: 'فهرستِ بیماری‌ها نامعتبر است.' };
    if (list.includes(NONE_ID) && list.length > 1) return { error: '«هیچ‌کدام» را نمی‌شود با بیماریِ دیگری با هم انتخاب کرد.' };
    const bad = list.filter((id) => id !== NONE_ID && !IDS.has(id));
    if (bad.length) return { error: 'بیماریِ ناشناخته در فهرست است.' };
    patch.conditions = [...new Set(list.filter((id) => id !== NONE_ID))];
    patch.conditionsAnswered = true;
  }
  // بارداری فقط برای زنِ ۱۰ سال و بالاتر (همان شرطِ صفحهٔ سن)؛ تغییرِ جنس/سن بارداریِ نامعتبر را خاموش می‌کند.
  const merged = { ...current, ...patch };
  const eligible = merged.sex === 'female' && (ageInYears(merged.ageValue, merged.ageUnit) ?? 0) >= 10;
  if ('pregnant' in b) {
    if (b.pregnant === true && !eligible) return { error: 'گزینهٔ بارداری فقط برای زنِ ۱۰ سال و بالاتر است.' };
    patch.pregnant = b.pregnant === true;
  } else if (current?.pregnant && !eligible) {
    patch.pregnant = false;
  }
  // سنِ بارداری (هفته): اختیاری، فقط همراهِ بارداری؛ زمانِ ثبت نگه داشته می‌شود تا هفتهٔ امروز حساب شود.
  const pregnantNow = 'pregnant' in patch ? patch.pregnant : current?.pregnant === true;
  if ('gestWeeks' in b) {
    const raw = latin(b.gestWeeks).trim();
    if (b.gestWeeks == null || raw === '') {
      patch.gestWeeks = null; patch.gestRecordedAt = null;
    } else {
      const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
      if (!pregnantNow) return { error: 'هفتهٔ بارداری فقط وقتی معنا دارد که «باردار هستم» انتخاب شده باشد.' };
      if (!Number.isInteger(n) || n < GEST_RANGE[0] || n > GEST_RANGE[1]) {
        return { error: `هفتهٔ بارداری باید عددی بین ${faDigits(GEST_RANGE[0])} و ${faDigits(GEST_RANGE[1])} باشد.` };
      }
      patch.gestWeeks = n; patch.gestRecordedAt = Date.now();
    }
  }
  if (!pregnantNow && current?.gestWeeks != null && !('gestWeeks' in patch)) { patch.gestWeeks = null; patch.gestRecordedAt = null; }
  // P199: هفتهٔ تولدِ نوزاد — مجموعهٔ بسته؛ «نمی‌دانم» = null. جدا از gestWeeks (هفتهٔ بارداریِ مادر).
  if ('birthGA' in b) {
    if (b.birthGA == null || b.birthGA === '' || b.birthGA === 'unknown') patch.birthGA = null;
    else if (['lt35', '35_37', '38plus'].includes(b.birthGA)) patch.birthGA = b.birthGA;
    else return { error: 'هفتهٔ تولد باید یکی از گزینه‌ها باشد.' };
  }
  return { patch };
}

function localOnly(_req, res, next) {
  if (!AUTH_REQUIRED) {
    return res.status(409).json({ error: 'در این نسخه پروفایل فقط روی همین دستگاه ذخیره می‌شود.', code: 'local_only' });
  }
  return next();
}

router.get('/', localOnly, requireAuth, async (req, res) => {
  try {
    const profile = await getProfile(req.user.userId);
    return res.json({ profile, intakeStep: intakeStep(profile) });
  } catch (e) {
    console.error('DB Error in GET /api/profile:', e.message);
    return res.status(500).json({ error: 'خواندنِ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

router.patch('/', localOnly, requireAuth, async (req, res) => {
  try {
    const current = await getProfile(req.user.userId);
    const { patch, error } = validatePatch(req.body, current);
    if (error) return res.status(400).json({ error });
    const profile = await upsertProfile(req.user.userId, patch);
    return res.json({ profile, intakeStep: intakeStep(profile) });
  } catch (e) {
    console.error('DB Error in PATCH /api/profile:', e.message);
    return res.status(500).json({ error: 'ذخیرهٔ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

// ── پروفایل‌های خانواده (P131) ─────────────────────────────
// سقف: سه عضو کنارِ صاحبِ حساب. هر عضو نتیجه و تاریخچهٔ جدا دارد؛ مقایسهٔ عددِ یک نفر با نفرِ دیگر خطای بالینی است.
export const MAX_FAMILY_MEMBERS = 3;
const NOT_FOUND = { error: 'این پروفایل پیدا نشد. پروفایلِ دیگری را انتخاب کنید.', code: 'member_not_found' };
const memberId = (raw) => (/^\d+$/.test(String(raw)) ? Number(raw) : null);

/** هدرِ x-member-id را با حسابِ واردشده می‌سنجد؛ عضوِ نامعتبر رد می‌شود، نه اینکه نتیجه به‌نامِ صاحبِ حساب بنشیند. */
export async function withMember(req, res, next) {
  const raw = req.get?.('x-member-id');
  if (!raw || !req.user?.userId || req.user.anonymous) return next();
  try {
    const id = memberId(raw);
    if (id == null || !(await getFamilyMember(req.user.userId, id))) return res.status(404).json(NOT_FOUND);
    req.memberId = id;
    return next();
  } catch (e) {
    console.error('DB Error in withMember:', e.message);
    return res.status(500).json({ error: 'خطای سرور. کمی بعد دوباره تلاش کنید.' });
  }
}

router.get('/members', localOnly, requireAuth, async (req, res) => {
  try {
    return res.json({
      members: await listFamilyMembers(req.user.userId),
      max: MAX_FAMILY_MEMBERS,
      allowed: await planAllows(req.user, 'family'),
    });
  } catch (e) {
    console.error('DB Error in GET /api/profile/members:', e.message);
    return res.status(500).json({ error: 'خواندنِ پروفایل‌ها انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

router.post('/members', localOnly, requireAuth, requirePlanFeature('family'), async (req, res) => {
  try {
    const { patch, error } = validatePatch(req.body, {});
    if (error) return res.status(400).json({ error });
    if (intakeStep(patch) !== 'done') return res.status(400).json({ error: 'اطلاعات این عضو کامل نیست.' });
    const member = await createFamilyMember(req.user.userId, patch, MAX_FAMILY_MEMBERS);
    if (!member) return res.status(409).json({ error: `حداکثر ${faDigits(MAX_FAMILY_MEMBERS)} عضوِ خانواده می‌توانید تعریف کنید.`, code: 'member_limit' });
    return res.status(201).json({ member });
  } catch (e) {
    console.error('DB Error in POST /api/profile/members:', e.message);
    return res.status(500).json({ error: 'ساختِ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

router.get('/members/:id', localOnly, requireAuth, async (req, res) => {
  try {
    const member = memberId(req.params.id) != null ? await getFamilyMember(req.user.userId, memberId(req.params.id)) : null;
    if (!member) return res.status(404).json(NOT_FOUND);
    return res.json({ profile: member, intakeStep: intakeStep(member) });
  } catch (e) {
    console.error('DB Error in GET /api/profile/members/:id:', e.message);
    return res.status(500).json({ error: 'خواندنِ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

router.patch('/members/:id', localOnly, requireAuth, async (req, res) => {
  try {
    const id = memberId(req.params.id);
    const current = id != null ? await getFamilyMember(req.user.userId, id) : null;
    if (!current) return res.status(404).json(NOT_FOUND);
    const { patch, error } = validatePatch(req.body, current);
    if (error) return res.status(400).json({ error });
    const member = await updateFamilyMember(req.user.userId, id, patch);
    return res.json({ member, profile: member, intakeStep: intakeStep(member) });
  } catch (e) {
    console.error('DB Error in PATCH /api/profile/members/:id:', e.message);
    return res.status(500).json({ error: 'ذخیرهٔ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

router.delete('/members/:id', localOnly, requireAuth, async (req, res) => {
  try {
    const id = memberId(req.params.id);
    if (id == null || !(await deleteFamilyMember(req.user.userId, id))) return res.status(404).json(NOT_FOUND);
    return res.json({ ok: true });
  } catch (e) {
    console.error('DB Error in DELETE /api/profile/members/:id:', e.message);
    return res.status(500).json({ error: 'حذفِ پروفایل انجام نشد. کمی بعد دوباره تلاش کنید.' });
  }
});

export default router;
