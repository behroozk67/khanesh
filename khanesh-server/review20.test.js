// بازبینیِ ۲۰ تفسیرِ آخرِ سرور (۲۰۲۶-۱۱-۲۲). هر تست روی کدِ پیش از اصلاح قرمز است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { keyForName } from "./rules/adapter.js";
import { buildEngineRecommendations } from "./rules/prompt.js";

test("R20-5: «ویزیتِ بعدی»ِ بستری زیرِ دستورِ «همین حالا» نمی‌ماند؛ «ناشتا» زیرِ اورژانس نمی‌آید", () => {
  const mk = (rule_id, urgency, action, suggest = []) => ({ rule_id, urgency, headline: rule_id, must_say: rule_id, action, suggest });
  const r = buildEngineRecommendations({ findings: [
    mk("a", "emergency", "همین حالا به اورژانس مراجعه کنید. معطل نکنید.", ["پروفایل چربی ناشتا (۱۲ ساعت)", "بررسی توسط پزشک"]),
    mk("b", "this_week", "این نتیجه را در ویزیتِ بعدیِ پزشکِ معالج مطرح کنید."),
  ] }, { graded: [], ungraded: {} });
  const all = r.join(" | ");
  assert.doesNotMatch(all, /ویزیتِ بعدی/);
  assert.doesNotMatch(all, /ناشتا/);
  assert.doesNotMatch(all, /^بررسی توسط پزشک$/m);
});

// R20-1 (ناهمخوانیِ جنسیت) در T39 از api-contract.test.js است؛ server.js را اینجا import نمی‌کنیم (پورت ۸۷۸۷ با آن سوئیت تداخل دارد).

test("R20-3: اختصارها/املاهای چاپ‌شدهٔ برگه‌های واقعی به کلیدِ موتور می‌رسند", () => {
  const want = {
    "GLUC": "GLU_F", "CREA": "CREAT", "T.PRO": "TP", "AMYL": "AMYLASE", "Urea (BUN)": "UREA",
    "Choles": "CHOL", "Fast Glucose": "GLU_F", "Glucose(2hrs pp)": "GLU_2H",
  };
  for (const [name, key] of Object.entries(want)) assert.equal(keyForName(name), key, name);
  assert.equal(keyForName("U.A"), null, "«U.A» روی برگهٔ ادرار urinalysis است؛ نگاشت نمی‌شود (N25)");
});

test("R20-4: «جدا از دستور اورژانسیِ بالا» فقط وقتی اورژانس/soon هست", async () => {
  const { supplementaryParagraph } = await import("./rules/printed.js");
  const f = [{ supplementary: true, must_say: "یک یافته" }];
  assert.doesNotMatch(supplementaryParagraph({ findings: f, overall_urgency: "routine" }), /اورژانسی/);
  assert.match(supplementaryParagraph({ findings: f, overall_urgency: "emergency" }), /جدا از دستور اورژانسیِ بالا/);
});

test("R20-6: RBCِ بالا کنارِ گلبولِ کوچک در متنِ microcytosis_no_anemia عدد دارد (job 255d638f)", async () => {
  const { runEngine } = await import("./rules/adapter.js");
  const { runPatterns } = await import("./rules/patterns.js");
  const t = (name, value, unit, reference = "") => ({ name, value, unit, reference });
  const e = runEngine({ patient: { sex: "F", age: 36 }, tests: [
    t("RBC", "5.82", "x10^6/µl"), t("Hb", "15.5", "gr/dl"), t("MCV", "79.4", "fL"), t("MCH", "26.6", "pg"), t("MCHC", "33.5", "gr/dl"),
    t("HCT", "46.2", "%"), t("Ferritin", "85", "ng/ml"),
  ] });
  const f = runPatterns(e).findings.find((x) => x.rule_id === "microcytosis_no_anemia");
  assert.ok(f, "قاعده باید فعال باشد");
  assert.match(f.must_say, /تعداد گلبول قرمز شما 5\.82/);
});

test("R20-7: آمیلاز عنوانِ «کبد:» نمی‌گیرد؛ RBCِ بالا عنوانِ «کم‌خونی و آهن:» نمی‌گیرد", async () => {
  const { INTERP_GROUPS } = await import("./rules/groups.js");
  const cues = (id) => INTERP_GROUPS.find((g) => g.id === id).cues;
  assert.ok(cues("liver").includes("آمیلاز"));
  assert.ok(cues("anemia").includes("گلبول قرمز"));
});
