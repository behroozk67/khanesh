// ============================================================
// صفحهٔ نتیجه — بازنویسی‌شده حولِ حکمِ موتور، نه فقط نثرِ مدل.
//
// ترتیبِ نمایش (تصمیمِ کاربر؛ انتقالِ هشدارهای صفحه/OCR به پایانِ صفحه):
//   ۱. بنرِ فوریت (قرمز) — فقط وقتی فوریت هست؛ بنرِ سبزِ «همه‌چیز خوب است» هرگز.
//      بعدش «تفسیر بر پایهٔ …» و سوییچِ نما.
//   ۲. خلاصه  ۳. تفسیر  ۴. توصیه‌ها
//   ۵. داشبورد (ResultDashboard.jsx) — جایگاهِ اعداد، امتیازِ برگه، دستگاه‌ها.
//   ۶. اعدادی که از برگه خواندیم (+ تبدیلِ واحدها).
//   ۷. مقادیرِ محاسبه‌شده (N5: همیشه با تصریحِ اینکه روی برگه نیستند)، منابع، هشدارهای صفحه/OCR (مواردِ ناقص یا تفسیرنشده)، «این تفسیر چطور ساخته شد؟»، سلبِ مسئولیت.
// «همهٔ آزمایش‌ها» حذف شد؛ یادداشتِ N5 («روی برگهٔ شما: X») برای کلسیم/سدیمِ تصحیح‌شده به داشبورد رفت.
// ============================================================

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import Num from "./Num.jsx";
import ResultDashboard from "./ResultDashboard.jsx";
import ResultReport from "./ResultReport.jsx";
import PhenoAgeCard from "./PhenoAgeCard.jsx";
import ExpertView from "./ExpertView.jsx";
import DeltaStrip from "./DeltaStrip.jsx";
import Segmented from "./Segmented.jsx";
import ExtractedTests from "./ExtractedTests.jsx";
import { toFaDigits } from "./digits.js";
import { buildVerdictContext } from "./resultStates.js";
import { DISCLAIMER_FA, EMERGENCY_BANNER } from "./resultModel.js";
import { CATEGORY_ORDER, categoryOf } from "./testCategories.js";
import { useActivePlan, PLAN_IDS } from "./userPlan.js";
import { LockedFeature, UpgradeModal } from "./PlanGate.jsx";

/* ---------- بلوکِ حالت سوم ---------- */

function UnmatchedNote({ rows }) {
  if (!rows.length) return null;
  return (
    <section className="card prose-block unmatched-box">
      <h2 className="block-title">خارج از محدوده — تفسیرش با پزشک است</h2>
      <p className="text">
        {rows.length === 1 ? "این مقدار" : "این مقادیر"} خارج از محدودهٔ مرجع است، ولی ما الگوی
        مشخصی برایش نداریم که بتوانیم با اطمینان توضیحش دهیم. یعنی نمی‌شود بدون معاینه و سابقهٔ
        شما درباره‌اش نتیجه گرفت — نه اینکه حتماً مشکلی هست.
      </p>
      <p className="text">
        محدودهٔ مرجع طوری تعریف می‌شود که ۹۵ درصد افراد سالم داخل آن بیفتند؛ یعنی حدود ۵ نفر از
        هر ۱۰۰ فرد کاملاً سالم هم بیرون از آن قرار می‌گیرند.
      </p>
      <ul className="bullet-list">
        {rows.map((t) => (
          <li key={t.key}>
            {t.name}: <Num>{t.value}</Num>{" "}
            {t.range && <span className="row-range">(محدودهٔ مرجع: <Num>{t.range}</Num>)</span>}
          </li>
        ))}
      </ul>
      <p className="text">
        این {rows.length === 1 ? "عدد" : "عددها"} را با پزشک مطرح کنید و همین برگه را همراه ببرید.
      </p>
    </section>
  );
}

/* ---------- مقادیر محاسبه‌شده ---------- */

const INDEX_LABELS = {
  ca_corrected: "کلسیم تصحیح‌شده",
  na_corrected: "سدیم تصحیح‌شده",
  anion_gap: "شکاف آنیونی",
  anion_gap_corr: "شکاف آنیونی تصحیح‌شده",
  non_hdl: "کلسترول non-HDL",
  bun_cr: "نسبت اوره به کراتینین",
  mentzer: "شاخص منتزر",
  nlr: "نسبت نوتروفیل به لنفوسیت",
  r_ratio: "نسبت R (الگوی کبدی)",
  fib4: "FIB-4 (برآوردِ فیبروزِ کبد)",
  aip: "شاخصِ آتروژنیکِ پلاسما (AIP)",
};

// P110-ج: جملهٔ اطلاعاتیِ زیرِ دو شاخص — مرزها از سرور نیست، عیناً همان که در expert.js و MEDICAL_RULES.md (P110-ج) آمده.
//   هیچ‌کدام پیگیری یا فوریت نمی‌سازند.
function indexNote(k, indices) {
  const v = indices[k];
  if (k === "fib4") {
    const base = v < 1.3 ? "زیرِ ۱٫۳ است: احتمالِ فیبروزِ پیشرفتهٔ کبد پایین است." : "از ۱٫۳ کمتر نیست؛ تفسیرش با پزشک است.";
    return base + (indices.fib4_low_accuracy ? " در سنِ ۳۵ سال و کمتر دقتِ این شاخص پایین است." : "") + " فقط اطلاعاتی است.";
  }
  if (k === "aip") {
    const band = v < 0.11 ? "کم" : v <= 0.21 ? "متوسط" : "بیشتر";
    return `در تقسیم‌بندیِ جهت‌دهندهٔ Dobiášová گروهِ «${band}» است (زیرِ ۰٫۱۱ کم، ۰٫۱۱ تا ۰٫۲۱ متوسط، بالای ۰٫۲۱ بیشتر)؛ خبرش همان تری‌گلیسرید و HDL است و پیگیریِ جدا ندارد.`;
  }
  return null;
}

// جفتِ «اندازه‌گیری‌شده ← محاسبه‌شده»: عددِ تصحیح‌شده هرگز بدونِ عددِ
// روی برگه نمایش داده نمی‌شود (N5).
const MEASURED_OF = { ca_corrected: "ca_measured", na_corrected: "na_measured" };
// ۲۰۲۶-۱۰-۱۶: «روی برگهٔ شما: 9.9» نامِ آزمایش را نداشت و در چیدمانِ راست‌به‌چپ زیرِ eGFR دیده می‌شد — عددِ کلسیم کنارِ eGFR (N5).
const MEASURED_NAME = { ca_corrected: "کلسیم", na_corrected: "سدیم" };

function DerivedValues({ indices }) {
  if (!indices) return null;
  const shown = Object.keys(INDEX_LABELS).filter(
    (k) => indices[k] !== undefined && indices[k] !== null
  );
  if (!shown.length) return null;

  return (
    <section className="card">
      <h2 className="block-title">مقادیر محاسبه‌شده</h2>
      <p className="hint">
        این عددها روی برگهٔ آزمایشگاه نیستند — ما آن‌ها را از روی مقادیر خودتان حساب کرده‌ایم.
      </p>
      <ul className="derived-list">
        {shown.map((k) => {
          const measuredKey = MEASURED_OF[k];
          const measured = measuredKey ? indices[measuredKey] : null;
          return (
            <li key={k} className="derived-row">
              {measured != null && (
                <span className="derived-parent">
                  {MEASURED_NAME[k]} روی برگهٔ شما: <Num>{measured}</Num>
                </span>
              )}
              <span className="derived-child">
                <span>{INDEX_LABELS[k]}</span>
                <Num>{indices[k]}</Num>
                <span className="mini-chip st-unmatched">محاسبه‌شده</span>
              </span>
              {indexNote(k, indices) && <span className="hint">{indexNote(k, indices)}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- واحدها ---------- */

// چرا این واحد؟ متن‌ها عیناً از specs/003-unitless-lab-values/contracts/engine-output.md
// نبودنِ basis (پاسخِ سرورِ قدیمی) یعنی «printed».
const BASIS_TEXT = {
  printed: "واحد روی برگه نوشته شده بود.",
  reference: "واحد روی برگه نبود؛ از محدودهٔ مرجعی که آزمایشگاه کنارِ این عدد چاپ کرده تعیین شد.",
  magnitude: "واحد روی برگه نبود؛ این عدد فقط با یک واحد ممکن است، پس همان در نظر گرفته شد.",
  // P89: واحدِ هموگلوبین از MCHC/هماتوکریت یا MCH/گلبولِ قرمزِ همان برگه (دستگاه این شاخص‌ها را از خودِ هموگلوبین حساب می‌کند).
  indices: "واحد روی برگه نبود؛ از سازگاریِ این عدد با شاخص‌های گلبولِ قرمزِ همین برگه (MCHC و هماتوکریت، یا MCH و تعداد گلبول قرمز) تعیین شد.",
};

// «۴۸ mmol/mol» روی برگه و «۶.۵۴٪» در تفسیر بدونِ این سطر شبیهِ اشتباه است. سرور این فهرست را
// همیشه می‌فرستاد (_engine.unitConversions) ولی از 763c73d هیچ جزئی رندرش نمی‌کرد.
// ⚠️ `name` رندر می‌شود، هرگز `test` — `test` کلیدِ خامِ موتور است (N8).
function UnitConversions({ rows, asText, asList }) {
  const list = asList(rows).filter((r) => r && r.name);
  if (!list.length) return null;
  return (
    <section className="card">
      <h2 className="block-title">واحدها</h2>
      <p className="hint">
        این آزمایش‌ها با واحدی غیر از واحدِ مرجعِ ما گزارش شده بودند یا واحدشان روی برگه نبود.
      </p>
      <ul className="derived-list">
        {list.map((r, i) => {
          // «mg/dl» و «mg/dL» یک واحدند — سطرِ «برای مقایسه» فقط وقتی عدد یا واحد واقعاً عوض شده باشد.
          const sameUnit = String(r.from ?? "").toLowerCase().replace(/μ/g, "µ") === String(r.to ?? "").toLowerCase().replace(/μ/g, "µ");
          const changed = r.value !== r.raw || !sameUnit;
          return (
            <li key={`${r.test}-${i}`} className="derived-row">
              {/* ⚠️ واحدِ تعیین‌شده «روی برگه» نبود — نوشتنِ «روی برگهٔ شما ۸۰ µmol/L» ادعای غلط است (N5). */}
              <span className="derived-parent">
                {r.basis && r.basis !== "printed" && r.printedUnit ? (
                  // P110-ج: واحد چاپ شده بود ولی برای این آزمایش شناخته نیست («CRP 5 IU/ml») — «بدونِ واحد» ادعای غلط است (N5).
                  <>{asText(r.name)}: روی برگهٔ شما <Num>{r.raw}</Num> {asText(r.printedUnit)} (واحدی که برای این آزمایش شناخته‌شده نیست) — واحدِ تعیین‌شده: {r.from}</>
                ) : r.basis && r.basis !== "printed" ? (
                  <>{asText(r.name)}: روی برگهٔ شما <Num>{r.raw}</Num> بدونِ واحد — واحدِ تعیین‌شده: {r.from}</>
                ) : (
                  <>{asText(r.name)}: روی برگهٔ شما <Num>{r.raw}</Num> {r.from}</>
                )}
              </span>
              {changed && (
                <span className="derived-child">
                  <span>برای مقایسه با محدودهٔ مرجع:</span>
                  <Num>{r.value}</Num> <span>{r.to}</span>
                </span>
              )}
              <span className="hint">{r.printedUnit && r.basis === "reference" ? "واحدِ چاپ‌شده برای این آزمایش شناخته‌شده نیست؛ از محدودهٔ مرجعی که آزمایشگاه کنارِ این عدد چاپ کرده تعیین شد." : (BASIS_TEXT[r.basis] ?? BASIS_TEXT.printed)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- منشأ تفسیر ---------- */

function Provenance({ hasEngine }) {
  return (
    <details className="card prov">
      <summary className="block-title">این تفسیر چطور ساخته شد؟</summary>
      {hasEngine ? (
        <div className="prov-body">
          <p className="text">
            تصمیم‌ها اینجا با قاعده‌های ثابت گرفته می‌شود، نه با حدسِ یک مدل زبانی.
          </p>
          <p className="text">
            مقایسهٔ هر عدد با محدودهٔ مرجع، تعیین شدت، و اینکه چه چیزی نیاز به پیگیری فوری دارد —
            همه با قاعده‌هایی انجام می‌شود که از پیش نوشته شده‌اند و برای همه یکسان‌اند.
            اگر فردا همین اعداد را دوباره وارد کنید، دقیقاً همین نتیجه را می‌گیرید.
          </p>
          <p className="text">
            منبع هر محدودهٔ مرجع کنار خودش نوشته شده. کاری که هوش مصنوعی اینجا انجام می‌دهد فقط
            این است که همین یافته‌ها را به فارسی روان بازنویسی کند — اجازه ندارد عددی را عوض کند،
            یافته‌ای اضافه کند، یا موردی را حذف کند.
          </p>
          <p className="text">
            کاری که این ابزار انجام نمی‌دهد: تشخیص. تشخیص کارِ پزشکی است که شما را معاینه می‌کند
            و سابقه‌تان را می‌داند.
          </p>
        </div>
      ) : (
        // ⚠️ بدون _engine یعنی مسیرِ قدیمیِ متن‌محور، جایی که مدل خودش شدت را
        //    قضاوت می‌کند. ادعای «قاعده‌های ثابت» آنجا دروغ است — و به همین
        //    دلیل کارنامه، ردیف‌ها و نوارها هم آنجا اصلاً رندر نمی‌شوند.
        <div className="prov-body">
          <p className="text">
            این تفسیر با مدل زبانی نوشته شده و قاعده‌های بالینی ما روی آن اجرا نشده. برای تفسیر
            دقیق‌تر، تصویر برگه را بارگذاری کنید یا مقادیر را در فرم وارد کنید.
          </p>
        </div>
      )}
    </details>
  );
}

/* ---------- کامپوننت اصلی ---------- */

const BIRTH_GA_CTX_FA = { lt35: "تولد زیرِ ۳۵ هفتگی", "35_37": "تولد در ۳۵ تا ۳۷ هفتگی", "38plus": "تولد در ۳۸ هفتگی یا بیشتر" };

function ContextLine({ ctx, asText }) {
  if (!ctx) return null;
  const parts = [
    ctx.sex && asText(ctx.sex),
    ctx.age_text && asText(ctx.age_text),
    ctx.pregnant && (ctx.gest_weeks != null ? `باردار، هفتهٔ ${asText(String(ctx.gest_weeks)).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d])}` : "باردار"),
    // P199: فقط وقتی سرور گفته نمودارِ ساعتی از آن استفاده کرده.
    ctx.birth_ga && BIRTH_GA_CTX_FA[ctx.birth_ga],
    ...(Array.isArray(ctx.conditions_applied) ? ctx.conditions_applied.map((c) => asText(c?.fa)) : []),
  ].filter(Boolean);
  if (!parts.length) return null;
  return <p className="ctx-line">تفسیر بر پایهٔ: <b>{parts.join("، ")}</b></p>;
}

// specs/016: «ساده / تخصصی» — فقط ترجیحِ همین مرورگر. هر خطای حافظه ⇒ «ساده» (FR-014).
const VIEW_MODE_KEY = "azmayar_view_mode_v1";
function readViewMode() {
  try { return localStorage.getItem(VIEW_MODE_KEY) === "expert" ? "expert" : "simple"; } catch { return "simple"; }
}
function writeViewMode(m) {
  try { localStorage.setItem(VIEW_MODE_KEY, m); } catch { /* حافظهٔ مسدود: فقط همین بار */ }
}

/* ---------- گزارشِ PDF (specs/018) ----------
   PDF با موتورِ چاپِ مرورگر ساخته می‌شود؛ پس نامِ فایل همان document.title است.
   ⚠️ تاریخِ نامِ فایل از نمونهٔ برگه می‌آید (اگر بود)، وگرنه امروز — عددِ تاریخ
      هیچ‌جای دیگری در گزارش ساخته نمی‌شود. */
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
function printFileName(sampleDate) {
  const t = Date.parse(sampleDate) || Date.now();
  let stamp = "";
  try {
    stamp = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date(t));
  } catch { stamp = ""; }
  stamp = stamp.replace(/[۰-۹]/g, (d) => FA_DIGITS.indexOf(d)).replace(/[\s/]+/g, "-").replace(/-+$/, "");
  return stamp ? `آزمایار-اپ-تفسیر-آزمایش-${stamp}` : "آزمایار-اپ-تفسیر-آزمایش";
}

export default function ResultView({ result, asText, asList }) {
  const { can, planId, setPlan } = useActivePlan();
  const [upgradeTarget, setUpgradeTarget] = useState(null);
  const eng = result._engine;
  const hasEngine = !!eng;
  const [viewMode, setViewMode] = useState(readViewMode);
  // specs/018 — گزارشِ PDF: تنها فرزندِ دیده‌شدهٔ <body> در چاپ، از پورتال رندر می‌شود
  //   تا چیدمانِ صفحه (هدر، هیرو، داشبورد) در چاپِ سند هیچ نقشی نداشته باشد.
  const [printing, setPrinting] = useState(false);
  const sampleDate = typeof eng?.context?.sample_date === "string" ? eng.context.sample_date : null;
  useEffect(() => {
    if (!printing) return undefined;
    const prevTitle = document.title;
    document.body.classList.add("is-printing-report");
    document.title = printFileName(sampleDate);
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.body.classList.remove("is-printing-report");
      document.title = prevTitle;
      setPrinting(false);
    };
    window.addEventListener("afterprint", restore);
    // ⚠️ فونت باید پارس‌شده باشد، وگرنه چاپ‌پیش‌نمایش با فونتِ جایگزین رندر می‌شود.
    const ready = document.fonts?.ready ?? Promise.resolve();
    ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      // ⚠️ بعد از window.print() فوراً برنمی‌چینیم: در سافاری این فراخوانی
      //    همگام نیست و برگرداندنِ فوری، پیش‌نمایش را خالی می‌کند. `afterprint`
      //    در کروم/فایرفاکس/سافاری با بستنِ دیالوگ می‌آید.
      try { window.print(); } catch { restore(); }
    })));
    // تورِ ایمنی: بعد از چاپ (با هر مسیری) کلاسِ چاپ روی body نمی‌ماند.
    const safety = setTimeout(restore, 30000);
    return () => {
      clearTimeout(safety);
      window.removeEventListener("afterprint", restore);
      document.body.classList.remove("is-printing-report");
      document.title = prevTitle;
    };
  }, [printing, sampleDate]);
  // نمای تخصصی فقط روی مسیرِ موتور و پلنِ مجاز معنا دارد؛ بیرونِ آن همیشه ساده.
  const expert = hasEngine && viewMode === "expert" && can("expertView");
  const urgency = eng?.urgency ?? "none";
  // ⚠️ کلیدهایی که موتور صریحاً «بی‌توضیح» اعلام کرده. پیش‌تر اینجا فقط یک
  //    بولینِ کل‌پنلی از `patterns` ساخته می‌شد و به هر ردیفِ غیرطبیعی
  //    می‌خورد — توضیح در resultStates.js. پاسخِ سرورِ قدیمی این فیلد را
  //    ندارد؛ آرایهٔ خالی یعنی هیچ ردیفی چیپِ «بی‌توضیح» نمی‌گیرد، که از
  //    چسباندنش به ردیفِ توضیح‌داده‌شده بهتر است.
  const uncoveredKeys = Array.isArray(eng?.uncovered) ? eng.uncovered : [];

  // ⚠️ نامِ خالی یعنی faName() چیزی نداشته. ردیف حذف می‌شود، ولی کلیدِ خام
  //    («HGB», «BILI_T») هرگز به‌جایش چاپ نمی‌شود — همان کلاسی که N8 است.
  const tests = (Array.isArray(eng?.tests) ? eng.tests : []).filter(
    (t) => t && typeof t.name === "string" && t.name.trim()
  );

  const ctx = buildVerdictContext(tests, urgency, uncoveredKeys);

  // نوزادی که فقط به‌خاطرِ کفِ «همین امروز» اورژانس شده: متنِ بنر را سرور می‌دهد (rules/neonatal.js). بدونِ آن
  // (یا سرورِ قدیمی) بنرِ عمومی می‌آید. شکلِ ناقص = بنرِ عمومی، نه بنرِ خالی.
  const cb = eng?.critical_banner;
  const todayBanner = cb && typeof cb.title === "string" && typeof cb.body === "string" ? cb : null;

  // گروه‌بندی به تفکیک دستگاه بدن؛ کلیدِ ناشناخته در «سایر» می‌افتد و
  // هرگز ناپدید نمی‌شود.
  const bucket = {};
  for (const t of tests) (bucket[categoryOf(t.key)] ||= []).push(t);
  const groups = CATEGORY_ORDER.filter((c) => bucket[c]?.length).map((c) => ({
    key: c,
    rows: bucket[c],
  }));

  // فقط ردیف‌هایی که موتور نامشان را برده، نه هر ردیفِ غیرطبیعیِ پنل.
  const unmatchedRows = tests.filter((t) => ctx.uncovered.has(t.key));
  const extracted = asList(result.extracted_tests);

  return (
    <div className="result">
      {/* ۰. فوریت — فقط وقتی هست. بنر «همه خوب است» عمداً وجود ندارد.
             role="alert" چون این تنها رشتهٔ واقعاً فوریِ صفحه است و تا امروز
             یک <div> ساده بود که هیچ اسکرین‌ریدری اعلامش نمی‌کرد. */}
      {result.has_critical && (
        <div className={todayBanner && todayBanner.tone !== "emergency" ? "crit-banner crit-banner--today" : "crit-banner"} role="alert">
          <p className="crit-title">{todayBanner ? asText(todayBanner.title) : EMERGENCY_BANNER.title}</p>
          <p className="crit-body">
            {todayBanner ? asText(todayBanner.body) : EMERGENCY_BANNER.body}
          </p>
        </div>
      )}

      {/* specs/011 (FR-016): آنچه موتور واقعاً به کار برد — فقط از _engine.context، هرگز از پروفایلِ کلاینت.
             بیماریِ تیک‌خورده‌ای که قاعده ندارد اینجا نمی‌آید (FR-019). سرورِ قدیمی context ندارد ⇒ چیزی رندر نمی‌شود. */}
      <ContextLine ctx={eng?.context} asText={asText} />

      {/* نوارِ ابزار: سوییچِ نما (روی مسیرِ موتور) + تاریخچه + دریافتِ PDF (specs/018).
             «تاریخچه و روند» عمداً کنارِ سوییچِ «تخصصی» است: همان‌جا که پزشک/بیمار
             می‌خواهد بداند این عدد نسبت به نوبتِ قبل چه شد، بی‌آنکه صفحه را عوض کند.
             دکمهٔ PDF در هر دو نما هست و همیشه گزارشِ «نمای ساده» را می‌سازد. */}
      <div className="result-tools">
        <div className="result-tools__group">
          {hasEngine && (
            <Segmented
              label="نمای نتیجه"
              value={expert ? "expert" : "simple"}
              options={[
                { value: "simple", label: "ساده" },
                { value: "expert", label: !can("expertView") ? "🔒 تخصصی (پلن ۲)" : "تخصصی (کادر درمان)" }
              ]}
              onChange={(m) => {
                if (m === "expert" && !can("expertView")) {
                  setUpgradeTarget({
                    title: "نمای تخصصی کادر درمان و تحلیل دارویی",
                    planId: PLAN_IDS.EMPIRE,
                  });
                  return;
                }
                setViewMode(m);
                writeViewMode(m);
              }}
              size="sm"
            />
          )}
          <Link
            to={can("trendsAndHistory") ? "/history" : "#"}
            className="btn btn--outline result-tools__link"
            title="نوبت‌های قبلی و روندِ هر آزمایش"
            onClick={(e) => {
              if (!can("trendsAndHistory")) {
                e.preventDefault();
                setUpgradeTarget({
                  title: "تاریخچه و تحلیل روند ۵ نوبت اخیر",
                  planId: PLAN_IDS.EMPIRE,
                });
              }
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 17l5-6 4 3 5-7 4 4" />
              <path d="M3 21h18" />
            </svg>
            {!can("trendsAndHistory") && <span style={{ marginLeft: "4px" }}>🔒</span>}
            تاریخچه و روند
          </Link>
        </div>
        <button
          type="button"
          className="btn btn--outline result-tools__pdf"
          onClick={() => {
            if (!can("pdfExport")) {
              setUpgradeTarget({
                title: "دریافت فایل PDF رسمی چاپی استاندارد",
                planId: PLAN_IDS.EMPIRE,
              });
              return;
            }
            setPrinting(true);
          }}
          aria-label="دریافت تفسیر به‌صورت فایل PDF"
          title={!can("pdfExport") ? "مختص پلن ۲ (پایش سلامت)" : "در پنجرهٔ چاپ، مقصد را «Save as PDF» بگذارید"}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z" />
            <path d="M14 3v4h4" /><path d="M12 11v6m-2.5-2.5L12 17l2.5-2.5" />
          </svg>
          {!can("pdfExport") && <span style={{ marginLeft: "4px" }}>🔒</span>}
          دریافت PDF
        </button>
      </div>

      {/* P113 — کارتِ سنِ زیستی، پیش از تفسیر و فقط در نمای ساده.
             داده‌اش را سرور می‌سازد (`_engine.phenoAge`)؛ نبودش ⇒ کارت رندر نمی‌شود. */}
      {!expert && (
        <LockedFeature
          featureKey="advancedIndices"
          title="محاسبه سن زیستی و سلامت سلولی (PhenoAge)"
          description="تحلیل سن تقویمی در مقایسه با سن زیستی بر اساس ۹ فاکتور خونی، در پلن‌های پایش سلامت و خانواده فعال است."
        >
          <PhenoAgeCard data={eng?.phenoAge} />
        </LockedFeature>
      )}

      {/* ۳. خروجی گراف LabMat (بیمار و پزشک) */}
      {result.labmat && (
        <>
          {result.labmat.safetyDetails?.score < 50 && (
            <div className="crit-banner" role="alert">
              <p className="crit-title">هشدار ایمنی (نمره ایمنی: {result.labmat.safetyDetails.score})</p>
              <p className="crit-body">
                {result.labmat.safetyDetails.warnings?.length > 0 
                  ? result.labmat.safetyDetails.warnings.map(w => asText(w)).join(' - ')
                  : "موارد احتیاطی فوری در نتایج شما دیده شده است. لطفاً سریعاً به پزشک مراجعه کنید."}
              </p>
            </div>
          )}
          
          <section className="card prose-block">
            <h2 className="block-title">تفسیر برای شما (زبان ساده)</h2>
            <p className="text">{asText(result.labmat.patientSection)}</p>
          </section>

          <LockedFeature
            featureKey="expertView"
            title="گزارش تخصصی ویژه پزشک و آزمایش‌های تکمیلی"
            description="گزارش با اصطلاحات فیزیولوژیک و آزمایش‌های پیشنهادی تکمیلی جهت گفتگو با پزشک معالج، در پلن پایش سلامت فعال است."
          >
            <section className="card prose-block">
              <h2 className="block-title">گزارش تخصصی برای پزشک</h2>
              <p className="text">{asText(result.labmat.doctorSection)}</p>
              {result.labmat.suggestedFollowUps?.length > 0 && (
                <div style={{marginTop: "1rem"}}>
                  <strong>آزمایش‌های پیشنهادی تکمیلی:</strong>
                  <ul className="bullet-list">
                    {result.labmat.suggestedFollowUps.map((test, i) => <li key={i}>{asText(test)}</li>)}
                  </ul>
                </div>
              )}
            </section>
          </LockedFeature>
        </>
      )}

      {/* specs/016: نمای تخصصی جای بدنهٔ نمای ساده (خلاصه تا داشبورد) می‌نشیند؛ بنر، «تفسیر بر پایهٔ …»،
             اعدادِ خوانده‌شده و سلبِ مسئولیت در هر دو نما یکی‌اند. */}
      {expert ? <ExpertView eng={eng} asText={asText} /> : (<>
      {/* نمایش خروجی‌های قدیمی اگر LabMat نبود (برای سازگاری عقب‌رو) */}
      {!result.labmat && result.summary && (
        <section className="card prose-block" id="summary">
          <h2 className="block-title">خلاصه</h2>
          <p className="text">{asText(result.summary)}</p>
        </section>
      )}
      {!result.labmat && result.interpretation && (
        <section className="card prose-block">
          <h2 className="block-title">تفسیر</h2>
          {asText(result.interpretation)
            .split(/\r?\n\s*\r?\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((para, i) => (
              <p className="text" key={i}>{para}</p>
            ))}
        </section>
      )}
      
      {!result.labmat && <UnmatchedNote rows={unmatchedRows} />}

      {!result.labmat && asList(result.general_recommendations).length > 0 && (
        <section className="card prose-block" id="recs">
          <h2 className="block-title">توصیه‌ها</h2>
          <ul className="bullet-list">
            {asList(result.general_recommendations).map((r, i) => (
              <li key={i}>{asText(r)}</li>
            ))}
          </ul>
        </section>
      )}

      {hasEngine && asList(eng?.tests).some(row => row?.referenceContext || row?.ranges?.discordant) && (
        <details className="card prov" dir="rtl" open>
          <summary>مقایسهٔ بازهٔ آزمایشگاه با بازهٔ مرجع آزمایار اپ</summary>
          {asList(eng.tests).filter(row => row?.referenceContext || row?.ranges?.discordant).map((row, index) => {
            const c = row.referenceContext;
            const rl = row.ranges?.lab;
            const re = row.ranges?.engine;
            const unitStr = asText(row.unit || c?.unit || "");
            return (
              <section key={index} className="prose-block">
                <h3>{asText(row.name)} · <bdi dir="ltr">{asText(String(row.value))}{unitStr ? ` ${unitStr}` : ""}</bdi></h3>
                <div>
                  بازهٔ چاپ‌شدهٔ آزمایشگاه: <bdi dir="ltr">{asText(rl?.label ?? c?.lab ?? "—")}{unitStr ? ` ${unitStr}` : ""}</bdi>
                  {rl?.statusFa && <> — <strong>{asText(rl.statusFa)}</strong></>}
                </div>
                <div>
                  بازهٔ مرجع آزمایار اپ: <bdi dir="ltr">{asText(re?.label ?? c?.engine ?? "—")}{unitStr ? ` ${unitStr}` : ""}</bdi>
                  {re?.statusFa && <> — <strong>{asText(re.statusFa)}</strong></>}
                </div>
              </section>
            );
          })}
        </details>
      )}
      {hasEngine && asList(eng?.tests).some(row => Array.isArray(row?.clinicalThresholds) && row.clinicalThresholds.length > 0) && (
        <section className="card prose-block" dir="rtl">
          <h2 className="block-title">آستانه‌های تصمیم‌گیری بالینی</h2>
          <p className="hint">
            آستانهٔ تصمیم‌گیری بالینی با بازهٔ مرجع آزمایشگاه متفاوت است و به‌تنهایی به معنای تشخیص قطعی بیماری نیست.
          </p>
          <ul className="bullet-list">
            {asList(eng.tests).flatMap((row) =>
              asList(row?.clinicalThresholds).map((th, idx) => (
                <li key={`${row.key}-${th.id ?? idx}`}>
                  <strong>{asText(row.name)}</strong> (<bdi dir="ltr">{asText(String(row.value))}{row.unit ? ` ${asText(row.unit)}` : ""}</bdi>) —{" "}
                  <strong>{asText(th.name)}</strong> (<bdi dir="ltr">{asText(th.valueText)}</bdi>): {asText(th.statusFa)}.{" "}
                  {asText(th.purpose)}
                  {th.appliesWhen && <> · شرایط اعتبار: {asText(th.appliesWhen)}.</>}
                  {th.source && (
                    <> · منبع: {asText(th.source.fa || th.source.org)}{th.source.year ? ` (${toFaDigits(String(th.source.year))})` : ""}</>
                  )}
                </li>
              ))
            )}
          </ul>
        </section>
      )}
      {/* ۱. کارنامه — فقط روی مسیرِ موتور. بدون _engine داده‌ای برای شمردن نیست
             و ادعای «قاعده‌های ثابت» هم آنجا درست نیست. */}
      {hasEngine && (
        <ResultDashboard
          result={result}
          tests={tests}
          groups={groups}
          ctx={ctx}
          urgency={urgency}
          asText={asText}
        />
      )}
      {/* P117: «نسبت به نوبتِ قبل» — درست بعد از کارنامه، چون اولین سؤالِ بیمار
          بعد از دیدنِ اعداد همین است. در چاپ می‌رود (گزارشِ برگهٔ همین نوبت است). */}
      {hasEngine && (
        <LockedFeature
          featureKey="trendsAndHistory"
          title="تحلیل روند تغییرات نسبت به نوبت قبل"
          description="مقایسه مقادیر فاکتورها با نوبت‌های قبلی و تشخیص عبور از آستانه نوسان طبیعی (RCV) در پلن پایه قفل است."
        >
          <DeltaStrip tests={tests} hidden={printing} until={typeof eng?.context?.sample_date === "string" ? eng.context.sample_date : null} />
        </LockedFeature>
      )}
      </>)}

      {/* ۲. تأیید اعداد */}
      {/* نمای تخصصی ردیف‌های خوانده‌شده را خودش (tests[]) دارد؛ فهرستِ «اعداد خوانده‌شده» فقط در نمای ساده می‌آید. */}
      {!expert && <ExtractedTests list={extracted} pages={result.pages} asText={asText} />}
      {hasEngine && <UnitConversions rows={eng?.unitConversions} asText={asText} asList={asList} />}

      {/* ۵. مقادیر محاسبه‌شده — P111: در نمای تخصصی، ExpertView همان بلوک را با روشِ محاسبه دارد؛
          رندرِ دوباره‌اش کلِ باکس را دو بار نشان می‌داد (بازبینیِ ۲۰۲۶-۱۰-۲۰). */}
      {!expert && (
        <LockedFeature
          featureKey="advancedIndices"
          title="محاسبه شاخص‌های پیشرفته بالینی (FIB-4، AIP و eAG)"
          description="محاسبه شاخص فیبروز کبدی، شاخص آتروژنیک پلاسما و گلوکز تخمینی در پلن‌های پایش سلامت و خانواده ارائه می‌شود."
        >
          <DerivedValues indices={eng?.indices} />
        </LockedFeature>
      )}

      {/* ۶. منابع، منشأ، سلب مسئولیت */}
      {asList(result.sources).length > 0 && (
        <section className="card">
          <h2 className="block-title">برای مطالعهٔ بیشتر</h2>
          <p className="hint">
            این‌ها متنِ عمومیِ آموزشی از MedlinePlus (کتابخانهٔ ملی پزشکی آمریکا) هستند، نه منبعِ
            نتیجه‌گیریِ بالا:
          </p>
          <ul className="bullet-list">
            {asList(result.sources).map((u, i) => {
              const href = asText(u).trim();
              if (!/^https?:\/\//i.test(href)) return null;
              return (
                <li key={i}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="link">
                    {href.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* هشدارهای صفحه و OCR (موارد ناقص یا تفسیر نشده) */}
      {result.pages?.failed?.length > 0 && (
        <div className="warn" role="alert">
          ⚠️ صفحه {result.pages.failed.map(toFaDigits).join(" و ")} خوانده نشد. تفسیر فقط بر اساس{" "}
          {toFaDigits(result.pages.read)} صفحه از {toFaDigits(result.pages.total)} صفحه است.
        </div>
      )}
      {asList(result.ocr_warnings).length > 0 && (
        <div className="warn">
          {asList(result.ocr_warnings).map((w, i) => <div key={i}>• {asText(w)}</div>)}
        </div>
      )}

      <Provenance hasEngine={hasEngine} />

      {/* ⚠️ ثابت و سمتِ کلاینت — عمداً از خروجیِ مدل خوانده نمی‌شود.
          تنها جملهٔ حقوقیِ صفحه نباید چیزی باشد که مدل هر بار از نو می‌نویسد. */}
      <p className="disclaimer">{DISCLAIMER_FA}</p>

      {/* گزارشِ چاپی — فقط وقتی «دریافت PDF» زده شده، مستقیم زیرِ <body> تا
          چیدمانِ صفحه هیچ اثری روی سندِ A4 نداشته باشد (specs/018). */}
      {printing && createPortal(
        <ResultReport result={result} asText={asText} asList={asList} />,
        document.body
      )}

      {upgradeTarget && (
        <UpgradeModal
          targetFeatureTitle={upgradeTarget.title}
          currentPlanId={planId}
          targetPlanId={upgradeTarget.planId}
          onSelect={(id) => {
            setPlan(id);
            setUpgradeTarget(null);
          }}
          onClose={() => setUpgradeTarget(null)}
        />
      )}
    </div>
  );
}
