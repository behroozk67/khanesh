// ============================================================
// تاکسونومی جامع و ابزارهای کمکی «تازه‌های دنیای آزمایشگاه»
// همگام با khanesh-server/articleDepartments.js
// ============================================================

export const ARTICLE_DEPARTMENTS = [
  {
    id: "technology",
    title: "فناوری، تجهیزات و هوش مصنوعی آزمایشگاهی",
    shortTitle: "فناوری و تجهیزات",
    en: "Lab Tech, Automation & AI",
    description:
      "دستگاه‌ها و آنالایزرهای جدید، اتوماسیون کامل (TLA)، تست‌های کنار بیمار (POCT)، تشخیص سریع، هوش مصنوعی و سیستم‌های اطلاعات آزمایشگاهی",
    spotlight: true,
    subcategories: [
      { id: "lab-equipment", title: "تجهیزات آزمایشگاهی", en: "Laboratory Equipment" },
      { id: "lab-automation", title: "اتوماسیون آزمایشگاه", en: "Lab Automation (TLA)" },
      { id: "rapid-diagnostics", title: "تشخیص سریع", en: "Rapid Diagnostics" },
      { id: "poct", title: "تست‌های کنار بیمار (POCT)", en: "Point-of-Care Testing" },
      { id: "ai-diagnostics", title: "هوش مصنوعی", en: "AI in Lab Medicine" },
      { id: "lis", title: "سیستم‌های اطلاعات آزمایشگاهی", en: "LIS & Informatics" },
    ],
  },
  {
    id: "hematology",
    title: "هماتولوژی و انعقاد",
    shortTitle: "هماتولوژی و انعقاد",
    en: "Hematology & Coagulation",
    description: "شمارش سلول‌های خون (CBC)، کم‌خونی‌ها، اختلالات انعقادی و ایمونوهماتولوژی",
    subcategories: [
      { id: "anemia-iron", title: "کم‌خونی و متابولیسم آهن", en: "Anemia & Iron" },
      { id: "coagulation", title: "انعقاد و هموستاز", en: "Coagulation & Hemostasis" },
      { id: "blood-bank", title: "بانک خون و ایمونوهماتولوژی", en: "Immunohematology" },
      { id: "hematopathology", title: "مورفولوژی و هماتوپاتولوژی", en: "Hematopathology" },
    ],
  },
  {
    id: "biochemistry",
    title: "بیوشیمی بالینی",
    shortTitle: "بیوشیمی بالینی",
    en: "Clinical Biochemistry",
    description: "قند و دیابت، پروفایل چربی و قلب، آنزیم‌های کبدی، عملکرد کلیه و الکترولیت‌ها",
    subcategories: [
      { id: "diabetes-glucose", title: "قند و دیابت", en: "Diabetes & Glycemia" },
      { id: "lipids-cardiac", title: "چربی‌ها و نشانگرهای قلبی", en: "Lipids & Cardiac Markers" },
      { id: "liver-gi", title: "کبد و گوارش", en: "Liver & GI Biochemistry" },
      { id: "renal-electrolytes", title: "کلیه، الکترولیت و گازهای خون", en: "Renal & Electrolytes" },
    ],
  },
  {
    id: "endocrinology",
    title: "هورمون‌شناسی و غدد",
    shortTitle: "هورمون و غدد",
    en: "Endocrinology & Hormones",
    description: "تیروئید، هورمون‌های باروری و آدرنال، ویتامین‌ها و نشانگرهای استخوانی",
    subcategories: [
      { id: "thyroid", title: "تیروئید و پاراتیروئید", en: "Thyroid & Parathyroid" },
      { id: "reproductive", title: "باروری و هورمون‌های جنسی", en: "Reproductive Endocrinology" },
      { id: "vitamins-bone", title: "ویتامین‌ها و متابولیسم استخوان", en: "Vitamins & Bone" },
      { id: "adrenal-pituitary", title: "آدرنال و هیپوفیز", en: "Adrenal & Pituitary" },
    ],
  },
  {
    id: "immunology",
    title: "ایمونولوژی و سرولوژی",
    shortTitle: "ایمونولوژی و سرولوژی",
    en: "Immunology & Serology",
    description: "بیماری‌های خودایمنی، آلرژی، تومورمارکرها و تست‌های سرولوژیک",
    subcategories: [
      { id: "autoimmune", title: "خودایمنی و روماتولوژی", en: "Autoimmune & Rheumatology" },
      { id: "allergy", title: "آلرژی و ایمونوگلوبولین‌ها", en: "Allergy & IgE" },
      { id: "tumor-markers", title: "نشانگرهای توموری", en: "Tumor Markers" },
      { id: "infectious-serology", title: "سرولوژی عفونی", en: "Infectious Serology" },
    ],
  },
  {
    id: "microbiology",
    title: "میکروب‌شناسی، ویروس‌شناسی و انگل‌شناسی",
    shortTitle: "میکروب و عفونت",
    en: "Microbiology & Virology",
    description: "باکتری‌شناسی، ویروس‌شناسی، انگل‌شناسی، قارچ‌شناسی، مقاومت آنتی‌میکروبی و روش‌های تشخیص عفونت",
    subcategories: [
      { id: "bacteriology", title: "باکتری‌شناسی", en: "Bacteriology" },
      { id: "virology", title: "ویروس‌شناسی", en: "Virology" },
      { id: "parasitology", title: "انگل‌شناسی", en: "Parasitology" },
      { id: "mycology", title: "قارچ‌شناسی", en: "Mycology" },
      { id: "amr", title: "مقاومت آنتی‌میکروبی", en: "Antimicrobial Resistance" },
      { id: "infection-diagnostics", title: "روش‌های تشخیص عفونت", en: "Infection Diagnostics" },
    ],
  },
  {
    id: "urinalysis",
    title: "ادرار و مایعات بدن",
    shortTitle: "ادرار و مایعات",
    en: "Urinalysis & Body Fluids",
    description: "آنالیز کامل ادرار، بررسی مدفوع، مایع مغزی-نخاعی و سایر مایعات بدن",
    subcategories: [
      { id: "urine-analysis", title: "آنالیز ادرار", en: "Urinalysis" },
      { id: "stool-exam", title: "بررسی مدفوع", en: "Stool Examination" },
      { id: "body-fluids", title: "مایعات بیولوژیک و CSF", en: "CSF & Body Fluids" },
    ],
  },
  {
    id: "molecular",
    title: "تشخیص مولکولی، ژنتیک و پاتولوژی",
    shortTitle: "مولکولی و پاتولوژی",
    en: "Molecular, Genetics & Pathology",
    description: "تشخیص مولکولی، ژنتیک پزشکی، پاتولوژی، سیتولوژی، بیوپسی مایع و توالی‌یابی نسل جدید (NGS)",
    subcategories: [
      { id: "molecular-testing", title: "تشخیص مولکولی", en: "Molecular Diagnostics" },
      { id: "medical-genetics", title: "ژنتیک پزشکی", en: "Medical Genetics" },
      { id: "pathology", title: "پاتولوژی", en: "Pathology" },
      { id: "cytology", title: "سیتولوژی", en: "Cytology" },
      { id: "liquid-biopsy", title: "بیوپسی مایع", en: "Liquid Biopsy" },
      { id: "ngs", title: "توالی‌یابی نسل جدید", en: "Next-Generation Sequencing" },
    ],
  },
  {
    id: "quality",
    title: "کنترل کیفی و خطاهای پیش‌تحلیلی",
    shortTitle: "کنترل کیفی",
    en: "Quality Control & Pre-analytical",
    description: "نمونه‌گیری، تداخلات دارویی و تحلیلی، استانداردهای ISO 15189 و CLSI",
    subcategories: [
      { id: "preanalytical", title: "خطاهای پیش‌تحلیلی و نمونه‌گیری", en: "Pre-analytical Errors" },
      { id: "interferences", title: "تداخلات دارویی و تحلیلی", en: "Analytical Interferences" },
      { id: "qc-standards", title: "کنترل کیفی و استانداردها", en: "QC & ISO/CLSI" },
    ],
  },
];

// ۵ نوع محتوای استاندارد (بدون تبدیل شدن به دسته‌های اصلی جدید)
export const CONTENT_TYPES = [
  { id: "guideline-update", title: "تغییرات گایدلاین‌ها" },
  { id: "diagnostic-method", title: "روش‌های نوین تشخیصی" },
  { id: "errors-interference", title: "خطاها و محدودیت‌های آزمایشگاهی" },
  { id: "equipment-review", title: "تجهیزات و فناوری" },
  { id: "general-education", title: "آموزش عمومی" },
];

const LEGACY_CONTENT_TYPE_LABELS = {
  "research-update": "روش‌های نوین تشخیصی",
  "specialist-education": "روش‌های نوین تشخیصی",
  "lab-case": "خطاها و محدودیت‌های آزمایشگاهی",
  "review-article": "آموزش عمومی",
};

export const AUDIENCE_LEVELS = [
  { id: "public", title: "عموم مردم و بیماران" },
  { id: "students", title: "دانشجویان علوم پزشکی" },
  { id: "lab-specialists", title: "کارشناسان علوم آزمایشگاهی" },
  { id: "physicians", title: "پزشکان و متخصصان" },
];

export const EQUIPMENT_CATEGORIES = [
  { id: "new-device", title: "دستگاه جدید" },
  { id: "new-kit", title: "کیت جدید" },
  { id: "new-panel", title: "پنل جدید" },
  { id: "software-upgrade", title: "ارتقای نرم‌افزاری" },
  { id: "research-tech", title: "فناوری تحقیقاتی" },
];

export const DATE_RANGES = [
  { id: "all", title: "همهٔ زمان‌ها" },
  { id: "7d", title: "۷ روز اخیر" },
  { id: "30d", title: "۳۰ روز اخیر" },
  { id: "90d", title: "۳ ماه اخیر" },
  { id: "365d", title: "یک سال اخیر" },
];

export const DEPARTMENT_MAP = new Map(ARTICLE_DEPARTMENTS.map((d) => [d.id, d]));
export const CONTENT_TYPE_MAP = new Map(CONTENT_TYPES.map((c) => [c.id, c]));
export const AUDIENCE_LEVEL_MAP = new Map(AUDIENCE_LEVELS.map((a) => [a.id, a]));
export const EQUIPMENT_CATEGORY_MAP = new Map(EQUIPMENT_CATEGORIES.map((e) => [e.id, e]));

export function deptById(id) {
  return DEPARTMENT_MAP.get(id) || null;
}

export function subcatById(deptId, subId) {
  const d = deptById(deptId);
  if (!d || !subId) return null;
  return (d.subcategories || []).find((s) => s.id === subId) || null;
}

export function contentTypeLabel(id) {
  return CONTENT_TYPE_MAP.get(id)?.title || LEGACY_CONTENT_TYPE_LABELS[id] || "";
}

export function audienceLabel(id) {
  return AUDIENCE_LEVEL_MAP.get(id)?.title || "";
}

export function equipmentCategoryLabel(id) {
  return EQUIPMENT_CATEGORY_MAP.get(id)?.title || "";
}

export function formatFaDate(iso) {
  if (!iso) return "";
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(dt);
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function toFaCount(n) {
  return String(n ?? 0).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
}

/**
 * تجزیهٔ امن و ساختارمند متن مقاله به بلوک‌ها:
 *  - ## و ### (با شناسه برای فهرست مطالب)
 *  - فهرست بولت (- / •) و شماره‌دار (1. )
 *  - جدول مقایسه‌ای Markdown (| ستون | ستون |)
 *  - جعبهٔ نکته (> نکته: یا > [!NOTE]) و هشدار تفسیری (> هشدار: یا > [!WARNING])
 *  - پاراگراف
 */
export function parseArticleBlocks(text) {
  const rawBlocks = String(text || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  let secIdx = 0;
  return rawBlocks.map((block) => {
    if (block.startsWith("## ")) {
      secIdx += 1;
      return { type: "h2", id: `sec-${secIdx}`, text: block.slice(3).trim() };
    }
    if (block.startsWith("### ")) {
      secIdx += 1;
      return { type: "h3", id: `sec-${secIdx}`, text: block.slice(4).trim() };
    }

    // تصویر علمی داخلی: ![زیرنویس و متن جایگزین](/api/articles/media/...)
    const imgMatch = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(block);
    if (imgMatch) {
      const src = imgMatch[2].trim();
      if (src.startsWith("/api/articles/media/") || src.startsWith("/lab/") || /^https?:\/\//i.test(src)) {
        return { type: "image", alt: imgMatch[1].trim(), src };
      }
    }

    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);

    // جدول Markdown
    if (
      lines.length >= 2 &&
      lines[0].startsWith("|") &&
      lines[0].endsWith("|") &&
      /^\|[\s:|-]+\|$/.test(lines[1])
    ) {
      const splitRow = (line) =>
        line.slice(1, -1).split("|").map((cell) => cell.trim());
      return {
        type: "table",
        head: splitRow(lines[0]),
        rows: lines.slice(2).filter((l) => l.startsWith("|")).map(splitRow),
      };
    }

    // جعبه نکته علمی یا هشدار تفسیری
    if (lines.every((l) => l.startsWith(">"))) {
      const joined = lines.map((l) => l.replace(/^>\s?/, "")).join("\n").trim();
      const isWarn = /^(\[!WARNING\]|هشدار\s*:)/i.test(joined);
      const clean = joined.replace(/^(\[!(?:NOTE|WARNING)\]|نکته\s*:|هشدار\s*:)\s*/i, "");
      return { type: isWarn ? "warning" : "note", text: clean };
    }

    // فهرست بولت
    if (lines.length && lines.every((l) => l.startsWith("- ") || l.startsWith("• "))) {
      return { type: "ul", items: lines.map((l) => l.slice(2).trim()) };
    }

    // فهرست شماره‌دار
    if (lines.length && lines.every((l) => /^\d+\.\s+/.test(l))) {
      return { type: "ol", items: lines.map((l) => l.replace(/^\d+\.\s+/, "").trim()) };
    }

    return { type: "p", text: block };
  });
}
