// ============================================================
// نوزاد — کمکی‌های مشترکِ متن (job c138671c، P57)
//
// ⚠️ هیچ بازه یا آستانهٔ تازه‌ای اینجا نیست. سن‌ها از refs.js (تعریفِ WHO و ردیفِ اولِ PED_REFS.MCV) و
//    بازه‌ها از PED_REFS می‌آیند. این فایل فقط جمله می‌سازد.
// ⚠️ متن‌سازها عمداً *بیرون* از قاعده‌اند: RULE_READS سورسِ match/build را برای کلید می‌کاود، و خواندنِ WBC/MCV
//    داخلِ قاعده آن‌ها را در *هر* جهتی «پوشش‌داده» می‌کرد (M156) — WBCِ بالا یا MCVِ بالا بی‌صدا گم می‌شد.
// ============================================================
import { isNeonate, inNeonatalRedCellPeriod, NEONATAL_PERIOD_DAYS } from "./refs.js";
import { PED_REFS } from "./refs_ped.js";
import { faName } from "./names.js";

export { isNeonate, inNeonatalRedCellPeriod };

/** سن به فارسی برای متنِ بیمار: «۱ روز» تا سه ماه به روز، بعد به ماه. */
export function ageFa(age) {
  const days = age * 365;
  if (days < 1) return "کمتر از یک روز";
  if (days < 90) return `${Math.round(days)} روز`;
  return `${Math.round(age * 12)} ماه`;
}

// علائمِ خطرِ عفونتِ جدیِ باکتریایی در شیرخوارِ ۰ تا ۵۹ روزه — هفت نشانهٔ PSBIِ WHO («WHO recommendations for
// management of serious bacterial infections in infants aged 0–59 days»). عدد عمداً نیامده (دمای ۳۸ / ۳۵.۵،
// تنفسِ ۶۰): والد دماسنجِ دقیق یا شمارشِ تنفس ندارد، و آستانه‌ها مالِ پزشک‌اند. متن منتظرِ تأییدِ کاربر است (P57).
export const NEONATAL_DANGER_WARNING =
  "اگر نوزاد تب دارد یا بدنش سرد است، شیر نمی‌خورد یا بد شیر می‌خورد، تند نفس می‌کشد یا هنگامِ نفس قفسهٔ سینه‌اش به داخل کشیده می‌شود، تشنج می‌کند، یا بی‌حال است و فقط با تحریک حرکت می‌کند، منتظر نمانید و همان ساعت به اورژانس بروید.";

// P57 پرسش ۵ (بازبین، ۲۰۲۶-۰۹-۲۸): «این هفته» برای نوزاد ناامن است — هر یافتهٔ غیرطبیعی در دورهٔ نوزادی دست‌کم «همان روز».
// ⚠️ تصمیمِ کاربر ۲۰۲۶-۱۰-۰۱ (job 5fdd233a) این کف را عوض کرد: پیش‌تر کف = emergency بود، و نوزادی که تنها عددِ غیرطبیعی‌اش
//   MCH 38 بود بنرِ اورژانس و has_critical می‌گرفت. حالا کف = soon با دستورِ «همین امروز نزدِ پزشک» (نه «اورژانس»)؛ emergency فقط از
//   شدتِ خودِ عدد می‌آید (هایپرکالمی، قندِ < ۴۰، بیلی‌روبینِ ≥ ۱۵، نوتروفیلِ < ۵۰۰، …) و soon هرگز has_critical نمی‌سازد.
//   ⚠️ urgency=soon (برچسبِ «۲۴ تا ۴۸ ساعت») و جملهٔ «همین امروز» کنارِ هم‌اند؛ جمله چیزی است که بیمار می‌خواند (N20) و سخت‌گیرانه‌تر است.
export const NEONATAL_SAMEDAY_ACTION = "همین امروز این برگه را به پزشکِ نوزاد (متخصصِ کودکان) نشان دهید یا با او تماس بگیرید.";
const FLOORED = new Set(["routine", "this_week"]);
// تصمیمِ کاربر ۲۰۲۶-۰۹-۲۹: RDW (CV و SD) فقط شاخصِ کمکی‌اند؛ اگر تنها عددِ بی‌مالکِ برگه باشند، کفِ نوزادی
//   «۲۴ تا ۴۸ ساعت» نمی‌سازد (بدونِ این، نوزادِ ۱ روزه با RDW-SD 80 تنها ⇒ soon، N3). یافتهٔ بی‌مالک همان سطحِ خودش را می‌ماند.
export const NEONATAL_NO_FLOOR_KEYS = new Set(["RDW_SD", "RDW_CV"]);
/**
 * کفِ فوریتِ نوزادی — در runPatterns، پیش از انتخاب/سرکوبِ یافته‌ها. فقط یافته‌ای که دستور دارد (action ناتهی) و فنی نیست
 * (technical: ناهماهنگیِ شاخص‌ها خطای دستگاه است، نه یافتهٔ بالینی). کاوشِ درونیِ adapter (`_probe`) کف نمی‌گیرد، وگرنه
 * «فوریتِ نوتروفیلی برابرِ سقف» همیشه emergency می‌شد و blocks_others روشن.
 * دستور و فوریت با هم عوض می‌شوند؛ جملهٔ زمان‌دارِ قبلی نمی‌ماند تا «این هفته» کنارِ «امروز» نیاید (N20).
 */
export function applyNeonatalFloor(findings, engineOut) {
  if (engineOut?._probe || !isNeonate(engineOut?.age)) return;
  for (const f of findings) {
    if (!f.action || f.technical || f.no_neonatal_floor || !FLOORED.has(f.urgency)) continue;
    if (f.uncovered?.length && f.uncovered.every((k) => NEONATAL_NO_FLOOR_KEYS.has(k))) continue;
    // تورِ «هیچ قاعده‌ای نبود» (patterns.js) فیلدِ uncovered ندارد — همهٔ غیرطبیعی‌ها را از خودِ موتور می‌خوانیم.
    if (f.pattern === "unmatched_abnormal" && engineOut.abnormal?.length && engineOut.abnormal.every((a) => NEONATAL_NO_FLOOR_KEYS.has(a.test))) continue;
    f.urgency = "soon";
    f.neonatal_floor = true;
    f.action = NEONATAL_SAMEDAY_ACTION;
    if (!(f.warnings ?? []).includes(NEONATAL_DANGER_WARNING)) f.warnings = [...(f.warnings ?? []), NEONATAL_DANGER_WARNING];
  }
}

// ═══ لحنِ نوزاد (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۱) ═══
// خواننده والدِ نوزاد است و دربارهٔ «نوزاد» می‌خواند، نه «شما». قاعده‌ها برای بزرگسال نوشته شده‌اند («پتاسیم خون شما»،
// «در بزرگسالان…»، ایبوپروفن، ورزش) و بازنویسی‌شان یک‌به‌یک ممکن نیست؛ پس یک لایهٔ قطعی روی خروجیِ نوزاد:
//   ۱) بندهایی که فقط به بزرگسال می‌خورند حذف می‌شوند (به مرزِ «.» و «؛» بریده می‌شود، تا بندِ درستِ همان جمله بماند)؛
//   ۲) «شما» ⇒ «نوزاد»؛ «مراجعه کنید» ⇒ «نوزاد را … ببرید».
// ⚠️ متنِ تازهٔ بالینی نیست؛ فقط حذف و جایگزینیِ واژه. بازبین ببیند (P63).
const ADULT_ONLY = /(?<!از )بزرگسال|ورزش|الکل|سیگار|باردار|قاعدگی|ایبوپروفن|ناپروکسن|آسپرین|استامینوفن|مکمل گیاهی|رژیم|رانندگی|کورتون/;
const MED_WORDS = /ایبوپروفن|ناپروکسن|آسپرین|استامینوفن|مکمل گیاهی|مسکن|کورتون/;
export const NEONATAL_MED_WARNING = "بدونِ نظرِ پزشکِ نوزاد هیچ دارو یا مکملی به نوزاد ندهید.";
export function neonatalVoice(text) {
  if (typeof text !== "string" || !text) return text;
  // P183: «تپش قلب… یا بی‌حسی پیدا کردید» برای نوزاد قابلِ مشاهده نیست؛ نشانه‌های هشدارِ نوزاد به‌جایش (همان قاعدهٔ بیلی‌روبین).
  const parts = text.replace(/تپش قلب، ضعف شدید عضلانی یا بی‌حسی پیدا کردید/g, "نوزاد بی‌حال یا شل شد یا خوب شیر نخورد")
    // بی‌حالی و خوب شیر نخوردن نشانهٔ اورژانسِ نوزاد است؛ دستورِ «زودتر مراجعه کنید» همراهش عوض می‌شود (بازبینیِ بالینیِ P183).
    .replace(/تپش قلب، ضعف شدید یا بی‌حسی دارید، زودتر مراجعه کنید/g, "نوزاد بی‌حال یا شل است یا خوب شیر نمی‌خورد، همان لحظه به اورژانس بروید")
    .replace(/تپش قلب، ضعف شدید یا بی‌حسی دارید/g, "نوزاد بی‌حال یا شل است یا خوب شیر نمی‌خورد").split(/([.؛؟!\n])/);
  const kept = [];
  for (let i = 0; i < parts.length; i += 2) {
    const clause = parts[i], delim = parts[i + 1] ?? "";
    if (clause && ADULT_ONLY.test(clause)) continue;
    kept.push(thirdPerson(clause, "نوزاد") + delim);
  }
  let s = kept.join("").trim();
  if (!s) return "";
  s = s
    .replace(/بدون تجویز پزشک قرص آهن نخورید/g, "بدون تجویز پزشک به نوزاد مکمل یا قطرهٔ آهن ندهید")
    .replace(/(?:به )?(بخش اورژانس بیمارستان|پزشک یا اورژانس|پزشک|اورژانس|بیمارستان) مراجعه کنید/g, (m, w) => w === "پزشک یا اورژانس" || w === "پزشک" ? `نوزاد را نزدِ ${w} ببرید` : `نوزاد را به ${w} ببرید`)
    .replace(/(^|[\s(«])شما(?=[\s،.؛:)»]|$)/g, "$1نوزاد")
    .replace(/شماست/g, "نوزاد است");
  return s;
}
// لایهٔ ۴ (P79): شیرخوار/کودکِ کوچک (۲۸ روز تا زیرِ ۱۲ سال) — متنِ موتور «خون شما» می‌گفت ولی خلاصهٔ مدل «این کودک»؛
// خواننده والد است. فقط «شما» ⇒ «کودک»؛ نه حذفِ بند، نه بازنویسیِ دستور (متنِ بالینیِ تازه نیست). مرزِ ۱۲ سال انتخابِ واژه است، نه بالینی.
// عمداً ۱۲، نه ۱۶ (isPedAge): ۱۲ تا ۱۶ سال بازهٔ مرجعِ کودک می‌گیرد ولی خودش خواننده است ⇒ لحنِ «شما». تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳ (P103).
export const CHILD_VOICE_MAX_AGE = 12;
// P175: علت‌های مخصوصِ بزرگسال (بارداری، سیگار، الکل) از متنِ همین گروهِ سنی برداشته می‌شوند.
export const isYoungChild = (e) => e?.age != null && e.age < 12;
// بازبینیِ ۲۰۲۶-۱۰-۰۴: بندی که دربارهٔ بارداری/قاعدگی/الکل/سیگار/رانندگی است به کودکِ زیرِ ۱۲ سال نمی‌خورد؛ «شما»یش دست نمی‌خورد
//   (خطاب به والد می‌ماند) تا «اگر کودک باردار است» ساخته نشود. حذفِ بند نیست (تصمیمِ P79). و «کودکِ شما» ⇒ «کودک»، نه «کودکِ کودک».
const CHILD_KEEP_YOU = /باردار|قاعدگی|شیردهی|الکل|سیگار|رانندگی/;
// P172 (جایگزینِ بند ۵ِ LIS ۲۰۲۶-۱۰-۰۶): «دارید/کردید/داشتید» دربارهٔ خودِ کودک/نوزاد است ولی والد آن را دربارهٔ خودش می‌خوانَد
//   («اگر تب دارید» — تبِ خودش را می‌سنجد). پیش‌تر فقط شرطِ کوتاهِ بی‌ویرگول تبدیل می‌شد و ۱۴۷ متن دست‌نخورده می‌ماند.
//   ⇒ سوم‌شخص، با فاعل پس از «اگر/چون/تا وقتی». فقط فعلِ جدا («باردارید» و «برنمی‌دارید» نه).
//   بندی که واقعاً خطاب به والد است (نگه‌داشتنِ برگه، شک، آزمایشِ قبلی، ازدواج، شغل) دست نمی‌خورد.
//   پرسشِ مواجهه (تماسِ پرخطر، زخمِ تناسلی، تماس با دام) هم: در شیرخوار دربارهٔ مادر است و «نوزاد تماسِ پرخطر دارد» پرسشِ مادر را حذف می‌کرد.
const SECOND_VERB = /(^|[\s«])(ن?دارید|داشتید|کردید)(?=[\s،.؛:)»—]|$)/g;
const PARENT_ADDRESSED = /نگه دارید|شک دارید|قبلی دارید|ازدواج|بچه‌دار|مشاغل|تماسِ پرخطر|زخمِ تناسلی|تماس داشته‌اید/;
const THIRD = { دارید: "دارد", ندارید: "ندارد", داشتید: "داشت", کردید: "کرد" };
// فعل‌های هم‌فاعلِ همان بند (فهرستِ بسته، از متن‌های موجودِ موتور)
const COMPANIONS = [[/نمی‌توانید آب بنوشید/g, "نمی‌تواند آب بنوشد"], [/آبِ زیادی بنوشید/g, "آبِ زیادی بنوشد"], [/ هستید(?=[\s،.؛:)»—]|$)/g, " است"],
  [/مصرف می‌کنید/g, "مصرف می‌کند"], [/مصرف کرده‌اید/g, "مصرف کرده"], [/ناشتا نبوده‌اید/g, "ناشتا نبوده"],
  [/حالتان/g, "حالش"], [/ادرارتان/g, "ادرارش"], [/کرده بودید/g, "کرده بود"], [/باید بررسی شوید/g, "باید بررسی شود"]];
const CONJUNCTION = /(?:^|[\s(])(?:اگر|چون|تا وقتی) /g;
function thirdPerson(clause, subject) {
  const at = clause.search(SECOND_VERB);
  // «چیزی شیرین بخورید» خطاب به خودِ بیمار است: سوم‌شخص‌کردنِ شرط، خوردن را به والد می‌داد و «به او بدهید» دستورِ تازهٔ بالینی است
  //   (خطرِ خفگی در کودکِ گیج). آن بند دست‌نخورده می‌ماند تا بازبین متنش را تعیین کند.
  if (at < 0 || PARENT_ADDRESSED.test(clause) || /چیزی شیرین/.test(clause)) return clause;
  let s = clause.replace(SECOND_VERB, (m, pre, verb) => pre + THIRD[verb]);
  for (const [re, to] of COMPANIONS) s = s.replace(re, to);
  if (/کودک|فرزند|نوزاد/.test(s)) return s;
  // فاعل پس از نزدیک‌ترین حرفِ ربطِ *پیش از* همان فعل؛ «اگر تکرار شد یا علامت دارد» ⇒ پس از «یا/و»ی بعد از فعلِ دیگر.
  //   متنِ پیش از فعلِ اول دست‌نخورده است (هم‌فعل‌ها پس از آن می‌آیند)، پس جای `at` در s همان است.
  const link = [...clause.slice(0, at + 1).matchAll(CONJUNCTION)].pop();
  if (!link) return s;
  let pos = link.index + link[0].length;
  const other = clause.slice(pos, at).match(/(?:شد|شود|است) (?:یا|و) /);
  if (other) pos += other.index + other[0].length;
  return `${s.slice(0, pos)}${subject} ${s.slice(pos)}`;
}
export function childVoice(text) {
  if (typeof text !== "string" || !text) return text;
  const parts = text.split(/([.؛؟!\n])/);
  for (let i = 0; i < parts.length; i += 2) {
    if (!parts[i] || CHILD_KEEP_YOU.test(parts[i])) continue;
    // P146: «اگر ورزش سنگین کرده‌اید» در گزارشِ کودک خطاب به والد بود
    parts[i] = thirdPerson(parts[i].replace(/اگر ورزش سنگین کرده‌اید/g, "اگر فرزندتان ورزش یا فعالیتِ بدنیِ سنگین داشته،"), "کودک")
      .replace(/(کودک|فرزند)ِ?\s+شما(?=[\s،.؛:)»]|$)/g, "کودک")
      .replace(/بدون تجویز پزشک قرص آهن نخورید/g, "بدون تجویز پزشک به کودک قرص یا قطرهٔ آهن ندهید")
      .replace(/([^\s(«،.؛:]+)\s+شما(?=[\s،.؛:)»]|$)/g, "$1 فرزندتان")   // «پلاکت شما» ⇒ «پلاکت فرزندتان» (مخاطبْ والد است)
      .replace(/(^|[\s(«])شما(?=[\s،.؛:)»]|$)/g, "$1کودک")
      .replace(/شماست/g, "کودک است");
  }
  return parts.join("");
}
export function applyChildVoice(findings, engineOut) {
  const age = engineOut?.age;
  if (engineOut?._probe || age == null || isNeonate(age) || !(age < CHILD_VOICE_MAX_AGE)) return;
  for (const f of findings) {
    for (const k of ["headline", "must_say", "action", "brief"]) if (typeof f[k] === "string") f[k] = childVoice(f[k]);
    for (const k of ["warnings", "brief_warnings"]) if (Array.isArray(f[k])) f[k] = f[k].map(childVoice);
  }
}
export function applyNeonatalVoice(findings, engineOut) {
  if (engineOut?._probe || !isNeonate(engineOut?.age)) return;
  const arr = (a) => {
    let med = false;
    const out = (a ?? []).map((w) => { const v = neonatalVoice(w); if (!v && MED_WORDS.test(w)) med = true; return v; }).filter(Boolean);
    if (med && !out.includes(NEONATAL_MED_WARNING)) out.push(NEONATAL_MED_WARNING);
    return out;
  };
  for (const f of findings) {
    for (const k of ["headline", "must_say", "action", "brief"]) if (typeof f[k] === "string") f[k] = neonatalVoice(f[k]);
    for (const k of ["warnings", "brief_warnings"]) if (Array.isArray(f[k])) f[k] = arr(f[k]);
  }
}

/**
 * ردیفِ *بعدیِ* PED_REFS برای همان کلید، اگر هنوز داخلِ دورهٔ نوزادی است — تا متن بگوید بازه روزبه‌روز عوض می‌شود.
 * خروجی: { label: «۲ تا ۳ روزگی»، range: «3000–9000» } یا null.
 */
export function nextNeonatalBand(key, age) {
  const rows = PED_REFS[key];
  if (!rows || age == null) return null;
  const i = rows.findIndex((r) => age <= r.maxAge);
  if (i < 0 || i + 1 >= rows.length) return null;
  const from = Math.round(rows[i].maxAge * 365), to = Math.round(rows[i + 1].maxAge * 365);
  if (to > NEONATAL_PERIOD_DAYS) return null;
  if (!rows[i + 1].range) return null;
  const [lo, hi] = rows[i + 1].range;
  return { label: `${from} تا ${to} روزگی`, range: `${lo}–${hi}` };
}

const gradedOf = (e, k) => e.graded.find((g) => g.test === k);

/**
 * متنِ یافتهٔ neutrophil_count_missing. ورودی: e.ungraded.NEUT_ABS با reason = "diff_incomplete" (adapter.js).
 * WBC و بقیهٔ اجزا از `from` خوانده می‌شوند، نه با نام — تا در RULE_READS نیایند (M156).
 */
export function neutMissingText(e) {
  const u = e.ungraded.NEUT_ABS;
  const neo = isNeonate(e.age);
  const [wbcKey, ...otherKeys] = u.from;
  const wbc = gradedOf(e, wbcKey);
  const others = otherKeys.map((k) => gradedOf(e, k)).filter(Boolean);
  const intro = u.unreadable
    ? "شمارشِ نوتروفیل روی برگه چاپ شده ولی خوانا نبود، و بدونِ آن تصویرِ گلبول‌های سفید کامل نمی‌شود."
    : "شمارشِ نوتروفیل روی این برگه نیامده، و بدونِ آن تصویرِ گلبول‌های سفید کامل نمی‌شود.";
  const minus = others.map((g) => `${faName(g.test)} ${g.value}`).join(" و ");
  const arithmetic = wbc
    ? ` از روی عددهای خودِ برگه سقفش را می‌شود حساب کرد: ${faName(wbc.test)} ${wbc.value} هزار در میکرولیتر (یعنی ${Math.round(wbc.value * 1000)}) منهای ${minus}، یعنی نوتروفیل حداکثر ${u.ceiling} در میکرولیتر است.`
    : "";
  const ref = `بازهٔ مرجع${neo ? ` برای سنِ ${ageFa(e.age)}` : ""} (${u.range})`;
  const verdict = !u.range ? ""
    : u.below
      ? ` این سقف از حدِ پایینِ ${ref} کمتر است؛ پس نوتروفیل با هر مقدارِ ممکنی کمتر از این بازه است.`
      : ` این سقف از حدِ پایینِ ${ref} کمتر نیست، پس از روی برگه نمی‌شود گفت نوتروفیل کم است یا نه.`;
  return `${intro}${arithmetic}${verdict} عددِ واقعی را فقط شمارشِ افتراقی (دستگاهی یا با لامِ خون) نشان می‌دهد.`;
}

/**
 * متنِ neonatal_reference_context: چرا بعضی شاخص‌های گلبول قرمز در این سن سنجیده نشدند (D4–D6، D8).
 * MCV/MCHC اینجا خوانده می‌شوند، نه در قاعده (M156).
 */
export function neonatalContextText(e) {
  const noRange = Object.entries(e.ungraded)
    .filter(([, u]) => u.reason === "neonatal_no_range")
    .map(([k, u]) => `${faName(k)} ${u.value}`);
  const mch = Object.entries(e.ungraded).find(([, u]) => u.reason === "neonatal_derived");
  const mcv = gradedOf(e, "MCV");
  const who = isNeonate(e.age) ? "نوزاد" : "شیرخوار";
  const parts = [
    `سنِ ثبت‌شده ${ageFa(e.age)} است، پس شمارشِ خون با بازه‌های مرجعِ ویژهٔ این سن سنجیده شد، نه با بازه‌های بزرگسال.`,
    `گلبول‌های قرمزِ ${who} در ماه‌های اولِ عمر به‌طورِ طبیعی درشت‌ترند` +
      (mcv && !mcv.abnormal ? ` (MCV شما ${mcv.value} است و در بازهٔ این سن، ${mcv.range}، قرار دارد).` : "."),
  ];
  if (noRange.length) {
    parts.push(`برای ${noRange.join("، ")} در این سن بازهٔ مرجعِ منتشرشده‌ای در موتور نیست و بازهٔ بزرگسال برای این سن درست نیست؛ ` +
      "پس این‌ها عمداً سنجیده نشدند و «بالا» یا «پایین» خوانده نمی‌شوند.");
  }
  if (mch) {
    const mchc = gradedOf(e, "MCHC");
    parts.push(`MCH (${mch[1].value}) عددی مستقل نیست: از MCV و MCHC${mchc ? ` (${mchc.value})` : ""} به دست می‌آید و هر دوِ آن‌ها در بازهٔ این سن‌اند؛ ` +
      "پس MCH جداگانه «غیرطبیعی» شمرده نشد.");
  }
  return parts.join(" ");
}

/**
 * P57 پرسش ۶: شاخص‌های پلاکتی (PDW، پلاکت‌کریت، P-LCR) به دستگاه وابسته‌اند و بازهٔ استانداردِ بین‌المللی ندارند. هرگز
 * به‌تنهایی هشدار یا فوریت نمی‌سازند؛ فقط وقتی پلاکت یا MPV غیرطبیعی است، به‌عنوانِ شاهدِ کمکی با بازهٔ معمولِ پاسخِ
 * بازبین نقل می‌شوند — بی‌حکمِ «بالا/پایین». PDW دو فرمول دارد (fL یا ٪)؛ بی‌واحد، بازه‌ای نقل نمی‌شود.
 */
export const plateletAbnormal = (e) =>
  e.graded.some((g) => (g.test === "PLT" || g.test === "MPV") && g.abnormal);
export function plateletIndicesText(e) {
  const typical = (k, u) => {
    if (k === "PLT_CRIT") return "0.15–0.40٪";
    if (k === "P_LCR") return "15–35٪";
    if (/fl/i.test(String(u ?? ""))) return "9–17 fL";
    if (/%/.test(String(u ?? ""))) return "35–55٪";
    return null;
  };
  const items = Object.entries(e.ungraded)
    .filter(([, u]) => u.reason === "platelet_index")
    .map(([k, u]) => {
      // P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): «PDW 16.2 (بازهٔ معمول ۳۵–۵۵٪)» کنارِ بازهٔ چاپ‌شدهٔ ۹–۲۰ِ همان برگه. PDW دو فرمول و چند
      //   دستگاه دارد؛ بازهٔ خودِ آزمایشگاه همان دستگاه است، پس اول آن، و فقط بی‌بازهٔ چاپی «بازهٔ معمول».
      const printed = u.printed_range ?? e.printedRanges?.[k];
      if (printed) return `${faName(k)} ${u.value} (بازهٔ چاپ‌شدهٔ آزمایشگاه ${printed})`;
      const t = typical(k, u.unit);
      return `${faName(k)} ${u.value}${t ? ` (بازهٔ معمول ${t})` : ""}`;
    });
  return `شاخص‌های پلاکتیِ این برگه: ${items.join("، ")}. ` +
    "این شاخص‌ها به دستگاهِ آزمایشگاه وابسته‌اند و بازهٔ استانداردِ بین‌المللی ندارند؛ فقط به‌عنوانِ شاهدِ کمکی کنارِ شمارشِ پلاکت و MPV آمده‌اند و به‌تنهایی تفسیر نمی‌شوند.";
}

/** P57 پرسش ۳: متنِ rbc_indices_inconsistent. MCV/MCHC اینجا خوانده می‌شوند، نه در قاعده (M156). */
export function indicesInconsistentText(e) {
  const u = e.ungraded.MCH;
  const mcv = gradedOf(e, "MCV"), mchc = gradedOf(e, "MCHC");
  return `MCH شما ${u.value} گزارش شده، ولی از روی MCV (${mcv?.value ?? u.mcv}) و MCHC (${mchc?.value ?? u.mchc}) همین برگه باید حدودِ ${u.calc} باشد ` +
    "(MCH = MCV × MCHC ÷ ۱۰۰). اختلافِ بیش از ۱۰٪ معمولاً از خطای ثبت یا دستگاه است؛ پس از MCH نتیجه‌ای گرفته نمی‌شود و تفسیرِ گلبول‌های قرمز بر پایهٔ MCV و هموگلوبین است.";
}

/** نسخهٔ نوزادیِ low_rbc_hct_without_anemia — جملهٔ «گلبولِ درشت». MCV اینجا خوانده می‌شود، نه در قاعده (M156). */
export function neonatalLowRbcClause(e) {
  const mcv = gradedOf(e, "MCV");
  const big = mcv && !(mcv.abnormal && mcv.dir === "low");
  return (big
    ? `گلبول‌های قرمزِ نوزاد درشت‌ترند (MCV ${mcv.value})، پس همان مقدار هموگلوبین در تعدادِ کمتری گلبول جا می‌گیرد. `
    : "") +
    "معنای این ترکیب را پزشکِ نوزاد کنارِ معاینه و تکرارِ CBC تعیین می‌کند.";
}

/**
 * بنرِ بالای صفحه برای کودکِ زیر ۱۲ سال با نتیجهٔ بحرانی. متنِ پیش‌فرضِ فرانت («حالتان خوب است…») خطاب به خودِ بیمار است؛
 * خواننده والد است (گزارشِ کاربر ۲۰۲۶-۱۰-۱۳). فقط لحن؛ فوریت و has_critical دست‌نخورده.
 */
export function childBanner(engineOut, patternOut) {
  const age = engineOut?.age;
  if (engineOut?._probe || age == null || !(age < CHILD_VOICE_MAX_AGE) || !patternOut?.has_critical) return null;
  return {
    tone: "emergency",   // فرانت: قرمزِ پُر، نه کهربایی (گزارشِ کاربر ۲۰۲۶-۱۰-۱۳)
    title: "این نتیجه باید همین امروز دیده شود",
    body: "منتظر صبح نمانید — طبق دستورِ همین گزارش، فرزندتان را همین حالا به نزدیک‌ترین اورژانس ببرید یا با ۱۱۵ تماس بگیرید و همین برگه را همراه ببرید. حتی اگر حالِ او خوب به نظر می‌رسد، این نتیجه را به فردا موکول نکنید.",
  };
}
