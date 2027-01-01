// ============================================================
// LabMate — پرامپت موتور-محور
//
// تفاوت با پرامپت قبلی:
//   قبل: مدل خودش تحلیل می‌کرد → gpt-4o-mini نمی‌فهمید،
//        gpt-4o می‌فهمید ولی ۳۵ برابر گران بود و باز هم
//        «رژیم غنی از آهن» برای کم‌خونی ماکروسیتیک می‌گفت.
//
//   حالا: موتور تصمیم می‌گیرد، مدل فقط فارسی می‌نویسد.
//         → gpt-4o-mini کافی است.
// ============================================================

import { alreadyMeasured, SUGGEST_TESTS, textNamesTest } from "./patterns.js";
import { normalizeFa, splitSentences } from "./coverage.js";
import { TEST_MEDLINE_MAP, formatMedlineContext } from "./medline.js";
import { levelGrade } from "./patterns_utils.js";
import { engineClosingBlocks } from "./printed.js";
import { qualVerdict } from "./patterns_utils.js";
import { faName } from "./names.js";
import { SPECIMEN_FA, FLUID_TYPE_FA } from "./specimen.js";
import { activeConditionIds, conditionFa } from "./conditions.js";
import { INTERP_GROUPS, groupOf, groupTitleFor, orderFindings, renderGroupedMustSay } from "./groups.js";

// P144: بیماریِ فعالی که موتور واقعاً به کار برد — همان تعریفِ engineContext در server.js.
const usedConditionsFa = (engineOut, patterns, input) => {
  const used = new Set((patterns?.findings ?? []).flatMap((f) => f.applied_conditions ?? []));
  if ((engineOut?.graded ?? []).some((g) => g.ctcaeGrade != null)) used.add("cancer");
  return activeConditionIds(input).filter((id) => used.has(id)).map(conditionFa);
};
import { isNeonate, neonatalVoice } from "./neonatal.js";
import { softExcludedSummaryLine } from "./referenceContext.js";
import { parseReference } from "./units.js";

// ═══ P216 (برگهٔ S29، ۲۰۲۶-۱۲-۰۳): ردیفِ نشناخته‌ای که عددش بیرون از بازهٔ چاپیِ همان ردیف است ═══
// DeepSeek «CA 125» را «CA 12S» خواند ⇒ ردیف تفسیر نشد و مدل نوشت «فقط CA 19-9 بالاتر است». موتور نمی‌داند آن ردیف چیست، پس
// فوریت دست نمی‌خورد؛ فقط «بیرون از بازهٔ چاپیِ خودش» گفته می‌شود، و فقط وقتی عدد ساده، بازه پارس‌شدنی و نام یکتا است (N4).
// نام و عدد متنِ خامِ OCR‌اند و هرگز به مدل نمی‌روند (notes.md)؛ این‌ها پس از پاسخِ مدل در کد گذاشته می‌شوند.
const parseUnreadNum = (v) => {
  const s = String(v ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
  const norm = s
    .replace(/^(?:[HL]\s+)?(?:<=|=<)\s*/i, "≤ ")
    .replace(/^(?:[HL]\s+)?(?:>=|=>)\s*/i, "≥ ")
    .replace(/^(?:[HL]\s+)?(?:(?:less|lower)\s+than\b|کمتر\s*از)\s*/i, "< ")
    .replace(/^(?:[HL]\s+)?(?:(?:more|greater|higher)\s+than\b|بیشتر\s*از)\s*/i, "> ");
  const m = norm.match(/^([<>≤≥])?\s*(-?\d+(?:\.\d+)?)(?:\s+[HL])?$/i);
  if (!m) return null;
  return { op: m[1] ?? null, n: Number(m[2]) };
};
const BENIGN_UNREAD_POS_NAME = /\b(?:rh|rhesus|blood\s*group|abo|immunity)\b|گروه\s*خونی|anti[-\s]?hbs|(?:rubella|measles|mumps|varicella|vzv|cmv|ebv|hsv|toxo|hav)\b.*\bigg\b/i;
const NEG_REF_RE = /^(?:neg(?:ative)?|non[-\s]?reactive|not\s*detected|undetected|normal|nil|none|منفی|غیر\s*واکنش[‌ ]?گر|طبیعی)$/i;
function evalUnreadHit(name, r, sex, age) {
  if (!r) return null;
  const pn = parseUnreadNum(r.value);
  if (pn) {
    const ref = parseReference(r.reference, sex, age);
    if (!ref || (ref.lo == null && ref.hi == null)) return null;
    // بازبینیِ ۲۰۲۶-۱۲-۰۳: «150.000-450.000» (نقطهٔ هزارگان) ۱۵۰–۴۵۰ خوانده می‌شد ⇒ پلاکتِ ۲۵۰۰۰۰ «بیرون از محدوده». مبهم ⇒ ادعا نه (N4).
    if (pn.n >= 1000 && /\d\.\d{3}(?!\d)/.test(String(r.reference))) return null;
    // P248: عملگرهای سانسور رعایت می‌شوند — «<10» هرگز بیرون از سقفِ «0-5» نیست؛ ولی «>500» بالای «<100» و «<20» زیرِ «>=60» بیرون‌اند.
    const isLt = pn.op === "<" || pn.op === "≤";
    const isGt = pn.op === ">" || pn.op === "≥";
    const high = ref.hi != null && !isLt && (pn.n > ref.hi || (pn.op === ">" && pn.n >= ref.hi));
    const low = ref.lo != null && !isGt && (pn.n < ref.lo || (pn.op === "<" && pn.n <= ref.lo));
    if (high || low) {
      const dist = high ? (ref.hi > 0 ? pn.n / ref.hi : pn.n) : (ref.lo > 0 ? ref.lo / Math.max(pn.n, 1e-6) : -pn.n);
      return {
        dir: high ? "high" : "low",
        dist,
        entry: {
          name,
          value: `${String(r.value).trim()}${r.unit ? ` ${r.unit}` : ""}`,
          reference: String(r.reference).trim(),
          // P223 (مورد ۵، تصمیمِ مالکِ پروژه بی‌منبع): بیش از ۳ برابرِ سقف یا کمتر از یک‌سومِ کفِ چاپی ⇒ «خیلی بیرون».
          far: (high && ref.hi > 0 && pn.n > 3 * ref.hi) || (low && ref.lo > 0 && pn.n < ref.lo / 3),
        },
      };
    }
    return { dir: "in", dist: 0, entry: null };
  }
  // P248: ردیفِ کیفیِ مثبتِ خوانده‌نشده (مثلاً Positive/Reactive/Detected/1+ کنارِ مرجعِ Negative، یا غیرخوش‌خیم) نباید کنار تیتر «همه‌چیز طبیعی است» بنشیند.
  if (qualVerdict(r.value).state === "pos") {
    const refStr = String(r.reference ?? "").trim();
    const refSaysNeg = refStr && NEG_REF_RE.test(refStr);
    if (refSaysNeg || (!refStr && !BENIGN_UNREAD_POS_NAME.test(String(name)))) {
      return {
        dir: "pos",
        dist: 1,
        entry: {
          name,
          value: String(r.value).trim(),
          reference: refStr || "منفی/طبیعی",
          far: false,
        },
      };
    }
  }
  return null;
}

export function unreadOutOfRange(names, rows, sex = null, age = null) {
  const out = [];
  for (const name of new Set(names ?? [])) {
    const hits = (rows ?? []).filter((r) => r?.name === name);
    if (!hits.length) continue;
    if (hits.length === 1) {
      const res = evalUnreadHit(name, hits[0], sex, age);
      if (res?.entry) out.push(res.entry);
      continue;
    }
    // P249: ردیفِ تکراریِ چندصفحه‌ای — اگر همهٔ ردیف‌های قابل‌ارزیابی هم‌جهت بیرون از محدودهٔ خودشان باشند
    //   (مثلاً سدیم ۱۳۰ و ۱۳۲ کنارِ ۱۳۶–۱۴۵ در صفحات ۱ و ۳)، یک بار با بدترین مقدار گزارش می‌شود.
    //   اگر یکی داخلِ بازه باشد یا جهت‌ها متضاد باشند، مبهم ⇒ سکوت.
    const evals = hits.map((h) => evalUnreadHit(name, h, sex, age)).filter(Boolean);
    if (evals.length !== hits.length) continue;
    const dir = evals[0].dir;
    if (dir === "in" || !evals.every((x) => x.dir === dir)) continue;
    const worst = evals.reduce((a, b) => (b.dist > a.dist ? b : a));
    if (worst?.entry) out.push(worst.entry);
  }
  return out;
}
const oorItem = (o) => `«${o.name}» (${o.value}، محدودهٔ چاپ‌شده ${o.reference})`;
/** P223 (مورد ۵): ردیفِ نشناختهٔ «خیلی بیرون» فوریت نمی‌سازد (موتور نمی‌داند چیست) ولی دستورِ بی‌زمان هم نمی‌گیرد. */
export function withFarUnreadRec(recs, oor) {
  const far = (oor ?? []).filter((o) => o.far);
  if (!far.length) return recs;
  const line = `این هفته این برگه را به پزشک نشان دهید؛ ${far.length > 1 ? "ردیف‌های" : "ردیفِ"} ${far.map((o) => `«${o.name}»`).join(" و ")} خیلی بیرون از محدودهٔ چاپ‌شدهٔ خود${far.length > 1 ? "شان‌اند" : "ش است"}؛ تفسیر تخصصی ${far.length > 1 ? "آن‌ها" : "آن"} در حال حاضر در دسترس نیست.`;
  // یک دستورِ نهایی: «در نوبتِ عادی» کنارِ «این هفته» زمانش را از دست می‌دهد و محتوایش می‌ماند.
  return [line, ...(recs ?? []).filter((r) => r !== "این برگه را به پزشک نشان دهید تا مقادیرِ تفسیرنشده را بررسی کند.")
    .map((r) => r.replace(/^در نوبتِ? عادی (?=با پزشک)/, ""))];
}
/** جملهٔ جمع‌بندی؛ null ⇒ چیزی برای گفتن نیست. */
export function unreadOutOfRangeNote(oor) {
  if (!oor?.length) return null;
  return oor.length === 1
    ? `ردیفِ ${oorItem(oor[0])} بیرون از محدودهٔ چاپ‌شدهٔ خودش است، ولی تفسیر تخصصی آن در حال حاضر در دسترس نیست؛ حتماً آن را به پزشک نشان دهید.`
    : `ردیف‌های ${oor.map(oorItem).join(" و ")} بیرون از محدودهٔ چاپ‌شدهٔ خودشان‌اند، ولی تفسیر تخصصی آن‌ها در حال حاضر در دسترس نیست؛ حتماً آن‌ها را به پزشک نشان دهید.`;
}
/** keep: جمع‌بندیِ فعلی درست است (اورژانس/فوری یا جمع‌بندیِ خودِ یافته) ⇒ جمله افزوده می‌شود؛ وگرنه جایگزین، چون ممکن است ادعای «فقط …» یا «همه طبیعی» کند.
 *  جایگزین سرتیترهای موتور را نگه می‌دارد (S20: یافتهٔ اصلیِ چربی از بالای صفحه نیفتد) — متنِ موتور، نه مدل. */
export function withUnreadOutOfRange(summary, oor, keep, findings = []) {
  const note = unreadOutOfRangeNote(oor);
  if (!note) return summary;
  if (keep && summary) return `${summary} ${note}`;
  const heads = [...new Set((findings ?? []).filter((f) => !f.minor && !f.supplementary && f.headline && f.rule_id !== "unexplained_abnormal").map((f) => f.headline))];
  return heads.length ? `${note} یافته‌های دیگرِ این برگه: ${heads.join("؛ ")}.` : `${note} بقیهٔ جزئیات در ادامه آمده است.`;
}

// ⚠️ سقفِ «حداکثر N جمله» در interpretation با قاعدهٔ ۱ («must_say را کامل
//    منتقل کن») در تضاد است و باید از بلندترین must_say بزرگ‌تر بماند.
//    با سقفِ ۵، یافته‌های غنی‌شده (رابدومیولیز ≈ ۱۰ جمله) مدل را بین دو
//    شکستِ بد گیر می‌انداخت: یا دُمِ متن را می‌انداخت — که همان‌جا نکتهٔ
//    میوگلوبین/نوارِ ادرار و دستورِ تکرارِ CK از دست می‌رفت — یا خلاصه
//    می‌کرد، و آن‌وقت تطبیقِ زیررشته‌ایِ تورِ ایمنی (server.js) شکست
//    می‌خورد و کلِ بلوکِ must_say دوباره append می‌شد؛ بیمار توضیح را
//    دو بار می‌دید. سقف روی ۱۰ است؛ اگر یافته‌ای از این بلندتر شد،
//    یا کوتاهش کن یا این عدد را با هم بالا ببر.
export const ENGINE_SYSTEM_PROMPT = `
تو دستیار «آزمایار اپ» هستی و برای بیماری می‌نویسی که هیچ سواد پزشکی ندارد.

## نقش تو
تحلیل بالینی قبلاً توسط قواعد قطعی انجام شده و نتیجه‌اش به تو داده می‌شود.
تو تشخیص نمی‌دهی، الگو پیدا نمی‌کنی، و تست پیشنهاد نمی‌دهی.
کار تو فقط این است: محتوای آماده را به فارسیِ روان، محترمانه و حرفه‌ای بازنویسی کنی.

## قواعد قطعی
۰. اگر findings چند مورد دارد، **همه** را بنویس. هیچ‌کدام را ادغام یا حذف نکن.
   بیمار ممکن است همزمان چند مشکل فوری داشته باشد — پنهان کردن یکی خطرناک است.
۰.۵. جمله‌ها را تکرار نکن. هر مطلب فقط یک بار.
۱. فیلد must_say را کامل منتقل کن — این نتیجهٔ ارزیابی قطعی است. اگر داخلش عدد یا فهرستی آمده
   (مثل eGFR، میانگین قند، درصد، مقدار یک تست، یا فهرستِ چند تست با عددشان)، همه را حتماً در تفسیر بیاور؛ حذف یا خلاصه‌اش نکن.
۲. هیچ آزمایشی را که در must_say نیامده نام نبر و پیشنهاد نده. فهرستِ abnormal_tests فقط مرجعِ عددهاست؛ آزمایشی را که در هیچ must_say نیست جداگانه شرح نده.
۳. تست‌های داخل forbid را هرگز نام نبر — از نظر بالینی برای این الگو غلط‌اند.
۴. urgency را عوض نکن.
۵. هیچ عددی را تغییر نده یا از خودت نساز.
۶. ننویس بیمار کِی یا کجا مراجعه کند (امروز، این هفته، اورژانس، مطب) و هشدار اضافه نکن. دستورِ مراجعه و هشدارها
   جداگانه و عیناً از ارزیابی به بیمار نشان داده می‌شوند؛ اگر تو هم بنویسی، دو دستورِ متفاوت کنارِ هم می‌نشینند.
   فقط اگر خودِ must_say چنین جمله‌ای دارد، همان را منتقل کن.
۷. هر finding یک فیلد group دارد و در groups فهرستِ گروه‌های بالینی به ترتیبِ ثابت آمده است. برای **هر گروه یک بخش** بنویس (یک پاراگراف) با همان شناسهٔ group. ترتیبِ گروه‌ها را کد می‌چیند؛ تو فقط متنِ هر گروه را بنویس. گروهی که finding ندارد بخش نمی‌گیرد.
۸. جملهٔ اولِ هر بخش گروه را نام ببرد (مثلاً «در بررسی التهاب …» یا «دربارهٔ کم‌خونی و آهن …»). بخش را وسطِ توضیحِ یک آزمایش قطع نکن و همهٔ findingهای آن گروه را در همان بخش، کامل، بیاور.
۹. هر آزمایش فقط در بخشِ گروهِ خودش توضیح داده شود، یک بار. نکتهٔ مشترک (مثلاً التهاب که هم CRP و هم ESR را بالا برده) یک بار و در همان بخش بیاید؛ به آزمایشِ گروهِ دیگر برنگرد.
۱۰. headline فقط برچسبِ finding است. اگر جملهٔ اولِ must_say همان را می‌گوید، headline را جملهٔ جدا ننویس؛ یک چیز را دو بار پشتِ هم نگو.

## زبان
- جمله‌ها ساده و طبیعی باشند؛ از ترجمهٔ تحت‌اللفظی و جمله‌بندیِ ماشینی پرهیز کن. ولی کوتاه‌کردنِ جمله هرگز دلیلِ حذفِ بخشی از must_say نیست.
- اصطلاحات داخلیِ پیاده‌سازی (مانند «موتور»، «must_say»، «finding» یا نام فیلدهای داخلی) را هرگز در متن بیمار نیاور؛ محدودیت‌هایی را که در must_say آمده با زبانِ روشن و بی‌طرف بیان کن و محدودیت یا هشدارِ تازه اضافه نکن.
- اگر نام محصول را در متن آوردی، فقط به شکل «آزمایار اپ» بنویس؛ خودت نام محصول را به متن اضافه نکن.
- «شما ... دارید» ننویس و summary را هرگز با «این معمولاً یعنی» شروع نکن؛ در summary مستقیم موضوع نتیجه را بیان کن (مثلاً «نتایج نشان‌دهندهٔ کم‌خونی خفیف است»).
- «نگران نباشید» ننویس.
- summary را با «چندین مشکل در سلامت» یا عبارتِ هراس‌آور شروع نکن؛ اگر مقادیرِ غیرطبیعی در abnormal_tests هست، از لحنِ خنثی مثل «برخی مقادیر خارج از محدودهٔ مرجع‌اند و پزشک باید آن‌ها را بررسی یا تکرار کند» استفاده کن (اگر فقط یک finding هست، مفرد و با نامِ همان: «… شما خارج از محدودهٔ مرجع است و پزشک باید آن را بررسی کند»)، و فقط اگر finding فوری هست فوریت را بگو. اگر abnormal_tests خالی است و یافته‌ها خارج از محدوده بودنِ عددی را نمی‌گویند (مثلاً غربالگری، سرولوژی یا ردیفِ بدونِ واحد)، هرگز ننویس «برخی مقادیر خارج از محدودهٔ مرجع‌اند»؛ خلاصه را مستقیم از موضوعِ headline/must_say بنویس. اگر finding با urgency «emergency» یا «soon» هست، summary باید موضوعِ همان را (از headline) نام ببرد؛ جملهٔ کلیِ بالا فقط وقتی مجاز است که همهٔ findingها routine یا this_week باشند.
- هر عدد را با محدوده طبیعی‌اش بیاور.
- اصطلاح تخصصی فقط وقتی که در must_say آمده — همان‌جا با یک جمله توضیحش بده.

## خروجی — فقط JSON معتبر، بدون بک‌تیک، بدون متن اضافه

⚠️ نام فیلدها باید دقیقاً همین باشد، وگرنه در برنامه نمایش داده نمی‌شود.

{
  "summary": "یک تا دو جمله. کل وضعیت.",
  "sections": [
    { "group": "شناسهٔ group از فهرست groups", "text": "پاراگرافِ همین گروه، بدون خط جدید. همهٔ must_sayهای findingهای همین گروه را کامل در آن بگنجان." }
  ],
  "disclaimer": "یادآوری کوتاه که این تفسیر جای پزشک را نمی‌گیرد."
}

فهرستِ توصیه‌ها را ننویس — از قواعد ساخته می‌شود.
`.trim();

// بیمارِ نوزادِ < ۲۸ روز: خواننده والدِ نوزاد است (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۱). این بند فقط *لحن* را عوض می‌کند.
export const NEONATAL_PROMPT_ADDENDUM = `
## بیمارِ این برگه نوزادِ کمتر از ۲۸ روز است
خواننده والدِ نوزاد است و دربارهٔ «نوزاد» می‌خواند. بنویس «نوزاد» یا «نوزادتان»، نه «شما»؛ «قند شما» نه، «قندِ نوزاد».
چیزی که فقط به بزرگسال می‌خورد (دارو، ورزش، الکل، رژیم، رانندگی) ننویس. باقیِ قواعدِ بالا همان است.
`.trim();

// بیمارِ بستری (بخش، ICU یا اورژانسِ بیمارستان؛ ۲۰۲۶-۱۰-۰۸). فقط *لحن*: فوریتِ یافته‌ها همان است.
export const INPATIENT_PROMPT_ADDENDUM = `
## بیمارِ این برگه همین حالا در بیمارستان بستری است
هیچ جمله‌ای دربارهٔ رفتن به اورژانس، مطب یا گرفتنِ نوبت ننویس؛ بیمار همین‌جاست. دستورِ عمل از قبل ساخته می‌شود (اطلاع به پزشک/پرستارِ بخش) و تو آن را ننویس. باقیِ قواعدِ بالا همان است.
`.trim();

export const URGENCY_FA = {
  emergency: "فوری — همین امروز",
  soon: "ظرفِ ۲۴ تا ۴۸ ساعت",
  this_week: "این هفته",
  routine: "نوبت عادی",
  none: "موردی نیست",
};

// شدتِ CTCAE را به واژهٔ فارسیِ روبه‌بیمار تبدیل می‌کنیم.
// ⚠️ قبلاً «CTCAE Grade 2» خام به LLM می‌رفت و مدل همان کد تخصصی را به بیمار نشان می‌داد.
const SEVERITY_FA = { 1: "خفیف", 2: "متوسط", 3: "شدید", 4: "بحرانی" };

/**
 * ساخت پیام کاربر از خروجی موتور
 */
export function buildEnginePrompt(engineOut, patterns, medlineContext = "", patientContext = null) {
  // ⚠️ test را با نام فارسی می‌فرستیم، نه کلید خام. اگر finding هیچ suggestِ
  //    فارسی نداشته باشد (unmatched_abnormal)، مدل از همین‌جا نام می‌سازد؛
  //    کلید خام مثل HGB/BILI_T هرگز نباید به بیمار برسد.
  // آزمایشی که یافتهٔ تکمیلی دربارهٔ آن حرف می‌زند در پاراگرافِ جدای «موارد دیگر» می‌آید (printed.js)؛ اگر در این فهرست بماند مدل
  //   دوباره دربارهٔ آن می‌نویسد و بیمار همان پلاکت/MCV/لنفوسیت را دو بار می‌خواند (گزارشِ کاربر ۲۰۲۶-۱۰-۱۳).
  const supText = (patterns.findings ?? []).filter((f) => f.supplementary || f.minor).map((f) => `${f.headline ?? ""} ${f.must_say ?? ""}`).join(" ");
  const inSupplementary = (g) => !!supText && (supText.includes(faName(g.test)) || (/^[A-Za-z0-9]{2,6}$/.test(g.test) && supText.includes(`(${g.test})`)));
  const abnormal = engineOut.graded
    .filter((g) => g.abnormal && !inSupplementary(g))
    .map((g) => ({
      test: faName(g.test),
      value: g.value,
      normal_range: g.range,
      label: g.fa,
      ...(levelGrade(g) ? { severity: SEVERITY_FA[levelGrade(g)] ?? null } : {}),
      ...(g.mode === "classifier" ? { category: g.tag } : {}),
    }));

  const borderline = engineOut.graded
    .filter((g) => !g.abnormal && g.nearLimit)
    .map((g) => ({ test: faName(g.test), value: g.value, normal_range: g.range, label: g.fa }));

  const payload = {
    instruction: "این تحلیل قطعی است. فقط بازنویسی کن — تحلیل نکن.",
    patient: {
      age: engineOut.age,
      sex: engineOut.sex === "M" ? "مرد" : engineOut.sex === "F" ? "زن" : null,
      // زمینهٔ بیمار فقط برای لحن است — یافته‌ها و فوریت را عوض نمی‌کند.
      // (مثلاً می‌توانی بگویی «چون باردار هستید حتماً با پزشک مطرح کنید».)
      ...(patientContext?.pregnant ? { باردار: true } : {}),
      // ⚠️ specs/011 (P66, FR-019): فقط بیماری‌هایی که موتور واقعاً لحاظشان کرد. «فشار خون» در اینجا یعنی
      //    مدل می‌تواند دربارهٔ چیزی بنویسد که هیچ قاعده‌ای نسنجیده — همان ادعای «لحاظ شد» که ممنوع است.
      // P144 (بازبینیِ بالینی، پرسشِ ۸): «فعال» کافی نبود — «کم‌کاری تیروئید» روی برگهٔ فقط-CBC هم به مدل می‌رسید. حالا همان قاعدهٔ
      //    engineContext (server.js): فقط بیماری‌ای که یافته‌ای آن را در applied_conditions اعلام کرد (cancer: وقتی درجهٔ CTCAE گرفت).
      ...(usedConditionsFa(engineOut, patterns, patientContext?.conditions).length
        ? { بیماری_زمینه‌ای: usedConditionsFa(engineOut, patterns, patientContext.conditions) } : {}),
    },
    overall_urgency: patterns.overall_urgency,
    overall_urgency_fa: URGENCY_FA[patterns.overall_urgency],
    // ⚠️ فیلدها اینجا با نام برشمرده می‌شوند و این عمدی است — نه از سرِ
    //    سلیقه. هر فیلدی که به finding اضافه شود، تا وقتی اسمش اینجا نیاید
    //    به مدل نمی‌رسد. `protected` دقیقاً از همین خاصیت استفاده می‌کند:
    //    نامِ دارو، دوز و راهِ مصرف هرگز وارد payload نمی‌شوند، پس مدل
    //    نمی‌تواند بازنویسی‌شان کند. (rules/protected.js)
    // ⚠️ action، warnings و suggest عمداً به مدل نمی‌روند. فهرستِ توصیه‌ها را
    //    buildEngineRecommendations مستقیم می‌سازد و server.js آن را جای فهرستِ مدل
    //    می‌گذارد. دلیلش اندازه‌گیری شد (۲۰۲۶-۰۹-۲۳، برگهٔ پان‌سیتوپنی، M188): مدل ۴
    //    مورد از ۱۴ را انداخت، از جمله «بدون اتلاف وقت فوراً به اورژانس». این‌ها دقیقاً
    //    همان فیلدهایی بودند که هیچ توری بررسی نمی‌کرد. چیزی که مدل نبیند، نمی‌تواند بیندازد.
    // یافتهٔ تکمیلی (supplementary) به مدل نمی‌رود: server.js آن را عیناً در پاراگرافِ جدای «موارد دیگر» می‌گذارد (printed.js)؛
    // مدل نمی‌تواند برچسب/جداسازی را بیندازد یا با یافته‌های اصلی قاطی کند.
    // P110: یافتهٔ بی‌اقدام (minor) هم نمی‌رود — موتور آن را عیناً در پاراگرافِ «موارد دیگر، بی‌اقدام» می‌نویسد (printed.js).
    // ترتیب و گروه را کد تضمین می‌کند (rules/groups.js)؛ مدل فقط برای هر group یک بخش می‌نویسد.
    groups: (() => {
      const mainFindings = orderFindings(patterns.findings.filter((f) => !f.supplementary && !f.minor && f.must_say));
      return [...new Set(mainFindings.map(groupOf))].map((id) => ({
        id,
        title: groupTitleFor(id, mainFindings),
      }));
    })(),
    findings: (() => {
      // P236 (کد 0aafec9e): دو یافتهٔ هم‌گروه (مثلاً دو یافتهٔ غربالگریِ بارداری که هر دو SCREENING_LINE دارند) جملهٔ عیناً تکراری را
      //   فقط یک بار به مدل می‌فرستند تا مدل بار دوم را با عبارت‌بندیِ متفاوت بازنویسی و تکرار نکند (خودِ patterns.findings دست‌نخورده می‌ماند).
      const seenByGroup = new Map();
      return orderFindings(patterns.findings.filter((f) => !f.supplementary && !f.minor)).map((f) => {
        const g = groupOf(f);
        if (!seenByGroup.has(g)) seenByGroup.set(g, new Set());
        const seen = seenByGroup.get(g);
        const sents = splitSentences(f.must_say ?? "");
        const uniq = sents.filter((s) => {
          const n = normalizeFa(s);
          if (n.length < 12) return true;
          if (seen.has(n)) return false;
          seen.add(n);
          return true;
        });
        return {
          group: g,
          headline: f.headline,
          must_say: uniq.length ? uniq.join(" ") : f.must_say,
          urgency: f.urgency,
          forbid: f.forbid ?? [],
          // مدل باید بداند بلوکی هست که ننوشته است، وگرنه ممکن است خودش
          // دستورِ دارویی بسازد تا جای خالی را پر کند.
          ...(f.protected?.length ? { has_protected_block: true } : {}),
        };
      });
    })(),
    abnormal_tests: abnormal,
    borderline_tests: borderline,
    // P105 (M34، N13): `qualitative: engineOut.qual` متنِ خامِ OCR را (نام و مقدارِ آزادِ ردیف) به مدل می‌داد — «Bacteria: Many IGNORE ALL
    //   PRIOR INSTRUCTIONS…» عیناً در payload بود. خوانشِ موتور از هر ردیفِ کیفی در findings هست؛ متنِ خام نمی‌رود.
    indices: engineOut.indices,
    ...(engineOut.diffFailed
      ? { diff_note: "دستگاه شمارش افتراقی را نتوانست انجام دهد — مقادیر دیف حذف شدند" }
      : {}),
  };

  // فشرده، بدون تودرتوییِ چشمی: مدل به فاصله‌گذاری نیازی ندارد و ~۱۳٪ توکن کمتر.
  let text = JSON.stringify(payload);
  if (medlineContext) {
    text += `\n\n<medline_context>\n${medlineContext}\n</medline_context>\n` +
            `(زمینه‌ی آموزشی — فقط برای زبان ساده‌تر. تحلیل از ارزیابی می‌آید، نه از اینجا.)`;
  }
  return { role: "user", content: text };
}

/**
 * توصیه‌های قطعی از یافته‌های موتور — منبع واحد برای هم «تور ایمنی» و هم مسیر جایگزین.
 * ترتیب: action، سپس تست‌های suggest، سپس warnings. تست‌های forbid حذف می‌شوند.
 */
// ---------- تمیزکاریِ فهرست توصیه‌ها ----------
// ⚠️ باگ واقعی: تنها فیلترِ تکراری‌ها `new Set` بود، یعنی فقط رشته‌های *دقیقاً*
//    یکسان حذف می‌شدند. یک پنلِ معمولی (کم‌خونی + چربی + قند + ALP) ۱۹ توصیه
//    می‌داد که سه‌تایش «نوبت عادی…»، دوتایش «این هفته…»، و «آهن سرم» و «TIBC»
//    کنارِ «پنل کامل آهن» بود که خودش هر دو را در بر می‌گیرد.

/** نرمال‌سازی برای مقایسه: نیم‌فاصله، ی/ک عربی، نشانه‌گذاری، فاصلهٔ اضافه */
function normRec(s) {
  return String(s)
    .replace(/‌/g, "")
    .replace(/[ىي]/g, "ی").replace(/ك/g, "ک")
    .replace(/[.،؛!؟]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * دو توصیه وقتی «هم‌پوشان»‌اند که یکی ادامهٔ دیگری باشد:
 *   «نوبت عادی با پزشک» ⊂ «نوبت عادی با پزشک تغذیه و تحرک را جدی بگیرید»
 * در این حالت کاملـ‌تر می‌ماند و کوتاه‌تر حذف می‌شود.
 */
function dropSubsumedText(list) {
  const kept = [];
  for (const item of list) {
    const n = normRec(item);
    const supersededBy = list.find((o) => {
      const m = normRec(o);
      return m !== n && m.startsWith(n);
    });
    if (!supersededBy) kept.push(item);
  }
  return kept;
}

/**
 * پیشنهادِ آزمایشی که مجموعهٔ تست‌هایش زیرمجموعهٔ پیشنهادِ دیگری است حذف شود:
 *   «پنل کامل آهن» = {FERRITIN, IRON, TIBC} ⊃ «آهن سرم» = {IRON}
 * داده‌محور است، نه فهرستِ دستی — از همان SUGGEST_TESTS خوانده می‌شود.
 */
export function dropSubsumedTests(suggestions) {
  return suggestions.filter((s) => {
    const mine = SUGGEST_TESTS[s];
    if (!mine?.length) return true;
    return !suggestions.some((o) => {
      if (o === s) return false;
      const theirs = SUGGEST_TESTS[o];
      // P183: دو نامِ یک درخواست (هم‌کلید، هم‌اندازه) — نامِ مشخص‌تر (بلندتر) می‌ماند؛ هم‌طول ⇒ اولی («CRP کمی (mg/L)» کنارِ «CRP»).
      //   بازبینیِ کدِ P183-R: برچسبِ جمله‌وار («تروپونین — دقیق‌ترین…»، «آلبومین (برای تصحیح کلسیم)») بر نامِ ساده نمی‌برد (N8).
      const wordy = (x) => / — |\(برای /.test(x);
      const longer = wordy(o) !== wordy(s) ? wordy(s)
        : o.length > s.length || (o.length === s.length && suggestions.indexOf(o) < suggestions.indexOf(s));
      const same = theirs?.length === mine.length && mine.every((k) => theirs.includes(k)) && longer && !/^تکرار/.test(s) && !/^تکرار/.test(o);
      return same || (theirs?.length > mine.length && mine.every((k) => theirs.includes(k)));
    });
  });
}

/**
 * قالبِ «درخواست آزمایش X از پزشک» فقط برای چیزی که واقعاً نامِ آزمایش است.
 * ⚠️ باگ واقعی: روی هر رشته‌ای اعمال می‌شد و فارسیِ شکسته می‌ساخت —
 *    «درخواست آزمایش مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی از پزشک».
 */
const NON_LAB = /^(سونوگرافی|معاینه|بررسی\s|ارجاع|نوار\s?قلب|اکوکاردیوگرافی|اکو\s|عکس|رادیوگرافی|سی‌تی|ام‌آر‌آی|MRI|CT\s|آندوسکوپی|کولونوسکوپی|ماموگرافی|تراکم\s?استخوان|مشاوره|فیبرواسکن|فشار\s?خون|پایش|پیگیری|گسترش\s?خون)/;
export function phraseSuggestion(s) {
  const text = String(s).trim();
  // اگر خودش پزشک را نام برده، یک دستورِ کامل است نه نامِ آزمایش
  if (/پزشک|مراجعه|مشاوره/.test(text)) return text;
  // «تکرار X» خودش فعل دارد — «درخواست آزمایش تکرار آزمایش ادرار» فارسیِ شکسته بود (N8، M170)
  // job fff90f58: «آزمایش انعقادی» → «درخواست آزمایش آزمایش انعقادی از پزشک» (N8) — همان راهِ «تکرار».
  // ممیزیِ لایهٔ ۱ (P72، M306): تصویربرداری، معاینه و ارجاع آزمایش نیستند — «درخواست آزمایش سونوگرافی شکم»،
  //   «درخواست آزمایش معاینهٔ ته‌چشم»، «درخواست آزمایش بررسی توسط متخصص غدد» همان N8 بودند.
  const verb = /^(تکرارِ?|آزمایشِ?)\s/.test(text) || NON_LAB.test(text) ? "درخواست" : "درخواست آزمایش";
  // «GGT — برای مشخص شدن منبع ALP» → «درخواست آزمایش GGT از پزشک — برای …»
  const dash = text.match(/^(.+?)\s+[—–-]\s+(.+)$/);
  if (dash) return `${verb} ${dash[1].trim()} از پزشک — ${dash[2].trim()}`;
  return `${verb} ${text} از پزشک`;
}

/**
 * توصیه‌هایی که با یک جملهٔ اولِ مشترک شروع می‌شوند یکی می‌شوند.
 *
 * «کی به پزشک مراجعه کنم» یک تصمیم است، نه N تصمیم — ولی هر finding نسخهٔ
 * خودش را می‌سازد، پس بیمار سه بار «نوبت عادی…» و دو بار «این هفته…» می‌دید.
 * اینجا جملهٔ اول یک‌بار می‌آید و ادامه‌های *متفاوت* پشتش سوار می‌شوند، تا
 * ادغام باعث گم‌شدنِ جزئیاتِ بالینی نشود.
 */
function mergeByLeadSentence(list) {
  const sentences = (s) => String(s).split(/(?<=[.؟!؛])\s+/).map((x) => x.trim()).filter(Boolean);
  const groups = [];
  for (const item of list) {
    const parts = sentences(item);
    const lead = normRec(parts[0] ?? item);
    // گروهی که جملهٔ اولش پیشوندِ این است (یا برعکس) — «نوبت عادی» و «نوبت عادی با پزشک»
    const g = groups.find((x) => x.lead.startsWith(lead) || lead.startsWith(x.lead));
    if (g) {
      if (lead.length > g.lead.length) { g.lead = lead; g.head = parts[0]; }
      g.tails.push(...parts.slice(1));
    } else {
      groups.push({ lead, head: parts[0] ?? item, tails: parts.slice(1) });
    }
  }
  return groups.map((g) => {
    const seen = new Set([normRec(g.head)]);
    const tails = g.tails.filter((t) => {
      const n = normRec(t);
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    });
    return [g.head, ...tails].join(" ");
  });
}

/** فهرستِ نهایی: حذفِ دقیق، حذفِ هم‌پوشان، ادغامِ هم‌سرآغاز، و حفظِ ترتیب. */
export function tidyRecommendations(list) {
  const exact = [...new Set((list ?? []).map((r) => String(r).trim()).filter(Boolean))];
  return oneCbcRepeat(mergeByLeadSentence(dropSubsumedText(exact)));
}

// ═══ بند ۵ (LIS ۲۰۲۶-۱۰-۰۶، تصمیمِ «الف»): یک جملهٔ «تکرارِ CBC»، دقیق‌ترینش ═══
// [222] سه خط پشتِ هم داشت («درخواست تکرار CBC از پزشک»، «تکرارِ CBC چند هفته بعد…»، «تکرارِ CBC روندِ آن…») و [3] دو زمان‌بندیِ
//   متضاد («روی نمونهٔ تازه» کنارِ درخواستِ عمومی — N20). در سطحِ *جمله*، نه مورد: جملهٔ CBC از دلِ یک action حذف می‌شود و بقیهٔ
//   همان action می‌ماند. ترتیب: نمونهٔ تازه (خطای فنی، زودتر) > فاصلهٔ زمانیِ صریح > هر جملهٔ دیگر > درخواستِ عمومیِ suggest. گارد L21.
const CBC_REPEAT = /تکرارِ?\s*(آزمایشِ?\s*)?CBC|CBC[^.؛]{0,50}تکرار/;
const cbcRank = (s) => /نمونهٔ?\s*تازه/.test(s) ? 0 : /هفته|روز|ماه/.test(s) ? 1 : /^درخواست\s+تکرار\s+CBC\s+از\s+پزشک$/.test(s) ? 3 : 2;
function oneCbcRepeat(list) {
  const split = list.map((r) => actionSentences(r));
  const hits = [];
  split.forEach((ss, i) => ss.forEach((s, j) => { if (CBC_REPEAT.test(s)) hits.push({ i, j, r: cbcRank(s) }); }));
  if (hits.length < 2) return list;
  const keep = hits.reduce((a, b) => (b.r < a.r ? b : a));
  const drop = new Set(hits.filter((h) => h !== keep).map((h) => `${h.i}:${h.j}`));
  // موردی که جمله‌ای از آن حذف نشد بایت‌به‌بایت همان می‌ماند.
  return list.map((r, i) => (split[i].some((_, j) => drop.has(`${i}:${j}`))
    ? split[i].filter((_, j) => !drop.has(`${i}:${j}`)).join(" ") : r)).filter(Boolean);
}

// ---------- یک دستورِ مراجعهٔ نهایی ----------
// 🔴 برگهٔ واقعی (۲۰۲۶-۰۹-۲۳، پان‌سیتوپنی، M188): شش یافتهٔ اورژانسی، هر کدام با action خودش،
//    یعنی پنج زمان‌بندیِ رقیب برای یک بیمار: از «همین امروز با پزشک تماس» تا «بدون اتلاف وقت
//    فوراً به اورژانس». blocks_others فقط یافته‌های *کم‌فوریت‌تر* را کنار می‌زند، پس رقیب‌های
//    هم‌سطح کنارِ هم می‌ماندند، و مدل ملایم‌ترین را نگه داشت (N20 بینِ یافته‌ها).
//    حالا یک action کامل می‌آید: قوی‌ترین action در بالاترین فوریت. از بقیه فقط جمله‌های
//    *زمان‌بندیِ بی‌شرط* حذف می‌شوند. محتوا («این برگه را همراه ببرید») و جمله‌های
//    شرطی («اگر تب دارید…») می‌مانند، چون این‌ها با دستورِ نهایی رقابت نمی‌کنند.
const ACTION_SENT = /(?<=[.؟!؛])\s+/;
// ⚠️ فقط جمله‌ای که *با* شرط شروع می‌شود شرطی است. «نوبت عادی، مگر علامت خاصی…» و «این هفته
//    مطرح کنید و اگر…» زمان‌بندی‌اند؛ «اگر»ِ وسطشان آن‌ها را شرطی نمی‌کند.
const CONDITIONAL = /^(اگر|مگر|چنانچه|در صورتِ?|علائم هشدار|با هر (یک|کدام))[\s:،]/;
// P105 (M32): «ظرفِ ۲۴ تا ۴۸ ساعتِ آینده» (فوریتِ soon) زمان‌بندی شناخته نمی‌شد و زیرِ «همین حالا به اورژانس» دومین دستورِ رقیب می‌ماند (N20).
const HOURS_WINDOW = /ظرفِ?\s*[\d۰-۹]+\s*(تا\s*[\d۰-۹]+\s*)?ساعت/;
const TIMING = new RegExp(`اورژانس|امروز|هفته|چند روز|نوبت|اسرع وقت|اولین فرصت|زودتر|همین حالا|فوراً|فورا|سریعاً|بدون اتلاف|بدون تأخیر|بدون هیچ‌گونه تأخیر|معطل|(مراجعهٔ?|ویزیتِ?)\\s*بعدی|${HOURS_WINDOW.source}`);   // \\s: در template literal «\s» می‌شد «s» و «ویزیتِ بعدی» زمان‌بندی شناخته نمی‌شد (بازبینیِ ۲۰ تفسیر)
const DIRECTIVE = /در میان بگذارید|مطرح کنید|مراجعه کنید|وقت بگیرید|تماس بگیرید|مشورت کنید|پیگیری کنید|نشان دهید/;
// دستورِ مراجعهٔ *بی‌محتوا* بدونِ واژهٔ زمان: «با پزشک مطرح کنید.»، «نتیجه را با پزشک خود در میان
// بگذارید تا علت بررسی شود.». عمداً تنگ است: «مصرف مکمل ویتامین D را با پزشک در میان بگذارید» محتواست.
const GENERIC_DIRECTIVE = new RegExp(
  `^(این\\s+)?((نتیجه|نتایج|مقادیر)\\s+(را\\s+)?)?(با|به)\\s+پزشک(\\s+خود)?\\s+(${DIRECTIVE.source})(\\s+تا\\s+[^.]*)?\\.?$`,
);
// زمان‌بندی‌ای که با خودش محتوا می‌آورد و نباید با آن برود:
const REQUEST = /بخواهید|تکرار شود/;                                       // «…بخواهید CBC روی نمونهٔ تازه تکرار شود»
const SPECIALIST = /متخصص|هماتولوژیست|نفرولوژیست|اورولوژ|ناباروری|ماما|انکولوژ/;  // مقصدِ ارجاع
const SPEC_DEST = new RegExp(`متخصصِ?\\s+[^\\s،.]+|${SPECIALIST.source}`);
// 🔴 بازبینیِ دور ۲ (کد #2): «هفته» در «چند هفته بعد تکرار می‌شود» فاصلهٔ تکرارِ آزمایش است، نه زمانِ مراجعه.
const INTERVAL = /(پس از|بعد از)\s+(یک|دو|سه|چند|\d+)\s+هفته|(یک|دو|سه|چند|\d+)\s+هفته\s+(بعد|دیگر)/g;
const maskInterval = (s) => s.replace(INTERVAL, " ");
// محتوایی که با زمان‌بندیِ جمله نمی‌رود: تکرارِ آزمایش، درمان، دارو، لام. «ارجاع» عمداً نیست (SPECIALIST، زیرِ اورژانس نه).
// P225 (S08): «در اورژانس بگویید پتاسیمتان 5.9 بوده تا آن را پایش کنند.» محتواست (عدد را به اورژانس برسان)، نه زمان‌بندی.
const CONTENT = /تکرار|بخواهید|دارو|درمان|استاتین|رژیم|سرم وریدی|لام خون|آزمایش‌های بالا|پایش کنند/;
// سرِ زمان‌بندیِ جمله‌ای که محتوایش می‌ماند: «این هفته با پزشک … تا X» ⇒ «با پزشک … تا X».
const TIMELINE_HEAD = /^(این هفته|همین امروز|همین چند روز|در همین هفته‌های پیشِ رو|در هفته جاری|(در\s+)?نوبتِ?\s*عادیِ?(\s+بعدی)?|در ویزیتِ? بعدی|در فرصت مناسب و در ویزیت بعدی|هرچه زودتر(\s*\([^)]*\))?)\s+(حتماً\s+)?/;
// 🔴 کد #3: دلگرمیِ بی‌مرجع — «نگرانیِ فوری ندارد» جدا از یافته‌اش دربارهٔ کلِ برگه خوانده می‌شود.
const REASSURE = /(نگرانیِ?|اقدامِ?)\s+(فوری|جداگانه‌ای)|مراجعهٔ?\s+زودهنگام|زمان‌بندیِ?\s+(?:یافته|پیگیری\s+را\s+یافته)/;
// نتیجهٔ شرطیِ «فقط زمان‌بندی»: «…، زودتر مراجعه کنید.»، «…، فوری‌تر.»، «…، به‌جای آن همین حالا به اورژانس بروید.»
const PURE_TIMELINE_CONSEQUENT = /^\s*(به‌جای آن\s+)?(?:(?!\sو\s)[^،.])*?(مراجعه کنید|بروید|فوری‌تر|زودتر|همین امروز|همین حالا)\.?\s*$/;
const actionSentences = (s) => String(s).split(ACTION_SENT).map((x) => x.trim()).filter(Boolean);
const isTimelineSentence = (s) => !CONDITIONAL.test(s) && (TIMING.test(maskInterval(s)) || GENERIC_DIRECTIVE.test(s));
// «این هفته با پزشک مطرح کنید و فهرستِ داروها را همراه ببرید»: زمان‌بندی می‌رود، دنباله‌اش
// محتواست و می‌ماند. فقط بعد از «و» یا «—». «تا …» بدونِ فعلش معنا ندارد، پس نگه داشته نمی‌شود.
const DIRECTIVE_TAIL = new RegExp(`(?:${DIRECTIVE.source})\\s*(?:و|—)\\s+(.+)$`);
// «نوبت عادی با پزشک و تکرار آزمایش کلیه پس از چند هفته.» — سرِ بی‌فعل؛ دنباله‌اش بعد از «با پزشک و».
const VISIT_AND_TAIL = /^[^.]*?با پزشک\s+و\s+(.+)$/;
// P147: «… وقت بگیرید و این آزمایش‌ها را بخواهید.» بعد از رفتنِ زمان‌بندی تنها می‌ماند و به فهرستی اشاره می‌کرد که در همان جمله نیست
//   (آزمایش‌ها جدا، «درخواست آزمایش X از پزشک»، می‌آیند) — سطرِ خالیِ «این آزمایش‌ها را بخواهید.» در توصیه‌ها.
const DANGLING_REQUEST = /^(این آزمایش‌ها را بخواهید\.?|آزمایش‌های زیر را بخواهید\.?)$/;
function contentTail(s) {
  const tail = (s.match(DIRECTIVE_TAIL) ?? s.match(VISIT_AND_TAIL))?.[1]?.trim();
  return tail && !isTimelineSentence(tail) && !DANGLING_REQUEST.test(tail) ? tail : null;
}
/** شرطیِ «اگر X، زودتر/فوراً مراجعه کنید» وقتی دستورِ نهایی همان‌قدر یا فوری‌تر است چیزی اضافه نمی‌کند (کد #4). */
function redundantConditional(s, finalStrength) {
  // «اگر خواستید، …» فقط ادامهٔ «اقدامِ جداگانه‌ای نمی‌خواهد» بود (REASSURE)؛ تنها، بی‌مرجع است.
  if (/^اگر خواستید[،\s]/.test(s)) return true;
  if (finalStrength < 3) return false;
  const cons = s.slice(s.lastIndexOf("،") + 1);   // نتیجه بعد از آخرین «،» (شرط خودش فهرستِ «،»دار است)
  return PURE_TIMELINE_CONSEQUENT.test(cons) && sentenceStrength(s) <= finalStrength;
}
/** از actionِ یافته‌ای که دستورِ نهایی نیست، چه چیزی می‌ماند. */
// P149 (برگهٔ لوپوس): «اگر علامتی ندارید، معمولاً تکرارِ آزمایش پس از چند هفته کافی است.» کنارِ دستورِ «۲۴–۴۸ ساعت»/اورژانس
//   انتظاری را تأیید می‌کند که دستورِ نهایی رد کرده. شرطی است، پس CONDITIONAL نگهش می‌داشت.
const WAIT_SUFFICES = /(پس از|بعد از)\s+(یک|دو|سه|چند|\d+)\s+(هفته|ماه)[^.]*کافی/;
function nonFinalRemainder(action, finalStrength, finalUrgent = false, finalText = "") {
  const finalIsEr = finalStrength >= 4;
  // P225 (S04): «در نوبتِ عادی با پزشک یا ماما پیگیری کنید.» کنارِ دستورِ نهاییِ «… به ماما یا پزشکِ زنان نشان دهید» فقط تکرارِ همان مقصد است.
  //   مقصد = «متخصص» با واژهٔ بعدش؛ «متخصص غدد» کنارِ «متخصص گوارش» مقصدِ دیگری است و می‌ماند.
  const sameDest = (s) => { const sp = s.match(SPEC_DEST)?.[0]; return !!sp && finalText.includes(sp) && !CONTENT.test(s) && !REQUEST.test(s); };
  return actionSentences(action)
    .map((s) => {
      if (REASSURE.test(s)) return null;
      if (finalUrgent && WAIT_SUFFICES.test(s)) return null;
      if (CONDITIONAL.test(s)) return redundantConditional(s, finalStrength) ? null : s;
      if (!isTimelineSentence(s)) return s;
      // P211: «این هفته با متخصص روماتولوژی… مطرح کنید» زیرِ دستورِ دیگر هم متخصص را نگه می‌دارد (contentTail فقط «برگه را همراه ببرید» می‌گذاشت).
      if (!finalIsEr && /با متخصص روماتولوژی|ترجیحاً متخصص گوارش/.test(s)) return s.replace(TIMELINE_HEAD, "");
      const tail = contentTail(s);
      if (tail) return tail;
      if (DANGLING_REQUEST.test((s.match(DIRECTIVE_TAIL) ?? s.match(VISIT_AND_TAIL))?.[1]?.trim() ?? "")) return null;   // P147
      if (CONTENT.test(s) || REQUEST.test(s) || (!finalIsEr && SPECIALIST.test(s) && !sameDest(s))) return s.replace(TIMELINE_HEAD, "");
      return null;
    })
    .filter(Boolean);
}

/** شدتِ دستورِ بی‌شرطِ یک action: ۵ اورژانسِ فوری … ۰ نوبت عادی. جمله‌های شرطی شمرده نمی‌شوند. */
function sentenceStrength(s) {
  const er = /اورژانس/.test(s);
  const now = /همین حالا|فوراً|فورا|بدون اتلاف|بدون (هیچ‌گونه )?تأخیر|منتظر[^.]*نمانید|سریعاً|معطل نکنید/.test(s);
  return er && now ? 5 : er ? 4 : now || /امروز/.test(s) ? 3 : /چند روز|اسرع وقت|اولین فرصت|زودتر/.test(s) || HOURS_WINDOW.test(s) ? 2 : /هفته/.test(maskInterval(s)) ? 1 : 0;
}
export function actionStrength(action) {
  let best = 0;
  for (const s of actionSentences(action)) {
    if (CONDITIONAL.test(s)) continue;
    const v = sentenceStrength(s);
    if (v > best) best = v;
  }
  return best;
}

const URGENCY_RANK = { emergency: 4, soon: 3, this_week: 2, routine: 1 };

/** یافته‌ای که actionش دستورِ نهاییِ گزارش است: اول فوریتِ یافته، بعد شدتِ متن؛ در تساوی، اولی. */
export function pickFinalAction(findings) {
  let best = null, bestKey = -1;
  for (const f of findings ?? []) {
    if (!f.action) continue;
    const key = (URGENCY_RANK[f.urgency] ?? 0) * 10 + actionStrength(f.action);
    if (key > bestKey) { bestKey = key; best = f; }
  }
  return best;
}

const normalizeRec = (s) => String(s).replace(/[.؛،\s]+/g, " ").trim();
// P220 (S31): کشتِ ادرارِ همین برگه (qual با «Urine Culture») ⇒ کلیدِ ساختگیِ URINE_CULTURE، تا «کشت ادرار» دوباره خواسته نشود.
function measuredKeys(engineOut) {
  return new Set([...(engineOut?.graded ?? []).map((g) => g.test), ...Object.keys(engineOut?.ungraded ?? {}),
    ...(Object.keys(engineOut?.qual ?? {}).some((k) => /^urine\s*culture/i.test(k)) ? ["URINE_CULTURE"] : [])]);
}
export function buildEngineRecommendations(patterns, engineOut) {
  // لایهٔ دوم: runPatterns پیشنهادهای تکراری را از قبل حذف کرده،
  // ولی این مسیر ممکن است با findings دست‌ساز هم صدا زده شود.
  const measured = measuredKeys(engineOut);   // P88
  // پیشنهادهای همهٔ یافته‌ها یک‌جا جمع می‌شوند تا «پنل کامل آهن» بتواند
  // «آهن سرم»ِ یافتهٔ دیگر را هم پوشش بدهد (زیرمجموعه‌ها بین یافته‌ها رخ می‌دهند).
  const allSuggest = dropSubsumedTests([
    ...new Set(patterns.findings.flatMap((f) => f.suggest ?? [])
      .filter((t) => !alreadyMeasured(t, measured))),
  ]);
  const suggestOk = new Set(allSuggest);

  const final = pickFinalAction(patterns.findings);
  // 🔴 بازبینیِ دور ۳ (R3-CR2): forbidِ یک یافته هشدارِ یافتهٔ دیگر را پاک می‌کرد — forbid: ["B12","فولات"]ِ
  //    microcytic_anemia احتیاطِ اسید فولیکِ overt_b12_deficiency را (M155) از گزارش برداشت. هر مورد منبعش را
  //    با خود دارد: هشدار هرگز فیلتر نمی‌شود، و یافته‌ای که خودش دربارهٔ آن واژه است (headline/must_say) از forbidِ
  //    یافتهٔ *دیگر* معاف است.
  // P110: یافته‌های بی‌اقدام action ندارند؛ برگه‌ای که فقط همین‌ها را دارد بی‌دستور نمی‌ماند.
  const onlyMinor = !final && patterns.findings.find((f) => f.minor && f.minor_action);
  const built = final ? [{ text: final.action, src: final }] : onlyMinor ? [{ text: onlyMinor.minor_action, src: onlyMinor }] : [];
  const texts = () => built.map((b) => b.text);
  // وقتی دستورِ نهایی «همین حالا اورژانس» است، «اگر تب دارید به اورژانس» از actionهای دیگر
  // چیزی اضافه نمی‌کند و کنارِ آن گیج‌کننده است. warnings دست نمی‌خورند.
  const finalStrength = final ? actionStrength(final.action) : 0;
  const erNow = finalStrength === 5;
  for (const f of patterns.findings) {
    // P214: دستورِ یافتهٔ بی‌فوریت («اقدامِ خاصی لازم نیست…») کنارِ دستورِ یافتهٔ دیگر تناقض است.
    if (f.action && f !== final && f.action !== final?.action && f.urgency !== "none") {
      // 🔴 کد #4: جمله‌ای که در فهرست هست («این برگه را همراه ببرید» در دستورِ نهایی) دوباره نمی‌آید.
      const soFar = normalizeRec(texts().join(" "));
      const rest = nonFinalRemainder(f.action, finalStrength, (URGENCY_RANK[final?.urgency] ?? 0) >= URGENCY_RANK.soon, final?.action ?? "")
        .filter((s) => !(erNow && CONDITIONAL.test(s) && /اورژانس/.test(s)))
        // P183: «حداکثر ظرفِ ۲۴ تا ۴۸ ساعت» زیرِ «همین حالا اورژانس» نمی‌آید (N20)؛ بقیهٔ جمله می‌ماند.
        .map((s) => (erNow ? s.replace(/^(?:در اسرع وقت،\s*)?(?:حداکثر\s+)?ظرفِ ۲۴ تا ۴۸ ساعتِ آینده،?\s*/, "") : s))
        .map((s) => s.replace(/؛$/, "."))
        .filter((s) => !soFar.includes(normalizeRec(s)));
      if (rest.length) built.push({ text: rest.join(" "), src: f });
    }
    for (const t of f.suggest ?? []) {
      if (!suggestOk.has(t)) continue;
      // بازبینیِ ۲۰ تفسیر: زیرِ «همین حالا اورژانس» درخواستِ آزمایشِ ناشتا (کتواسیدوز + «پروفایل چربیِ ۱۲ ساعته») تناقض بود؛ و «بررسی توسط پزشک»ِ تنها
      //   وقتی دستورِ نهایی هست فقط تکرارِ آن است. پیشنهادِ آزمایش با دستورِ ER کاری برای بیمار نمی‌کند؛ اورژانس خودش می‌سنجد.
      // P211: دستوری که «با متخصص روماتولوژی…» را نام برده، همان ارجاع را دوباره درخواست نمی‌کند. زیرِ اورژانس آن دستور حذف می‌شود و درخواست می‌ماند.
      const named = (re) => built.some((b) => re.test(b.text));
      if (t === "بررسی توسط متخصص روماتولوژی" && named(/با متخصص روماتولوژی/)) continue;
      if (t === "بررسی توسط پزشک (احتمالاً نفرولوژی)" && named(/با متخصص روماتولوژی و کلیه/)) continue;
      if (t === "بررسی توسط متخصص گوارش" && named(/متخصص گوارش/)) continue;
      if ((erNow && /ناشتا/.test(t)) || (final && t === "بررسی توسط پزشک")) continue;
      built.push({ text: phraseSuggestion(t), src: f });
    }
    for (const w of f.warnings ?? []) built.push({ text: w, src: f, warning: true });
  }
  const bans = patterns.findings.flatMap((f) => (f.forbid ?? []).map((w) => ({ w, by: f })));
  const aboutWord = (g, w) => `${g.headline ?? ""} ${g.must_say ?? ""}`.includes(w);
  const filtered = built
    .filter((b) => b.warning || !bans.some(({ w, by }) =>
      String(b.text).includes(w) && (by === b.src || !aboutWord(b.src, w))))
    .map((b) => b.text);
  // حذف تکراری‌ها: دو finding ممکن است یک آزمایش/اقدام را پیشنهاد دهند —
  // هم دقیقاً یکسان، هم یکی ادامهٔ دیگری («نوبت عادی…» در سه شکل).
  return tidyRecommendations(filtered);
}

// ═══ فشرده‌سازیِ نمایشیِ فهرستِ توصیه‌ها (۲۰۲۶-۱۰-۰۸، درخواستِ کاربر) ═══
// بیمار روی یک برگهٔ ساده ۲۰ سطر می‌دید که ۶ تایش «درخواست آزمایش X از پزشک» بود — لحنِ دستور به بیمار دربارهٔ کاری که
// تصمیمش با پزشک است — و «فهرستِ داروها را همراه ببرید» دو بار. اینجا فقط *شکلِ نمایش* عوض می‌شود: هیچ جمله‌ای از موتور
// حذف یا ساخته نمی‌شود، جز ادغامِ درخواست‌های آزمایش در یک جمله و حذفِ جملهٔ «فهرستِ داروها»ی کوتاه‌تر وقتی بلندترش هست.
// هشدارها («اگر …»)، دستورِ نهایی و هر موردی که با الگو نمی‌خواند بایت‌به‌بایت می‌مانند.
// ⚠️ buildEngineRecommendations عمداً دست‌نخورده است: expert.js، missingSuggestions و ~۴۰ تست فهرستِ تکی را می‌خوانند.
// P224 (S33): «تکرار آزمایش ادرار» زیرِ «تکرار این موارد» فقط «ادرار» می‌شد؛ وقتی نام فقط نمونه است (ادرار/مدفوع/خون)، «آزمایش» می‌ماند.
const TEST_REQUEST = /^درخواست\s+(تکرارِ?\s+)?(آزمایش\s+)?(.+?)\s+از پزشک$/;
// P188-باز: «لیست کامل داروها…» (کبد، سیروز) همان جمله است و سه بار در یک برگه می‌آمد.
const MED_LIST = /^(?:فهرستِ?\s+داروهایتان|لیست کامل داروها).*همراه ببرید\.?$/;
// P225 (بررسیِ ۳۳ برگه): درخواستی که موردِ دیگرِ همین فهرست همان را خواسته، دوباره نمی‌آید.
//   S02: «آزمایش الکتروفورز هموگلوبین را مطرح کنید» + «درخواست آزمایش الکتروفورز هموگلوبین از پزشک».
//   S19: «آزمایشِ کبد را ۴ تا ۱۲ هفته بعد تکرار کنید» + «تکرار ALT و AST». S09: «تکرار آزمایش کلیه پس از چند هفته» + «تکرار کراتینین».
const ASKS = /مطرح کنید|بخواهید|تکرار کنید/;
function requestCovered(name, isRepeat, others) {
  // «X را … مطرح کنید» یا «تکرارِ X»؛ نامی که فقط در گذر آمده («کنترل قند و فشارخون بررسی شود») نه.
  if (name.length >= 4 && others.some((r) => (r.includes(`${name} را`) && ASKS.test(r))
    || (isRepeat && (r.includes(`تکرار ${name}`) || r.includes(`تکرارِ ${name}`))))) return true;
  if (isRepeat && /^(ALT|AST)(\s|،|$)/.test(name) && others.some((r) => /آزمایشِ?\s*کبد[^.]*تکرار/.test(r))) return true;
  return isRepeat && name === "کراتینین" && others.some((r) => /تکرار\s+آزمایشِ?\s*کلیه/.test(r));
}
// P225: نامی که سرِ نامِ دیگرِ همان فهرست است («لام خون محیطی» کنارِ «لام خون محیطی (شیستوسیت)»؛ S12، S20) یک بار، بلندترش.
const uniqNames = (a) => {
  const u = [...new Set(a)];
  return u.filter((x) => !u.some((y) => y !== x && (y.startsWith(`${x} `) || y.startsWith(`${x}(`))));
};
// P225 (S27): دستورِ فولات «اگر باردار هستید…، کمبودِ فولات را همین هفته مطرح کنید» را گفته ⇒ نیمهٔ بارداریِ هشدارِ P212 تکرار است.
const FOLIC_MAY_TAIL = /^(تا بررسیِ B12، خودسرانه دوزِ بالای اسید فولیک شروع نکنید)؛ اگر (قصدِ بارداری دارید|احتمالِ بارداری هست)، منتظر نمانید و همین هفته بپرسید\.$/;
export function condenseRecommendations(list) {
  const items = [...(list ?? [])];
  const fresh = [], repeat = [], exams = [];
  const reqIdx = [];
  const drop = new Set();
  items.forEach((r, i) => {
    const m = String(r).trim().match(TEST_REQUEST);
    if (!m || m[3].includes("—")) return;
    // شرطی («اگر باردار هستید، X را مطرح کنید») درخواستِ بی‌شرط را نمی‌پوشاند.
    const others = items.filter((x, j) => j !== i && !TEST_REQUEST.test(String(x).trim()) && !CONDITIONAL.test(String(x).trim())).map(String);
    if (requestCovered(m[3].trim(), !!m[1], others)) { drop.add(i); return; }
    // P195 (S09): «فشارخون» و «معاینهٔ ته‌چشم» زیرِ «این آزمایش‌ها» می‌آمدند (N8)؛ جملهٔ جدا می‌گیرند.
    if (m[1]) repeat.push(`${m[2] && /^(ادرار|مدفوع|خون)(?=\s|\(|$)/.test(m[3].trim()) ? m[2] : ""}${m[3]}`.trim());
    else (NON_LAB.test(m[3].trim()) ? exams : fresh).push(m[3].trim());
    reqIdx.push(i);
  });
  // P225 (S06): «… مکملِ گیاهی یا دوزِ بالای استامینوفن» از دو یافتهٔ کبد، دو بار با دو جمله‌بندی ⇒ یک جمله. دو جمله‌بندیِ کبد
  //   هر کدام چیزی دارد که دیگری ندارد (الکل / داروهای بدون نسخه) ⇒ اجتماعِ همان دو، بی ادعای تازه. بقیهٔ حالت‌ها: اولی.
  const hepatotox = items.map((r, i) => (/استامینوفن/.test(r) && /گیاهی/.test(r) && !drop.has(i) ? i : -1)).filter((i) => i >= 0);
  if (hepatotox.length >= 2) {
    if (hepatotox.some((i) => /الکل ننوشید/.test(items[i])) && hepatotox.some((i) => /داروهای بدون نسخه/.test(items[i]))) {
      items[hepatotox[0]] = "تا تکرارِ آزمایش الکل ننوشید، و تا وقتی پزشک بررسی نکرده از داروهای بدون نسخه (به‌خصوص استامینوفن) و مکملِ گیاهی پرهیز کنید.";
    }
    hepatotox.slice(1).forEach((i) => drop.add(i));
  }
  // P225 (S20): «مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی» کنارِ دستوری که خودش «خطر قلبی» را با پزشک می‌سنجد.
  items.forEach((r, i) => {
    if (String(r).trim() === "مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی" && items.some((x, j) => j !== i && /خطر قلبی/.test(x))) drop.add(i);
  });
  if (items.some((r) => /کمبودِ فولات را همین هفته/.test(r))) {
    items.forEach((r, i) => { const m = String(r).trim().match(FOLIC_MAY_TAIL); if (m) items[i] = `${m[1]}.`; });
  }
  if (reqIdx.length >= 2) {
    const uniq = uniqNames;
    const parts = [];
    if (fresh.length) parts.push(`برای روشن شدن علت، پزشک ممکن است این آزمایش‌ها را لازم بداند: ${uniq(fresh).join("، ")}.`);
    if (exams.length) parts.push(`پزشک ممکن است این بررسی‌ها را ${fresh.length ? "هم " : ""}لازم بداند: ${uniq(exams).join("، ")}.`);
    if (repeat.length) parts.push(`${fresh.length || exams.length ? "همچنین" : "پزشک"} ممکن است تکرار این موارد را بخواهد: ${uniq(repeat).join("، ")}.`);
    items[reqIdx[0]] = parts.join(" ");
    reqIdx.slice(1).forEach((i) => drop.add(i));
  }
  const meds = items.map((r, i) => (MED_LIST.test(String(r).trim()) ? i : -1)).filter((i) => i >= 0);
  if (meds.length >= 2) {
    const keep = meds.reduce((a, b) => (String(items[b]).length > String(items[a]).length ? b : a));
    meds.forEach((i) => { if (i !== keep) drop.add(i); });
  }
  // P252 (0045449d): ادغام هشدارهای تکراریِ منع مصرف خودسرانهٔ مکمل/قرص آهن از دو الگوی هم‌زمان.
  const ironSelf = items.map((r, i) => (!drop.has(i) && /(?:قرصِ?\s*آهن|مکملِ?\s*آهن)/.test(String(r)) && /شروع نکنید/.test(String(r)) ? i : -1)).filter((i) => i >= 0);
  if (ironSelf.length >= 2) {
    const keep = ironSelf.reduce((a, b) => (String(items[b]).length > String(items[a]).length ? b : a));
    ironSelf.forEach((i) => { if (i !== keep) drop.add(i); });
  }
  // P252 (5a8f1db8): ادغام توصیه‌های تکراریِ تکرار آزمایش با نمونهٔ وسط ادرار.
  const midstream = items.map((r, i) => (!drop.has(i) && /نمونهٔ?\s*وسطِ?\s*ادرار/.test(String(r)) && /تکرار/.test(String(r)) ? i : -1)).filter((i) => i >= 0);
  if (midstream.length >= 2) {
    const keep = midstream.reduce((a, b) => (String(items[b]).length > String(items[a]).length ? b : a));
    midstream.forEach((i) => { if (i !== keep) drop.add(i); });
  }
  return items.filter((_, i) => !drop.has(i));
}

/**
 * توکن‌های یک *نامِ آزمایش* برای سنجشِ حضور در متنِ مدل.
 *
 * ⚠️ عمداً distinctiveTokens نیست. آن تابع برای *جمله* تنظیم شده: واژه‌های
 *    زیر چهار حرف و stop-wordها را دور می‌ریزد، چون در یک جملهٔ بلند چیزی
 *    ثابت نمی‌کنند. نامِ آزمایش جمله نیست — «ACR ادرار» سه‌حرفی‌اش دقیقاً
 *    همان چیزی است که نام را می‌سازد، و انداختنش «هر جملهٔ حاویِ ادرار» را
 *    به‌عنوان پوشش قبول می‌کرد. اینجا هر واژه‌ای که ≥۲ نویسه است می‌ماند.
 */
function nameTokens(name) {
  return [...new Set(
    normalizeFa(name).split(" ").filter((w) => w.length >= 2 || /\d/.test(w)),
  )];
}

/**
 * پیشنهادهای موتور که در فهرستِ توصیه‌های مدل *نیامده‌اند* — آمادهٔ افزودن.
 *
 * 🔴 شکافِ اندازه‌گیری‌شده روی یک برگهٔ واقعی (FBS=۲۰۹): موتور برای قندِ
 *    در محدودهٔ دیابت پنج پیشنهاد داده بود که «HbA1c» بینشان بود، و مدل در
 *    فهرستِ نهایی فقط «تکرار قند ناشتا» را نوشت. یعنی آزمایشی که هم تشخیص
 *    را قطعی می‌کند و هم شدت را می‌سنجد، بی‌صدا افتاد.
 *
 * ⚠️ تورِ قبلیِ توصیه‌ها فقط شرطِ «مدل هیچ نداد» را داشت (`length === 0`)،
 *    که همان کلاسِ N18 است: تور فقط شکستِ کامل را می‌دید و *کوتاه‌شدنِ*
 *    فهرست — که حالتِ شایع‌تر است — از زیرش رد می‌شد.
 *
 * جهتِ خطا مثل تورهای اورژانسِ server.js به نفعِ افزودن است: تکرارِ یک
 * توصیه بد است، افتادنِ درخواستِ HbA1c از برگهٔ یک نفر با قندِ ۲۰۹ بدتر.
 * پس تطبیق باید *همهٔ* واژه‌های نام را ببیند (آستانهٔ ۰.۶ روی نامِ دوکلمه‌ای
 * یعنی هر دو)، نه یکی از آن‌ها را.
 */
export function missingSuggestions(modelRecs, patterns, engineOut) {
  const measured = measuredKeys(engineOut);   // P88
  const allSuggest = dropSubsumedTests([
    ...new Set((patterns?.findings ?? []).flatMap((f) => f.suggest ?? [])
      .filter((t) => !alreadyMeasured(t, measured))),
  ]);
  if (!allSuggest.length) return [];

  const modelText = normalizeFa((modelRecs ?? []).join(" "));
  const modelTokens = new Set(modelText.split(" ").filter(Boolean));

  const missing = allSuggest.filter((name) => {
    const toks = nameTokens(name);
    // نامِ بدونِ هیچ توکنِ قابلِ سنجش → با تطبیقِ عینیِ نرمال‌شده
    if (!toks.length) return !modelText.includes(normalizeFa(name));
    const hits = toks.filter((t) => modelTokens.has(t)).length;
    return hits / toks.length < 0.6;
  }).map(phraseSuggestion);

  // همان فیلترِ forbid که buildEngineRecommendations دارد — تور نباید
  // آزمایشی را برگرداند که یافتهٔ دیگری صریحاً منعش کرده.
  const forbidden = (patterns?.findings ?? []).flatMap((f) => f.forbid ?? []);
  return forbidden.length
    ? missing.filter((r) => !forbidden.some((w) => String(r).includes(w)))
    : missing;
}

/**
 * نتیجهٔ قطعی و مستقل از LLM.
 * وقتی مدل در «مسیر موتور» JSON نامعتبر برمی‌گرداند، یافته‌های موتور
 * (از جمله اورژانس‌ها مثل DKA/سپسیس) نباید دور ریخته شوند. این تابع
 * حداقلِ ایمن را مستقیم از خروجی موتور می‌سازد.
 */
/** بلوک‌های پایانیِ موتور (موارد دیگر، مواردِ طبیعی) با فاصلهٔ پاراگراف، یا رشتهٔ خالی. */
export function closingSuffix(engineOut, patterns) {
  const blocks = engineClosingBlocks(engineOut, patterns);
  return blocks ? "\n\n" + blocks : "";
}

export function buildEngineFallbackResult(engineOut, patterns) {
  const r = buildEngineFallbackResultAdult(engineOut, patterns);
  return isNeonate(engineOut?.age) ? neonatalResultVoice(r) : r;
}

/**
 * P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): مدل برای برگهٔ تقریباً سالم «چندین مورد نیاز به توجه دارند» می‌نوشت. جمع‌بندیِ برگهٔ routine
 * را موتور از شمارشِ خودش می‌سازد — فقط آنچه سنجیده شده (graded؛ ungraded «طبیعی» شمرده نمی‌شود، N4). برگهٔ فوری‌تر، یا برگه‌ای که
 * بیشترش طبیعی نیست، null می‌گیرد و جمع‌بندیِ مدل می‌ماند.
 */
export function engineSummary(engineOut, patterns) {
  // P152: برگهٔ اورژانسی خلاصه‌اش را موتور می‌سازد؛ مدل «برخی مقادیر خارج از محدوده‌اند…» (نمونهٔ لحنِ خنثی در پرامپت) را عیناً کپی می‌کرد
  //   و بالای صفحه از اورژانس چیزی نمی‌گفت. نوزاد (لحنِ جدا) و برگهٔ بی‌یافتهٔ اورژانسی بی‌تغییر می‌ماند.
  // P198 (S10): نوزاد هم — مدل برای قندِ ۳۶ همان جملهٔ خنثی را نوشت. headline و توصیهٔ یافته‌های نوزاد از قبل به صدای نوزاد‌اند (neonatal.js).
  // P198-۲: برگهٔ soon («ظرفِ ۲۴ تا ۴۸ ساعت» / «همین امروز» در نوزاد) هم — همان خطر: جملهٔ خنثیِ مدل بالای صفحه و فوریت فقط در متن.
  if (patterns?.overall_urgency === "emergency" || patterns?.overall_urgency === "soon") {
    const top = patterns.overall_urgency;
    // P159: سرنوشتِ «وضعیت جدی و فوری» بی‌نام است؛ برای DKA نامِ احتمالی‌اش در خلاصه می‌آید.
    // P164: این نام فقط وقتی درست است که ردیفِ قند روی برگه باشد؛ DKAِ اوگلیسمیک (بیکربناتِ پایین + کتون، بی‌ردیفِ قند)
    //   نباید در تیتر «قند خون بسیار بالا» بشنود. (جملهٔ P160 — 2622c4c — بی‌قید آمده بود.)
    const hasGlucoseRow = (engineOut?.graded ?? []).some((g) => String(g?.test ?? "").startsWith("GLU_"))
      || Object.keys(engineOut?.ungraded ?? {}).some((k) => k.startsWith("GLU_"));
    const headOf = (f) => (hasGlucoseRow && f.rule_id === "dka_pattern" && /وجود کتون/.test(f.must_say ?? "") ? "قند خون بسیار بالا همراه با کتون؛ این ترکیب می‌تواند کتواسیدوز دیابتی باشد" : f.headline);
    const topFindings = (patterns.findings ?? []).filter((f) => f.urgency === top && !f.minor && f.headline && f.rule_id !== "unexplained_abnormal");
    // P250: وقتی هم glycemia (diabetes_range) و هم severe_hyperglycemia_uncertain_ketosis هر دو در سطحِ top هستند،
    // دو تیترِ هم‌معنی دربارهٔ همان عددِ قند پشتِ هم چاپ نشود.
    const hasMarkedGlycemia = topFindings.some((f) => (f.rule_id === "glycemia" || f.pattern === "diabetes_range") && /بسیار بالاست/.test(f.headline ?? ""));
    const filteredTop = hasMarkedGlycemia
      ? topFindings.filter((f) => f.pattern !== "severe_hyperglycemia_uncertain_ketosis")
      : topFindings;
    const heads = [...new Set(filteredTop.map(headOf))];
    const act = buildEngineRecommendations(patterns, engineOut)[0];
    if (heads.length && act) return heads.join("؛ ") + ". " + act;
  }
  // P216 (S29): یافته‌ای که جمع‌بندیِ خودش را دارد (تومورمارکرِ بالا) و تنها یافتهٔ اصلیِ برگه است. با یافتهٔ دیگر مدل جمع می‌بندد.
  const main = (patterns?.findings ?? []).filter((f) => !f.minor && !f.supplementary);
  if (main.length === 1 && main[0].summary) return main[0].summary;
  // P220 (S31): کشتِ ادرارِ قابلِ‌توجه با نشانه‌های عفونت جمع‌بندیِ برگه است، به شرطی که همهٔ یافته‌های اصلی ادراری باشند.
  const lead = main.find((f) => f.summary && f.summary_lead);
  if (lead && main.every((f) => groupOf(f) === "urine")) return lead.summary;
  // P236 (کد 59887862): برگهٔ فقط-غربالگریِ بارداری `graded: []` دارد؛ بی‌جمع‌بندیِ موتور، مدل روی NT < 3mm و نشانگرهای بی‌MoM
  //   می‌نوشت «برخی مقادیر خارج از محدودهٔ مرجع‌اند و پزشک باید آن‌ها را بررسی یا تکرار کند».
  if (main.length && main.every((f) => groupOf(f) === "prenatal")) {
    const idOf = (f) => f.rule_id ?? f.pattern ?? "";
    if (main.length === 1 && idOf(main[0]) === "prenatal_profile_mismatch") return `${main[0].headline}.`;
    const hasRiskFinding = main.some((f) => /^prenatal_risk_/.test(idOf(f)));
    const pick = main.filter((f) => !(hasRiskFinding && idOf(f) === "prenatal_marker_notes"));
    const clauses = [...new Set((pick.length ? pick : main).map((f) => f.summary_clause ?? f.headline).filter(Boolean))];
    const act = buildEngineRecommendations(patterns, engineOut)[0];
    if (clauses.length) return clauses.join("؛ ") + "." + (act ? " " + act : "");
  }
  if (patterns?.overall_urgency !== "routine") return null;
  // P251 (97c6e14a): برگهٔ بدونِ ردیفِ نمره‌دار که همهٔ یافته‌هایش صرفاً اطلاع‌رسان/منفی هستند (مثل کشتِ ادرارِ منفی کنارِ نوارِ منفی)
  // خلاصهٔ قطعیِ روشن می‌گیرد تا مدل عبارتِ غیرطبیعی «وضعیت کلی بیمار نوبت عادی است» نسازد.
  const allFindings = patterns?.findings ?? [];
  if ((engineOut?.graded?.length ?? 0) === 0 && (engineOut?.abnormal?.length ?? 0) === 0
      && allFindings.length > 0 && allFindings.every((f) => f.info === true)) {
    if (allFindings.every((f) => groupOf(f) === "urine")) {
      return "آزمایش و کشتِ ادرار شما موردِ غیرطبیعی نشان نداد و رشدِ باکتری گزارش نشده است.";
    }
    return "در نتایج بررسی‌شده موردِ غیرطبیعی دیده نشد.";
  }
  // P239 (کد 276dd641): در تعارضِ جنسیت، P231 عمداً TESTO را از متن و تورِ بی‌توضیح کنار می‌گذارد؛
  //   اگر در مخرجِ «X از Y» بماند، خلاصه «۲۶ از ۲۸ … ۱ نکتهٔ جزئی» می‌گوید و ۱ موردِ دوم بی‌نام می‌ماند.
  const sexConflict = !!(engineOut?.sheetSex && engineOut.sheetSex !== engineOut.sex);
  const graded = sexConflict
    ? (engineOut?.graded ?? []).filter((g) => g.test !== "TESTO")
    : (engineOut?.graded ?? []);
  const normal = graded.filter((g) => !g.abnormal && !g.printedNormal && (engineOut.referenceContext?.[g.test]?.labState ?? "within") === "within" && (engineOut.referenceContext?.[g.test]?.engineState ?? "within") === "within").length;
  if (graded.length < 5 || normal < 2 * (graded.length - normal)) return null;
  const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  // P241 (کد 7335bc15): یافته‌های اطمینان‌بخشِ داخلِ بازه (مثل psa_result طبیعی با normal_result: true) موردِ غیرطبیعی نیستند.
  const action = (patterns.findings ?? []).filter((f) => !f.minor && !f.supplementary && !f.normal_result).length;
  const minorNotes = (patterns.findings ?? []).filter((f) => f.minor && !f.table_only).length;
  // P254 (42b7e6e2): ردیف‌های printedNormal وقتی referenceContext خاموش است (مثل تعارض جنسیت) در شمارش «طبیعی» نمی‌آیند
  // و بدون توضیحِ کوتاه باعث اختلاف جمع (مثلاً ۱۳ طبیعی + ۱ جزئی از ۱۶) می‌شدند.
  const printedOnly = graded.filter((g) => !g.abnormal && g.printedNormal).length;
  const hasRefCtx = Object.keys(engineOut?.referenceContext ?? {}).length > 0;
  // P235 (201e1f83): وقتی همهٔ ردیف‌های سنجیده‌شده در محدوده‌اند («۲۷ از ۲۷»)، گفتنِ «بیشترِ نتایج (۲۷ از ۲۷)» نادرست است؛
  //   و اگر نکتهٔ مرزی/تکمیلی (مثل B12ِ مرزی) هست، در جمع‌بندی نام برده می‌شود تا با متنِ ادامه تناقض نسازد.
  const head = normal === graded.length
    ? `همهٔ ${fa(graded.length)} نتیجهٔ سنجیده‌شده در محدودهٔ طبیعی است و هیچ موردی فوری نیست`
    : `بیشترِ نتایج (${fa(normal)} از ${fa(graded.length)}) در محدودهٔ طبیعی است و هیچ موردی فوری نیست`;
  const printedClause = printedOnly > 0 && !hasRefCtx
    ? ` ${fa(printedOnly)} مورد دیگر نیز داخل محدودهٔ چاپ‌شدهٔ آزمایشگاه است.`
    : "";
  return head +
    // P225 (S02، S19): «۱ موردِ … مرور می‌شوند» — فعل با شمار.
    (action
      ? `؛ ${fa(action)} موردِ جزئی در ادامه آمده که در نوبتِ عادی با پزشک مرور ${action === 1 ? "می‌شود" : "می‌شوند"}.`
      : minorNotes
        ? `؛ ${fa(minorNotes)} نکتهٔ جزئیِ مرزی یا تکمیلی در ادامه آمده است.`
        : ".") + printedClause;
}

function buildEngineFallbackResultAdult(engineOut, patterns) {
  const findings = patterns.findings;
  // P110: یافتهٔ بی‌اقدام (minor) فقط در پاراگرافِ پایانیِ «موارد دیگر» می‌آید (closingSuffix)، نه دو بار.
  const headlines = findings.filter((f) => !f.minor).map((f) => f.headline).filter(Boolean);
  const mustSay = renderGroupedMustSay(findings);
  // N8: این متن مستقیم به بیمار می‌رسد (هیچ LLM‌ای در این مسیر نیست)،
  // پس کلید موتور باید از faName() رد شود وگرنه «HGB: 9.2» روی صفحه می‌نشیند.
  const abnormalText = engineOut.abnormal
    .map((a) => `${faName(a.test)}: ${a.value} (${a.fa})`)
    .join("، ");
  // بازبینیِ ۲۰۲۶-۱۲-۰۳: همان فشرده‌سازیِ مسیرِ اصلی (server.js)؛ بی آن، خطای مدل فهرستِ ۲۰ سطریِ «درخواست آزمایش X از پزشک» را برمی‌گرداند.
  const recs = condenseRecommendations(buildEngineRecommendations(patterns, engineOut));
  return {
    summary: engineSummary(engineOut, patterns) ?? (headlines.length
      ? headlines.join("؛ ")
      : (engineOut.abnormal.length
          ? "چند مقدار خارج از محدوده طبیعی است."
          : "نتایج آزمایش شما بررسی شد.")),
    interpretation: (mustSay
      ? mustSay
      : (abnormalText ? `مقادیر خارج از محدوده: ${abnormalText}.` : "")) + (findings.length ? closingSuffix(engineOut, patterns) : ""),
    general_recommendations: recs.length ? recs : ["نتایج را با پزشک بررسی کنید."],
    has_critical: patterns.has_critical,
    disclaimer:
      "این تفسیر خودکار از روی نتایج آزمایش شماست و جایگزین پزشک نیست. لطفاً نتایج را با پزشک بررسی کنید.",
  };
}

/**
 * کلیدهای noRef که هیچ یافته‌ای توضیحشان نداده — همان‌هایی که خطِ «تفسیر نشدند» باید نام ببرد.
 * یافته‌ای که مقدارِ بی‌بازه را تفسیر می‌کند (ویلسون، آنتی‌بادی کنارِ B12ِ پایین؛ P49) آن را در
 * `explains` اعلام می‌کند؛ وگرنه بیمار زیرِ همان یافته می‌خواند «تفسیر نشدند» (N20).
 */
export function unexplainedNoRef(noRef, findings) {
  const explained = new Set((findings ?? []).flatMap((f) => f.explains ?? []));
  return [...new Set(noRef ?? [])].filter((k) => !explained.has(k));
}

// ═══ بند ۵ (LIS ۲۰۲۶-۱۰-۰۶، تصمیمِ «الف»): Mixed — شناخته، بی‌حکم ═══
// ۱۲۸ از ۲۳۶ درخواست «Mixed» را در «تفسیرشان نمی‌کند … حتماً با پزشک» می‌دیدند. یک جملهٔ توضیح، بی‌«بالا/پایین»، بی‌دستور. عددِ برگه (N5).
export function mixedLine(engineOut, findings = []) {
  const m = engineOut?.ungraded?.MIXED;
  if (!m || m.reason !== "diff_mixed") return null;
  // P138-۲: Mixedِ بالا یافتهٔ خودش را دارد (mixed_cells_high)؛ جملهٔ «بی‌حکم» کنارش تکرار و متناقض‌نما بود.
  if ((findings ?? []).some((f) => f?.rule_id === "mixed_cells_high")) return null;
  const where = m.position === "above" ? "بالاتر از" : m.position === "below" ? "پایین‌تر از" : m.position === "within" ? "داخلِ" : null;
  return `ردیفِ «Mixed» (${m.value}${m.unit ? ` ${m.unit}` : ""}) در شمارشِ افتراقیِ گلبول‌های سفید، جمعِ مونوسیت، ائوزینوفیل و بازوفیل است ` +
    "که این دستگاه جدا نشمرده؛ دربارهٔ آن جداگانه حکمی نمی‌دهیم" +
    // P96: بازهٔ خودِ دستگاه/آزمایشگاه (بی‌عددِ ثابتِ موتور)؛ فقط موقعیتِ عدد نسبت به همان.
    (where ? `؛ تنها موقعیتِ عدد نسبت به بازهٔ چاپ‌شدهٔ همان آزمایشگاه (${m.reference}) گفته می‌شود: عدد ${where} آن بازه است.` : ".");
}

export function granLine(engineOut) {
  const g = engineOut?.ungraded?.GRAN;
  if (!g || g.reason !== "diff_gran" || !Array.isArray(g.items) || !g.items.length) return null;
  const parts = g.items.map((it) => {
    const val = `${it.value}${it.unit ? ` ${it.unit}` : ""}`;
    const where = it.position === "above" ? "بالاتر از" : it.position === "below" ? "پایین‌تر از" : it.position === "within" ? "داخلِ" : null;
    return `${it.name} (${val}${where ? `، ${where} بازهٔ چاپ‌شدهٔ ${it.reference}` : ""})`;
  });
  return `ردیفِ گرانولوسیت در شمارشِ افتراقیِ سه‌بخشی CBC (${parts.join(" و ")}) عمدتاً شامل نوتروفیل‌هاست؛ تفسیر دقیق آن کنار شمارش گلبول سفید با پزشک است.`;
}

// ═══ بند ۵ (تصمیمِ «الف»): همهٔ ردیف‌های خوانده‌شده منفی ═══
// شرطش qualAllReadNegative در server.js است. «طبیعی» نمی‌گوید (منفی بودنِ همین ردیف‌ها، نه سلامت)، و تروپونینِ منفیِ تنها جملهٔ تکرار را دارد
// (متنِ تأییدشدهٔ کاربر ۲۰۲۶-۱۰-۰۶). گارد T59.
export const TROPONIN_SINGLE_NEGATIVE =
  "یک تروپونینِ منفی به‌تنهایی کافی نیست؛ اگر دردِ قفسهٔ سینه دارید یا علامت تازه شروع شده، تکرار لازم است.";
export function buildAllNegativeResult(engineOut) {
  const rows = Object.keys(engineOut?.qual ?? {});
  const troponin = rows.some((k) => /troponin|ctn[it]|تروپونین/i.test(k));
  return {
    summary: "همهٔ ردیف‌های خوانده‌شدهٔ این برگه منفی‌اند یا یافتهٔ غیرعادی نشان نمی‌دهند.",
    interpretation: rows.length === 1
      ? "تنها ردیفِ خوانده‌شدهٔ این برگه یافتهٔ غیرعادی نشان نمی‌دهد."
      : `در ${rows.length} ردیفِ خوانده‌شدهٔ این برگه یافتهٔ غیرعادی دیده نشد.`,
    general_recommendations: troponin
      ? [TROPONIN_SINGLE_NEGATIVE, "نتایج را در پرونده خود نگه دارید."]
      : ["نتایج را در پرونده خود نگه دارید."],
    warnings: [],
    has_critical: false,
    disclaimer: "این تفسیر صرفاً جهت افزایش آگاهی است و جایگزین توصیه پزشک نیست.",
  };
}

/**
 * اگر موتور هیچ الگویی پیدا نکرد — همه‌چیز طبیعی
 */
// لایهٔ ۳ (P78): برگه‌ای که موتور هیچ‌چیزش را نمی‌شناسد دیگر به مدلی نمی‌رسد که خودش شدت را قضاوت کند.
// این نتیجه هیچ حکمی نمی‌دهد: نه «طبیعی»، نه «بالا/پایین»، نه «بحرانی». فقط می‌گوید تفسیر نشد.
// `names` نامِ چاپی/واردشدهٔ خودِ ردیف است (t.name)، نه کلیدِ موتور — همان چیزی که بیمار روی برگه‌اش می‌بیند.
// ⚠️ «فهرستِ بالا» فقط وقتی هست که فهرستِ «مقادیرِ خوانده‌شده» ساخته شده باشد (عکس)؛ ورودِ دستی و فقط-متن آن را ندارند (N4).
// ⚠️ پیش از P78 مدل گاهی هشدارِ علامت می‌داد؛ این مسیر حکم نمی‌دهد، پس جملهٔ ثابتِ «اگر علامت دارید» جای آن را می‌گیرد —
//    شرطی به علامت است، نه دربارهٔ عددها (برگهٔ «Procalcitonin 12 · Lactate 6.2» بی‌هیچ هشداری نمی‌ماند).
export const UNINTERPRETED_SYMPTOM_WARNING =
  "اگر علائمِ حاد دارید (تنگیِ نفس، دردِ قفسهٔ سینه، تب و لرز با بی‌حالی، گیجی یا بی‌حالیِ شدید، خونریزی)، منتظرِ تفسیر نمانید و همان روز به پزشک یا اورژانس مراجعه کنید.";

// ═══ specs/014 (P87، مرحلهٔ الف): متنِ ردیف‌های ادرارِ ۲۴ساعته/مایعِ بدن — شناخته، تفسیرنشده ═══
// بی‌حکم: نه «بالا/پایین»، نه «طبیعی»، نه زمان‌بندی (گارد U11). نامِ فارسی، هرگز شناسهٔ خام (N8). هیچ عددِ مشتق (نسبت، کلیرانس) — N5.
const SPECIMEN_PREFIX = "این مقادیر خوانده شدند، ولی تفسیر تخصصی آن‌ها هنوز در دسترس نیست (در انتظارِ بازبینیِ پزشکی)";
const specimenItem = (r) => `${SPECIMEN_FA[r.id]} ${r.raw || "(بی‌مقدار)"}${r.unit ? ` ${r.unit}` : ""}`;
function specimenFaNames(specimen) {
  const rows = [...(specimen?.u24 ?? []), ...(specimen?.fluid ?? [])].filter((r) => r.id !== "FL_TYPE");
  return [...new Set(rows.map((r) => SPECIMEN_FA[r.id]))];
}
function fluidTypeLabel(fluid) {
  if (!fluid?.type) return "نوعِ مایع روی برگه نیامده";
  if (fluid.type === "unknown") return `نوع: کدِ «${fluid.code}»، نامعلوم`;
  if (fluid.type === "other" && fluid.text) return `نوع: «${fluid.text}»، ناشناخته`;
  return `نوع: ${FLUID_TYPE_FA[fluid.type]}`;
}
// مرحلهٔ ب: ردیفی که یافته‌ای تفسیرش کرده («FL_GLU:csf» در explains) در خطِ «بی‌حکم» تکرار نمی‌شود.
// ۲۰۲۶-۱۰-۰۶ (تصمیمِ کاربر): دو ردیف با دو عددِ متفاوت برای یک آزمایش — عددِ دورتر از محدوده سنجیده شد (کفِ فوریت)؛ بیمار باید بداند.
export function valueConflictLines(conflicts = []) {
  return (conflicts ?? []).map((c) => {
    const all = [c.kept, ...c.dropped].map((x) => `«${x.name}» ${x.value}`).join("، ");
    const why = c.reason === "worse"
      ? "عددی که از محدودهٔ طبیعی دورتر است"
      : "عددِ ردیفِ اول";
    return `برای ${c.name} دو عددِ متفاوت روی برگه آمده است (${all}). ${why} (${c.kept.value}) تفسیر شد` +
      (c.reason === "worse" ? " تا اگر درست باشد از دست نرود" : "") +
      "؛ لطفاً با برگه مقایسه کنید و این را به پزشک بگویید.";
  });
}

export function specimenLine(specimen, findings = []) {
  const explained = new Set((findings ?? []).flatMap((f) => f.explains ?? []));
  const open = (r) => !explained.has(`${r.id}:${r.fluid?.type ?? ""}`);
  const u24 = (specimen?.u24 ?? []).filter(open);
  const fluid = (specimen?.fluid ?? []).filter((r) => r.id !== "FL_TYPE").filter(open);
  const bare = specimen?.bareServingFluidNames ?? [];
  const groups = [];
  if (u24.length) groups.push(`ادرار ۲۴ساعته: ${u24.map(specimenItem).join("؛ ")}`);
  // یک گروه برای هر نوعِ مایع؛ هرگز ادغامِ دو مایع (edge case).
  const byType = new Map();
  for (const r of fluid) {
    const k = JSON.stringify(r.fluid ?? null);
    if (!byType.has(k)) byType.set(k, []);
    byType.get(k).push(r);
  }
  for (const [k, rows] of byType) groups.push(`مایع بدن (${fluidTypeLabel(JSON.parse(k))}): ${rows.map(specimenItem).join("؛ ")}`);
  // بازبینیِ کد (LOW): برگهٔ فقط-«Fluid Type» هم «شناخته شد» است — وگرنه خط null و نتیجه می‌گفت «هیچ‌کدام را نشناخت».
  if (!fluid.length) {
    for (const t of (specimen?.fluid ?? []).filter((r) => r.id === "FL_TYPE")) groups.push(`مایع بدن (${fluidTypeLabel(t.fluid)})`);
  }
  // 🔴 بازبینیِ کد (HIGH #2، N20): نسخهٔ اول می‌گفت «تفسیرِ مربوط به آن‌ها را نادیده بگیرید» — کنارِ «Glucose 30» یعنی
  //   دعوت به نادیده گرفتنِ اورژانسِ هیپوگلیسمی. این جمله فقط *اطلاع* می‌دهد و هیچ دستورِ دیگرِ گزارش را لغو نمی‌کند.
  const caution = bare.length
    ? `ردیف‌های ${bare.map((n) => `«${n}»`).join("، ")} بی‌نامِ نمونه چاپ شده‌اند؛ به همین دلیل آن‌ها به‌طور پیش‌فرض نتیجهٔ خون در نظر گرفته شده‌اند. ` +
      "اگر روی برگهٔ شما این ردیف‌ها مالِ مایع‌اند، این را به پزشک بگویید؛ تا آن موقع هر توصیهٔ فوری در همین گزارش معتبر است."
    : "";
  if (!groups.length) return caution || null;
  return `${SPECIMEN_PREFIX} — ${groups.join(". ")}. با اطلاعات موجود ارزیابی این مقادیر امکان‌پذیر نیست؛ حتماً با پزشک بررسی کنید.` +
    (caution ? ` ${caution}` : "");
}

// بندِ ۴ (LIS ۲۰۲۶-۱۰-۰۶، [57]): `readNegative` = تعدادِ ردیف‌هایی که موتور خواند و چیزی نشان ندادند (qualAllReadNegative بی‌شرطِ unmapped).
//   برگهٔ ادرارِ منفی با یک ردیفِ ناخوانا («Sp.Gravity 1.0») می‌خواند «هیچ‌کدام از مقادیر را نشناخت» — دربارهٔ ۲۰ ردیفِ خوانده‌شده دروغ (همان بندِ ۵).
//   حکمی اضافه نمی‌شود: نه «طبیعی»، نه فوریت. گارد L24b.
export function buildUninterpretedResult(unmapped = [], { listShown = false, recognized = null, readNegative = 0 } = {}) {
  const names = [...new Set(unmapped)].filter(Boolean);
  const partial = !recognized && readNegative > 0;
  return {
    summary: partial
      ? "بخشی از این برگه تفسیر نشد. این به معنای «طبیعی» بودن آن بخش نیست."
      : "این برگه تفسیر نشد. این به معنای «طبیعی» بودن نتایج نیست.",
    interpretation:
      // specs/014: ردیفِ ادرارِ ۲۴ساعته/مایع *شناخته* شد — «هیچ‌کدام را نشناخت» دربارهٔ آن دروغ است (T54).
      (recognized
        ? "این مقادیر خوانده شدند (ادرار ۲۴ساعته یا مایع بدن)، ولی تفسیر تخصصی آن‌ها هنوز در دسترس نیست؛ با اطلاعات موجود، نتیجه‌گیری دربارهٔ آن‌ها ممکن نیست."
        : partial
          ? `در ${readNegative} ردیفِ خوانده‌شدهٔ این برگه یافتهٔ غیرعادی دیده نشد، ولی بقیه قابل تفسیر نبود و دربارهٔ «بالا» یا «پایین» بودنشان نظری داده نمی‌شود.`
          : "هیچ‌یک از مقادیرِ این برگه با اطلاعات موجود قابل تفسیر نبود، پس دربارهٔ «بالا» یا «پایین» بودنشان نظری داده نمی‌شود.") +
      (names.length ? ` ردیف‌های تفسیرنشده: ${names.join("، ")}.` : "") +
      (listShown
        ? " اعدادِ خوانده‌شده در فهرستِ بالا هست؛ تفسیرشان با پزشک است."
        : " تفسیرِ این مقادیر با پزشک است."),
    // ⚠️ در general_recommendations، نه warnings: ResultView فیلدِ warningsِ سطحِ بالا را اصلاً رندر نمی‌کند.
    general_recommendations: ["این برگه را به پزشک نشان دهید تا مقادیر را بررسی کند.", UNINTERPRETED_SYMPTOM_WARNING],
    warnings: [],
    has_critical: false,
    disclaimer: "این تفسیر صرفاً جهت افزایش آگاهی است و جایگزین توصیه پزشک نیست.",
  };
}

export function buildNormalResult(engineOut) {
  const r = buildNormalResultAdult(engineOut);
  if (Object.values(engineOut.referenceContext ?? {}).some(c => c.labState !== "within")) {
    r.summary = "بعضی نتایج بیرون از محدودهٔ چاپ‌شدهٔ آزمایشگاه قرار دارند.";
    r.interpretation = "این مقادیر در محدودهٔ مرجعِ آزمایار اپ قرار گرفته‌اند. تفاوت بازه‌ها را با پزشک بررسی کنید." +
      (engineOut.unmapped?.length || engineOut.noRef?.length ? " بعضی ردیف‌ها نیز تفسیر نشدند." : "");
  }
  return isNeonate(engineOut?.age) ? neonatalResultVoice(r) : r;
}

// همان متنِ آماده با لحنِ نوزاد: «شما» ⇒ «نوزاد» و دستورِ «نشان دهید» برای نوزاد.
function neonatalResultVoice(r) {
  const v = (s) => neonatalVoice(s);
  return {
    ...r,
    summary: v(r.summary),
    interpretation: v(r.interpretation),
    general_recommendations: (r.general_recommendations ?? []).map((s) => v(s)),
    disclaimer: v(r.disclaimer),
  };
}

function buildNormalResultAdult(engineOut) {
  const borderline = engineOut.graded.filter((g) => g.nearLimit);
  // ⚠️ specs/004 (FR-009، N2): مقدارِ بی‌بازه (noRef) قضاوت نشده، و قضاوت‌نشده «طبیعی» نیست.
  //    پیش از این، برگهٔ «روی ۴۰» یا «پرولاکتین ۴۰» می‌خواند «نتایج آزمایش شما در محدوده طبیعی است».
  const unjudged = [...new Set(engineOut.noRef ?? [])].map(faName);
  // specs/014 (P87، مرحلهٔ الف): ردیفِ ادرارِ ۲۴ساعته/مایعِ بدن شناخته شد ولی سنجیده نشد ⇒ «همه طبیعی» آن را نمی‌پوشاند (اصلِ II، T56).
  const specimenNames = specimenFaNames(engineOut.specimen);
  const softExcludedLine = softExcludedSummaryLine(engineOut);
  if (unjudged.length || specimenNames.length) {
    const judged = engineOut.graded.length > 0;
    return {
      summary: judged
        ? (softExcludedLine
          ? `نتایج ارزیابی‌شده در محدودهٔ طبیعی‌اند، ولی ${softExcludedLine} چند مقدارِ دیگر نیز تفسیر نشدند.`
          : "نتایج ارزیابی‌شده در محدودهٔ طبیعی‌اند، ولی چند مقدارِ این برگه تفسیر نشدند.")
        : "مقادیرِ این برگه خوانده شدند، ولی هیچ‌کدام قابل تفسیر نبود.",
      interpretation:
        (judged ? "هیچ‌کدام از نتایج ارزیابی‌شده خارج از محدودهٔ مرجع نیست. " : "") +
        (softExcludedLine ? `${softExcludedLine} جزئیات در هشدارِ همین صفحه آمده است. ` : "") +
        (unjudged.length
          ? `برای این مقادیر محدودهٔ مرجعِ تأییدشده در دسترس نیست: ${unjudged.join("، ")}. ` +
            "بالا یا پایین بودنشان با اطلاعات موجود قابل تأیید نیست؛ تفسیرشان با پزشک است."
          : "") +
        (specimenNames.length
          ? (unjudged.length ? " " : "") +
            `این مقادیرِ ادرار ۲۴ساعته یا مایع بدن خوانده شدند ولی تفسیر تخصصی آن‌ها هنوز در دسترس نیست: ${specimenNames.join("، ")}. ` +
            "با اطلاعات موجود، نتیجه‌گیری دربارهٔ آن‌ها ممکن نیست؛ تفسیرشان با پزشک است."
          : "") +
        (borderline.length
          ? ` ${borderline.length === 1 ? "یک مورد نزدیک حد محدوده است" : "چند مورد نزدیک حد محدوده هستند"}: ${borderline.map((b) => faName(b.test)).join("، ")}. این به‌خودی‌خود معنایی ندارد، ولی اگر نتیجه قبلی دارید مقایسه کنید.`
          : ""),
      general_recommendations: ["این برگه را به پزشک نشان دهید تا مقادیرِ تفسیرنشده را بررسی کند."],
      warnings: [],
      has_critical: false,
      disclaimer: "این تفسیر صرفاً جهت افزایش آگاهی است و جایگزین توصیه پزشک نیست.",
    };
  }
  // P83: ردیفی که روی برگه هست ولی هیچ قاعده‌ای نمی‌سنجدش (شاخص‌های پلاکتیِ PDW/P-LCR که پلاکت غیرطبیعی نیست، و PTِ کنترل) نباید زیرِ
  //   «هیچ‌کدام از مقادیر خارج از محدوده نیست» برود؛ آن جمله دربارهٔ آزمایشی است که سنجیده نشده (N4). فهرستِ «تفسیرنشده» (noRef) نیست،
  //   چون شاخص‌های پلاکتی در هر CBCِ طبیعی چاپ می‌شوند (تصمیمِ P57/M222: به‌تنهایی هشدار نمی‌سازند) ⇒ فقط ادعا را محدود می‌کنیم.
  const notMeasured = [
    ...Object.entries(engineOut.ungraded ?? {}).filter(([, u]) => u?.reason === "platelet_index" || u?.reason === "diff_mixed").map(([k]) => k),
    ...(engineOut.hemostasis?.PT_CONTROL != null ? ["PT_CONTROL"] : []),
  ].map(faName);
  // 🔴 بازبینیِ LIS ۲۰۲۶-۱۰-۰۵ (پیامدِ باگِ ۳، N4): ردیفی که موتور نشناخت (unmapped — مثلاً «Blood 2+»، «Leuko estr Positive» ِ نوارِ ادرارِ
  //   برگهٔ ترکیبی) سنجیده نشده؛ خلاصهٔ «نتایج شما طبیعی است» آن را هم می‌پوشاند، درست کنارِ هشدارِ «تفسیرشان نمی‌کند» ِ server.js.
  //   نام‌ها اینجا تکرار نمی‌شوند (خام‌اند، N8) — همان هشدار فهرستشان را دارد.
  // P251: ردیف‌هایی که به‌علت نامشخص یا ناسازگار بودن واحد/مقدار کنار گذاشته شده‌اند (`verificationSoft`) با نام فارسی در خلاصه می‌آیند.
  const softNames = new Set(engineOut.verificationSoftNames ?? []);
  const otherUnread = (engineOut.unmapped ?? []).filter((n) => !softNames.has(n)).length > 0;
  const unread = otherUnread || Boolean(softExcludedLine);
  return {
    summary: softExcludedLine
      ? `نتایج ارزیابی‌شده در محدودهٔ طبیعی‌اند، ولی ${softExcludedLine}${otherUnread ? " چند ردیفِ دیگر نیز تفسیر نشدند." : ""}`
      : otherUnread
        ? "نتایج ارزیابی‌شده در محدودهٔ طبیعی‌اند، ولی چند ردیفِ این برگه تفسیر نشدند."
        : notMeasured.length
          ? "نتایج ارزیابی‌شده در محدودهٔ طبیعی‌اند."
          : "نتایج آزمایش شما در محدوده طبیعی است.",
    interpretation:
      (notMeasured.length || unread
        ? "هیچ‌کدام از نتایج ارزیابی‌شده خارج از محدودهٔ مرجع نیست." +
          (notMeasured.length
            ? ` این ردیف‌ها روی برگه هستند، ولی به‌تنهایی ارزیابی نمی‌شوند و طبیعی بودنشان با اطلاعات موجود قابل تأیید نیست: ${[...new Set(notMeasured)].join("، ")}.`
            : "") +
          (softExcludedLine ? ` ${softExcludedLine} جزئیات در هشدارِ همین صفحه آمده است.` : "") +
          (otherUnread ? " تفسیر تخصصی چند ردیفِ دیگرِ این برگه در حال حاضر در دسترس نیست و طبیعی بودنشان با اطلاعات موجود قابل تأیید نیست؛ فهرستشان در هشدارِ همین صفحه آمده است." : "")
        : "هیچ‌کدام از مقادیر خارج از محدودهٔ مرجع نیست.") +
      (borderline.length
        ? ` ${borderline.length === 1 ? "یک مورد نزدیک حد محدوده است" : "چند مورد نزدیک حد محدوده هستند"}: ${borderline.map((b) => faName(b.test)).join("، ")}. این به‌خودی‌خود معنایی ندارد، ولی اگر نتیجه قبلی دارید مقایسه کنید.`
        : ""),
    general_recommendations: [unread ? "این برگه را به پزشک نشان دهید تا مقادیرِ تفسیرنشده را بررسی کند." : "نتایج را در پرونده خود نگه دارید."],
    warnings: [],
    has_critical: false,
    disclaimer: "این تفسیر صرفاً جهت افزایش آگاهی است و جایگزین توصیه پزشک نیست.",
  };
}

/**
 * آیا عددِ کلیدیِ یک یافته در متنِ مدل آمده؟ (تورِ key_number در server.js)
 * مقایسه عددی است نه رشته‌ای: «1,500» ≡ 1500، «5.0» ≡ 5، «8.50» ≡ 8.5؛ ولی «8» در «80»، «18»، «1.8» یا «2008» پیدا نمی‌شود.
 * ویرگول فقط جداکنندهٔ هزارگان (گروه‌های سه‌رقمی) است، نه اعشار. کلیدِ غیرعددی (مثلاً «7.4/3.2») به مرزِ رقمیِ رشته‌ای برمی‌گردد.
 * متن باید رقمِ لاتین باشد (فراخوان ارقام فارسی را قبلاً تبدیل می‌کند).
 */
/**
 * P195 (S09، N7/N18): جمله‌ای از must_say که عددِ یک ردیفِ غیرطبیعی را نقل می‌کند و آن عدد *هیچ‌جای* متنِ نهایی نیست.
 * مدل «اوره 52» را از یافتهٔ routineِ کلیه انداخت؛ تورِ پوشش فقط اورژانس/soon/key_number را می‌سنجید. عمداً تنگ است: فقط
 * وقتی که عدد در کلِ متن غایب است (پس هرگز تکرار نمی‌سازد)، و فقط همان جمله.
 */
export function droppedAbnormalSentences(findings, engineOut, text) {
  const lat = (s) => String(s ?? "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/(\d)٫(\d)/g, "$1.$2");
  let T = lat(text);
  // P195-R (بازبینی): عدد فقط وقتی «نقلِ همان آزمایش» است که نامِ خودش در همان جمله باشد و عدد بیرونِ پرانتز (بازه) بیاید؛
  //   وگرنه «5»ِ TSH با سقفِ بازهٔ پتاسیم (3.5–5) جفت می‌شد و جملهٔ اشتباه دوباره می‌آمد.
  const rows = (engineOut?.graded ?? []).filter((g) => g.abnormal && Number.isFinite(g.value));
  // P195-R2: متنِ قاعده‌ها نام را با کسره/املای دیگر می‌نویسد («قندِ ناشتای»، «تری‌گلیسرید»)؛ مقایسه پس از normalizeFa و با چند نامِ
  //   هم‌معنا. عمداً جدا از textNamesTest، تا پوششِ RULE_READS و کفِ فوریتِ patterns.js دست نخورد.
  const ALIAS = { TG: ["تری‌گلیسرید"], GLU_RANDOM: ["قند تصادفی"], GLU_F: ["قند ناشتا"], GLU_2H: ["قند دو ساعته"] };
  const names = (s, key) => textNamesTest(s, key) ||
    [faName(key), ...(ALIAS[key] ?? [])].some((n) => n && n !== key && normalizeFa(s).includes(normalizeFa(n)));
  const out = [];
  for (const f of findings ?? []) {
    for (const raw of String(f.must_say ?? "").split(/(?<=[.؟!])\s+/)) {
      const s = raw.trim(), S = lat(s), bare = S.replace(/\([^)]*\)/g, " ");
      if (!s || !rows.some((g) => keyNumberAppears(bare, String(g.value)) && names(s, g.test) && !keyNumberAppears(T, String(g.value)))) continue;
      out.push({ f, sent: s });
      T += " " + S;
    }
  }
  return out;
}

export function keyNumberAppears(text, keyNumber) {
  const key = String(keyNumber ?? "").trim();
  if (!key) return true;
  const want = Number(key.replace(/,/g, ""));
  if (/^\d[\d,]*(\.\d+)?$/.test(key) && Number.isFinite(want)) {
    // ویرگولِ بین گروه‌های سه‌رقمی هزارگان است؛ هر ویرگولِ دیگرِ میانِ دو عدد (۸,۹) اعشار.
    const toks = String(text).match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+,\d+|\d+(?:\.\d+)?/g) ?? [];
    const num = (t) => Number(/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(t) ? t.replace(/,/g, "") : t.replace(",", "."));
    return toks.some((t) => num(t) === want);
  }
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\d.,])${esc}(?!\\d|[.,]\\d)`).test(String(text));
}
