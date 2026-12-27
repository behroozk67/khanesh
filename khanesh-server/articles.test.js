// ============================================================
// تست‌های بخش «تازه‌های دنیای آزمایشگاه» (/api/articles + مدیریت + SSR)
// ============================================================
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { Readable } from "node:stream";
import express from "express";

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "khanesh-articles-"));
process.env.DB_FILE = path.join(TMP_DIR, "articles.sqlite");
process.env.ARTICLE_MEDIA_DIR = path.join(TMP_DIR, "uploads");
process.env.WEB_DIST_DIR = path.join(TMP_DIR, "web");
process.env.AUTH_REQUIRED = "";

// ساخت index.html نمونه برای تست SSR زنده
fs.mkdirSync(process.env.WEB_DIST_DIR, { recursive: true });
fs.writeFileSync(
  path.join(process.env.WEB_DIST_DIR, "index.html"),
  '<!doctype html><html lang="fa" dir="rtl"><head><title>آزمایار اپ</title></head><body><div id="root"></div></body></html>'
);

import {
  initDb,
  closeDb,
  createArticle,
  listArticles,
  getArticleBySlug,
  updateArticle,
  deleteArticle,
  getArticleDepartmentCounts,
} from "./database.js";
import { ARTICLE_DEPARTMENTS, isValidDepartment, makeArticleSlug } from "./articleDepartments.js";
import { createArticlesRouter, mountArticleSeoRoutes, isArticleAdmin } from "./articlesRoutes.js";

// فراخوانیِ درون‌فرایندی Express بدون باز کردن پورت TCP (قابل اجرا در هر محیط ایزوله)
function invokeApp(app, { method = "GET", url = "/", body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const rawBody = body != null ? Buffer.from(JSON.stringify(body), "utf8") : Buffer.alloc(0);
    const reqHeaders = {
      host: "azmayarapp.ir",
      ...(body != null ? { "content-type": "application/json", "content-length": String(rawBody.length) } : {}),
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };

    const req = Readable.from(rawBody.length ? [rawBody] : []);
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = reqHeaders;
    req.ip = "127.0.0.1";
    req.socket = { remoteAddress: "127.0.0.1" };
    req.connection = { remoteAddress: "127.0.0.1" };
    req.httpVersion = "1.1";
    req.httpVersionMajor = 1;
    req.httpVersionMinor = 1;
    Object.setPrototypeOf(req, express.request);

    const outHeaders = {};
    const chunks = [];
    const res = {
      statusCode: 200,
      locals: {},
      headersSent: false,
      setHeader(k, v) { outHeaders[k.toLowerCase()] = v; },
      getHeader(k) { return outHeaders[k.toLowerCase()]; },
      getHeaders() { return { ...outHeaders }; },
      removeHeader(k) { delete outHeaders[k.toLowerCase()]; },
      writeHead(code, hdrs) {
        this.statusCode = code;
        if (hdrs) for (const [k, v] of Object.entries(hdrs)) this.setHeader(k, v);
      },
      write(chunk) {
        if (chunk != null) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        return true;
      },
      end(chunk) {
        if (chunk != null) this.write(chunk);
        this.headersSent = true;
        const buf = Buffer.concat(chunks);
        const text = buf.toString("utf8");
        let json = null;
        try { json = JSON.parse(text); } catch { /* غیر JSON */ }
        resolve({ status: this.statusCode, headers: outHeaders, text, json, buffer: buf });
      },
      on() { return this; },
      once() { return this; },
      emit() { return false; },
      removeListener() { return this; },
    };
    Object.setPrototypeOf(res, express.response);

    app.handle(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: 404, headers: outHeaders, text: "", json: null, buffer: Buffer.alloc(0) });
    });
  });
}

let app;

before(async () => {
  await initDb();
  app = express();
  app.use((req, res, next) => (req.path === "/api/articles/admin/upload" ? next() : express.json({ limit: "256kb" })(req, res, next)));
  app.use("/api/articles", createArticlesRouter({}));
  mountArticleSeoRoutes(app);
});

after(async () => {
  await closeDb();
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

test("دسته‌بندی ۹گانهٔ بخش‌های آزمایشگاه کامل است و بخش تکنولوژی ویژه دارد", () => {
  assert.equal(ARTICLE_DEPARTMENTS.length, 9);
  assert.equal(isValidDepartment("technology"), true);
  assert.equal(isValidDepartment("hematology"), true);
  assert.equal(isValidDepartment("quality"), true);
  assert.equal(isValidDepartment("nonexistent"), false);
  const tech = ARTICLE_DEPARTMENTS.find((d) => d.id === "technology");
  assert.equal(Boolean(tech?.spotlight), true);
  assert.match(makeArticleSlug("", "تداخل بیوتین در آزمایش تیروئید"), /بیوتین/);
});

test("ساخت، فیلتر، جستجو، ویرایش و حذف مقاله در دیتابیس و تفکیک پیش‌نویس", async () => {
  const pub = await createArticle({
    slug: "biotin-thyroid-interference",
    department: "endocrinology",
    title: "تداخل بیوتین با آزمایش‌های تیروئید",
    summary: "مصرف دوز بالای بیوتین می‌تواند نتیجه TSH و Free T4 را به‌صورت کاذب تغییر دهد.",
    body: "پاراگراف اول علمی درباره مکانیسم تداخل بیوتین با ایمونواسی.\n\n## توصیه بالینی\n\nقطع مکمل ۴۸ ساعت پیش از نمونه‌گیری.",
    lab_impact: "اگر مکمل مو و ناخن مصرف می‌کنید به آزمایشگاه اطلاع دهید.",
    specialist_note: "در پلتفرم‌های مبتنی بر streptavidin-biotin، سنجش ساندویچی کاذب پایین و رقابتی کاذب بالا می‌شود.",
    source_name: "Clinical Chemistry",
    source_year: "2025",
    source_url: "https://pubmed.ncbi.nlm.nih.gov/30000000/",
    doi: "10.1093/clinchem/example",
    related_tests: ["tsh", "ft4"],
    status: "published",
  });

  const draft = await createArticle({
    slug: "draft-ai-microscopy",
    department: "technology",
    title: "میکروسکوپ دیجیتال هوشمند در هماتولوژی",
    summary: "نسل تازهٔ تحلیل خودکار لام خون محیطی با شبکه‌های عصبی.",
    body: "متن پیش‌نویس درباره اسکنر دیجیتال لام خون محیطی و کاهش خطای انسانی.",
    related_tests: ["cbc"],
    status: "draft",
  });

  // عمومی فقط منتشرشده را می‌بیند
  const resAll = await listArticles({ status: "published" });
  assert.equal(resAll.total, 1);
  assert.equal(resAll.articles[0].slug, pub.slug);

  // فیلتر بر اساس تست مرتبط (/test/tsh)
  const byTest = await listArticles({ testKey: "tsh", status: "published" });
  assert.equal(byTest.total, 1);
  assert.equal(byTest.articles[0].id, pub.id);

  const byMissingTest = await listArticles({ testKey: "vitd", status: "published" });
  assert.equal(byMissingTest.total, 0);

  // شمارش بخش‌ها
  const counts = await getArticleDepartmentCounts({ status: "published" });
  assert.equal(counts.endocrinology, 1);
  assert.equal(counts.technology || 0, 0);

  // پیش‌نویس در getArticleBySlug عمومی ۴۰۴/null است
  assert.equal(await getArticleBySlug(draft.slug, { includeDraft: false }), null);
  assert.ok(await getArticleBySlug(draft.slug, { includeDraft: true }));

  // ویرایش و انتشار پیش‌نویس
  const updated = await updateArticle(draft.id, { status: "published", featured: true });
  assert.equal(updated.status, "published");
  assert.equal(updated.featured, true);

  const afterCounts = await getArticleDepartmentCounts({ status: "published" });
  assert.equal(afterCounts.technology, 1);

  assert.equal(await deleteArticle(draft.id), true);
});

test("مسیرهای HTTP عمومی، مدیریت، آپلود تصویر امن و SSR زنده کار می‌کنند", async () => {
  // ثبت مقاله از مسیر ادمین
  const created = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin",
    body: {
      department: "technology",
      title: "آنالایزر تمام‌خودکار نسل جدید بیوشیمی",
      summary: "کاهش زمان پاسخ‌دهی و خطای پیش‌تحلیلی در آزمایشگاه‌های پرتردد با اتوماسیون یکپارچه.",
      body: "سیستم‌های اتوماسیون کامل آزمایشگاهی (TLA) مراحل سانتریفیوژ، جداسازی سرم و توزیع نمونه را یکپارچه می‌کنند.",
      source_name: "IFCC Lab Tech Review",
      source_year: "2026",
      source_url: "https://example.org/tla-2026",
      related_tests: ["alt", "cr"],
      featured: true,
      status: "published",
    },
  });
  assert.equal(created.status, 201);
  const slug = created.json.article.slug;
  assert.ok(slug);

  // مسدود کردن URL مخرب javascript:
  const badUrl = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin",
    body: {
      department: "biochemistry",
      title: "تست لینک نامعتبر",
      summary: "خلاصه تست برای بررسی لینک مخرب در ورودی.",
      body: "متن کامل تست برای بررسی امنیت فیلد لینک منبع مقاله.",
      source_url: "javascript:alert(1)",
    },
  });
  assert.equal(badUrl.status, 400);

  // آپلود تصویر PNG معتبر (1x1 PNG)
  const tinyPngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const up = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin/upload",
    body: { imageDataUrl: `data:image/png;base64,${tinyPngBase64}` },
  });
  assert.equal(up.status, 201);
  assert.match(up.json.url, /^\/api\/articles\/media\/[a-f0-9-]+\.png$/);

  // رد کردن فایل جعلی (متن HTML با هدر جعلی image/png)
  const fakeImg = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin/upload",
    body: { imageDataUrl: `data:image/png;base64,${Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64")}` },
  });
  assert.equal(fakeImg.status, 400);

  // فهرست عمومی API
  const list = await invokeApp(app, { method: "GET", url: "/api/articles?department=technology" });
  assert.equal(list.status, 200);
  assert.equal(list.json.articles.length, 1);
  assert.equal(list.json.departments.length, 9);

  // SSR زندهٔ فهرست و تک مقاله + ۴۰۴ واقعی
  const ssrHub = await invokeApp(app, { method: "GET", url: "/articles" });
  assert.equal(ssrHub.status, 200);
  assert.match(ssrHub.text, /تازه‌های دنیای آزمایشگاه/);
  assert.match(ssrHub.text, /application\/ld\+json/);

  const ssrDetail = await invokeApp(app, { method: "GET", url: `/articles/${encodeURIComponent(slug)}` });
  assert.equal(ssrDetail.status, 200);
  assert.match(ssrDetail.text, /آنالایزر تمام‌خودکار نسل جدید بیوشیمی/);
  assert.match(ssrDetail.text, /"@type":"Article"/);

  const seed = ssrDetail.text.match(/<script id="published-article" type="application\/json">([^<]+)<\/script>/);
  assert.ok(seed);
  assert.equal(JSON.parse(seed[1]).slug, slug);
  assert.match(ssrDetail.text, /name="robots" content="index,follow"/);

  const ssr404 = await invokeApp(app, { method: "GET", url: "/articles/does-not-exist-xyz" });
  assert.equal(ssr404.status, 404);
  assert.doesNotMatch(ssr404.text, /published-article/);

  // نقشهٔ سایت زندهٔ مقالات
  const sm = await invokeApp(app, { method: "GET", url: "/sitemap-articles.xml" });
  assert.equal(sm.status, 200);
  assert.match(sm.text, /<urlset/);
  assert.match(sm.text, new RegExp(encodeURIComponent(slug).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("تابع isArticleAdmin در حالت production فقط شماره‌های مجاز را می‌پذیرد", () => {
  const env = { ARTICLE_ADMIN_PHONES: "09121112233, 09359998877" };
  assert.equal(isArticleAdmin({ phone: "+989121112233", anonymous: false }, env, true), true);
  assert.equal(isArticleAdmin({ phone: "09120000000", anonymous: false }, env, true), false);
  assert.equal(isArticleAdmin({ phone: null, anonymous: true }, env, true), false);
  assert.equal(isArticleAdmin({ phone: "09121112233", anonymous: false }, {}, true), false);
  assert.equal(isArticleAdmin({ phone: null, anonymous: true }, {}, false), true);
});

test("ورود گروهی JSON و Markdown، جست‌وجوی مقاوم فارسی/عربی، زمان‌بندی و صفحات دسته/سیاست تحریریه", async () => {
  // ۱. ورود Markdown با Frontmatter
  const md = `---
title: بررسی مقاومت آنتی‌میکروبی در کشت ادرار
slug: amr-urine-culture-2026
department: microbiology
subcategory: amr
content_type: research-update
audience_level: lab-specialists
summary: خلاصه پژوهش جدید درباره الگوهای مقاومت آنتی‌میکروبی در عفونت‌های ادراری.
tags: [مقاومت آنتی‌میکروبی, کشت ادرار, E. coli]
related_tests: [ua]
status: published
---
متن پژوهش درباره پایش مقاومت آنتی‌بیوتیکی با استانداردهای EUCAST و CLSI.`;

  const mdRes = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin/import",
    body: { format: "markdown", payload: md },
  });
  assert.equal(mdRes.status, 201);
  assert.equal(mdRes.json.count, 1);
  assert.equal(mdRes.json.articles[0].subcategory, "amr");

  // ۲. ورود JSON زمان‌بندی‌شده در آینده (نباید در فهرست عمومی دیده شود)
  const futureIso = new Date(Date.now() + 86400000).toISOString();
  const schedRes = await invokeApp(app, {
    method: "POST",
    url: "/api/articles/admin/import",
    body: {
      format: "json",
      payload: [
        {
          department: "biochemistry",
          subcategory: "diabetes-glucose",
          content_type: "guideline-update",
          audience_level: "physicians",
          title: "مقالهٔ زمان‌بندی‌شدهٔ آینده",
          slug: "future-scheduled-item",
          summary: "این مقاله باید تا زمان انتشار در فهرست عمومی مخفی بماند.",
          body: "متن آزمایشی برای بررسی عملکرد زمان‌بندی انتشار.",
          status: "scheduled",
          scheduled_at: futureIso,
        },
      ],
    },
  });
  assert.equal(schedRes.status, 201);
  assert.equal(await getArticleBySlug("future-scheduled-item", { includeDraft: false }), null);

  // ۳. جست‌وجوی مقاوم به حروف عربی (ي/ك) و ترکیب فیلترها
  const searchRes = await invokeApp(app, {
    method: "GET",
    url: "/api/articles?department=microbiology&subcategory=amr&contentType=research-update&audienceLevel=lab-specialists&q=" + encodeURIComponent("كشت"),
  });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.json.articles.length, 1);
  assert.equal(searchRes.json.articles[0].slug, "amr-urine-culture-2026");
  // فهرست عمومی نباید متن کامل body را بفرستد (بهینه‌سازی سرعت بخش ۱۹)
  assert.equal(searchRes.json.articles[0].body, undefined);

  // ۴. SSR صفحه دسته، سیاست تحریریه، ۴۰۴ دسته نامعتبر، و noindex در URL فیلترشده
  const catOk = await invokeApp(app, { method: "GET", url: "/articles/category/microbiology" });
  assert.equal(catOk.status, 200);
  assert.match(catOk.text, /میکروب‌شناسی/);
  assert.match(catOk.text, /BreadcrumbList/);

  const cat404 = await invokeApp(app, { method: "GET", url: "/articles/category/invalid-dept" });
  assert.equal(cat404.status, 404);

  const policyOk = await invokeApp(app, { method: "GET", url: "/articles/editorial-policy" });
  assert.equal(policyOk.status, 200);
  assert.match(policyOk.text, /سیاست تحریریه/);

  const filteredSsr = await invokeApp(app, { method: "GET", url: "/articles?q=test&sort=oldest" });
  assert.equal(filteredSsr.status, 200);
  assert.match(filteredSsr.text, /content="noindex,follow"/);
});

test("ورود ادمین با رمز اختصاصی (ARTICLE_ADMIN_PASSWORD) امن است و بدون رمز دسترسی مسدود می‌شود", async () => {
  const prev = process.env.ARTICLE_ADMIN_PASSWORD;
  process.env.ARTICLE_ADMIN_PASSWORD = "TestAdminPass#2026!";
  try {
    // بدون توکن → ۴۰۱
    const unauth = await invokeApp(app, { method: "GET", url: "/api/articles/admin/list" });
    assert.equal(unauth.status, 401);

    // رمز نادرست → ۴۰۱
    const bad = await invokeApp(app, {
      method: "POST",
      url: "/api/articles/admin/login",
      body: { password: "wrong-password" },
    });
    assert.equal(bad.status, 401);

    // رمز درست → ۲۰۰ + JWT معتبر
    const ok = await invokeApp(app, {
      method: "POST",
      url: "/api/articles/admin/login",
      body: { password: "TestAdminPass#2026!" },
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.json?.token);

    // دسترسی با توکن معتبر → ۲۰۰
    const listOk = await invokeApp(app, {
      method: "GET",
      url: "/api/articles/admin/list",
      headers: { authorization: `Bearer ${ok.json.token}` },
    });
    assert.equal(listOk.status, 200);
  } finally {
    if (prev === undefined) delete process.env.ARTICLE_ADMIN_PASSWORD;
    else process.env.ARTICLE_ADMIN_PASSWORD = prev;
  }
});
