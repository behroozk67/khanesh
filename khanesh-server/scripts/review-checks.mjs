// گزارشِ روزانهٔ بازبینی (بات تلگرامِ Hermes) — فقط‌خواندنی، هیچ کدی را تغییر نمی‌دهد.
// از نتیجهٔ ذخیره‌شدهٔ هر تفسیر فقط فیلدهای فهرستِ سفید بیرون می‌رود: سن و جنس، آزمایش‌ها، متنِ تولیدشده.
// شناسهٔ کاربر/عضو، شماره، نام، شرایطِ زمینه‌ای و ردیف‌های ناشناخته (`unread`، متنِ چاپیِ آزاد) هرگز بیرون نمی‌روند.
import { createHash } from "node:crypto";
import { FA_NAMES, faName } from "../rules/names.js";
import { NAME_MAP } from "../rules/adapter.js";

const toLatinDigits = (s) => String(s ?? "")
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/** هر چیزی شبیهِ شماره تماس، کد ملی یا ایمیل در متنِ آزاد پاک می‌شود. */
export function scrub(s) {
  return toLatinDigits(s)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[حذف]")
    .replace(/(\+?98|0)?9\d{2}[\s-]?\d{3}[\s-]?\d{4}/g, "[حذف]")
    .replace(/\b\d{8,}\b/g, "[حذف]")
    .slice(0, 4000);
}

// ردیفی که برچسبش هویتی است (اگر OCR آن را به‌عنوانِ «آزمایش» خوانده باشد) کلاً حذف می‌شود.
// سن و جنس مجازند و عمداً اینجا نیستند (Sex Hormone Binding Globulin هم نباید بیفتد).
const IDENTITY_LABEL = /نام|ملی|پزشک|بیمار|شماره|موبایل|تلفن|آدرس|پذیرش|بیمه|رهگیری|تولد|\b(name|national|doctor|(?<!hla[-\s])dr|patient|tel|phone|mobile|address|insurance|birth|dob|id)\b/i;

// فقط کلیدِ داخلیِ موتور (با «_»، مثل NEUT_ABS و GLU_F) که روی هیچ برگه‌ای چاپ نمی‌شود خطاست (N8).
// اختصارِ استانداردی که برگه هم چاپ می‌کند (ALP، FT4، HGB) را خودِ موتور عمداً می‌نویسد («آنزیم ALP»، «هورمون تیروئید (FT4)»).
const normName = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const RAW_KEYS = Object.keys(FA_NAMES).filter((k) =>
  /^[A-Z][A-Z0-9]*_[A-Z0-9_]+$/.test(k) && !(normName(k) in NAME_MAP) && !new RegExp(`\\b${k}\\b`, "i").test(FA_NAMES[k]));
// «CA 125» / «CA 19-9» نامِ تومورمارکر است، نه کلیدِ CA (کلسیم): کلیدی که پشتش عدد بیاید شمرده نمی‌شود.
const RAW_KEY_RE = new RegExp(`(?<![A-Za-z0-9_-])(${RAW_KEYS.join("|")})(?![A-Za-z0-9_-]|\\s*\\d)`, "g");

// بات: یادداشت‌های ناسازگاریِ برگه/پروفایل از server.js — جمله‌های «روی برگه جنسیت …»، «سنِ چاپ‌شده …» و «این تفسیر به درخواست شما …».
//   این‌ها خطای OCR نیستند؛ پرچمِ جدای patient_mismatch می‌گیرند.
const PROFILE_MISMATCH_NOTE = /^(?:روی برگه جنسیت|سنِ چاپ‌شده روی برگه|این تفسیر به درخواست شما (?:با مشخصاتِ چاپ‌شده روی برگه|بدون اعمالِ پروفایل))/;

const texts = (r) => [r?.summary, r?.interpretation, ...(Array.isArray(r?.general_recommendations) ? r.general_recommendations : [])]
  .filter((x) => typeof x === "string");

/** یک ردیفِ jobs → شیءِ بی‌هویتِ گزارش، با پرچم‌های قطعی. */
export function reviewJob({ id, status, updated_at, result_json }) {
  const ref = createHash("sha256").update(String(id)).digest("hex").slice(0, 8);
  let r = null;
  try { r = JSON.parse(result_json ?? "null"); } catch { /* خراب */ }
  if (status !== "completed") {
    // پرسشِ «سن/جنسیتِ برگه با پروفایل فرق دارد؛ ادامه؟» (server.js، 422) خطا نیست؛ کاربر انتخاب می‌کند.
    const code = r?.code === "VERIFY_REPORT" ? "report_verification_asked" : r?.code === "PATIENT_MISMATCH" ? "patient_mismatch_asked" : r?.code === "NOT_LAB_SHEET" ? "not_lab_sheet" : "failed";
    return { ref, at: updated_at, status, flags: [{ code, detail: scrub(r?.error ?? "بدون پیام").slice(0, 200) }] };
  }
  const e = r?._engine;
  const flags = [];
  const flag = (code, detail) => flags.push(detail === undefined ? { code } : { code, detail });

  if (!r) flag("bad_json");
  if (!e) flag("no_engine");
  if (!String(r?.summary ?? "").trim()) flag("empty_summary");
  if (!String(r?.interpretation ?? "").trim()) flag("empty_interpretation");

  const rawHits = new Set();
  for (const t of texts(r)) for (const m of t.matchAll(RAW_KEY_RE)) rawHits.add(m[1]);
  if (rawHits.size) flag("raw_key_in_text", [...rawHits]);

  if (e?.uncovered?.length) flag("uncovered_abnormal", e.uncovered.map(faName));
  if (e?.unread?.length) flag("unread_rows", e.unread.length);   // فقط شمارش: متنِ چاپیِ آزاد است
  // بات: ناسازگاریِ جنسیت/سنِ برگه با پروفایل، خطای خواندنِ برگه نیست؛ جدا شمرده می‌شود تا
  //   آمارِ روزانه «هشدار خواندن برگه» را باد نکند و تصمیمِ کاربر (ادامه بده) دیده شود.
  const warnings = Array.isArray(r?.ocr_warnings) ? r.ocr_warnings : [];
  const mismatch = warnings.filter((w) => PROFILE_MISMATCH_NOTE.test(String(w)));
  const ocrW = warnings.filter((w) => !PROFILE_MISMATCH_NOTE.test(String(w)));
  if (mismatch.length) flag("patient_mismatch", mismatch.map(scrub));
  if (ocrW.length) flag("ocr_warnings", ocrW.map(scrub));
  const lowConf = (r?.extracted_tests ?? []).filter((t) => String(t?.value).includes("⚠️")).length;
  if (lowConf) flag("low_confidence_values", lowConf);
  const guessedUnits = (e?.unitConversions ?? []).filter((u) => u?.basis && u.basis !== "printed");
  if (guessedUnits.length) flag("unit_not_printed", guessedUnits.map((u) => `${u.name}: ${u.raw}→${u.value} ${u.to} (${u.basis})`));
  if (e && !(e.tests?.length)) flag("no_graded_tests");
  if (e?.urgency === "emergency" || e?.urgency === "soon") flag(`urgency_${e.urgency}`);
  // Emergency kept, but one row must be confirmed against the paper first.
  // This is not a technical failure; it is the intentional middle state.
  if (r?.requires_immediate_review || (r?.verification_items?.length ?? 0) > 0) {
    flag("verification_required", (r?.verification_items ?? []).map((v) => `${faName(v.test)}: ${(v.fields ?? []).join("/")}`));
  }

  return {
    ref, at: updated_at, status,
    patient: { sex: e?.context?.sex ?? null, age: e?.context?.age_text ?? null },
    urgency: e?.urgency ?? null,
    has_critical: !!r?.has_critical,
    patterns: e?.patterns ?? [],
    flags,
    sheet: (r?.extracted_tests ?? []).filter((t) => !IDENTITY_LABEL.test(String(t?.test ?? "")))
      .map((t) => ({ test: scrub(t.test).slice(0, 80), value: scrub(t.value).slice(0, 80), ref: scrub(t.reference).slice(0, 80) })),
    graded: (e?.tests ?? []).map((t) => ({ name: t.name, value: t.value, range: t.range, status: t.fa })),
    text: { summary: scrub(r?.summary), interpretation: scrub(r?.interpretation), recommendations: texts({ general_recommendations: r?.general_recommendations }).map(scrub) },
  };
}

/** همهٔ ردیف‌ها → بستهٔ گزارش. متنِ کامل فقط برای `maxFull` تفسیرِ اول (پرچم‌دارها جلوتر)، تا اجرای کران در ۳ دقیقه بماند. */
export function buildReport(rows, { since, until, maxFull = 25 } = {}) {   // ۱ تفسیر با DeepSeek-flash ≈ ۵۶ ثانیه کلِ اجرا
  const jobs = rows.map(reviewJob).sort((a, b) => (b.flags.length > 0) - (a.flags.length > 0));
  jobs.forEach((j, i) => { if (i >= maxFull) { delete j.text; delete j.sheet; delete j.graded; j.truncated = true; } });
  const count = (code) => jobs.filter((j) => j.flags.some((f) => f.code === code)).length;
  const codes = [...new Set(jobs.flatMap((j) => j.flags.map((f) => f.code)))];
  return {
    window: { since, until },
    total: jobs.length,
    completed: jobs.filter((j) => j.status === "completed").length,
    flag_counts: Object.fromEntries(codes.map((c) => [c, count(c)])),
    jobs,
  };
}
