// Shared by the static HTML generator and the client-side guide.
const articleLinks = [
  [["fbs", "hba1c", "ogtt"], "hba1c-glucose-discrepancy", "چرا گاهی HbA1c با قند خون همخوانی ندارد؟"],
  [["stool-exam"], "giardia-stool-testing", "آیا یک آزمایش مدفوع منفی برای رد عفونت ژیاردیا کافی است؟"],
  [["tsh", "t3_ngdl"], "tsh-age-reference-intervals", "محدوده مرجع TSH در سالمندان"],
  [["urine-culture"], "urine-culture-asymptomatic-bacteriuria", "آیا کشت ادرار مثبت همیشه نشانه عفونت است؟"],
  [["influenza-rapid-test"], "rapid-molecular-influenza-diagnostics", "آزمایش مولکولی آنفلوانزا و دقت پاسخ سریع"],
  [["plt", "cbc"], "pseudothrombocytopenia", "کاهش کاذب شمارش پلاکت‌ها"],
  [["ca", "albumin"], "albumin-adjusted-calcium-lab-variation", "کلسیم اصلاح‌شده بر اساس آلبومین"],
];
export function guideArticles(key) {
  return articleLinks.filter(([keys]) => keys.includes(key))
    .map(([, slug, title]) => ({ to: `/articles/${slug}`, title }));
}
