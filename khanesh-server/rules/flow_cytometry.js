// ============================================================
// flow_cytometry.js — P253: کانالِ فلوسیتومتری و ایمونوفنوتایپینگ (CD Markers)
//
// منابعِ بازِ راهنما (ثبت‌شده در rules/guidelines.js):
//   • WHO_HAEM5_2022: WHO 5th Edition Classification of Haematolymphoid Tumours (2022)
//     — تعریف رده‌های سلولی (B: CD19 + CD10/CD22/CD79a؛ T: CD3 + CD2/CD4/CD5/CD7/CD8؛
//       میلوئید/مونوسیت: MPO، CD13، CD33، CD11b، CD14، CD15، CD64؛ نابالغ/بلاست: CD34، CD117، TdT، HLA-DR)
//     — آستانه‌های بلاست: ≥ ۲۰٪ (لوسمی حاد)، ۵–۱۹٪ (افزایش بلاست / MDS-IB).
//   • ELN_AML_2022: European LeukemiaNet 2022 AML recommendations (Blood 2022)
//     — پنل ایمونوفنوتایپینگ، آستانهٔ ۲۰٪، الزام تلفیق با لام، CBC و ژنتیک.
//   • EUROFLOW_2012: EuroFlow standardized antibody panels (Leukemia 2012)
//     — دسته‌بندی استاندارد مارکرهای بنیادی/نابالغ، B، T/NK، میلوئید/مونوسیتی و پلاسماسل.
//   • BETHESDA_FLOW_2006: 2006 Bethesda International Consensus Recommendations (Cytometry Part B 2007)
//     — محدودیتِ درصدِ خام بدون نوع نمونه و گیت (CD45 vs SSC)، کلونالیتی کاپا/لامبدا (>3:1 یا <0.3:1)،
//       نسبت CD4/CD8 و پرهیز از تشخیص قطعی بدخیمی صرفاً از روی جدول درصدها.
//
// ⚠️ مرزِ ایمنیِ N25: ردیف‌های هم‌نام با آزمایش‌های دیگر (MPO در ANCA، Kappa/Lambda سرم،
//    Granulocytes/Monocytes/Lymphocytes در CBC، HLA-DR) فقط وقتی روی همان برگه/صفحه
//    شاهدِ صریح فلوسیتومتری (≥ ۲ مارکر CD یا سرتیتر Flow Cytometry) وجود داشته باشد به این کانال می‌آیند.
// ============================================================

import { qualVerdict } from "./patterns_utils.js";

const FA_DIGITS = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "٫": ".",
};

function toAscii(s) {
  return String(s ?? "").replace(/[۰-۹٠-٩٫]/g, (c) => FA_DIGITS[c]).trim();
}

export function normFlowKey(name) {
  return toAscii(name)
    .toLowerCase()
    .replace(/\((?:%|٪|pct|percent|surface|cytoplasmic|nuclear|gated|flow|mfi)\)/g, "")
    .replace(/[\s._\-/()%#,:;'"؟?]/g, "");
}

/**
 * کاتالوگِ استانداردِ مارکرهای ایمونوفنوتایپینگ (WHO 5th / EuroFlow / Bethesda).
 * هر ورودی: { id, label, group, role }
 */
export const FLOW_MARKER_META = {
  // ── نابالغ / بلاست / سلول بنیادی ──
  CD34:  { label: "CD34",  group: "immature", role: "سلول‌های بنیادی و بلاست‌های نابالغ" },
  CD117: { label: "CD117", group: "immature", role: "بلاست‌های میلوئیدی و ماست‌سل‌ها (c-Kit)" },
  TDT:   { label: "TdT",   group: "immature", role: "لنفوبلاست‌های نابالغ (B/T)" },
  CD133: { label: "CD133", group: "immature", role: "سلول‌های بنیادی و پیش‌ساز نابالغ" },
  HLADR: { label: "HLA-DR", group: "immature", role: "مارکر پیش‌ساز/سلول‌های عرضه‌کنندهٔ آنتی‌ژن" },
  CD45:  { label: "CD45",  group: "backbone", role: "نشانگر عمومی گلبول‌های سفید (مبنای گیت‌گذاری)" },

  // ── ردهٔ لنفوسیت‌های B ──
  CD19:  { label: "CD19",  group: "b_cell", role: "نشانگر اصلی ردهٔ لنفوسیت‌های B" },
  CD20:  { label: "CD20",  group: "b_cell", role: "لنفوسیت‌های B بالغ" },
  CD22:  { label: "CD22",  group: "b_cell", role: "ردهٔ لنفوسیت‌های B" },
  CD10:  { label: "CD10",  group: "b_cell", role: "پیش‌سازهای لنفوئیدی B و مرکز زایگر (CALLA)" },
  CD79A: { label: "CD79a", group: "b_cell", role: "نشانگر اختصاصی ردهٔ B (سیتوپلاسمی)" },
  CD23:  { label: "CD23",  group: "b_cell", role: "زیرگروه لنفوسیت‌های B بالغ" },
  CD200: { label: "CD200", group: "b_cell", role: "تفکیک اختلالات لنفوپرولیفراتیو B" },
  FMC7:  { label: "FMC7",  group: "b_cell", role: "بلوغ لنفوسیت‌های B" },
  CD25:  { label: "CD25",  group: "b_cell", role: "سلول‌های فعال‌شده و برخی زیرگروه‌های B/T" },
  CD103: { label: "CD103", group: "b_cell", role: "نشانگر کمکی برخی لنفوسیت‌های B خاص" },
  CD11C: { label: "CD11c", group: "b_cell", role: "مونوسیت‌ها و برخی لنفوسیت‌های B خاص" },
  CD123: { label: "CD123", group: "b_cell", role: "سلول‌های دندریتیک و برخی اختلالات خونی" },
  SIGM:  { label: "sIgM",  group: "b_cell", role: "ایمونوگلوبولین سطحی لنفوسیت B" },

  // ── زنجیره‌های سبک (کلونالیتی B) ──
  KAPPA:       { label: "Kappa",       group: "light_chain", role: "زنجیرهٔ سبک کاپا روی لنفوسیت‌های B" },
  LAMBDA:      { label: "Lambda",      group: "light_chain", role: "زنجیرهٔ سبک لامبدا روی لنفوسیت‌های B" },
  KAPPA_LAMBDA:{ label: "Kappa/Lambda", group: "light_chain", role: "نسبت کاپا به لامبدا (ارزیابی تک‌کلونی)" },

  // ── ردهٔ لنفوسیت‌های T و NK ──
  CD3:    { label: "CD3",  group: "t_nk", role: "نشانگر اصلی ردهٔ لنفوسیت‌های T" },
  CD2:    { label: "CD2",  group: "t_nk", role: "ردهٔ لنفوسیت‌های T و NK" },
  CD4:    { label: "CD4",  group: "t_nk", role: "لنفوسیت‌های T کمک‌کننده (Helper)" },
  CD5:    { label: "CD5",  group: "t_nk", role: "ردهٔ T (و بیان نابجا در برخی اختلالات B)" },
  CD7:    { label: "CD7",  group: "t_nk", role: "نشانگر زودرس ردهٔ لنفوسیت‌های T" },
  CD8:    { label: "CD8",  group: "t_nk", role: "لنفوسیت‌های T سیتوتوکسیک" },
  CD1A:   { label: "CD1a", group: "t_nk", role: "لنفوسیت‌های T تیموسی نابالغ" },
  CD16:   { label: "CD16", group: "t_nk", role: "سلول‌های NK و نوتروفیل‌ها" },
  CD56:   { label: "CD56", group: "t_nk", role: "سلول‌های NK (و برخی پلاسماسل‌ها)" },
  CD57:   { label: "CD57", group: "t_nk", role: "زیرگروه لنفوسیت‌های T/NK بالغ" },
  CD4_CD8:{ label: "CD4/CD8", group: "t_nk", role: "نسبت CD4 به CD8" },
  TCR_AB: { label: "TCR α/β", group: "t_nk", role: "گیرندهٔ لنفوسیت T نوع آلفا/بتا" },
  TCR_GD: { label: "TCR γ/δ", group: "t_nk", role: "گیرندهٔ لنفوسیت T نوع گاما/دلتا" },

  // ── ردهٔ میلوئیدی، مونوسیتی، اریتروئیدی و مگاکاریوسیتی ──
  MPO:    { label: "MPO",    group: "myeloid", role: "میلوپراکسیداز (نشانگر اختصاصی ردهٔ میلوئیدی)" },
  CD13:   { label: "CD13",   group: "myeloid", role: "نشانگر ردهٔ میلوئیدی" },
  CD33:   { label: "CD33",   group: "myeloid", role: "نشانگر ردهٔ میلوئیدی" },
  CD11B:  { label: "CD11b",  group: "myeloid", role: "بلوغ میلوئیدی و مونوسیتی" },
  CD14:   { label: "CD14",   group: "myeloid", role: "نشانگر ردهٔ مونوسیتی بالغ" },
  CD15:   { label: "CD15",   group: "myeloid", role: "نشانگر گرانولوسیت‌ها و بلوغ میلوئیدی" },
  CD64:   { label: "CD64",   group: "myeloid", role: "نشانگر ردهٔ مونوسیتی و میلوئیدی" },
  CD36:   { label: "CD36",   group: "myeloid", role: "ردهٔ مونوسیتی و پیش‌سازهای اریتروئیدی" },
  CD41:   { label: "CD41",   group: "myeloid", role: "ردهٔ مگاکاریوسیتی/پلاکتی" },
  CD61:   { label: "CD61",   group: "myeloid", role: "ردهٔ مگاکاریوسیتی/پلاکتی" },
  CD235A: { label: "CD235a", group: "myeloid", role: "ردهٔ اریتروئیدی (گلایکوفورین A)" },
  CD71:   { label: "CD71",   group: "myeloid", role: "گیرندهٔ ترانسفرین (اریتروئید و سلول‌های در حال تکثیر)" },

  // ── ردهٔ پلاسماسل‌ها ──
  CD138: { label: "CD138", group: "plasma", role: "نشانگر اختصاصی پلاسماسل‌ها" },
  CD38:  { label: "CD38",  group: "plasma", role: "پلاسماسل‌ها و سلول‌های فعال‌شده/پیش‌ساز" },
};

// املاهای صریح برای مارکرهای غیر-CD و شکل‌های ترکیبی (مثلاً cCD3, sCD3, cyCD79a, cMPO)
const EXPLICIT_FLOW_ALIASES = {
  // CD markers with cytoplasmic/surface/membrane prefixes
  ccd3: "CD3", cycd3: "CD3", cytcd3: "CD3", cytoplasmiccd3: "CD3", scd3: "CD3", smcd3: "CD3", surfacecd3: "CD3", mcd3: "CD3",
  ccd79a: "CD79A", cycd79a: "CD79A", cytcd79a: "CD79A", cytoplasmiccd79a: "CD79A", cd79a: "CD79A",
  ccd22: "CD22", cycd22: "CD22", scd22: "CD22",
  ckit: "CD117", cd117ckit: "CD117",
  calla: "CD10", cd10calla: "CD10",
  tdt: "TDT", ntdt: "TDT", nucleartdt: "TDT", terminaldeoxynucleotidyltransferase: "TDT",
  fmc7: "FMC7",
  sigm: "SIGM", surfaceigm: "SIGM", cyigm: "SIGM", cigm: "SIGM",
  glycophorina: "CD235A", gpa: "CD235A", cd235a: "CD235A",
  cd4cd8: "CD4_CD8", cd4cd8ratio: "CD4_CD8", cd4tocd8ratio: "CD4_CD8", t4t8ratio: "CD4_CD8",
  tcrab: "TCR_AB", tcralphabeta: "TCR_AB",
  tcrgd: "TCR_GD", tcrgammadelta: "TCR_GD",
};

// مارکرهای نیازمندِ شاهدِ برگهٔ فلوسیتومتری (N25: هم‌نام با آزمایش‌های دیگر)
const FLOW_CONTEXT_ONLY_ALIASES = {
  hladr: "HLADR",
  mpo: "MPO", cmpo: "MPO", cympo: "MPO", cytoplasmicmpo: "MPO", myeloperoxidase: "MPO",
  kappa: "KAPPA", skappa: "KAPPA", ckappa: "KAPPA", surfacekappa: "KAPPA", cytoplasmickappa: "KAPPA", kappalightchain: "KAPPA",
  lambda: "LAMBDA", slambda: "LAMBDA", clambda: "LAMBDA", surfacelambda: "LAMBDA", cytoplasmiclambda: "LAMBDA", lambdalightchain: "LAMBDA",
  kappalambda: "KAPPA_LAMBDA", kappalambdaratio: "KAPPA_LAMBDA", klratio: "KAPPA_LAMBDA",
};

// جمعیت‌های گیت‌گذاری‌شده در فلوسیتومتری — فقط روی برگهٔ فلوسیتومتری، هرگز روی CBC عادی
const FLOW_POPULATION_ALIASES = {
  granulocytes: "GRANULOCYTES", granulocyte: "GRANULOCYTES", gran: "GRANULOCYTES", grans: "GRANULOCYTES",
  lymphocytes: "LYMPHOCYTES", lymphocyte: "LYMPHOCYTES", lymph: "LYMPHOCYTES", lymphs: "LYMPHOCYTES",
  monocytes: "MONOCYTES", monocyte: "MONOCYTES", mono: "MONOCYTES", monos: "MONOCYTES",
  blasts: "BLASTS", blast: "BLASTS", blastgate: "BLASTS", blastcells: "BLASTS",
};

export const FLOW_POP_FA = {
  GRANULOCYTES: "گرانولوسیت‌ها",
  LYMPHOCYTES: "لنفوسیت‌ها",
  MONOCYTES: "مونوسیت‌ها",
  BLASTS: "ناحیهٔ بلاست‌ها",
};

const FLOW_SECTION_RE = /flow\s*cytometr|immunophenotyp|فلو\s*سایتومتر|فلوسیتومتر|ایمونوفنوتایپ/i;
const CD_KEY_RE = /^(?:[cs]|cy|cyt|sm)?cd(\d{1,3}[a-z]?)(?:pos|positive|cells?|count|pct|percent)?$/;

/**
 * آیا نامِ خام یک مارکرِ صریحِ فلوسیتومتری است (مستقل از بقیهٔ برگه)؟
 * مثلاً CD34، CD117، CD19، cyCD3، TdT، FMC7، CD4/CD8 Ratio.
 */
export function explicitFlowMarkerId(rawName) {
  const k = normFlowKey(rawName);
  if (!k) return null;
  if (EXPLICIT_FLOW_ALIASES[k]) return EXPLICIT_FLOW_ALIASES[k];
  const m = CD_KEY_RE.exec(k);
  if (m) {
    const id = `CD${m[1].toUpperCase()}`;
    return id;
  }
  return null;
}

/**
 * کدام صفحه‌ها شاهدِ کافی برای فلوسیتومتری دارند؟ (بر اساس `_page` هر ردیف؛ جلوگیری از نشت میان‌صفحه‌ای N25).
 * شرطِ هر صفحه: دست‌کم ۲ مارکرِ صریحِ CD/TdT روی همان صفحه، یا ۱ مارکر صریح + سرتیتر Flow Cytometry / Immunophenotyping.
 */
export function detectFlowPages(ocrTests = []) {
  const byPage = new Map();
  for (const t of ocrTests) {
    if (!t?.name) continue;
    const pg = t._page ?? 0;
    let st = byPage.get(pg);
    if (!st) {
      st = { explicit: 0, hasSection: false };
      byPage.set(pg, st);
    }
    if (FLOW_SECTION_RE.test(String(t.section ?? "")) || FLOW_SECTION_RE.test(String(t.name))) st.hasSection = true;
    if (explicitFlowMarkerId(t.name)) st.explicit++;
  }
  const pages = new Set();
  for (const [pg, st] of byPage) {
    if (st.explicit >= 2 || (st.explicit >= 1 && st.hasSection)) pages.add(pg);
  }
  return pages;
}

/** آیا برگه در مجموع دست‌کم یک صفحهٔ فلوسیتومتری دارد؟ */
export function detectFlowSheet(ocrTests = []) {
  return detectFlowPages(ocrTests).size > 0;
}

const SERUM_CONC_UNIT_RE = /\b(?:mg|g|ug|µg|μg|ng)\s*\/\s*(?:l|dl|ml)\b/i;
const ANTIBODY_UNIT_RE = /\b(?:i?u|ru|au|eu|cu|u)\s*\/\s*(?:ml|l|dl)\b|\b(?:index|ratio|coi|s\s*\/\s*co)\b/i;
const ANTIBODY_REF_RE = /(?:^|[;,\s])(?:neg(?:ative)?|normal|borderline|equivocal|pos(?:itive)?)\s*[:<>=]|<\s*\d+(?:\.\d+)?\s*(?:i?u|ru|au|eu|u)?/i;

/**
 * ادعای ردیف در آداپتر: پیش از CBC و سرولوژی اجرا می‌شود.
 * @returns {{ kind: "marker"|"population", id: string, label: string, group: string } | null}
 */
export function flowClaim(t, onFlowPage, { hasBloodCbcOnPage = false } = {}) {
  if (!t?.name) return null;
  const k = normFlowKey(t.name);
  if (!k) return null;

  const explicitId = explicitFlowMarkerId(t.name);
  if (explicitId) {
    const meta = FLOW_MARKER_META[explicitId];
    return {
      kind: "marker",
      id: explicitId,
      label: meta?.label ?? explicitId,
      group: meta?.group ?? "other",
    };
  }

  if (!onFlowPage) return null;

  const unitStr = String(t.unit ?? "");
  const refStr = String(t.reference ?? "");
  // زنجیره‌های سبک با واحد غلظت سرم (mg/L) و MPO با واحد/آستانهٔ آنتی‌بادی سرم (U/mL، <20) مالِ فلوسیتومتری نیستند (N25).
  const ctxId = FLOW_CONTEXT_ONLY_ALIASES[k];
  if (ctxId) {
    if ((ctxId === "KAPPA" || ctxId === "LAMBDA") && SERUM_CONC_UNIT_RE.test(unitStr)) return null;
    if (ctxId === "MPO" && (ANTIBODY_UNIT_RE.test(unitStr) || SERUM_CONC_UNIT_RE.test(unitStr) || ANTIBODY_REF_RE.test(refStr))) return null;
    const meta = FLOW_MARKER_META[ctxId];
    return { kind: "marker", id: ctxId, label: meta.label, group: meta.group };
  }

  // جمعیت‌های گیت‌گذاری‌شده (Granulocytes %، Lymphocytes %، Monocytes %، Blasts %) فقط وقتی روی صفحه CBC خونی نیست
  // (مگر اینکه سرتیتر خود ردیف صریحاً Flow Cytometry باشد) و واحد شمارش مطلق ندارد.
  const popId = FLOW_POPULATION_ALIASES[k];
  if (popId) {
    if (hasBloodCbcOnPage && !FLOW_SECTION_RE.test(String(t.section ?? ""))) return null;
    const u = unitStr.trim();
    const isAbsCountUnit = /\/(?:ul|µl|μl|mm3|cumm|l)\b|10[\^*]?[369]/i.test(u);
    if (!isAbsCountUnit) {
      return { kind: "population", id: popId, label: FLOW_POP_FA[popId], group: "population" };
    }
  }

  return null;
}

/**
 * پارسِ مقدارِ مارکر فلوسیتومتری:
 *   • عددی (درصد یا نسبت): { state: "num", value, raw, unit, censoredLt }
 *   • کیفی صریح (Neg / Pos / Dim / Bright / Partial / Weak / Moderate / +/-): { state: "neg"|"pos"|"dim"|"bright"|"partial"|"equiv", raw }
 *   • خالی/ناخوانا: { state: "unreadable", raw: null }
 */
export function parseFlowValue(rawValue, rawUnit = "") {
  if (rawValue == null) return { state: "unreadable", value: null, raw: null, unit: null };
  const s = toAscii(rawValue);
  if (!s || /^[-–—.]+$|^n\/?a$/i.test(s)) return { state: "unreadable", value: null, raw: null, unit: null };
  const unit = toAscii(rawUnit) || null;

  // درصد یا عدد (مثلاً "25", "45 %", "< 1%", "0.5%", "1.39")
  const numMatch = s.match(/^([<>≤≥]|<=|>=)?\s*(\d+(?:\.\d+)?)\s*(%|٪|percent)?(?:\s*\([^)]*\))?$/i);
  if (numMatch) {
    const op = numMatch[1] ?? null;
    const value = Number(numMatch[2]);
    const isPct = Boolean(numMatch[3]) || /%|٪|percent/i.test(unit ?? "");
    const censoredLt = op === "<" || op === "≤" || op === "<=";
    if (Number.isFinite(value)) {
      return {
        state: "num",
        value,
        isPct,
        censoredLt,
        raw: isPct ? `${op ? op : ""}${value}٪` : `${op ? op : ""}${value}`,
        unit: isPct ? "%" : unit,
      };
    }
  }

  // شدت/توزیع استاندارد Bethesda (Bright / Dim / Partial / Heterogeneous)
  const low = s.toLowerCase().replace(/[.,;:]+$/, "").trim();
  if (/^(?:dim|weak(?:ly)?(?:\s*pos(?:itive)?)?)$/i.test(low)) return { state: "dim", value: null, raw: s, unit };
  if (/^(?:bright|strong(?:ly)?(?:\s*pos(?:itive)?)?)$/i.test(low)) return { state: "bright", value: null, raw: s, unit };
  if (/^(?:partial(?:ly)?(?:\s*pos(?:itive)?)?|heterogeneous|subset)$/i.test(low)) return { state: "partial", value: null, raw: s, unit };

  const qv = qualVerdict(s);
  if (qv.state === "neg") return { state: "neg", value: null, raw: s, unit };
  if (qv.state === "pos") return { state: "pos", value: null, raw: s, unit };
  if (qv.state === "equiv") return { state: "equiv", value: null, raw: s, unit };

  return { state: "other", value: null, raw: s, unit };
}

const isPositiveState = (p) => p && ["pos", "bright", "dim", "partial"].includes(p.state);
const isNegativeState = (p) => p && p.state === "neg";

/**
 * تحلیلِ قطعی و مبتنی بر گایدلاینِ پنلِ فلوسیتومتری (WHO 5th / ELN 2022 / Bethesda 2006 / EuroFlow).
 * خروجیِ خالص برای قاعدهٔ patterns_flow_cytometry.js.
 */
export function analyzeFlowPanel(flow) {
  const markers = flow?.markers ?? [];
  const populations = flow?.populations ?? [];
  const byId = Object.fromEntries(markers.map((m) => [m.id, m]));
  const popById = Object.fromEntries(populations.map((p) => [p.id, p]));

  // ── ۱) ارزیابی نشانگرهای نابالغ / بلاست (WHO 5th / ELN 2022: ≥20% بالا، 5–19% افزایش بلاست) ──
  const blastIds = ["CD34", "CD117", "TDT"];
  const blastHigh = [];
  const blastIncreased = [];
  const blastNeg = [];
  for (const id of blastIds) {
    const m = byId[id];
    if (!m || m.parsed.state === "unreadable") continue;
    const p = m.parsed;
    if (p.state === "num") {
      if (!p.censoredLt && p.value >= 20) blastHigh.push(m);
      else if (!p.censoredLt && p.value >= 5) blastIncreased.push(m);
      else blastNeg.push(m);
    } else if (isPositiveState(p)) {
      blastIncreased.push(m);
    } else if (isNegativeState(p)) {
      blastNeg.push(m);
    }
  }
  const blastPop = popById.BLASTS;
  if (blastPop?.parsed?.state === "num" && !blastPop.parsed.censoredLt) {
    if (blastPop.parsed.value >= 20) blastHigh.push(blastPop);
    else if (blastPop.parsed.value >= 5) blastIncreased.push(blastPop);
  }

  // ── ۲) کلونالیتی زنجیرهٔ سبک B (Bethesda 2006: نسبت > 3 یا < 0.3) ──
  let klRatio = null;
  let klRestricted = false;
  const klRow = byId.KAPPA_LAMBDA;
  const kappa = byId.KAPPA;
  const lambda = byId.LAMBDA;
  if (klRow?.parsed?.state === "num" && klRow.parsed.value > 0) {
    klRatio = +klRow.parsed.value.toFixed(2);
    if (klRatio > 3.0 || klRatio < 0.3) klRestricted = true;
  } else if (kappa?.parsed?.state === "num" && lambda?.parsed?.state === "num" && !kappa.parsed.censoredLt && !lambda.parsed.censoredLt) {
    const sum = kappa.parsed.value + lambda.parsed.value;
    if (sum >= 10) {
      if (lambda.parsed.value === 0 && kappa.parsed.value >= 10) {
        klRestricted = true;
      } else if (kappa.parsed.value === 0 && lambda.parsed.value >= 10) {
        klRestricted = true;
      } else if (lambda.parsed.value > 0) {
        klRatio = +(kappa.parsed.value / lambda.parsed.value).toFixed(2);
        if (klRatio > 3.0 || klRatio < 0.3) klRestricted = true;
      }
    }
  } else if (
    (isPositiveState(kappa?.parsed) && isNegativeState(lambda?.parsed))
    || (isPositiveState(lambda?.parsed) && isNegativeState(kappa?.parsed))
  ) {
    klRestricted = true;
  }

  // ── ۳) نسبت CD4/CD8 (Bethesda / راهنمای ایمنی‌شناسی: نرمال حدود 1.0 تا 3.0؛ انحراف شدید < 0.5 یا > 5.0) ──
  let cd4cd8Ratio = null;
  let cd4cd8Severe = false;
  const cd4cd8Row = byId.CD4_CD8;
  const cd4 = byId.CD4;
  const cd8 = byId.CD8;
  if (cd4cd8Row?.parsed?.state === "num" && cd4cd8Row.parsed.value > 0) {
    cd4cd8Ratio = +cd4cd8Row.parsed.value.toFixed(2);
  } else if (
    cd4?.parsed?.state === "num" && cd8?.parsed?.state === "num"
    && !cd4.parsed.censoredLt && !cd8.parsed.censoredLt
    && cd4.parsed.value > 0 && cd8.parsed.value > 0
  ) {
    cd4cd8Ratio = +(cd4.parsed.value / cd8.parsed.value).toFixed(2);
  }
  if (cd4cd8Ratio != null && (cd4cd8Ratio < 0.5 || cd4cd8Ratio > 5.0)) cd4cd8Severe = true;

  // ── ۴) گسترش چشمگیر ردهٔ B، هم‌بیانی CD5/CD23، یا گسترش پلاسماسل‌ها ──
  const cd19 = byId.CD19;
  const cd20 = byId.CD20;
  const cd5 = byId.CD5;
  const cd23 = byId.CD23;
  const cd138 = byId.CD138;
  const bExpanded = (cd19?.parsed?.state === "num" && !cd19.parsed.censoredLt && cd19.parsed.value >= 60)
    || (cd20?.parsed?.state === "num" && !cd20.parsed.censoredLt && cd20.parsed.value >= 60);
  const cllLikeCoexpr = (
    (cd19?.parsed?.state === "num" && !cd19.parsed.censoredLt && cd19.parsed.value >= 20) || isPositiveState(cd19?.parsed)
  ) && (
    ((cd5?.parsed?.state === "num" && !cd5.parsed.censoredLt && cd5.parsed.value >= 20) || isPositiveState(cd5?.parsed))
    && ((cd23?.parsed?.state === "num" && !cd23.parsed.censoredLt && cd23.parsed.value >= 20) || isPositiveState(cd23?.parsed))
  );
  const plasmaExpanded = (cd138?.parsed?.state === "num" && !cd138.parsed.censoredLt && cd138.parsed.value >= 10)
    || isPositiveState(cd138?.parsed);

  // ── ۵) تعیین فوریت یکنواخت (monotonic: routine < this_week < soon) ──
  let urgency = "routine";
  if (blastHigh.length > 0) {
    urgency = "soon";
  } else if (blastIncreased.length > 0 || klRestricted || plasmaExpanded || bExpanded || cllLikeCoexpr || cd4cd8Severe) {
    urgency = "this_week";
  }

  return {
    urgency,
    blastHigh,
    blastIncreased,
    blastNeg,
    klRatio,
    klRestricted,
    cd4cd8Ratio,
    cd4cd8Severe,
    bExpanded,
    cllLikeCoexpr,
    plasmaExpanded,
    byGroup: {
      immature: markers.filter((m) => m.group === "immature" || m.group === "backbone"),
      b_cell: markers.filter((m) => m.group === "b_cell"),
      light_chain: markers.filter((m) => m.group === "light_chain"),
      t_nk: markers.filter((m) => m.group === "t_nk"),
      myeloid: markers.filter((m) => m.group === "myeloid"),
      plasma: markers.filter((m) => m.group === "plasma"),
      other: markers.filter((m) => m.group === "other"),
    },
    populations,
    unreadable: markers.filter((m) => m.parsed.state === "unreadable"),
  };
}
