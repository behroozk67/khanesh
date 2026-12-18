// sitemap.xml را از خودِ کاتالوگ می‌سازد تا با افزودن آزمایش جدید از تاریخ نیفتد.
// اجرا: node scripts/gen-sitemap.mjs  (پیش از build خودکار اجرا می‌شود)
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDES, testPath, catPath, catOfTest, extraBySlug } from "../src/testCatalog.js";
import { ENRICH } from "../src/content/enrich.js";
import { TEST_PAGES } from "../src/testContent.js";
import { EXTRA_TESTS } from "../src/content/extraTests.js";
import { CATEGORY_PAGES } from "../src/guideContent.js";
import { jalaliToIso } from "../src/jalali.js";
import { REVIEWER } from "../src/reviewer.js";
import { ARTICLE_DEPARTMENTS } from "../src/articleDepartments.js";

const ORIGIN = process.env.SITE_ORIGIN || "https://azmayarapp.ir";
const appDir = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const FALLBACK_DATE = REVIEWER.reviewedIso || "2026-12-05";

const gitCache = new Map();
function gitDate(relPath) {
  if (gitCache.has(relPath)) return gitCache.get(relPath);
  let out = FALLBACK_DATE;
  try {
    const raw = execSync(`git log -1 --format=%cs -- "${relPath}"`, {
      cwd: appDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) out = raw;
  } catch {
    // محیط بدون git (مثلاً بیلد داخل کانتینر) → استفاده از تاریخ بازبینی
  }
  gitCache.set(relPath, out);
  return out;
}

const GENERAL_FILES = {
  "/": "src/Landing.jsx",
  "/tests": "src/Tests.jsx",
  "/articles": "src/ArticlesPage.jsx",
  "/articles/editorial-policy": "src/EditorialPolicyPage.jsx",
  "/reference-ranges": "src/ReferenceRanges.jsx",
  "/units-guide": "src/UnitsGuide.jsx",
  "/how-to-capture": "src/HowToCapture.jsx",
  "/methodology": "src/Methodology.jsx",
  "/about": "src/AboutPage.jsx",
  "/online-lab-interpretation": "src/OnlineInterpretationPage.jsx",
  "/contact": "src/ContactPage.jsx",
  "/terms": "src/TermsPage.jsx",
  "/privacy": "src/PrivacyPage.jsx",
};

function lastmodFor(p) {
  if (p.startsWith("/articles/category/")) {
    return gitDate("src/ArticleCategoryPage.jsx");
  }
  if (GENERAL_FILES[p]) return gitDate(GENERAL_FILES[p]);
  if (p.startsWith("/tests/")) {
    const catId = p.slice("/tests/".length);
    const iso = jalaliToIso(CATEGORY_PAGES[catId]?.updated);
    return iso || gitDate("src/guideContent.js");
  }
  if (p.startsWith("/test/")) {
    const key = p.slice("/test/".length);
    const xx = TEST_PAGES[key] || EXTRA_TESTS[key] || {};
    const cat = extraBySlug(key)?.cat || catOfTest(key);
    const iso = jalaliToIso(xx.updated || (cat ? CATEGORY_PAGES[cat.id]?.updated : null));
    return iso || gitDate("src/testContent.js");
  }
  return FALLBACK_DATE;
}

const paths = Object.keys(GENERAL_FILES);
for (const d of ARTICLE_DEPARTMENTS) paths.push(`/articles/category/${d.id}`);
for (const g of GUIDES) paths.push(catPath(g.id));
const keys = new Set();
for (const g of GUIDES) for (const i of g.items) keys.add(i.k || i.slug);
// P230: صفحه‌ای که canonicalِ آن به صفحهٔ دیگری اشاره می‌کند (t3_nmol ⇒ t3_ngdl) در نقشهٔ سایت نمی‌آید.
for (const k of [...keys].sort()) if (!ENRICH[k]?.canonical) paths.push(testPath(k));

const uniquePaths = [...new Set(paths)];
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  uniquePaths.map((p) => `  <url><loc>${ORIGIN}${p}</loc><lastmod>${lastmodFor(p)}</lastmod></url>`).join("\n") +
  `\n</urlset>\n`;

writeFileSync(join(appDir, "public", "sitemap.xml"), xml);
console.log(`sitemap: ${uniquePaths.length} آدرس`);
