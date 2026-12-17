import { useParams } from "react-router-dom";
import Guide from "./Guide.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import { toFaDigits } from "./digits.js";
import { guideById, tierLabel } from "./testCatalog.js";
import { CATEGORY_PAGES, SYMPTOMS } from "./guideContent.js";
import { CANONICAL_TEST_ALIASES } from "./seoMeta.js";

// صفحهٔ یک دستهٔ آزمایش — «/tests/<id>».
//
// محتوا از دو جا می‌آید و عمداً از دو جا:
//   guideContent.js → متنِ مقاله (تعریف، نقش، هزینه، نمونه، تفسیر، منابع)
//   testCatalog.js  → فهرستِ آزمایش‌های همان دسته
// اگر فهرست هم داخلِ متن نوشته می‌شد، صفحهٔ «راهنمای آزمایش‌ها» و این صفحه
// دو فهرستِ واگرا پیدا می‌کردند.
export default function CategoryPage() {
  const { cat } = useParams();
  const g = guideById(cat);
  const c = CATEGORY_PAGES[cat];

  // شناسهٔ ناشناخته → صفحهٔ ۴۰۴ واضح و بدون Soft-404
  if (!g || !c) return <NotFoundPage />;

  const visibleItems = g.items.filter((it) => !CANONICAL_TEST_ALIASES[it.k]);

  // بخشِ «چه علائمی به این آزمایش‌ها می‌رسند؟» — از SYMPTOMS می‌آید و نه از
  // خودِ صفحه، تا هر ۱۶ دسته یک قالب و یک هشدارِ پایانی داشته باشند.
  const sx = SYMPTOMS[cat];

  const content = {
    ...c,
    blocks: sx
      ? [...(c.blocks || []), { h2: sx.h, p: sx.p, ul: sx.ul, note: sx.note }]
      : c.blocks,
    more: {
      h: c.more?.h || `آزمایش‌های بیشتر در این دسته (${toFaDigits(visibleItems.length)})`,
      items: visibleItems.map((it) => ({
        n: it.n,
        // هر آیتم صفحه‌ای دارد: آزمایشِ فرم → TestPage، بقیه → ExtraTestPage،
        // پنل → صفحهٔ همان دسته. `hint` وضعیتِ پوشش را نگه می‌دارد، چون لینک
        // داشتن دیگر معنایش «تفسیر می‌شود» نیست.
        to: it.to,
        hint: tierLabel(it),
      })),
    },
  };

  return <Guide c={content} />;
}
