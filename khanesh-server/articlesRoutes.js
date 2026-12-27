// ============================================================
// آزمایار اپ — مسیرهای «تازه‌های دنیای آزمایشگاه»
// API عمومی + پنل مدیریت + ورود گروهی JSON/Markdown + پیش‌رندر زندهٔ SEO + Sitemap
// ============================================================
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID, createHash, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { optionalUser, normalizePhone, AUTH_REQUIRED } from "./auth.js";
import {
  listArticles,
  getArticleBySlug,
  getArticleById,
  getArticleDepartmentCounts,
  createArticle,
  updateArticle,
  deleteArticle,
} from "./database.js";
import {
  ARTICLE_DEPARTMENTS,
  CONTENT_TYPES,
  AUDIENCE_LEVELS,
  DEPARTMENT_MAP,
  CONTENT_TYPE_MAP,
  AUDIENCE_LEVEL_MAP,
  EQUIPMENT_CATEGORY_MAP,
  isValidDepartment,
  isValidSubcategory,
  isValidContentType,
  normalizeContentType,
  isValidAudienceLevel,
  makeArticleSlug,
  estimateReadMinutes,
  parseMarkdownArticle,
} from "./articleDepartments.js";

const BRAND_FA = "آزمایار اپ";
const SITE_ORIGIN = (process.env.SITE_ORIGIN || "https://azmayarapp.ir").replace(/\/$/, "");
const OG_DEFAULT = `${SITE_ORIGIN}/og-image.png`;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const DEV_JWT_FALLBACK = "super-secret-key-for-labmate-dev-only";

function adminJwtSecret() {
  return process.env.ARTICLE_ADMIN_JWT_SECRET || process.env.JWT_SECRET || DEV_JWT_FALLBACK;
}

function sha256Buf(str) {
  return createHash("sha256").update(String(str || ""), "utf8").digest();
}

export function verifyAdminPassword(candidate, expected = process.env.ARTICLE_ADMIN_PASSWORD) {
  const exp = String(expected || "");
  if (!exp || exp.length < 8) return false;
  const cand = String(candidate || "");
  if (!cand) return false;
  return timingSafeEqual(sha256Buf(cand), sha256Buf(exp));
}

function readAdminTokenPayload(req) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return null;
  const token = h.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    const payload = jwt.verify(token, adminJwtSecret());
    return payload && payload.role === "article_admin" ? payload : null;
  } catch {
    return null;
  }
}

function mediaDir() {
  if (process.env.ARTICLE_MEDIA_DIR) return process.env.ARTICLE_MEDIA_DIR;
  const dbDir = process.env.DB_FILE ? path.dirname(process.env.DB_FILE) : process.cwd();
  return path.join(dbDir, "uploads", "articles");
}

function webDistDir() {
  if (process.env.WEB_DIST_DIR) return process.env.WEB_DIST_DIR;
  const prod = "/opt/khanesh/web";
  if (fs.existsSync(path.join(prod, "index.html"))) return prod;
  return path.resolve(process.cwd(), "../khanesh/dist");
}

export function isArticleAdmin(user, env = process.env, authRequired = AUTH_REQUIRED) {
  if (!authRequired) return true;
  const mine = user && !user.anonymous ? normalizePhone(user.phone) : null;
  if (!mine) return false;
  const raw = env.ARTICLE_ADMIN_PHONES || env.ADMIN_PHONES || env.PAYMENT_EXEMPT_PHONES || "";
  if (!raw.trim()) return false;
  return String(raw)
    .split(",")
    .map((p) => normalizePhone(p))
    .filter(Boolean)
    .includes(mine);
}

async function resolveAdminSession(req) {
  // ۱. توکنِ اختصاصی رمز مدیریت مقالات (کاملاً جدا از حساب کاربری بیماران)
  if (readAdminTokenPayload(req)) return { ok: true, mode: "password" };

  // ۲. در توسعهٔ محلی وقتی هم AUTH_REQUIRED خاموش است و هم رمز مدیریت ست نشده
  if (!AUTH_REQUIRED && !process.env.ARTICLE_ADMIN_PASSWORD) {
    return { ok: true, mode: "dev" };
  }

  // ۳. سازگاری عقب‌رو با شمارهٔ ادمین احراز هویت‌شده با پیامک
  const user = await optionalUser(req);
  if (user && !user.anonymous && isArticleAdmin(user)) {
    return { ok: true, mode: "phone", phone: user.phone };
  }
  return { ok: false, hasUser: Boolean(user && !user.anonymous), phone: user?.phone || null };
}

async function requireArticleAdminAuth(req, res, next) {
  try {
    const sess = await resolveAdminSession(req);
    if (sess.ok) {
      req.articleAdmin = sess;
      return next();
    }
    if (sess.hasUser) {
      return res.status(403).json({ error: "دسترسی مدیریت مقالات فقط برای مدیر سامانه فعال است." });
    }
    return res.status(401).json({ error: "برای ورود به پنل مدیریت مقالات، رمز مدیریت را وارد کنید." });
  } catch (err) {
    console.error("[ARTICLE ADMIN AUTH ERROR]", err?.message || err);
    return res.status(500).json({ error: "خطا در بررسی دسترسی مدیریت." });
  }
}

function safeHttpUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\/\S+$/i.test(s)) return s.slice(0, 600);
  return null;
}

function safeCoverUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("/api/articles/media/") || s.startsWith("/lab/")) return s.slice(0, 400);
  if (/^https?:\/\/\S+$/i.test(s)) return s.slice(0, 600);
  return null;
}

function safeIsoDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

function sanitizeStringArray(raw, { max = 20, maxLen = 160 } = {}) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : String(raw).split(/\n|،|,/);
  const out = [];
  for (const item of arr) {
    const s = String(item || "").trim().slice(0, maxLen);
    if (s && !out.includes(s)) {
      out.push(s);
      if (out.length >= max) break;
    }
  }
  return out;
}

function sanitizeRelatedTests(raw) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : String(raw).split(",");
  const out = [];
  for (const item of arr) {
    const k = String(item || "").trim().toLowerCase();
    if (/^[a-z0-9_-]{1,80}$/.test(k) && !out.includes(k)) {
      out.push(k);
      if (out.length >= 20) break;
    }
  }
  return out;
}

function sanitizeSources(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const url = safeHttpUrl(item.url);
    if (url === null) return null;
    const entry = {
      title: String(item.title || "").trim().slice(0, 260),
      organization: String(item.organization || "").trim().slice(0, 180),
      year: String(item.year || "").trim().slice(0, 20),
      publishedDate: String(item.publishedDate || "").trim().slice(0, 40),
      doi: String(item.doi || "").trim().slice(0, 140),
      pmid: String(item.pmid || "").trim().slice(0, 40),
      url,
    };
    if (entry.title || entry.organization || entry.url || entry.doi || entry.pmid) {
      out.push(entry);
      if (out.length >= 25) break;
    }
  }
  return out;
}

function sanitizeGuidelineData(raw) {
  if (!raw || typeof raw !== "object") return null;
  const officialUrl = safeHttpUrl(raw.officialUrl);
  if (officialUrl === null) return { error: "لینک سند رسمی دستورالعمل باید با http:// یا https:// شروع شود." };
  const clean = {
    organization: String(raw.organization || "").trim().slice(0, 180),
    guidelineTitle: String(raw.guidelineTitle || "").trim().slice(0, 260),
    newVersionDate: String(raw.newVersionDate || "").trim().slice(0, 60),
    prevVersion: String(raw.prevVersion || "").trim().slice(0, 120),
    previousRecommendation: String(raw.previousRecommendation || "").trim().slice(0, 3000),
    newRecommendation: String(raw.newRecommendation || "").trim().slice(0, 3000),
    reasonForChange: String(raw.reasonForChange || "").trim().slice(0, 3000),
    targetPopulation: String(raw.targetPopulation || "").trim().slice(0, 1000),
    officialEvidenceGrade: String(raw.officialEvidenceGrade || "").trim().slice(0, 400),
    editorialNote: String(raw.editorialNote || "").trim().slice(0, 2000),
    labWorkflowImpact: String(raw.labWorkflowImpact || "").trim().slice(0, 2000),
    interpretationImpact: String(raw.interpretationImpact || "").trim().slice(0, 2000),
    officialUrl,
  };
  const hasAny = Object.values(clean).some(Boolean);
  return { value: hasAny ? clean : null };
}

function sanitizeEquipmentData(raw) {
  if (!raw || typeof raw !== "object") return null;
  const prodCat = String(raw.productCategory || "").trim();
  const clean = {
    productCategory: EQUIPMENT_CATEGORY_MAP.has(prodCat) ? prodCat : "",
    deviceName: String(raw.deviceName || "").trim().slice(0, 200),
    manufacturer: String(raw.manufacturer || "").trim().slice(0, 180),
    releaseDate: String(raw.releaseDate || "").trim().slice(0, 60),
    diagnosticUse: String(raw.diagnosticUse || "").trim().slice(0, 1500),
    technology: String(raw.technology || "").trim().slice(0, 1500),
    sampleType: String(raw.sampleType || "").trim().slice(0, 500),
    turnaroundTime: String(raw.turnaroundTime || "").trim().slice(0, 300),
    throughput: String(raw.throughput || "").trim().slice(0, 300),
    analyticalPerformance: String(raw.analyticalPerformance || "").trim().slice(0, 2500),
    advantages: String(raw.advantages || "").trim().slice(0, 2500),
    limitations: String(raw.limitations || "").trim().slice(0, 2500),
    diffFromPrevGen: String(raw.diffFromPrevGen || "").trim().slice(0, 2000),
    regulatoryStatus: String(raw.regulatoryStatus || "").trim().slice(0, 500),
    manufacturerClaims: String(raw.manufacturerClaims || "").trim().slice(0, 2000),
    independentEvidence: String(raw.independentEvidence || "").trim().slice(0, 2500),
  };
  const hasAny = Object.values(clean).some(Boolean);
  return { value: hasAny ? clean : null };
}

export function validateArticlePayload(body, { partial = false, existingDept = null } = {}) {
  const b = body || {};
  const errors = [];

  // نگاشت فیلدهای استاندارد JSON (پشتیبانی از نام‌های انگلیسی و snake_case)
  const rawDept = b.department ?? b.category;
  const rawSummary = b.summary ?? b.excerpt;
  const rawBody = b.body ?? b.content;
  const rawContentType = b.content_type ?? b.contentType;
  const rawAudience = b.audience_level ?? b.audienceLevel;
  const rawKeyPoints = b.key_points ?? b.keyPoints;
  const rawCoverImage = b.cover_image ?? b.coverImage;
  const rawCoverThumb = b.cover_thumb ?? b.coverThumb;
  const rawCoverAlt = b.cover_alt ?? b.coverImageAlt;
  const rawRelatedTests = b.related_tests ?? b.relatedTests;
  const rawRelatedArticles = b.related_articles ?? b.relatedArticles;
  const rawAuthor = b.author_name ?? b.author;
  const rawReviewer = b.reviewer_name ?? b.reviewer;
  const rawSeoTitle = b.seo_title ?? b.seoTitle;
  const rawMetaDesc = b.meta_description ?? b.metaDescription;
  const rawPublishedAt = b.published_at ?? b.publishedAt;
  const rawSourcePubAt = b.source_published_at ?? b.sourcePublishedAt;
  const rawScheduledAt = b.scheduled_at ?? b.scheduledAt;

  const title = b.title !== undefined ? String(b.title).trim().slice(0, 220) : undefined;
  const summary = rawSummary !== undefined ? String(rawSummary).trim().slice(0, 900) : undefined;
  const contentBody = rawBody !== undefined ? String(rawBody).trim().slice(0, 50000) : undefined;
  const department = rawDept !== undefined ? String(rawDept).trim() : undefined;
  const effectiveDept = department || existingDept;

  if (!partial || title !== undefined) {
    if (!title || title.length < 4) errors.push("عنوان مقاله باید دست‌کم ۴ نویسه باشد.");
  }
  if (!partial || summary !== undefined) {
    if (!summary || summary.length < 10) errors.push("خلاصهٔ کوتاه مقاله را وارد کنید.");
  }
  if (!partial || contentBody !== undefined) {
    if (!contentBody || contentBody.length < 20) errors.push("متن اصلی مقاله باید دست‌کم ۲۰ نویسه باشد.");
  }
  if (!partial || department !== undefined) {
    if (!isValidDepartment(department)) errors.push("بخش آزمایشگاه انتخاب‌شده معتبر نیست.");
  }
  if (b.subcategory !== undefined && b.subcategory !== "" && effectiveDept) {
    if (!isValidSubcategory(effectiveDept, String(b.subcategory).trim())) {
      errors.push("زیرشاخهٔ انتخاب‌شده با دستهٔ اصلی همخوانی ندارد.");
    }
  }
  if (rawContentType !== undefined && !isValidContentType(String(rawContentType).trim())) {
    errors.push("نوع محتوای انتخاب‌شده معتبر نیست.");
  }
  if (rawAudience !== undefined && !isValidAudienceLevel(String(rawAudience).trim())) {
    errors.push("سطح مخاطب انتخاب‌شده معتبر نیست.");
  }

  let sourceUrl;
  if (b.source_url !== undefined) {
    sourceUrl = safeHttpUrl(b.source_url);
    if (sourceUrl === null) errors.push("لینک منبع باید با http:// یا https:// شروع شود.");
  }

  let coverImage;
  if (rawCoverImage !== undefined) {
    coverImage = safeCoverUrl(rawCoverImage);
    if (coverImage === null) errors.push("آدرس تصویر کاور معتبر نیست.");
  }

  let coverThumb;
  if (rawCoverThumb !== undefined) {
    coverThumb = safeCoverUrl(rawCoverThumb);
    if (coverThumb === null) errors.push("آدرس تصویر بندانگشتی معتبر نیست.");
  }

  let sources;
  if (b.sources !== undefined) {
    sources = sanitizeSources(b.sources);
    if (sources === null) errors.push("یکی از لینک‌های منابع علمی نامعتبر است (باید http یا https باشد).");
  }

  let guidelineData;
  if (b.guideline_data !== undefined) {
    const g = sanitizeGuidelineData(b.guideline_data);
    if (g?.error) errors.push(g.error);
    else guidelineData = g ? g.value : null;
  }

  let equipmentData;
  if (b.equipment_data !== undefined) {
    const eq = sanitizeEquipmentData(b.equipment_data);
    equipmentData = eq ? eq.value : null;
  }

  let publishedAt;
  if (rawPublishedAt !== undefined && rawPublishedAt !== "") {
    publishedAt = safeIsoDate(rawPublishedAt);
    if (publishedAt === null) errors.push("تاریخ انتشار معتبر نیست.");
  }

  let scheduledAt;
  if (rawScheduledAt !== undefined && rawScheduledAt !== "") {
    scheduledAt = safeIsoDate(rawScheduledAt);
    if (scheduledAt === null) errors.push("تاریخ زمان‌بندی انتشار معتبر نیست.");
  }

  const allowedStatus = new Set(["published", "draft", "scheduled"]);
  const status = b.status !== undefined
    ? (allowedStatus.has(b.status) ? b.status : null)
    : (partial ? undefined : "published");
  if (status === null) errors.push("وضعیت انتشار باید published، draft یا scheduled باشد.");
  if (status === "scheduled" && !scheduledAt && !partial) {
    errors.push("برای انتشار زمان‌بندی‌شده باید تاریخ و ساعت انتشار مشخص شود.");
  }

  if (errors.length) return { error: errors[0], errors };

  const data = {};
  if (!partial || b.slug !== undefined) data.slug = makeArticleSlug(b.slug, title);
  if (department !== undefined) data.department = department;
  if (b.subcategory !== undefined) data.subcategory = String(b.subcategory || "").trim();
  if (rawContentType !== undefined) data.content_type = normalizeContentType(rawContentType) || "general-education";
  if (rawAudience !== undefined) data.audience_level = String(rawAudience).trim();
  if (b.tags !== undefined) data.tags = sanitizeStringArray(b.tags, { max: 15, maxLen: 60 });
  if (title !== undefined) data.title = title;
  if (summary !== undefined) data.summary = summary;
  if (rawKeyPoints !== undefined) data.key_points = sanitizeStringArray(rawKeyPoints, { max: 10, maxLen: 260 });
  if (contentBody !== undefined) data.body = contentBody;
  if (b.lab_impact !== undefined) data.lab_impact = String(b.lab_impact).trim().slice(0, 10000);
  if (b.specialist_note !== undefined) data.specialist_note = String(b.specialist_note).trim().slice(0, 10000);
  if (b.limitations !== undefined) data.limitations = String(b.limitations).trim().slice(0, 8000);
  if (b.evidence_grade !== undefined) data.evidence_grade = String(b.evidence_grade).trim().slice(0, 2000);
  if (b.conclusion !== undefined) data.conclusion = String(b.conclusion).trim().slice(0, 6000);
  if (guidelineData !== undefined) data.guideline_data = guidelineData;
  if (equipmentData !== undefined) data.equipment_data = equipmentData;
  if (sources !== undefined) data.sources = sources;
  if (b.source_name !== undefined) data.source_name = String(b.source_name).trim().slice(0, 180);
  if (b.source_year !== undefined) data.source_year = String(b.source_year).trim().slice(0, 20);
  if (sourceUrl !== undefined) data.source_url = sourceUrl;
  if (rawSourcePubAt !== undefined) data.source_published_at = String(rawSourcePubAt).trim().slice(0, 40);
  if (b.doi !== undefined) data.doi = String(b.doi).trim().slice(0, 140);
  if (b.pmid !== undefined) data.pmid = String(b.pmid).trim().slice(0, 40);
  if (coverImage !== undefined) data.cover_image = coverImage;
  if (coverThumb !== undefined) data.cover_thumb = coverThumb;
  if (rawCoverAlt !== undefined) data.cover_alt = String(rawCoverAlt).trim().slice(0, 220);
  if (rawRelatedTests !== undefined) data.related_tests = sanitizeRelatedTests(rawRelatedTests);
  if (rawRelatedArticles !== undefined) data.related_articles = sanitizeStringArray(rawRelatedArticles, { max: 8, maxLen: 100 });
  if (rawSeoTitle !== undefined) data.seo_title = String(rawSeoTitle).trim().slice(0, 140);
  if (rawMetaDesc !== undefined) data.meta_description = String(rawMetaDesc).trim().slice(0, 240);
  if (b.featured !== undefined) data.featured = Boolean(b.featured);
  if (status !== undefined) data.status = status;
  if (rawAuthor !== undefined) data.author_name = String(rawAuthor).trim().slice(0, 120);
  if (rawReviewer !== undefined) data.reviewer_name = String(rawReviewer).trim().slice(0, 120);
  if (publishedAt) data.published_at = publishedAt;
  if (scheduledAt !== undefined) data.scheduled_at = scheduledAt;

  if (summary !== undefined || contentBody !== undefined || b.lab_impact !== undefined || b.specialist_note !== undefined) {
    data.read_minutes = estimateReadMinutes(
      summary,
      contentBody,
      data.lab_impact,
      data.specialist_note,
      data.limitations,
      data.conclusion
    );
  }

  return { data };
}

function detectImageExt(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export function createArticlesRouter({ requireAllowedOrigin }) {
  const router = express.Router();
  const originGuard = requireAllowedOrigin || ((_req, _res, next) => next());

  const adminLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "تعداد درخواست‌های مدیریت بیش از حد مجاز است. کمی بعد تلاش کنید." },
  });

  const uploadJson = express.json({ limit: "6mb" });

  // ── عمومی ───────────────────────────────────────────────────
  router.get("/", async (req, res) => {
    try {
      const department = req.query.department ? String(req.query.department).trim() : undefined;
      if (department && department !== "all" && !isValidDepartment(department)) {
        return res.status(400).json({ error: "بخش آزمایشگاه معتبر نیست." });
      }
      const subcategory = req.query.subcategory ? String(req.query.subcategory).trim() : undefined;
      const contentType = req.query.contentType
        ? (normalizeContentType(req.query.contentType) || String(req.query.contentType).trim())
        : undefined;
      const audienceLevel = req.query.audienceLevel ? String(req.query.audienceLevel).trim() : undefined;
      const tag = req.query.tag ? String(req.query.tag).trim() : undefined;
      const testKey = req.query.test ? String(req.query.test).trim().toLowerCase() : undefined;
      const query = req.query.q ? String(req.query.q).trim() : undefined;
      const dateRange = req.query.dateRange ? String(req.query.dateRange).trim() : undefined;
      const sort = req.query.sort === "oldest" ? "oldest" : "newest";
      const featuredOnly = req.query.featured === "1" || req.query.featured === "true";
      const limit = Number(req.query.limit || 24);
      const offset = Number(req.query.offset || 0);

      const [{ articles, total }, counts] = await Promise.all([
        listArticles({
          department,
          subcategory,
          contentType,
          audienceLevel,
          tag,
          testKey,
          query,
          dateRange,
          sort,
          featuredOnly,
          status: "published",
          includeBody: false,
          limit,
          offset,
        }),
        getArticleDepartmentCounts({ status: "published" }),
      ]);

      const departments = ARTICLE_DEPARTMENTS.map((d) => ({
        ...d,
        count: counts[d.id] || 0,
      }));

      res.setHeader("Cache-Control", "public, max-age=30");
      return res.json({
        articles,
        total,
        departments,
        contentTypes: CONTENT_TYPES,
        audienceLevels: AUDIENCE_LEVELS,
      });
    } catch (err) {
      console.error("[ARTICLES LIST ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در دریافت فهرست مقالات." });
    }
  });

  router.get("/by-slug/:slug", async (req, res) => {
    try {
      const slug = decodeURIComponent(String(req.params.slug || "")).trim();
      const article = await getArticleBySlug(slug, { includeDraft: false });
      if (!article) return res.status(404).json({ error: "مقالهٔ موردنظر یافت نشد." });

      let relatedArticles = [];
      if (article.related_articles?.length) {
        const picked = await Promise.all(
          article.related_articles.slice(0, 4).map((s) => getArticleBySlug(s, { includeDraft: false }))
        );
        relatedArticles = picked.filter((a) => a && a.id !== article.id);
      }
      if (relatedArticles.length < 3) {
        const { articles: sameDept } = await listArticles({
          department: article.department,
          status: "published",
          includeBody: false,
          limit: 6,
        });
        for (const a of sameDept) {
          if (a.id !== article.id && !relatedArticles.some((r) => r.id === a.id)) {
            relatedArticles.push(a);
            if (relatedArticles.length >= 3) break;
          }
        }
      }

      res.setHeader("Cache-Control", "public, max-age=30");
      return res.json({ article, relatedArticles });
    } catch (err) {
      console.error("[ARTICLE DETAIL ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در دریافت مقاله." });
    }
  });

  router.get("/media/:filename", (req, res) => {
    const filename = String(req.params.filename || "");
    if (!/^[a-f0-9-]{8,64}(?:-thumb)?\.(jpg|png|webp)$/.test(filename)) {
      return res.status(400).end();
    }
    const full = path.join(mediaDir(), filename);
    if (!fs.existsSync(full)) return res.status(404).end();
    const ext = filename.split(".").pop();
    const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    res.setHeader("Content-Type", mime);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return fs.createReadStream(full).pipe(res);
  });

  const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "تعداد تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه بعد دوباره تلاش کنید." },
  });

  // ── مدیریت (ادمین با رمز اختصاصی) ──────────────────────────
  router.post("/admin/login", originGuard, adminLoginLimiter, (req, res) => {
    const configured = String(process.env.ARTICLE_ADMIN_PASSWORD || "");
    if (!configured || configured.length < 8) {
      return res.status(503).json({ error: "ورود با رمز روی این سرور تنظیم نشده است." });
    }
    const password = String(req.body?.password || "");
    if (!verifyAdminPassword(password, configured)) {
      return res.status(401).json({ error: "رمز مدیریت نادرست است." });
    }
    const token = jwt.sign(
      { role: "article_admin", sub: "article_admin" },
      adminJwtSecret(),
      { expiresIn: "14d" }
    );
    return res.json({ ok: true, token });
  });

  router.get("/admin/check", originGuard, async (req, res) => {
    try {
      const sess = await resolveAdminSession(req);
      return res.json({
        ok: true,
        admin: sess.ok,
        mode: sess.mode || null,
        passwordEnabled: Boolean(process.env.ARTICLE_ADMIN_PASSWORD && process.env.ARTICLE_ADMIN_PASSWORD.length >= 8),
        authRequired: AUTH_REQUIRED,
      });
    } catch {
      return res.status(500).json({ error: "خطا در بررسی وضعیت مدیریت." });
    }
  });

  router.get("/admin/list", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const department = req.query.department ? String(req.query.department) : undefined;
      const status = req.query.status ? String(req.query.status) : "all";
      const [{ articles, total }, counts] = await Promise.all([
        listArticles({ department, status, includeBody: false, limit: 200 }),
        getArticleDepartmentCounts({ status: "all" }),
      ]);
      return res.json({ articles, total, counts });
    } catch (err) {
      console.error("[ARTICLES ADMIN LIST ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در دریافت فهرست مدیریت مقالات." });
    }
  });

  router.get("/admin/item/:id", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "شناسهٔ مقاله معتبر نیست." });
      const article = await getArticleById(id);
      if (!article) return res.status(404).json({ error: "مقاله یافت نشد." });
      return res.json({ article });
    } catch (err) {
      console.error("[ARTICLE ADMIN GET ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در دریافت اطلاعات مقاله." });
    }
  });

  router.post("/admin/upload", originGuard, requireArticleAdminAuth, adminLimiter, uploadJson, async (req, res) => {
    try {
      const dataUrl = String(req.body?.imageDataUrl || "");
      const m = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
      if (!m) {
        return res.status(400).json({ error: "فرمت تصویر باید JPG، PNG یا WebP باشد." });
      }
      const buf = Buffer.from(m[1].replace(/\s+/g, ""), "base64");
      if (!buf.length || buf.length > MAX_UPLOAD_BYTES) {
        return res.status(413).json({ error: "حجم تصویر نباید از ۴ مگابایت بیشتر باشد." });
      }
      const kind = detectImageExt(buf);
      if (!kind) {
        return res.status(400).json({ error: "فایل انتخاب‌شده یک تصویر معتبر JPG/PNG/WebP نیست." });
      }
      const dir = mediaDir();
      await fs.promises.mkdir(dir, { recursive: true });
      const baseId = randomUUID();
      const filename = `${baseId}.${kind.ext}`;
      await fs.promises.writeFile(path.join(dir, filename), buf);

      let thumbUrl = `/api/articles/media/${filename}`;
      const thumbDataUrl = String(req.body?.thumbDataUrl || "");
      const tm = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(thumbDataUrl);
      if (tm) {
        const tbuf = Buffer.from(tm[1].replace(/\s+/g, ""), "base64");
        const tkind = tbuf.length && tbuf.length <= 512 * 1024 ? detectImageExt(tbuf) : null;
        if (tkind) {
          const thumbName = `${baseId}-thumb.${tkind.ext}`;
          await fs.promises.writeFile(path.join(dir, thumbName), tbuf);
          thumbUrl = `/api/articles/media/${thumbName}`;
        }
      }

      return res.status(201).json({
        url: `/api/articles/media/${filename}`,
        thumbUrl,
        filename,
        size: buf.length,
        mime: kind.mime,
      });
    } catch (err) {
      console.error("[ARTICLE UPLOAD ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در ذخیرهٔ تصویر." });
    }
  });

  // ورود سریع تکی یا گروهی با JSON یا Markdown (دارای Frontmatter)
  router.post("/admin/import", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const { format = "json", payload } = req.body || {};
      let rawItems = [];

      if (format === "markdown") {
        const parsed = parseMarkdownArticle(payload);
        if (parsed.error) return res.status(400).json({ error: parsed.error });
        rawItems = [parsed.article];
      } else {
        const obj = typeof payload === "string" ? JSON.parse(payload) : payload;
        rawItems = Array.isArray(obj) ? obj : (Array.isArray(obj?.articles) ? obj.articles : [obj]);
      }

      if (!rawItems.length || rawItems.length > 50) {
        return res.status(400).json({ error: "تعداد مقالات برای ورود گروهی باید بین ۱ تا ۵۰ مورد باشد." });
      }

      const validated = [];
      for (let i = 0; i < rawItems.length; i += 1) {
        const check = validateArticlePayload(rawItems[i], { partial: false });
        if (check.error) {
          return res.status(400).json({ error: `خطا در ردیف ${i + 1}: ${check.error}` });
        }
        validated.push(check.data);
      }

      const created = [];
      for (const item of validated) {
        created.push(await createArticle(item));
      }
      return res.status(201).json({ count: created.length, articles: created });
    } catch (err) {
      return res.status(400).json({ error: `ساختار ورودی معتبر نیست: ${err?.message || "خطای JSON"}` });
    }
  });

  router.post("/admin", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const { data, error } = validateArticlePayload(req.body, { partial: false });
      if (error) return res.status(400).json({ error });
      const created = await createArticle(data);
      return res.status(201).json({ article: created });
    } catch (err) {
      console.error("[ARTICLE CREATE ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در ثبت مقاله." });
    }
  });

  router.put("/admin/:id", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "شناسهٔ مقاله معتبر نیست." });
      const existing = await getArticleById(id);
      if (!existing) return res.status(404).json({ error: "مقاله یافت نشد." });
      const { data, error } = validateArticlePayload(req.body, {
        partial: true,
        existingDept: existing.department,
      });
      if (error) return res.status(400).json({ error });
      const updated = await updateArticle(id, data);
      return res.json({ article: updated });
    } catch (err) {
      console.error("[ARTICLE UPDATE ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در ویرایش مقاله." });
    }
  });

  router.delete("/admin/:id", originGuard, requireArticleAdminAuth, adminLimiter, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "شناسهٔ مقاله معتبر نیست." });
      const ok = await deleteArticle(id);
      if (!ok) return res.status(404).json({ error: "مقاله یافت نشد." });
      return res.json({ success: true });
    } catch (err) {
      console.error("[ARTICLE DELETE ERROR]", err?.message || err);
      return res.status(500).json({ error: "خطا در حذف مقاله." });
    }
  });

  return router;
}

// ── پیش‌رندر زندهٔ SEO برای /articles، دسته‌ها، سیاست تحریریه، مقالات و sitemap ──
let cachedTemplate = { mtime: 0, html: null, filePath: null };

function loadHtmlTemplate() {
  const filePath = path.join(webDistDir(), "index.html");
  try {
    const stat = fs.statSync(filePath);
    if (cachedTemplate.html && cachedTemplate.filePath === filePath && cachedTemplate.mtime === stat.mtimeMs) {
      return cachedTemplate.html;
    }
    const html = fs.readFileSync(filePath, "utf8");
    cachedTemplate = { mtime: stat.mtimeMs, html, filePath };
    return html;
  } catch {
    return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${BRAND_FA}</title></head><body><div id="root"></div></body></html>`;
  }
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function cleanDesc(str, max = 160) {
  const s = String(str || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const sp = s.slice(0, max).lastIndexOf(" ");
  return `${s.slice(0, sp > 80 ? sp : max - 1)}…`;
}

function injectSeo(
  template,
  { title, description, canonical, robots = "index,follow", ogType = "website", ogImage = OG_DEFAULT, jsonLd, bodyHtml }
) {
  const fullTitle = title.includes(BRAND_FA) ? title : `${title} — ${BRAND_FA}`;
  const desc = cleanDesc(description);
  const fullUrl = canonical.startsWith("http") ? canonical : `${SITE_ORIGIN}${canonical}`;
  const fullImg = ogImage ? (ogImage.startsWith("http") ? ogImage : `${SITE_ORIGIN}${ogImage}`) : OG_DEFAULT;

  const headTags = [
    `<title>${esc(fullTitle)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<meta name="robots" content="${esc(robots)}" />`,
    `<link rel="canonical" href="${esc(fullUrl)}" />`,
    `<meta property="og:site_name" content="${BRAND_FA}" />`,
    `<meta property="og:locale" content="fa_IR" />`,
    `<meta property="og:type" content="${esc(ogType)}" />`,
    `<meta property="og:title" content="${esc(fullTitle)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(fullUrl)}" />`,
    `<meta property="og:image" content="${esc(fullImg)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(fullTitle)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    `<meta name="twitter:image" content="${esc(fullImg)}" />`,
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : "",
  ].filter(Boolean).join("\n  ");

  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<meta\s+name="robots"[^>]*>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, "")
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "");

  html = html.replace(/<\/head>/i, `  ${headTags}\n</head>`);
  if (bodyHtml) {
    html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${bodyHtml}</div>`);
  }
  return html;
}

const HTML_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-hashes' 'sha256-yo6rJ3Az3wBjA7FJfKrLP5KxXYUJenBYkQaeGsvW2zA='; " +
  "worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://trustseal.enamad.ir; " +
  "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

function applyHtmlHeaders(res) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", HTML_CSP);
  res.setHeader("Cache-Control", "public, max-age=60");
}

function send404Html(res, message = "صفحهٔ موردنظر یافت نشد") {
  applyHtmlHeaders(res);
  const notFoundFile = path.join(webDistDir(), "404.html");
  if (fs.existsSync(notFoundFile)) {
    return res.status(404).send(fs.readFileSync(notFoundFile, "utf8"));
  }
  return res.status(404).send(
    `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><title>${esc(message)} — ${BRAND_FA}</title><meta name="robots" content="noindex" /></head><body><main style="max-width:680px;margin:3rem auto;padding:1rem;font-family:system-ui"><h1>${esc(message)}</h1><p><a href="/articles">بازگشت به تازه‌های دنیای آزمایشگاه</a></p></main></body></html>`
  );
}

function renderBodyParagraphsHtml(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith("## ")) return `<h2>${esc(block.slice(3).trim())}</h2>`;
      if (block.startsWith("### ")) return `<h3>${esc(block.slice(4).trim())}</h3>`;
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.every((l) => l.startsWith("- ") || l.startsWith("• "))) {
        return `<ul>${lines.map((l) => `<li>${esc(l.slice(2).trim())}</li>`).join("")}</ul>`;
      }
      return `<p>${esc(block).replace(/\n/g, "<br/>")}</p>`;
    })
    .join("\n");
}

export function mountArticleSeoRoutes(app) {
  // ۱. صفحهٔ اصلی تازه‌های دنیای آزمایشگاه
  app.get(["/articles", "/articles/"], async (req, res) => {
    try {
      const hasFilters = Object.keys(req.query || {}).length > 0;
      const [{ articles }, counts] = await Promise.all([
        listArticles({ status: "published", includeBody: false, limit: 30 }),
        getArticleDepartmentCounts({ status: "published" }),
      ]);
      const title = "تازه‌های دنیای آزمایشگاه: آخرین مقالات علمی، دستورالعمل‌ها و تجهیزات آزمایشگاهی";
      const description =
        "مروری بر تازه‌ترین پژوهش‌ها، دستورالعمل‌های معتبر بالینی، روش‌های تشخیصی و فناوری‌های نوین علوم آزمایشگاهی در آزمایار اپ.";

      const deptHtml = ARTICLE_DEPARTMENTS.map(
        (d) =>
          `<li><a href="/articles/category/${d.id}"><strong>${esc(d.title)}</strong></a>${counts[d.id] ? ` (${counts[d.id]})` : ""} — ${esc(d.description)}</li>`
      ).join("");

      const listHtml = articles
        .map((a) => {
          const dept = DEPARTMENT_MAP.get(a.department);
          return `<article><h2><a href="/articles/${encodeURIComponent(a.slug)}">${esc(a.title)}</a></h2><p>${esc(dept?.title || "")}</p><p>${esc(a.summary)}</p></article>`;
        })
        .join("\n");

      const bodyHtml = `<main dir="rtl" style="max-width:960px;margin:2rem auto;padding:0 1rem"><h1>تازه‌های دنیای آزمایشگاه</h1><p>${esc(description)}</p><section><h2>تازه‌ترین مقالات</h2>${listHtml}</section><section><h2>دسته‌بندی‌های تخصصی آزمایشگاه</h2><ul>${deptHtml}</ul></section><p><a href="/articles/editorial-policy">سیاست تحریریه و اعتبار علمی</a></p></main>`;

      const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: title,
        description,
        url: `${SITE_ORIGIN}/articles`,
        inLanguage: "fa-IR",
        isPartOf: { "@type": "WebSite", name: BRAND_FA, url: SITE_ORIGIN },
      };

      applyHtmlHeaders(res);
      return res.send(
        injectSeo(loadHtmlTemplate(), {
          title,
          description,
          canonical: "/articles",
          robots: hasFilters ? "noindex,follow" : "index,follow",
          jsonLd,
          bodyHtml,
        })
      );
    } catch (err) {
      console.error("[SSR /articles ERROR]", err?.message || err);
      applyHtmlHeaders(res);
      return res.send(loadHtmlTemplate());
    }
  });

  // ۲. صفحهٔ سیاست تحریریه و اعتبار علمی
  app.get(["/articles/editorial-policy", "/articles/editorial-policy/"], (_req, res) => {
    const title = "سیاست تحریریه و اعتبار علمی تازه‌های آزمایشگاه";
    const description =
      "روش انتخاب منابع علمی، ارزیابی پژوهش‌ها، تفاوت دستورالعمل رسمی و مقاله پژوهشی و شیوه بازبینی و اصلاح مطالب علمی در آزمایار اپ.";
    const bodyHtml = `<main dir="rtl" style="max-width:740px;margin:2rem auto;padding:0 1rem"><h1>${esc(title)}</h1><p>${esc(description)}</p><p>منابع ترجیحی: CDC، FDA، NIH، PubMed، CLSI، ADLM، ASM، IDSA، CAP، ECDC، ESCMID، EUCAST، IFCC و EFLM.</p></main>`;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: `${SITE_ORIGIN}/articles/editorial-policy`,
      inLanguage: "fa-IR",
    };
    applyHtmlHeaders(res);
    return res.send(
      injectSeo(loadHtmlTemplate(), {
        title,
        description,
        canonical: "/articles/editorial-policy",
        jsonLd,
        bodyHtml,
      })
    );
  });

  // ۳. صفحهٔ اختصاصی هر دستهٔ تخصصی آزمایشگاه
  app.get(["/articles/category/:dept", "/articles/category/:dept/"], async (req, res) => {
    try {
      const deptId = String(req.params.dept || "").trim();
      const dept = DEPARTMENT_MAP.get(deptId);
      if (!dept) return send404Html(res, "دسته‌بندی موردنظر یافت نشد");

      const hasFilters = Object.keys(req.query || {}).length > 0;
      const { articles } = await listArticles({
        department: deptId,
        status: "published",
        includeBody: false,
        limit: 40,
      });

      const title = `${dept.title} — تازه‌های دنیای آزمایشگاه`;
      const description = `${dept.description}. تازه‌ترین مقالات، دستورالعمل‌ها و روش‌های تشخیصی بخش ${dept.title} در ${BRAND_FA}.`;
      const canonical = `/articles/category/${dept.id}`;

      const listHtml = articles
        .map(
          (a) =>
            `<article><h2><a href="/articles/${encodeURIComponent(a.slug)}">${esc(a.title)}</a></h2><p>${esc(a.summary)}</p></article>`
        )
        .join("\n");

      const bodyHtml = `<main dir="rtl" style="max-width:960px;margin:2rem auto;padding:0 1rem"><nav><a href="/">آزمایار اپ</a> / <a href="/articles">تازه‌های آزمایشگاه</a> / ${esc(dept.title)}</nav><h1>${esc(dept.title)}</h1><p>${esc(dept.description)}</p>${listHtml}</main>`;

      const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: dept.title,
            description,
            url: `${SITE_ORIGIN}${canonical}`,
            inLanguage: "fa-IR",
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: BRAND_FA, item: `${SITE_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "تازه‌های آزمایشگاه", item: `${SITE_ORIGIN}/articles` },
              { "@type": "ListItem", position: 3, name: dept.title, item: `${SITE_ORIGIN}${canonical}` },
            ],
          },
        ],
      };

      applyHtmlHeaders(res);
      return res.send(
        injectSeo(loadHtmlTemplate(), {
          title,
          description,
          canonical,
          robots: hasFilters ? "noindex,follow" : "index,follow",
          jsonLd,
          bodyHtml,
        })
      );
    } catch (err) {
      console.error("[SSR /articles/category ERROR]", err?.message || err);
      applyHtmlHeaders(res);
      return res.send(loadHtmlTemplate());
    }
  });

  // ۴. صفحهٔ تک مقاله (با ۴۰۴ واقعی در صورت نبودن)
  app.get("/articles/:slug", async (req, res) => {
    try {
      const slug = decodeURIComponent(String(req.params.slug || "")).trim();
      const article = await getArticleBySlug(slug, { includeDraft: false });
      if (!article) return send404Html(res, "مقالهٔ موردنظر یافت نشد");

      const dept = DEPARTMENT_MAP.get(article.department);
      const ctype = CONTENT_TYPE_MAP.get(article.content_type);
      const canonical = `/articles/${encodeURIComponent(article.slug)}`;
      const seoTitle = article.seo_title || article.title;
      const seoDesc = article.meta_description || article.summary;

      const citations = (article.sources || [])
        .map((s) => [s.title, s.organization, s.year, s.doi ? `DOI: ${s.doi}` : "", s.pmid ? `PMID: ${s.pmid}` : "", s.url].filter(Boolean).join(" — "))
        .filter(Boolean);

      const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Article",
            headline: article.title,
            description: cleanDesc(seoDesc),
            inLanguage: "fa-IR",
            articleSection: dept?.title || article.department,
            datePublished: article.published_at,
            dateModified: article.updated_at || article.published_at,
            mainEntityOfPage: `${SITE_ORIGIN}${canonical}`,
            image: article.cover_image
              ? (article.cover_image.startsWith("http") ? article.cover_image : `${SITE_ORIGIN}${article.cover_image}`)
              : OG_DEFAULT,
            publisher: { "@type": "Organization", name: BRAND_FA, url: SITE_ORIGIN },
            ...(article.author_name ? { author: { "@type": "Person", name: article.author_name } } : {}),
            ...(article.reviewer_name ? { reviewedBy: { "@type": "Person", name: article.reviewer_name } } : {}),
            ...(citations.length ? { citation: citations } : {}),
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: BRAND_FA, item: `${SITE_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "تازه‌های آزمایشگاه", item: `${SITE_ORIGIN}/articles` },
              ...(dept
                ? [{ "@type": "ListItem", position: 3, name: dept.title, item: `${SITE_ORIGIN}/articles/category/${dept.id}` }]
                : []),
              { "@type": "ListItem", position: dept ? 4 : 3, name: article.title, item: `${SITE_ORIGIN}${canonical}` },
            ],
          },
        ],
      };

      const kpHtml = article.key_points?.length
        ? `<section><h2>نکات کلیدی</h2><ul>${article.key_points.map((k) => `<li>${esc(k)}</li>`).join("")}</ul></section>`
        : "";
      const srcHtml = article.sources?.length
        ? `<section><h2>منابع علمی</h2><ol>${article.sources.map((s) => `<li>${esc([s.title, s.organization, s.year].filter(Boolean).join(" — "))}${s.url ? ` (<a href="${esc(s.url)}">${esc(s.url)}</a>)` : ""}</li>`).join("")}</ol></section>`
        : "";

      // Keep the published page usable when the public API is unavailable to the renderer.
      const fields = "slug department body conclusion seo_title title meta_description summary cover_image published_at updated_at author_name reviewer_name read_minutes cover_alt sources related_tests".split(" ");
      const initial = Object.fromEntries(fields.map((key) => [key, article[key]]));
      const seed = JSON.stringify(initial).replace(/</g, "\\u003c");
      const bodyHtml = `<article dir="rtl" style="max-width:740px;margin:2rem auto;padding:0 1rem"><p>${esc(dept?.title || "")}${ctype ? ` · ${esc(ctype.title)}` : ""}</p><h1>${esc(article.title)}</h1><p><strong>${esc(article.summary)}</strong></p>${kpHtml}${renderBodyParagraphsHtml(article.body)}${article.lab_impact ? `<section><h2>کاربرد بالینی و تفسیر نتایج</h2>${renderBodyParagraphsHtml(article.lab_impact)}</section>` : ""}${article.limitations ? `<section><h2>محدودیت‌ها، تداخل‌ها و عوامل خطا</h2>${renderBodyParagraphsHtml(article.limitations)}</section>` : ""}${article.conclusion ? `<section><h2>جمع‌بندی</h2>${renderBodyParagraphsHtml(article.conclusion)}</section>` : ""}${srcHtml}</article>`;

      applyHtmlHeaders(res);
      return res.send(
        injectSeo(loadHtmlTemplate(), {
          title: seoTitle,
          description: seoDesc,
          canonical,
          ogType: "article",
          ogImage: article.cover_image || OG_DEFAULT,
          jsonLd,
          bodyHtml,
        }).replace(/<\/head>/i, () => `<script id="published-article" type="application/json">${seed}</script></head>`)
      );
    } catch (err) {
      console.error("[SSR /articles/:slug ERROR]", err?.message || err);
      applyHtmlHeaders(res);
      return res.send(loadHtmlTemplate());
    }
  });

  // ۵. نقشهٔ سایت زندهٔ مقالات و دسته‌ها (بدون پیش‌نویس و URL فیلترشده)
  app.get("/sitemap-articles.xml", async (_req, res) => {
    try {
      const { articles } = await listArticles({ status: "published", includeBody: false, limit: 200 });
      const latestDate = articles[0]?.updated_at || articles[0]?.published_at || new Date().toISOString();
      const urls = [
        `  <url><loc>${SITE_ORIGIN}/articles</loc><lastmod>${String(latestDate).slice(0, 10)}</lastmod></url>`,
        `  <url><loc>${SITE_ORIGIN}/articles/editorial-policy</loc><lastmod>${String(latestDate).slice(0, 10)}</lastmod></url>`,
        ...ARTICLE_DEPARTMENTS.map((d) => {
          const latestInDept = articles.find((a) => a.department === d.id);
          const lm = String(latestInDept?.updated_at || latestInDept?.published_at || latestDate).slice(0, 10);
          return `  <url><loc>${SITE_ORIGIN}/articles/category/${d.id}</loc><lastmod>${lm}</lastmod></url>`;
        }),
        ...articles.map((a) => {
          const d = String(a.updated_at || a.published_at || latestDate).slice(0, 10);
          return `  <url><loc>${SITE_ORIGIN}/articles/${encodeURIComponent(a.slug)}</loc><lastmod>${d}</lastmod></url>`;
        }),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(xml);
    } catch (err) {
      console.error("[SITEMAP ARTICLES ERROR]", err?.message || err);
      return res.status(500).type("text/plain").send("sitemap error");
    }
  });
}
