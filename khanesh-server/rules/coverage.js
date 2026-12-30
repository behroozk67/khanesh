// ============================================================
// سنجشِ «آیا مدل این یافته را واقعاً منتقل کرد؟»
//
// ⚠️ باگ واقعی (با فراخوانیِ زندهٔ gpt-4o-mini تأیید شد): تورِ ایمنیِ
//    اورژانس در server.js حضورِ یافته را با «زیررشتهٔ عینیِ کلِ must_say»
//    می‌سنجید. مدل یافتهٔ رابدومیولیز (۱۰ جمله) را خلاصه نوشت، تطبیقِ عینی
//    شکست خورد، و تور کلِ بلوک را دوباره append کرد → بیمار توضیح را دو بار
//    دید (۱۹ جمله، ۴ جملهٔ عیناً تکراری).
//
//    هرچه must_say غنی‌تر شود، کپیِ کلمه‌به‌کلمه بعیدتر است؛ یعنی آن تور
//    دقیقاً با هدفِ «تفسیر حرفه‌ای» در تضاد بود.
//
// راه‌حل: جمله‌به‌جمله بسنج. هر جمله با توکن‌های متمایزش (اعداد + واژه‌های
//    نه‌چندان رایج) سنجیده می‌شود، نه با زیررشتهٔ عینی — پس بازنویسیِ مدل
//    «منتقل‌شده» حساب می‌شود. فقط جمله‌هایی که واقعاً غایب‌اند برمی‌گردند.
//
// جهتِ خطا عمداً محافظه‌کارانه است: اگر شک داشتیم، جمله را غایب می‌گیریم و
//    اضافه می‌کنیم. تکرارِ یک جمله بد است؛ گم‌شدنِ یک هشدارِ اورژانسی خطرناک.
// ============================================================

import { FA_NAMES } from "./names.js";

// واژه‌های پرتکرار که حضورشان چیزی را اثبات نمی‌کند
const STOP_FA = new Set([
  "است", "هست", "بود", "شما", "این", "آن", "که", "برای", "با", "در", "از", "را",
  "هم", "یا", "ولی", "اما", "چون", "تا", "بر", "هر", "خود", "می‌شود", "میشود",
  "می‌تواند", "میتواند", "باید", "دارد", "دارید", "شده", "شود", "کنید", "نیست",
  "حد", "طبیعی", "مقدار", "خون", "بالا", "پایین", "بیشتر", "کمتر", "معمولاً",
]);

/** ارقام فارسی → لاتین، حذف نیم‌فاصله، یکسان‌سازی ی/ک عربی، حذف نشانه‌گذاری */
export function normalizeFa(s) {
  return String(s ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/‌/g, "")
    .replace(/[ىي]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** همان تقسیم‌بندیِ جمله که تورهای ایمنیِ server.js استفاده می‌کنند */
export function splitSentences(s) {
  return String(s ?? "")
    .split(/(?<=[.؟!])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** توکن‌های متمایزِ یک جمله: عددها + واژه‌های ≥۴ حرف که stop-word نیستند */
export function distinctiveTokens(sentence) {
  const words = normalizeFa(sentence).split(" ").filter(Boolean);
  return [...new Set(words.filter((w) => /\d/.test(w) || (w.length >= 4 && !STOP_FA.has(w))))];
}

/**
 * جمله‌هایی از must_say که در متنِ مدل پیدا نمی‌شوند.
 *
 * @param {string} mustSay   متنِ قطعیِ موتور
 * @param {string} modelText متنی که مدل نوشته (summary + interpretation)
 * @param {number} threshold نسبتِ توکنِ لازم برای «منتقل شده» (پیش‌فرض ۰.۶)
 * @returns {string[]} جمله‌های غایب، به همان ترتیبِ must_say
 */
export function missingSentences(mustSay, modelText, threshold = 0.6) {
  if (!mustSay) return [];
  // مسیرِ سریع: اگر عیناً آمده، هیچ‌چیز غایب نیست
  if (modelText && String(modelText).includes(mustSay)) return [];

  const modelTokens = new Set(normalizeFa(modelText).split(" ").filter(Boolean));
  return splitSentences(mustSay).filter((sent) => {
    const toks = distinctiveTokens(sent);
    // جمله‌ای که هیچ توکنِ متمایزی ندارد قابلِ سنجش نیست → غایب فرضش نکن
    if (!toks.length) return false;
    const hits = toks.filter((t) => modelTokens.has(t)).length;
    return hits / toks.length < threshold;
  });
}

/**
 * برای یک یافتهٔ اورژانسی، متنی که باید به تفسیر اضافه شود (یا "" اگر لازم نیست).
 * اگر هیچ جمله‌ای منتقل نشده باشد، سرتیتر هم می‌آید تا معلوم باشد دربارهٔ چیست.
 */
export function missingFindingText(finding, modelText, threshold = 0.6) {
  const missing = missingSentences(finding?.must_say, modelText, threshold);
  if (!missing.length) return "";
  const total = splitSentences(finding.must_say).length;
  const whollyAbsent = missing.length === total;
  return (whollyAbsent && finding.headline ? `${finding.headline}. ` : "") + missing.join(" ");
}

// ============================================================
// ادعای وضعیت دربارهٔ تستی که روی برگه نیست  (N4 / T10)
//
// دو تورِ بالا فقط چیزِ *افتاده* را برمی‌گردانند. این یکی مسئلهٔ برعکس است:
// چیزی که مدل *اضافه* کرده. مدل دیده «کراتینین اندازه‌گیری نشده» و نوشته
// «کراتینین شما طبیعی است» — یعنی بیمار دربارهٔ آزمایشی که اصلاً نداده،
// اطمینانِ خاطرِ کاذب می‌گیرد. این بدترین شکلِ خطاست، چون بی‌سروصداست.
//
// تطبیق از FA_NAMES می‌آید، نه regex روی نام تست: «کراتینین» → CREAT.
// هر جای دیگر این پروژه کلید را با faName() به متن تبدیل می‌کند؛ اینجا
// همان نگاشت برعکس خوانده می‌شود، پس افزودنِ یک تستِ جدید به names.js
// خودبه‌خود این تور را هم پوشش می‌دهد و هیچ فهرستِ دومی نگهداری نمی‌شود.
//
// ⚠️ جهتِ خطا اینجا برعکسِ دو تورِ بالاست و باید باشد. آن‌ها متن *اضافه*
//    می‌کنند، پس شک به نفعِ اضافه‌کردن است. این یکی متن *حذف* می‌کند، و
//    حذفِ نابه‌جا یعنی گم‌شدنِ حرفِ درست. پس سه شرط با هم لازم است:
//      ۱) جمله ادعای وضعیت داشته باشد (نه صرفاً نامِ تست را بیاورد)،
//      ۲) به تستی اشاره کند که اندازه‌گیری نشده،
//      ۳) و به هیچ تستِ اندازه‌گیری‌شده‌ای اشاره نکند.
//    شرط ۳ یعنی جملهٔ مخلوط («هموگلوبین پایین است و کراتینین طبیعی») نگه
//    داشته می‌شود. این حفره است و آگاهانه پذیرفته شده: بریدنِ نیمهٔ درستِ
//    یک جمله بدتر از نگه‌داشتنِ نیمهٔ غلط آن است، و N7 می‌گوید تورِ ایمنی
//    نباید با متنِ خوب بجنگد. اگر روزی لازم شد، جای درستش «بندِ ادعا» است
//    نه جمله.
// ============================================================

// جمله باید *ادعا* کند، نه فقط نام ببرد. روی متنِ نرمال‌شده تست می‌شود،
// پس نیم‌فاصله‌ها قبلاً حذف شده‌اند («اندازه‌گیری» → «اندازهگیری»).
const CLAIM_RX =
  /طبیعی|نرمال|در محدوده|سالم|مشکلی ندار|مشکلی نیست|بالاست|پایین است|بالا رفته|افزایش|کاهش/;

// «اندازه‌گیری نشده» خودش حرفِ درستِ موتور است — هرگز حذفش نکن. اگر مدل
// همان را بازنویسی کرده باشد، این جمله باید بماند.
const ABSENCE_RX =
  /اندازهگیری نشده|اندازهگیری نشد|انجام نشده|گزارش نشده|در دسترس نیست|موجود نیست/;

/** نام فارسی/لاتینِ یک کلید → شکل‌های قابلِ تطبیق در متن */
function surfaceForms(key, name) {
  const forms = [];
  const paren = String(name).match(/\(([^)]*)\)/)?.[1];
  forms.push(String(name).replace(/\([^)]*\)/g, " "));   // برچسبِ اصلی
  if (paren) forms.push(paren);                           // توضیحِ داخلِ پرانتز
  for (const tok of String(name).match(/[A-Za-z][A-Za-z0-9-]+/g) ?? []) forms.push(tok);
  if (/^[A-Z0-9_]+$/.test(key) && !key.includes("_")) forms.push(key);
  return [...new Set(forms.map(normalizeFa).filter((f) => f.length >= 2))];
}

/**
 * جمله‌هایی را که دربارهٔ تستِ اندازه‌گیری‌نشده ادعای وضعیت می‌کنند حذف می‌کند.
 *
 * @param {string}   text         متنِ مدل (summary یا interpretation)
 * @param {string[]} measuredKeys کلیدهایی که واقعاً روی برگه بوده‌اند
 * @param {object}   names        نگاشتِ کلید→نام (پیش‌فرض FA_NAMES)
 * @returns {string} همان متن، منهای جمله‌های ادعای کاذب
 */
export function stripUnmeasuredClaims(text, measuredKeys, names = FA_NAMES, allowedText = "") {
  if (!text) return text ?? "";
  const measured = new Set(measuredKeys ?? []);
  // P253 (fcafd2d0): واژه‌هایی که خودِ یافته‌های فعالِ موتور در headline/must_say آورده‌اند
  // (مثل «ذخیره آهن» / «کمبود آهن» وقتی فقط فریتین روی برگه بوده و IRON سرم نبوده)
  // ادعای اختراعی مدل نیستند و نباید باعث حذف جملهٔ خلاصه یا تفسیر شوند.
  const allowedNorm = allowedText ? ` ${normalizeFa(allowedText)} ` : "";

  // فقط کلیدهایی که *نامِ* قابلِ تطبیق دارند. کلیدِ بدونِ نام در FA_NAMES
  // اصلاً نباید در متن باشد (کلاسِ N8) و اینجا هم قضاوتش نمی‌کنیم.
  const index = Object.entries(names).map(([key, name]) => ({
    key,
    forms: surfaceForms(key, name),
  }));

  const kept = splitSentences(text).filter((sent) => {
    const norm = ` ${normalizeFa(sent)} `;
    if (!CLAIM_RX.test(norm)) return true;      // ادعایی در کار نیست
    if (ABSENCE_RX.test(norm)) return true;     // خودش می‌گوید اندازه‌گیری نشده

    const hit = index.filter(({ forms }) => forms.some((f) => norm.includes(` ${f} `)));
    if (hit.some(({ key }) => measured.has(key))) return true;
    const unmeasured = hit.filter(({ key }) => !measured.has(key));
    if (!unmeasured.length) return true;
    if (allowedNorm && unmeasured.every(({ forms }) => forms.some((f) => norm.includes(` ${f} `) && allowedNorm.includes(` ${f} `)))) {
      return true;
    }

    // ⚠️ نامِ دو تستِ هم‌خانواده می‌تواند تا یک واژه به هم نزدیک باشد:
    //    «قند خون» (GLU_RANDOM) و «قند ناشتا» (GLU_F). اگر برگه فقط قند ناشتا
    //    داشته باشد و مدل بنویسد «قند خون شما بالاست»، تطبیقِ سرراست آن را
    //    ادعای کاذب می‌شمارد و یک جملهٔ *درست* را می‌بُرد. پس اگر نامِ تستِ
    //    اندازه‌گیری‌نشده حتی یک واژهٔ معنادار با نامِ یک تستِ اندازه‌گیری‌شده
    //    مشترک داشته باشد، مرجعِ جمله مبهم است و حذف نمی‌کنیم.
    const measuredTokens = new Set(
      index.filter(({ key }) => measured.has(key))
        .flatMap(({ forms }) => forms.flatMap((f) => f.split(" ")))
        .filter((w) => w.length >= 3),
    );
    const ambiguous = unmeasured.some(({ forms }) =>
      forms.flatMap((f) => f.split(" ")).some((w) => w.length >= 3 && measuredTokens.has(w)),
    );
    return ambiguous;
  });

  return kept.join(" ");
}

// ============================================================
// واژه‌های forbid در متنِ خودِ مدل  (N9، بازبینیِ ۲۰۲۶-۱۰-۱۳ یافتهٔ ۲۲)
//
// forbid تا امروز فقط روی فهرستِ توصیه‌ها اعمال می‌شد؛ summary/interpretation ِ مدل را فقط قاعدهٔ ۳ِ پرامپت نگه می‌داشت —
// یعنی همان «دستورِ منفی» که N13 نشان داد مدل نادیده می‌گیرد. خطای اصلیِ N9 دقیقاً این بود: آهن برای کم‌خونیِ ماکروسیتیک.
//
// جمله‌ای از متنِ مدل که واژهٔ ممنوعِ یک یافته را دارد *جایگزین* می‌شود، نه فقط حذف: جای اولین جملهٔ آلوده، آن بخش از must_say ِ
// همان یافته می‌نشیند که در بقیهٔ متن نیامده (missingFindingText) — پس حرفِ درستِ موتور گم نمی‌شود و تکرار هم نمی‌شود.
// معافیت (همان R3-CR2 ِ buildEngineRecommendations): اگر یافتهٔ *دیگری* خودش دربارهٔ آن واژه است (headline/must_say)، جمله دست
// نمی‌خورد — forbid ِ ماکروسیتیک نباید «فریتینِ شما پایین است» ِ یافتهٔ کمبودِ آهنِ همان برگه را پاک کند.
// تطبیق: آغازِ واژه پس از normalizeFa («آهن» «آهن‌دار» را می‌گیرد؛ «iron» «environment» را نه).
// ============================================================
const startsWord = (normText, w) => {
  const nw = normalizeFa(w);
  if (!nw) return false;
  return (" " + normText).includes(" " + nw);
};

/**
 * @param {string} text متنِ مدل (summary یا interpretation)
 * @param {object[]} findings یافته‌های نمایشی (patternOut.findings)
 * @returns {{ text: string, hits: {word:string, rule_id:string, sentence:string}[] }}
 */
export function replaceForbiddenSentences(text, findings) {
  const bans = (findings ?? []).flatMap((f) => (f.forbid ?? []).map((w) => ({ w, by: f })));
  if (!bans.length || !text) return { text, hits: [] };
  const ownedElsewhere = (b) => findings.some((o) => o !== b.by && startsWord(normalizeFa(`${o.headline ?? ""} ${o.must_say ?? ""}`), b.w));
  const live = bans.filter((b) => !ownedElsewhere(b));
  if (!live.length) return { text, hits: [] };

  const sents = splitSentences(text);
  const hits = [];
  const slots = new Map();   // یافته → اندیسِ اولین جملهٔ آلوده‌اش
  const kept = sents.map((s, i) => {
    const n = normalizeFa(s);
    const b = live.find((x) => startsWord(n, x.w));
    if (!b) return s;
    hits.push({ word: b.w, rule_id: b.by.rule_id, sentence: s });
    if (!slots.has(b.by)) slots.set(b.by, i);
    return null;
  });
  if (!hits.length) return { text, hits };
  const rest = kept.filter(Boolean).join(" ");
  for (const [f, i] of slots) {
    const add = missingFindingText(f, rest);
    if (add) kept[i] = add;
  }
  return { text: kept.filter(Boolean).join(" "), hits };
}
