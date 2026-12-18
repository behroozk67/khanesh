// ============================================================
// تاکسونومی جامع بخش «تازه‌های دنیای آزمایشگاه» — منبع واحد بک‌اند
// همگام با khanesh/src/articleDepartments.js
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

// ۵ نوع محتوای اصلی (همگام با بخش ۴ مشخصات) — بدون ایجاد دسته‌های موازی
export const CONTENT_TYPES = [
  { id: "guideline-update", title: "تغییرات گایدلاین‌ها" },
  { id: "diagnostic-method", title: "روش‌های نوین تشخیصی" },
  { id: "errors-interference", title: "خطاها و محدودیت‌های آزمایشگاهی" },
  { id: "equipment-review", title: "تجهیزات و فناوری" },
  { id: "general-education", title: "آموزش عمومی" },
];

// نگاشت سازگاریِ عقب‌رو برای شناسه‌های پیشینِ نوع محتوا در ورود JSON/Markdown
const LEGACY_CONTENT_TYPE_MAP = {
  "research-update": "diagnostic-method",
  "specialist-education": "diagnostic-method",
  "lab-case": "errors-interference",
  "review-article": "general-education",
};

export function normalizeContentType(id) {
  const s = String(id || "").trim();
  if (CONTENT_TYPE_MAP.has(s)) return s;
  if (LEGACY_CONTENT_TYPE_MAP[s]) return LEGACY_CONTENT_TYPE_MAP[s];
  return null;
}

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

export const DEPARTMENT_MAP = new Map(ARTICLE_DEPARTMENTS.map((d) => [d.id, d]));
export const CONTENT_TYPE_MAP = new Map(CONTENT_TYPES.map((c) => [c.id, c]));
export const AUDIENCE_LEVEL_MAP = new Map(AUDIENCE_LEVELS.map((a) => [a.id, a]));
export const EQUIPMENT_CATEGORY_MAP = new Map(EQUIPMENT_CATEGORIES.map((e) => [e.id, e]));

export function isValidDepartment(id) {
  return typeof id === "string" && DEPARTMENT_MAP.has(id);
}

export function isValidSubcategory(deptId, subId) {
  if (!subId) return true;
  const dept = DEPARTMENT_MAP.get(deptId);
  if (!dept) return false;
  return (dept.subcategories || []).some((s) => s.id === subId);
}

export function isValidContentType(id) {
  return normalizeContentType(id) !== null;
}

export function isValidAudienceLevel(id) {
  return typeof id === "string" && AUDIENCE_LEVEL_MAP.has(id);
}

/**
 * یکسان‌سازی متن فارسی/عربی/اعداد برای جست‌وجوی مقاوم (هم‌تراز با khanesh/src/testSearch.js).
 */
export function normFaSearch(x) {
  return String(x ?? "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ة/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u200c\u200f\u200e\s]+/g, " ")
    .trim()
    .toLowerCase();
}

export function makeArticleSlug(rawSlug, title) {
  const candidate = String(rawSlug || "").trim();
  const base = candidate || String(title || "").trim();
  const cleaned = base
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]+/g, "-")
    .replace(/[^a-z0-9\u0600-\u06ff-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 96);
  return cleaned || `article-${Date.now().toString(36)}`;
}

export function estimateReadMinutes(...parts) {
  const text = parts.filter(Boolean).join(" ").trim();
  if (!text) return 2;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(35, Math.round(words / 180) || 1));
}

/**
 * تجزیهٔ Markdown دارای Frontmatter ساده (--- ... ---) برای ورود سریع مقاله روزانه.
 */
export function parseMarkdownArticle(mdText) {
  const raw = String(mdText || "").replace(/\r\n/g, "\n").trim();
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) return { error: "قالب Markdown باید با بلوک --- در ابتدا (Frontmatter) شروع شود." };

  const metaLines = m[1].split("\n");
  const body = m[2].trim();
  const meta = {};
  let currentKey = null;

  for (const line of metaLines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const listItem = /^\s*-\s+(.+)$/.exec(line);
    if (listItem && currentKey) {
      if (!Array.isArray(meta[currentKey])) meta[currentKey] = [];
      meta[currentKey].push(listItem[1].trim().replace(/^["']|["']$/g, ""));
      continue;
    }
    const kv = /^([a-zA-Z0-9_]+)\s*:\s*(.*)$/.exec(line);
    if (kv) {
      currentKey = kv[1].trim();
      const val = kv[2].trim();
      if (!val) {
        meta[currentKey] = [];
      } else if (val.startsWith("[") && val.endsWith("]")) {
        meta[currentKey] = val
          .slice(1, -1)
          .split(",")
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
      } else if (val === "true" || val === "false") {
        meta[currentKey] = val === "true";
      } else {
        meta[currentKey] = val.replace(/^["']|["']$/g, "");
      }
    }
  }

  return {
    article: {
      department: meta.department || meta.category || "biochemistry",
      subcategory: meta.subcategory || "",
      content_type: meta.content_type || meta.contentType || "research-update",
      audience_level: meta.audience_level || meta.audienceLevel || "public",
      title: meta.title || "",
      slug: meta.slug || "",
      summary: meta.summary || meta.excerpt || "",
      body,
      key_points: Array.isArray(meta.key_points || meta.keyPoints) ? (meta.key_points || meta.keyPoints) : [],
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      related_tests: Array.isArray(meta.related_tests || meta.relatedTests) ? (meta.related_tests || meta.relatedTests) : [],
      lab_impact: meta.lab_impact || "",
      specialist_note: meta.specialist_note || "",
      limitations: meta.limitations || "",
      evidence_grade: meta.evidence_grade || "",
      conclusion: meta.conclusion || "",
      source_name: meta.source_name || "",
      source_year: meta.source_year || "",
      source_url: meta.source_url || "",
      doi: meta.doi || "",
      pmid: meta.pmid || "",
      cover_image: meta.cover_image || meta.coverImage || "",
      cover_alt: meta.cover_alt || meta.coverImageAlt || "",
      author_name: meta.author_name || meta.author || "",
      reviewer_name: meta.reviewer_name || meta.reviewer || "",
      seo_title: meta.seo_title || meta.seoTitle || "",
      meta_description: meta.meta_description || meta.metaDescription || "",
      featured: Boolean(meta.featured),
      status: meta.status || "published",
      published_at: meta.published_at || meta.publishedAt || undefined,
      scheduled_at: meta.scheduled_at || meta.scheduledAt || undefined,
    },
  };
}
