// عددِ «روی برگه» در برابر عددِ سنجیده‌شده (N5) و دو بلوکِ پایانیِ تفسیر که موتور خودش می‌سازد، نه مدل:
//   ۱) «موارد دیگر» = یافته‌های تکمیلی (زیرِ blocker)، ۲) «مواردِ در محدودهٔ طبیعی».
// فقط به names.js و faText.js وابسته است تا هم patterns.js هم prompt.js هم expert.js بدونِ دور وارد کنند.
import { faName } from "./names.js";
import { joinFaNumber } from "./faText.js";
import { isNeonate } from "./refs.js";
import { printedRangeLabel, printedRangeAgrees, pctStates, qualNegative, CRP_RE, qualVerdict } from "./patterns_utils.js";

/**
 * عددِ روی برگه و دلیلِ تفاوتش با عددِ سنجیده‌شده. فقط وقتی پر می‌شود که موتور عددِ برگه را *واقعاً* نگه داشته و
 * دلیلِ تفاوت معلوم است؛ وگرنه null. واحدِ چاپ‌نشده هرگز «روی برگه» نوشته نمی‌شود: basis ≠ printed ⇒ unit = null.
 */
export function printedOf(key, g, engineOut) {
  const ix = engineOut.indices ?? {};
  const albumin = key === "CA" && ix.ca_correction_applied;
  const glucose = key === "NA" && ix.na_correction_applied;
  const conv = (engineOut.unitConversions ?? []).find((c) => c.test === key);
  if (conv) {
    const printedUnit = conv.basis == null || conv.basis === "printed";
    return {
      printed: { value: conv.raw, unit: printedUnit ? conv.from ?? null : null },
      ...(printedUnit ? {} : { unit_assumed: conv.from ?? null }),
      derived_from: albumin ? "unit_conversion_and_albumin_correction" : glucose ? "unit_conversion_and_glucose_correction" : "unit_conversion",
    };
  }
  if (albumin) return { printed: { value: ix.ca_measured, unit: null }, derived_from: "albumin_correction" };
  if (glucose) return { printed: { value: ix.na_measured, unit: null }, derived_from: "glucose_correction" };
  const pct = engineOut.derivedAbs?.[key];
  if (pct != null) return { printed: { value: pct, unit: "%" }, derived_from: "percent_of_wbc" };
  return { printed: null, derived_from: null };
}

/** «ائوزینوفیل ٪2 (شمارش مطلق 36؛ طبیعی 100–1000)» — عددِ چاپ‌شده اول، عددِ سنجیده‌شده با برچسب (N5). */
export function rowQuoteFa(engineOut, a) {
  const name = faName(a.test);
  const p = printedOf(a.test, a, engineOut);
  const pv = p.printed?.value;
  const showPrinted = pv != null && String(pv) !== String(a.value);
  // نشانگرِ جهت سرِ نام/عدد (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): نام‌هایی که با لاتین/رقم تمام
  //   می‌شوند (ویتامین B12، HDL) بی‌آن، عدد سمتِ راستِ نام می‌افتاد. جزئیات: faText.js.
  // P183-R: بازهٔ برگه همان‌طور که applyPrintedRange در متنِ کارت‌ها می‌نشاند (بی‌کربنات 9 «22–29» در یک کارت و «22–26» در دیگری).
  if (!showPrinted) return joinFaNumber(name, `${a.value}${a.range ? ` (طبیعی ${printedRangeLabel(a, engineOut)})` : ""}`);
  const printed = p.printed.unit === "%" ? `٪${pv}` : `${pv}${p.printed.unit ? ` ${p.printed.unit}` : ""}`;
  const measured = p.derived_from === "percent_of_wbc" ? "شمارش مطلق" : "مقدار سنجیده‌شده";
  return joinFaNumber(name, `${printed} (${measured} ${a.value}${a.range ? `؛ طبیعی ${a.range}` : ""})`);
}

const NEONATE_YEARS = 28 / 365.25;
const CHILD_YEARS = 12;

/** وقتی جمله درصدِ چاپ‌شده را از پیش گفته: فقط شمارشِ مطلق («لنفوسیت: شمارشِ مطلق 787؛ طبیعی 1500–9500»)، نه تکرارِ درصد. */
export function absOnlyQuoteFa(engineOut, a) {
  const p = printedOf(a.test, a, engineOut);
  if (p.derived_from !== "percent_of_wbc") return null;
  return `شمارشِ مطلقِ ${faName(a.test)} ${a.value}${a.range ? ` (طبیعی ${a.range})` : ""}`;
}

/** بلوکِ «موارد دیگر»: یافته‌های تکمیلی به‌صورتِ یک پاراگرافِ جدا، بی‌برچسبِ شماره‌دار و بی‌ادعای فوریت. */
export function supplementaryParagraph(patterns) {
  const items = (patterns?.findings ?? [])
    .filter((f) => f.supplementary && f.must_say)
    .map((f) => String(f.must_say).trim())
    .map((s) => (/[.؟!]$/.test(s) ? s : `${s}.`));
  if (!items.length) return "";
  // بازبینیِ ۲۰ تفسیر: برگهٔ routine (۱۳ از ۱۳ طبیعی) «جدا از دستور اورژانسیِ بالا» می‌گرفت بی‌آنکه اورژانسی در کار باشد.
  const urgent = ["emergency", "soon"].includes(patterns?.overall_urgency);
  return `موارد دیگرِ این برگه${urgent ? " (جدا از دستور اورژانسیِ بالا)" : ""}: ${items.join(" ")}`;
}

/**
 * P110: بلوکِ «موارد دیگر، بی‌اقدام» — یافته‌هایی که قاعده‌شان خودش گفته اقدامی ندارند (info ⇒ minor در runPatterns)، هر کدام یک خط با عددِ
 * خودش. مدل این‌ها را نمی‌بیند؛ پس نه حذف می‌شوند نه بازنویسی (N7/N18).
 * ⚠️ متنِ خودِ یافته‌ها اینجا بازچینی نمی‌شود؛ فقط جداکنندهٔ «؛» افزوده می‌شود. چیدمانِ نام/عددِ داخلِ
 *    هر یافته مالِ جای تولیدش است (faText.joinFaNumber) — وگرنه با یک replaceِ کور، RLMهای داخلِ
 *    متنِ یافته‌ها دوباره‌شمرده می‌شدند.
 */
export function minorParagraph(patterns) {
  const items = (patterns?.findings ?? [])
    // P110-ج: table_only = عددش در جدولِ «همهٔ آزمایش‌ها» می‌آید و خطِ جدا نمی‌خواهد (آلبومینِ کمتر از ۱۰٪ بالای حد، شاخصِ آتروژنیک).
    .filter((f) => f.minor && f.must_say && !f.table_only)
    .map((f) => String(f.must_say).trim().replace(/[.؛]+$/, ""));
  if (!items.length) return "";
  return `موارد دیگرِ این برگه که اقدامِ جداگانه‌ای لازم ندارند: ${items.join("؛ ")}.`;
}

/**
 * پاراگرافِ مواردِ در محدوده. فقط ردیف‌های graded و غیرغیرطبیعی (N4: ungraded و unit_unknown هرگز «طبیعی» نمی‌شوند)،
 * با عددِ چاپ‌شدهٔ برگه (N5) و نامِ فارسی (N8: کلیدی که نامِ فارسی ندارد نمی‌آید).
 */
export function normalRangeParagraph(engineOut, { max = Infinity, exclude = [], said = "" } = {}) {
  const seen = new Set();
  const items = [], corrected = [], shifted = [];
  for (const g of engineOut?.graded ?? []) {
    // P203 & P246: انسولین با HOMA-IR بالا و مقادیر دوبازه‌ای (`printedNormal` یا اختلاف بین بازهٔ آزمایشگاه و آزمایار اپ) در فهرست «طبیعی‌اند» نمی‌آیند تا با متن تفسیر و توضیح اختلاف بازه تناقض نسازند.
    const rc = engineOut.referenceContext?.[g.test];
    if (g.abnormal || g.printedNormal || (rc && (rc.labState !== "within" || rc.engineState !== "within")) || exclude.includes(g.test) || (g.test === "INSULIN" && engineOut.homaIr)) continue;
    const name = faName(g.test);
    // کلیدِ خامِ زیرخط‌دار (NEUT_PCT) نام نیست (N8)؛ اختصارِ چاپ‌شدهٔ برگه (MCH، MCHC، HDL) نامِ درست است.
    if (!name || (name === g.test && /_/.test(g.test)) || seen.has(name)) continue;
    const p = printedOf(g.test, g, engineOut);
    const pv = p.printed ? p.printed.value : g.value;
    if (pv == null || pv === "") continue;
    const shift = pctMismatch(engineOut, g);
    if (shift) {
      seen.add(name);
      // یافته‌ای که همین درصد را گفته (absQuoteFa) تکرار نمی‌شود.
      if (!["شما", "فرزندتان", "نوزاد"].some((who) => said.includes(`${name} ${who} ٪${shift.pct}`))) shifted.push(shiftedSentence(engineOut, g, name, shift));
      continue;
    }
    // P183 (N6): تیترِ منفی (2ME «Negative») در موتور ۰ است؛ «۰» برای بیمار عدد نیست.
    const base = ["WRIGHT", "ME2", "COOMBS_WRIGHT"].includes(g.test) && Number(pv) === 0 ? "منفی"
      : p.printed?.unit === "%" ? `٪${pv}` : p.printed?.unit ? `${pv} ${p.printed.unit}` : `${pv}`;
    // P183 (N5): سدیمِ ۱۲۸ کنارِ قندِ ۴۶۸ فقط پس از اصلاح با قند طبیعی است؛ «سدیم 128 طبیعی» بی‌این توضیح غلط خوانده می‌شود.
    //   بازبینیِ بالینی: عددِ چاپ‌شدهٔ زیرِ بازه در فهرستِ «طبیعی‌اند» نمی‌آید؛ جملهٔ جدا می‌گوید پایین است و عددِ اصلاح‌شده محاسبه است.
    const corr = String(pv) !== String(g.value) && (/glucose_correction/.test(p.derived_from ?? "") ? "glu" : /albumin_correction/.test(p.derived_from ?? "") ? "alb" : null);
    const lo = parseFloat(String(g.range ?? "").split(/[–-]/)[0]);
    if (corr && Number(pv) < lo) {
      seen.add(name);
      corrected.push(corr === "glu"
        ? `${joinFaNumber(`${name}ِ چاپ‌شده`, String(pv))} پایین است؛ بیشترِ این افت از قندِ بالای همین برگه است و سدیمِ اصلاح‌شده برای قند (محاسبه، نه عددِ برگه) حدودِ ${g.value} است.`
        : `${joinFaNumber(`${name}ِ چاپ‌شده`, String(pv))} پایین است، ولی آلبومینِ همین برگه هم پایین است؛ کلسیمِ اصلاح‌شده برای آلبومین (محاسبه، نه عددِ برگه) حدودِ ${g.value} است.`);
      continue;
    }
    // P223 (مورد ۹، S03/S04): برگه بازهٔ زنِ غیرباردار را چاپ می‌کند و هموگلوبینِ بارداری را «L» می‌زند؛ «طبیعی» بی‌توضیح کنارِ آن تناقض است.
    const prLo = parseFloat(String(engineOut.printedRanges?.HGB ?? "").split(/[–-]/)[0]);
    if (g.test === "HGB" && engineOut.pregnant === true && Number(pv) < prLo) {
      seen.add(name);
      corrected.push(`${joinFaNumber(name, String(pv))} زیرِ بازهٔ چاپ‌شدهٔ برگه (${engineOut.printedRanges.HGB}) است، ولی آن بازه برای زنِ غیرباردار است؛ در بارداری حدِ کم‌خونی پایین‌تر است و این عدد با بازهٔ بارداری (${g.range}) طبیعی است.`);
      continue;
    }
    const shown = corr === "glu" ? `${base} (عددِ اصلاح‌شده برای قندِ خون: ${g.value})`
      : corr === "alb" ? `${base} (عددِ اصلاح‌شده برای آلبومین: ${g.value})` : base;
    seen.add(name);
    // 🔴 نام/عدد با نشانگرِ جهت به هم می‌چسبند (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): «ویتامین B12 251»
    //    بدونِ RLM روی صفحه «ویتامین 251 B12» دیده می‌شد — عدد سمتِ راستِ نامِ لاتین.
    //    جزئیات و اندازه‌گیریِ مرورگر: rules/faText.js.
    items.push(joinFaNumber(name, shown));
  }
  // P198: CRPِ کیفیِ منفی (S10) هیچ مالکی نداشت و از همه‌جا حذف می‌شد؛ مثبتش crp_elevated را دارد.
  if (qualNegative(engineOut, CRP_RE) && !seen.has("CRP")) items.push("CRP منفی");
  const urine = urineNegativeFa(engineOut);
  if (!items.length && !urine && !corrected.length && !shifted.length) return "";
  const age = engineOut?.age;
  const who = age == null ? "" : age < NEONATE_YEARS ? "برای سنِ نوزاد " : age < CHILD_YEARS ? "برای سنِ کودک " : "";
  const head = items.slice(0, max);
  const rest = items.length - head.length;
  const main = items.length ? `مواردی که ${who}در محدودهٔ طبیعی‌اند: ${head.join("، ")}${rest > 0 ? ` و ${rest} مورد دیگر` : ""}.` : "";
  return [main, ...shifted, ...corrected, urine].filter(Boolean).join(" ");
}

// ردیف‌های کیفیِ نوارِ ادرار (adapter ⇒ qual «Urine X» یا کلیدِ اختصاصیِ ادرار). فقط ردیفِ *منفیِ صریح* و نامِ شناخته‌شده می‌آید (N4/N8): ردیفِ مثبت/نامعلوم هرگز «طبیعی» نمی‌شود.
const URINE_NEG_FA = {
  protein: "پروتئین",
  glucose: "گلوکز",
  blood: "خون",
  bilirubin: "بیلی‌روبین",
  ketone: "کتون",
  nitrite: "نیتریت",
  urobilinogen: "اوروبیلینوژن",
  "leukocyte esterase": "لکوسیت استراز",
};
const URINE_ONLY_BARE_NEG = new Set(["nitrite", "urobilinogen", "leukocyte esterase"]);
const URINE_NEG_VALUE = /^(neg(ative)?|-ve|nil|none|absent|not\s*(seen|detected|found)|undetected|non[\s-]*reactive|normal|منفی|ندارد|(?:دیده|مشاهده)\s*نشد|طبیعی|-)\.?$/i;
function urineNegativeFa(engineOut) {
  const out = [];
  const seen = new Set();
  for (const [name, value] of Object.entries(engineOut?.qual ?? {})) {
    const clean = String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
    const m = /^urine\s+(.+)$/.exec(clean);
    const key = m ? m[1] : (URINE_ONLY_BARE_NEG.has(clean) ? clean : null);
    const fa = key && URINE_NEG_FA[key];
    if (fa && !seen.has(fa) && URINE_NEG_VALUE.test(String(value ?? "").trim())) {
      seen.add(fa);
      out.push(fa);
    }
  }
  return out.length ? `در آزمایش ادرار، این موارد منفی بودند: ${out.join("، ")}.` : "";
}

// P183/P185: عددی که یک یافته خارج از مرزِ خودش خوانده و نقل کرده (قندِ بارداری، بی‌کربناتِ نوزادِ زیرِ ۱۵) هیچ‌جا «طبیعی» نامیده
//   نمی‌شود — نه در پاراگرافِ پایانی، نه در جدولِ نتایج، نه در نمای تخصصی. یک خواننده برای هر سه.
//   ⚠️ باز (P185-R): یافتهٔ پنهان‌شده زیرِ یک اورژانس not_normalش را هم می‌برد و عدد دوباره «طبیعی» می‌شود.
export const notNormalKeys = (patterns) => (patterns?.findings ?? []).flatMap((f) => f.not_normal ?? []);
export const NOT_NORMAL_FA = "طبیعی حساب نشد؛ توضیح در متن";

// ═══ P187: درصدِ افتراقی و بازهٔ جدول ═══
const STATE_FA = { low: "پایین", high: "بالا", normal: "طبیعی" };
const pctMismatch = (e, g) => { const s = pctStates(e, g.test, g); return s?.printedState && s.printedState !== s.engineState ? s : null; };
export const pctMismatchFa = (e, g) => { const s = pctMismatch(e, g); return s ? `درصد ${STATE_FA[s.printedState]}، شمارشِ واقعی ${STATE_FA[s.engineState]}` : null; };
// جملهٔ ردیفی که موتور طبیعی می‌داند و برگه درصدش را بالا/پایین چاپ کرده (S05: لنفوسیت ٪۵۸ در «طبیعی‌اند»).
function shiftedSentence(e, g, name, s) {
  const neutLow = (e.graded ?? []).some((x) => x.test === "NEUT_ABS" && x.abnormal && x.dir === "low");
  return `${name} ٪${s.pct} است و روی برگه ${STATE_FA[s.printedState]} حساب شده${s.bounds ? ` (بازهٔ برگه ${s.bounds})` : ""}، ولی شمارشِ واقعیِ آن طبیعی است.` +
    (g.test === "LYMPH_ABS" && s.printedState === "high" && neutLow ? " درصدش بالا دیده می‌شود چون سهمِ نوتروفیل کم شده است." : "");
}
// بازهٔ ردیفِ جدول: همان انتخابِ متن. بارداری (بازهٔ برگه غیربارداری است)، «نزدیکِ مرز» (برچسبش با بازهٔ موتور است) و عددِ تصحیح‌شده بیرون‌اند.
export function tableRangeOverride(e, g) {
  // P233: ردیفی که با بازهٔ چاپ‌شدهٔ برگه طبیعی شده (P116) باید در جدول همان بازهٔ برگه را نشان دهد؛
  //   وگرنه عددِ زیر/بالای بازهٔ موتور کنارِ برچسبِ «در محدودهٔ چاپ‌شدهٔ برگه» تناقض می‌سازد (مثلاً MCV 76.3 کنار 77–95).
  if (g.printedNormal && g.printedRange) {
    return { range: e.printedRanges?.[g.test] ?? g.printedRange, refSource: "بازهٔ چاپ‌شدهٔ همین برگه" };
  }
  if (e.pregnant || g.nearLimit || !printedRangeAgrees(g, e) || /correction/.test(printedOf(g.test, g, e).derived_from ?? "")) return null;
  return { range: e.printedRanges[g.test], refSource: "بازهٔ چاپ‌شدهٔ همین برگه" };
}

/** دو بلوکِ پایانی با \n\n؛ رشتهٔ خالی اگر چیزی نبود. */
export function engineClosingBlocks(engineOut, patterns) {
  return [supplementaryParagraph(patterns), minorParagraph(patterns), normalRangeParagraph(engineOut, { exclude: notNormalKeys(patterns), said: (patterns?.findings ?? []).map((f) => f.must_say ?? "").join(" ") })].filter(Boolean).join("\n\n");
}

// P198-۴: CRPِ کیفی («Negative»/«Positive») در جدولِ نتایج و نمای تخصصی ردیف نداشت؛ فقط متن آن را می‌گفت.
//   یک خواننده برای هر دو نما. CRPِ عددی (graded CRP_Q) ردیفِ خودش را دارد ⇒ null. «+/-» و نامعلوم ⇒ null (N4: بی‌حکم ادعا نمی‌شود).
export function crpQualRow(e) {
  if ((e?.graded ?? []).some((g) => g.test === "CRP_Q")) return null;
  const norm = (k) => String(k).toLowerCase().replace(/[\s.\-_()/%#:]/g, "");
  const hit = Object.entries(e?.qual ?? {}).find(([k]) => CRP_RE.test(norm(k)));
  if (!hit) return null;
  const st = qualVerdict(hit[1]).state;
  if (st !== "neg" && st !== "pos") return null;
  return { key: "CRP_Q", raw: String(hit[1]), positive: st === "pos", fa: st === "pos" ? "مثبت" : "منفی" };
}

// P198-۱ (فقط نمایش): قندِ تصادفی/دوساعتهٔ نوزاد بازهٔ نوزادی در موتور ندارد و با ۷۰–۱۴۰ِ بزرگسال نشان داده می‌شد («36 در 70–140»).
//   حکم و یافته‌ها دست نمی‌خورند (بازهٔ نوزادیِ RCPCH قندِ ۵۰ و ۶۵ را «طبیعی» می‌کرد — پرسشِ بازبین در P198)؛ فقط عددِ بزرگسال
//   جلوی چشمِ والد نمی‌آید. GLU_F بازهٔ نوزادیِ خودش را دارد و بیرون است.
export const NEONATAL_GLUCOSE_RANGE_FA = "در نوزاد به ساعتِ تولد بستگی دارد";
export function neonatalGlucoseRange(e, g) {
  return isNeonate(e?.age) && (g?.test === "GLU_RANDOM" || g?.test === "GLU_2H") ? { range: NEONATAL_GLUCOSE_RANGE_FA, refSource: null } : null;
}
