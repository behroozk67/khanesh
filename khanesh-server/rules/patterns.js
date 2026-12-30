import { applyCauseLinks } from "./links.js";
import { RULES_INFECTIOUS } from "./patterns_infectious.js";
import { RULES_NEPHROLOGY, RULES_NEPHROLOGY_NEW, onDialysis, DIALYSIS_SILENCED_KEYS } from "./patterns_nephrology.js";
import { RULES_HEMATOLOGY } from "./patterns_hematology.js";
import { RULES_BIOCHEM, RULES_BIOCHEM_NEW } from "./patterns_biochem.js";
import { levelGrade } from "./patterns_utils.js";
import { pco2Row, pco2QuoteFa, ketoneReading } from "./patterns_utils.js";
import { RULES_ENDOCRINE_RHEUM, RULES_ENDOCRINE_NEW } from "./patterns_endocrine_rheum.js";
import { RULES_MALIGNANCY } from "./patterns_malignancy.js";
import { RULES_MINERAL_BONE } from "./patterns_mineral_bone.js";
import { RULES_CARDIAC } from "./patterns_cardiac.js";
import { RULES_ENDOCRINE_PITUITARY } from "./patterns_endocrine_pituitary.js";
import { RULES_REPRODUCTIVE } from "./patterns_reproductive.js";
import { RULES_UNIT_UNKNOWN } from "./patterns_unit_unknown.js";
import { RULES_TRACE_ELEMENTS } from "./patterns_trace_elements.js";
import { RULES_P109 } from "./patterns_p109.js";
// P117: مشاهده‌های توصیفیِ برگهٔ مدفوع (رنگ/قوام/بقایای غذایی/مخاط/خونِ آشکار/تخم/کیست).
import { RULES_STOOL } from "./patterns_stool.js";
// P253: فلوسیتومتری و ایمونوفنوتایپینگ (CD Markers — WHO 5th / ELN 2022 / EuroFlow / Bethesda).
import { RULES_FLOW } from "./patterns_flow_cytometry.js";
import { RULES_URINE_CASTS } from "./patterns_urine_casts.js";
import { RULES_URINALYSIS } from "./patterns_urinalysis.js";
import { RULES_LEUKOCYTE } from "./patterns_leukocyte.js";
import { RULES_HEMOSTASIS } from "./patterns_hemostasis.js";
import { RULES_COVERAGE_GAPS } from "./patterns_coverage_gaps.js";
import { RULES_SEROLOGY } from "./patterns_serology.js";
import { RULES_SPECIMEN, ACTION_EMERGENCY as FLUID_ACTION_EMERGENCY } from "./patterns_specimen.js";
import { RULES_AUTOIMMUNE } from "./patterns_autoimmune.js";
import { RULES_PRENATAL } from "./patterns_prenatal.js";
import { AI_KEYS, autoAbState } from "./serology.js";
import { RULES_P73_GAPS, bindP73Owners, PH_STANDDOWN_OWNERS } from "./patterns_p73_gaps.js";
import { RULES_REVIEW1013 } from "./patterns_review1013.js";
import { RULES_PREGNANCY, PREGNANCY_OWNER_IDS, pregActionFor, urgMax, applyPregnancyPhysiology, PREG_HEADLINE, PE_WARNING, alpLowFa } from "./patterns_pregnancy.js";
import { rankOf, applyQualGloss, applyPrintedRange, HB_SOON_MAX } from "./patterns_utils.js";
import { faName } from "./names.js";
import { rowQuoteFa, absOnlyQuoteFa, printedOf } from "./printed.js";
import { applyInpatientVoice, applyInpatientContext } from "./inpatient.js";
import { applyMinorCap } from "./minor.js";
import { PRO_TEXT } from "./pro_text.js";
import { applyNeonatalFloor, applyNeonatalVoice, applyChildVoice, isNeonate } from "./neonatal.js";
import { preanalyticalCaveats, attachPreanalytical } from "./preanalytical.js";
import { repeatDeltaFa } from "./biovar.js";
import { markFaNumbers } from "./faText.js";


// حذف‌شده: LEGACY_ANEMIA_IDS — فهرستِ سرکوبِ مهاجرتی که در ba144a7 لغو شد.
// هرگز خوانده نمی‌شد؛ patterns_anemia.js که قرار بود جایگزینِ این هشت قاعده شود
// حذف شد چون هر کدامشان معادلِ زنده داشتند. نگه‌داشتنِ فهرست یعنی یک مهاجرتِ
// نیمه‌کاره را زنده جلوه دادن. هشت شناسه در تاریخچهٔ گیت‌اند اگر لازم شد.

export const RULES = [
  ...RULES_INFECTIOUS,
  ...RULES_NEPHROLOGY,
  ...RULES_NEPHROLOGY_NEW,
  ...RULES_HEMATOLOGY,
  ...RULES_MALIGNANCY,
  ...RULES_BIOCHEM,
  ...RULES_BIOCHEM_NEW,
  ...RULES_ENDOCRINE_RHEUM,
  ...RULES_ENDOCRINE_NEW,
  ...RULES_MINERAL_BONE,
  ...RULES_CARDIAC,
  ...RULES_ENDOCRINE_PITUITARY,
  ...RULES_REPRODUCTIVE,
  ...RULES_UNIT_UNKNOWN,
  ...RULES_TRACE_ELEMENTS,
  ...RULES_URINE_CASTS,
  ...RULES_URINALYSIS,
  ...RULES_LEUKOCYTE,
  ...RULES_HEMOSTASIS,
  ...RULES_COVERAGE_GAPS,
  ...RULES_SEROLOGY,
  ...RULES_SPECIMEN,
  ...RULES_AUTOIMMUNE,
  ...RULES_P73_GAPS,
  // بازبینیِ چندعاملیِ ۲۰۲۶-۱۰-۱۳ (P104): بیلی‌روبینِ نوزاد با نمودارِ ساعتی، HELLP/پره‌اکلامپسیِ شدید در بارداری.
  ...RULES_REVIEW1013,
  ...RULES_PREGNANCY,
  // specs/013: دابل/کوآد مارکر — از کانالِ جدای e.prenatal، بی‌نمره.
  ...RULES_PRENATAL,
  // P109: eAG، شاخصِ آتروژنیک، IgMِ هلیکوباکتر، اندازه/رنگِ گلبول در لام.
  ...RULES_P109,
  // P117: کانالِ مدفوع — بی‌بازه، از e.ungraded.STOOL_*.
  ...RULES_STOOL,
  // P253: کانالِ فلوسیتومتری (CD Markers) — از e.flow، بی‌نمره.
  ...RULES_FLOW,
];
bindP73Owners(RULES);
// specs/016 (P100): متنِ تخصصیِ کادرِ درمان روی شیءِ قاعده. فقط rules/expert.js آن را می‌خواند؛ به حکم، فوریت و پرامپت نمی‌رسد.
for (const r of RULES) if (PRO_TEXT[r.id]) r.pro = PRO_TEXT[r.id];

//    پیشنهادها («تکرار CBC»، «پایش دوره‌ای TSH»، «تکرار کراتینین») دقیقاً دربارهٔ
//    آزمایشی هستند که همین حالا داریم و باید بمانند. تطبیق دقیق تضمین می‌کند
//    فقط پیشنهادِ «آزمایشی بده که همین الان دستت هست» حذف شود.
//    ورودی چندتستی فقط وقتی حذف می‌شود که همهٔ اجزایش موجود باشد.
export const SUGGEST_TESTS = {
  "فریتین": ["FERRITIN"],
  // P220 (S31): کشتِ ادرارِ همین برگه ⇒ دوباره خواسته نمی‌شود. «URINE_CULTURE» کلیدِ ساختگیِ prompt.js است (qual با «Urine Culture»).
  //   «تکرار آزمایش و کشت ادرار با نمونهٔ تازهٔ وسطِ ادرار» (کشتِ آلوده، P221) عمداً اینجا نیست.
  "کشت ادرار": ["URINE_CULTURE"],
  "کشت ادرار و آنتی‌بیوگرام — برای شناسایی باکتری و انتخاب داروی درست": ["URINE_CULTURE"],
  "آنتی‌بادی tTG-IgA (سلیاک)": ["TTG_IGA"],
  // P73 + P72: ارجاع و آزمایشِ ژنتیکی هیچ‌وقت «اندازه‌گیری‌شده» نمی‌شوند؛ کلیدِ ساختگی که روی برگه نمی‌آید جلوی حذفِ ناخواسته را می‌گیرد
  //   ([] یعنی every ⇒ true ⇒ همیشه حذف). S11 وجودِ ردیف را می‌خواهد.
  "بررسی توسط متخصص غدد": ["_REFERRAL_ENDO"],
  "بررسی توسط فوق‌تخصص خون (هماتولوژیست)": ["_REFERRAL_HEME"],
  "CBC کامل همراه با لام خون محیطی (PBS)": ["_PBS_SMEAR"],
  "ژن HFE (هموکروماتوز)": ["_GENE_HFE"],
  // specs/024 (P141): پیشنهادهای sweat_chloride_result؛ کلیدِ ساختگی ⇒ هرگز «اندازه‌گیری‌شده» نیست.
  "تکرار کلرید عرق": ["_REPEAT_SWEAT_CL"],
  // P144 (specs/026): پیشنهادِ thyroid_thyroglobulin وقتی Anti-Tg روی برگه نیست.
  "آنتی‌بادی ضد تیروگلوبولین (Anti-Tg)": ["ANTI_TG"],
  "آزمایش ژنتیک CFTR": ["_GENE_CFTR"],
  // P146: آزمایشِ کاملِ ادرار کلیدِ موتور ندارد (ردیف‌هایش در qual‌اند)؛ «_UA» را runPatterns وقتی می‌گذارد که نوار/رسوبِ ادرار روی برگه است.
  "آزمایش کامل ادرار": ["_UA"],
  // P143 (specs/025): پیشنهادهای hypoglycemia_insulin_not_suppressed / islet_autoantibody_result
  "سی‌پپتید": ["C_PEPTIDE"],
  "پروانسولین": ["_PROINSULIN"],
  "غربالگری سولفونیل‌اوره": ["_SULFONYLUREA"],
  // P73 (N8): suggestِ anemia_hb_alone؛ وقتی MCV روی برگه هست آن قاعده اصلاً فعال نمی‌شود، پس این ردیف فقط برای کامل‌بودنِ جدول است.
  "شاخص‌های گلبول قرمز (MCV، MCH)": ["MCV"],
  "آهن سرم": ["IRON"],
  // P88 (N8): ckmb_high و myoglobin_result تروپونین را پیشنهاد می‌دادند حتی وقتی روی برگه بود — ردیف نبود، پس alreadyMeasured «false».
  "تروپونین — دقیق‌ترین آزمایش برای عضله‌ی قلب": ["TROPONIN_I"],
  "تروپونین": ["TROPONIN_I"],
  "TIBC": ["TIBC"],
  // P201 (S14): قندِ دو ساعتهٔ ۲۳۶ روی برگه بود و glycosuria_pattern دوباره می‌خواستش.
  "قند دو ساعته در صورت صلاحدید پزشک": ["GLU_2H"],
  "پنل کامل آهن": ["FERRITIN", "IRON", "TIBC"],
  // specs/008 (N8): الکتروفورزِ روی برگه = HbA2 چاپ شده؛ sTfR را شاخهٔ التهابِ iron_deficiency پیشنهاد می‌دهد.
  "الکتروفورز هموگلوبین": ["HBA2"],
  "گیرندهٔ محلول ترانسفرین (sTfR)": ["STFR"],
  "CBC کامل با شمارش گلبول‌های سفید": ["WBC"],
  "TSH": ["TSH"],
  "FT4": ["FT4"],
  // specs/012 (P68): کلیدِ این سه هرگز درجه‌بندی نمی‌شود (TPHA/شناسایی/آنتی‌ژن به موتور نگاشت ندارند)، پس پیشنهاد
  //    هیچ‌وقت به‌اشتباه حذف نمی‌شود — قاعده خودش وقتی آنتی‌ژن/تنفسی روی برگه است پیشنهاد نمی‌دهد (patterns_serology.js).
  "تست تأییدی ترپونمایی (TPHA/FTA-ABS)": ["TPHA"],
  "شناسایی آنتی‌بادی و تیتر (کومبس غیرمستقیم)": ["ICT_ANTIBODY_ID"],
  "آنتی‌ژن مدفوع یا تست تنفسی اوره برای هلیکوباکتر": ["HPYLORI_ACTIVE"],
  // P76: کلیدِ این‌ها یا ساختگی است (ارجاع/پنل) یا فقط وقتی «اندازه‌گیری‌شده» است که عددی با مرزِ چاپی روی برگه آمده (ungraded)؛
  //   قاعده خودش آنچه روی برگه هست را پیشنهاد نمی‌دهد (patterns_autoimmune.js).
  "Anti-dsDNA": ["ANTI_DSDNA"],
  "کولونوسکوپی": ["_COLONOSCOPY"],
  "Anti-CCP": ["ANTI_CCP"],   // rf_positive این را پیشنهاد می‌دهد؛ measured از autoAbState پر می‌شود (پایین)
  "C3 و C4": ["C3", "C4"],
  "پنل ENA (Anti-Sm، Anti-RNP، Anti-Ro، Anti-La)": ["_ENA_PANEL"],
  "Anti-MPO": ["MPO"],
  "Anti-PR3": ["PR3"],
  "بررسی توسط متخصص روماتولوژی": ["_REFERRAL_RHEUM"],
  // specs/023 (P136)
  "بررسی توسط متخصص گوارش": ["_REFERRAL_GI"],
  "بررسی توسط متخصص مغز و اعصاب": ["_REFERRAL_NEURO"],
  "Total IgA (IgA تام)": ["IGA_TOTAL"],
  "DGP-IgG یا tTG-IgG": ["DGP_IGG", "TTG_IGG"],
  "Anti-MuSK": ["ANTI_MUSK"],
  "FT3": ["FT3"],
  "TSH و FT4": ["TSH", "FT4"],
  "ACTH": ["ACTH"],   // P46: cushing_likely وقتی ACTH روی برگه نیست پیشنهادش می‌کند (N8)
  // `amylase_emergency` این را پیشنهاد می‌دهد؛ بدونِ این ردیف، alreadyMeasured
  // برای رشتهٔ ناشناس false می‌دهد و به بیماری که لیپازش روی همان برگه چاپ شده
  // «درخواست آزمایش لیپاز» گفته می‌شود — N8، و جهتِ خطای ردیفِ غایب همیشه غلط است.
  "لیپاز": ["LIPASE"],
  "PLT": ["PLT"],
  "WBC": ["WBC"],
  "CRP": ["CRP_Q"],
  "ALP": ["ALP"],
  "AST": ["AST"],
  "GGT": ["GGT"],
  "اسیدهای صفراوی": ["BILE_ACID"],
  "PT": ["PT"],
  "FIB": ["FIB"],
  // specs/010 (N8): پیشنهادهای هموستاز؛ «تکرار آزمایش انعقاد» تکرار است و ردیف نمی‌خواهد.
  "aPTT": ["APTT"],
  "فیبرینوژن": ["FIB"],
  "vWF:RCo": ["VWF_ACT"],
  "vWF:Ag": ["VWF_AG"],
  "CK": ["CK"],
  "HbA1c": ["HBA1C"],
  "بیلی‌روبین": ["BILI_T"],
  "آلبومین خون": ["ALB"],
  "آلبومین (برای تصحیح کلسیم)": ["ALB"],
  "ویتامین B12": ["B12"],
  "مسِ ادرارِ ۲۴ساعته": ["U_COPPER_24H"],
  "فولات": ["FOLATE"],
  "آمیلاز": ["AMYLASE"],
  "منیزیم": ["MG"],
  // رشته باید *عیناً* با suggestِ قاعده‌ها یکی باشد — alreadyMeasured تطابقِ دقیق دارد.
  "اسمولالیتهٔ سرم": ["OSM"],
  "رتیکولوسیت": ["RETIC"],
  "شمارش رتیکولوسیت": ["RETIC"],
  "هاپتوگلوبین": ["HAPTO"],
  // job fff90f58 (E4، P58): پنلِ leukocytosis_with_cytopenia و maha_ttp_suspicion — بی‌این ردیف‌ها، LDH/پتاسیم/کراتینینِ
  //   چاپ‌شده روی همان برگه دوباره «درخواست» می‌شدند (N8؛ ردیفِ غایب همیشه به سمتِ غلط خطا می‌کند).
  "LDH": ["LDH"],
  "کراتینین": ["CREAT"],
  "اوره": ["UREA"],
  "اسید اوریک": ["URIC"],
  "پتاسیم": ["K"],
  // P165 (US1): ohp17_child_context برای نوزاد
  "سدیم": ["NA"],
  // بیلی‌روبینِ غیرمستقیم روی برگه‌های ایرانی معمولاً چاپ نمی‌شود و از کسرِ
  // مستقیم از تام به دست می‌آید؛ پس «درخواستش» یعنی درخواستِ آن دو. اگر هر
  // دو روی برگه باشند این پیشنهاد باید حذف شود، وگرنه همان باگِ «درخواست
  // آزمایش فریتین» است که فریتین روی برگه بود — N8.
  "بیلی‌روبین مستقیم و غیرمستقیم": ["BILI_T", "BILI_D"],
  "قند خون ناشتا (FBS)": ["GLU_F"],
  // ⚠️ اگر قند/ESR/CRP همین حالا روی برگه هست، «درخواستش» همان باگِ
  //    «درخواست آزمایش فریتین» است. قالبِ «تکرارِ …» عمداً اینجا نیست —
  //    پایشِ سریالی درخواستِ تکراری نیست.
  "قند خون": ["GLU_F"],
  "ESR": ["ESR"],
  "CRP کمی (mg/L)": ["CRP_Q"],
  "شمارش خون (CBC)": ["HGB", "WBC", "PLT"],
  // ⚠️ Na+K تنها، الکترولیت‌ها را «کامل» نمی‌کند. در نارسایی کلیه، Ca/فسفات/
  //    بی‌کربناتِ غایب همان‌هایی‌اند که پیشنهاد باید بخواهد. مجموعهٔ کامل را شرط می‌کنیم
  //    تا پیشنهاد فقط وقتی حذف شود که واقعاً همه‌شان موجود باشند.
  "الکترولیت‌ها": ["NA", "K", "CA", "PHOS", "HCO3"],
  // ── مینرال و استخوان ──
  // ⚠️ این‌ها *باید* اینجا باشند، وگرنه دقیقاً باگِ N8 تکرار می‌شود: قاعده‌های
  //    patterns_mineral_bone.js وقتی PTH را می‌خوانند «هورمون پاراتیروئید (PTH)»
  //    را هم پیشنهاد می‌دهند، و بدونِ این ردیف‌ها به بیمار گفته می‌شد
  //    «درخواست آزمایش PTH از پزشک» در حالی که PTH همان بالای برگه‌اش چاپ شده.
  //    رشته باید *عیناً* با suggestِ قاعده یکی باشد — تطابق دقیق است.
  "هورمون پاراتیروئید (PTH)": ["PTH"],
  "کلسیم ادرار ۲۴ ساعته": ["U_CA"],
  // ⚠️ «تکرار کلسیم» / «تکرار فسفر» عمداً اینجا *نیستند* — طبق همان قاعدهٔ
  //    بالا، «تکرارِ …» پایشِ سریالی است نه درخواستِ آزمایشی که نداریم.
  //    اگر اضافه شوند، calcium_abnormal توصیهٔ «تکرار کلسیم»‌اش را از دست
  //    می‌دهد، چون کلسیم همیشه روی برگه هست وقتی آن قاعده فعال می‌شود.
  "کلسیم": ["CA"],
  "فسفر": ["PHOS"],
  "ویتامین D": ["VIT_D"],
  "کراتینین و eGFR": ["CREAT"],
  // ⚠️ همان باگِ N8، روی برگه‌ای که *کلِ* پروفایل چربی رویش چاپ شده بود:
  //    قاعدهٔ glycemia «پروفایل چربی» را پیشنهاد می‌دهد، این رشته در جدول
  //    نبود، پس alreadyMeasured هیچ‌وقت حذفش نمی‌کرد و بیمار زیرِ چهار عددِ
  //    چربیِ خودش می‌خواند «درخواست آزمایش پروفایل چربی از پزشک».
  //    چهار کلید با همِ لازم است: با سه‌تا، برگه‌ای که LDL ندارد هم «کامل»
  //    شمرده می‌شد و پیشنهادِ درست حذف می‌شد.
  "پروفایل چربی": ["CHOL", "LDL", "HDL", "TG"],
  // فصل ۲۶ (P47). ⚠️ LH/FSHِ مرد هنوز بازه ندارند و در graded نیستند، پس این ردیف امروز چیزی
  //   را حذف نمی‌کند؛ male_gonadal_axis خودش فقط وقتی پیشنهاد می‌دهد که روی برگه نباشند.
  //   ردیف برای روزی است که بازه‌شان تأیید شود (N8: ردیفِ غایب همیشه به سمتِ غلط می‌شکند).
  "LH و FSH": ["LH", "FSH"],
  // لایهٔ ۲ (گروه ۷، N8): این رشته‌ها در قاعده‌ها پیشنهاد می‌شدند ولی ردیف نداشتند ⇒ alreadyMeasured «false» برمی‌گرداند و بیمارِ
  //   دارای آن آزمایش، «درخواست … از پزشک» را زیرِ عددِ خودش می‌دید. همه کلیدهای واقعیِ ADULT_REFS‌اند؛ BUN عمداً به UREA
  //   نگاشت شد (موتور اوره را تبدیل نمی‌کند — architecture.md گام ۴).
  "CBC": ["HGB", "WBC", "PLT"],
  "2ME": ["ME2"],
  "کومبس رایت": ["COOMBS_WRIGHT"],
  "ACR ادرار": ["ACR"],
  "نسبت آلبومین به کراتینین ادرار (ACR)": ["ACR"],
  "نسبت پروتئین به کراتینین ادرار": ["UPCR"],   // specs/021 (G4): PCRِ روی برگه دوباره درخواست نمی‌شود (N8)
  "BUN": ["UREA"],
  "قند خون ناشتا": ["GLU_F"],
  "HbA1c — میانگین قند سه ماه اخیر": ["HBA1C"],
  "HbA1c برای پایش": ["HBA1C"],
  "آنزیم‌های کبدی": ["AST", "ALT"],
  "عملکرد کبد": ["AST", "ALT"],
  "ALP و GGT": ["ALP", "GGT"],
  "عملکرد کلیه": ["CREAT"],
  "بررسی عملکرد کلیه (کراتینین، eGFR)": ["CREAT"],
};

/** آیا این پیشنهاد، آزمایشی است که همین حالا اندازه‌گیری شده؟ */
// P146: نشانگرهای قویِ نوار در qual (هم‌شکلِ isDipstickStrongKey در adapter.js).
const UA_STRONG_RE = /^(Urine Specific Gravity|Nitrite|Leukocyte Esterase|Urobilinogen)$/;
export function alreadyMeasured(suggestion, measuredKeys) {
  const keys = SUGGEST_TESTS[suggestion];
  if (keys) return keys.every((k) => measuredKeys.has(k));
  // P111 (بازبینیِ ۲۰۲۶-۱۰-۲۰): پیشنهادهای ترکیبی («شمارش خون (CBC) و رتیکولوسیت») در جدولِ یک‌به‌یک
  //   نیستند، پس alreadyMeasured برایشان false می‌داد و آزمایشی که روی همین برگه بود دوباره پیشنهاد می‌شد.
  //   قاعده: جمله به بخش‌ها شکسته می‌شود و فقط وقتی حذف می‌شود که *همهٔ* بخش‌ها آزمایشِ شناخته‌شده و
  //   اندازه‌گیری‌شده باشند. بخشِ ناشناخته («مشاوره با متخصصِ گوارش») جلوی حذف را می‌گیرد — حذفِ محتاطانه، نه جسورانه.
  const parts = String(suggestion ?? "").split(/\s*(?:،|,|؛|;|\+)\s*|\s+و\s+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return false;
  const known = parts.filter((p) => SUGGEST_TESTS[p]);
  if (!known.length || known.length !== parts.length) return false;
  return known.every((p) => SUGGEST_TESTS[p].every((k) => measuredKeys.has(k)));
}

/**
 * منبعِ گایدلاینیِ هر قاعده — شناسه‌ها از guidelines.js.
 *
 * چرا جدولِ جداگانه و نه فیلد داخلِ خودِ قاعده: قاعده‌ها ۶۸ تا هستند و
 * دست‌زدن به همه‌شان یعنی ۶۸ فرصتِ خراب‌کاری در متنی که به بیمار می‌رسد.
 * هر قاعده می‌تواند در build خودش هم `sources` بدهد؛ آن با این ادغام می‌شود.
 *
 * ⚠️ قاعده‌ای که اینجا نیست، منبعِ گایدلاینیِ *اختصاصی* ندارد و صرفاً روی
 *    محدودهٔ مرجع + CTCAE می‌ایستد — که خودشان در getRefSource ثبت‌اند.
 *    منبعِ بی‌ربط اضافه نکن تا فهرست پر شود؛ فهرست به بیمار نشان داده می‌شود.
 */
export const RULE_SOURCES = {
  // P220: آستانهٔ ≥10⁵ CFU/mL و حکم‌های باکتریوریِ بی‌علامت.
  urine_culture_result: ["IDSA_ASB_2019", "EAU_UTI"],
  // نوزاد (job c138671c) — بازه‌های سنیِ همین یافته‌ها از PED_REFS (RCPCH 2016) می‌آیند.
  neonatal_reference_context: ["RCPCH"],
  // کلیه — مرحله‌بندی G1–G5، باندهای ACR، و شرطِ دوامِ ۳ ماه، همه KDIGO است.
  kidney:               ["KDIGO_CKD"],
  albuminuria_pattern:  ["KDIGO_CKD"],
  // قند — آستانه‌های تشخیصی و DKA/HHS از ADA.
  glycemia:             ["ADA_SOC"],
  dka_pattern:          ["ADA_SOC"],
  hhs_pattern:          ["ADA_SOC"],
  hypoglycemia:         ["ADA_SOC"],
  // ⚠️ `lipid_profile` عمداً اینجا نیست: آستانه‌های LDL/کلسترول در refs.js از
  //    NCEP ATP III می‌آیند، نه از ESC/EAS. تا وقتی اهدافِ ریسک‌محورِ ESC
  //    (<۵۵/<۷۰/<۱۰۰/<۱۱۶) واقعاً پیاده نشده‌اند، برچسبِ ESC یعنی ادعای
  //    منبعی که موتور از آن استفاده نمی‌کند. ورودیِ ESC_EAS_LIPID در
  //    guidelines.js برای همان کارِ آینده نگه داشته شده.
  //    شاخهٔ ≥۵۰۰ی همان قاعده منبعش هنری فصل ۱۸ است و برچسبش را — مثل شاخهٔ
  //    دیابتِ کنارش — روی خودِ یافته می‌گذارد، نه روی کلِ قاعده.
  // چربی — آستانه‌های شکِ FH (بزرگسال ۱۹۰/۲۲۰، زیر ۲۰ سال ۱۶۰/۱۹۰) و apoB ≥۱۳۰
  //    همگی از هنری فصل ۱۸ می‌آیند.
  severe_hypercholesterolemia:        ["HENRY_LIPID"],
  familial_hypercholesterolemia_youth:["HENRY_LIPID"],
  apob_elevated:                      ["HENRY_LIPID"],
  lpa_elevated:                       ["AHA_ACC_CHOL_2018"],
  // کبد — نسبت R و آستانه‌های آنزیمی از گایدلاینِ آنزیم‌های کبدیِ ACG.
  liver_pattern:        ["ACG_LIVER"],
  bilirubin_pattern:    ["ACG_LIVER"],
  alp_isolated:         ["ACG_LIVER"],
  cirrhosis_pattern:    ["ACG_LIVER"],
  alcoholic_liver_pattern: ["ACG_LIVER"],
  // ⚠️ پانکراس اینجا نیست: آستانهٔ «لیپاز > ۳×ULN» از گایدلاینِ پانکراتیتِ
  //    حادِ ACG است، نه از سندِ آنزیم‌های کبدی که در دفترِ منابع ثبت شده.
  //    ارجاع به سندِ اشتباهِ همان سازمان، باز هم ارجاعِ اشتباه است.
  // خون و آهن — باندهای شدتِ کم‌خونی (<۸ شدید، <۱۱ متوسط) از WHO.
  microcytic_anemia:    ["WHO_ANAEMIA", "BSG_IDA_2021"],   // P148: زنِ جوان — قاعدگی/رژیم، سلیاک، FOBT
  iron_deficiency_panel:["WHO_FERRITIN"],
  // ⚠️ anemia_chronic_disease اینجا نیست: روی الگوی آهن/TIBC/فریتین می‌ایستد،
  //    نه روی آستانه‌های WHO.
  // LDHِ بالای منفرد — متنش هیچ عددی ندارد؛ آنچه از منبع می‌آید *ترتیبِ* مسیرِ
  // بازتابی است (سه‌تایی اول، اسمیر بعد از تأیید) و غیراختصاصی‌بودنِ LDH.
  isolated_ldh_elevation: ["MERCK_PRO", "ARUP_CONSULT"],
  // P147: هر دو از Merck Professional (صفحه‌های SLE و RPGN، خوانده‌شده ۲۰۲۶-۱۱-۱۴).
  hemolytic_anemia_possible: ["MERCK_PRO"],
  lupus_activity_link:  ["MERCK_PRO"],
  // انعقاد
  dic_pattern:          ["ISTH"],
  dic_isth_score:       ["ISTH"],
  factor_activity:      ["WFH_HEMOPHILIA"],
  factor_inhibitor:     ["WFH_HEMOPHILIA"],
  // P59 — فقط جایی که سند خوانده و تطبیق داده شد؛ scopeِ هر ورودی می‌گوید چه چیزی را پوشش *نمی‌دهد*.
  pancytopenia:         ["CHEW_PANCYTOPENIA"],
  maha_ttp_suspicion:   ["ISTH_TTP"],
  // سرولوژی
  hcv_screen_reactive:  ["CDC_SEROLOGY", "AASLD"],
  hbv_screen_reactive:  ["CDC_SEROLOGY", "AASLD"],
  hiv_screen_reactive:  ["CDC_SEROLOGY"],
  brucella_active:      ["IR_BRUCELLOSIS"],
  brucella_wright_only: ["IR_BRUCELLOSIS"],
  // روماتولوژی و ویتامین
  rf_positive:          ["ACR_EULAR"],
  vitamin_d_abnormal:   ["ENDO_VIT_D"],
  // مینرال و استخوان — محورِ کلسیم/PTH، جدول‌های ۱۶.۱ و ۱۶.۲ و آستانهٔ
  //   هیپوفسفاتمیِ علامت‌دار، همه از فصل ۱۶ هنری می‌آیند.
  hpt_primary:                       ["HENRY_MINERAL"],
  fhh_pattern:                       ["HENRY_MINERAL"],
  hypercalcemia_pth_independent:     ["HENRY_MINERAL"],
  hypercalcemia_pth_indeterminate:   ["HENRY_MINERAL"],
  hypoparathyroidism:                ["HENRY_MINERAL"],
  hpt_secondary_renal:               ["HENRY_MINERAL"],
  hpt_secondary_nonrenal:            ["HENRY_MINERAL"],
  hypocalcemia_pth_indeterminate:    ["HENRY_MINERAL"],
  hpt_renal_advanced:                ["HENRY_MINERAL"],
  hypophosphatemia_severe:           ["HENRY_MINERAL"],
  // ⚠️ pth_isolated_abnormal / phosphate_abnormal / urine_calcium_abnormal
  //    عمداً اینجا نیستند: آن‌ها فقط روی محدودهٔ مرجع می‌ایستند (که خودش در
  //    getRefSource ثبت است) و هیچ آستانه یا الگویی از فصل ۱۶ نمی‌خوانند.
  //    برچسبِ منبع روی قاعده‌ای که از آن منبع چیزی نگرفته، ادعای دروغ است.
};

/**
 * کلیدهایی که *سورسِ* هر قاعده می‌خواند — یک‌بار در بارگذاریِ ماژول ساخته می‌شود.
 *
 * چرا از روی سورس و نه یک فیلدِ `tests:` روی خودِ قاعده: ۹۵ قاعده هست و
 * دست‌زدن به همه‌شان یعنی ۹۵ فرصتِ خراب‌کاری — همان استدلالِ RULE_SOURCES.
 * سورس‌خوانی هم دقیق‌تر از متن‌کاوی است: `liver_pattern` دربارهٔ AST/ALT
 * حرف می‌زند بی‌آنکه اسمشان را در متن بیاورد، ولی در `match` هر دو را می‌خواند.
 *
 * ⚠️ این نگاشت فقط به تورِ ایمنیِ `unexplained_abnormal` سرویس می‌دهد. برای
 *    هیچ تصمیمِ بالینیِ دیگری استفاده نشود — «قاعده این کلید را خواند» با
 *    «قاعده دربارهٔ این کلید چیزی گفت» یکی نیست، و دقیقاً به همین دلیل
 *    شرطِ AND با متن‌کاوی هم لازم است.
 * ⚠️ مصرف‌کنندهٔ دوم، غیرِبالینی (specs/015): `score.js` از `ruleReads()` می‌پرسد فوریتِ یک یافته سقفِ
 *    کدام دستگاهِ «امتیازِ این برگه» باشد — فقط روی کلیدهای *ناهنجار*. هیچ حکم/فوریت/متنی از آن ساخته نمی‌شود.
 */
const RULE_READS = new Map();
/** کپیِ فقط‌خواندنیِ کلیدهایی که سورسِ قاعده می‌خواند (specs/015). قاعدهٔ ناشناخته ⇒ مجموعهٔ خالی. */
export function ruleReads(id) {
  return new Set(RULE_READS.get(id) ?? []);
}
for (const rule of RULES) {
  if (!rule?.id) continue;
  // ⚠️ کامنت‌ها اول حذف می‌شوند. toString() آن‌ها را نگه می‌دارد، و کامنتی مثل
  //    «// PT>25، فیبرینوژن<100، یا INR>3 → فوری» کلید را «خوانده‌شده» جا می‌زند
  //    بی‌آنکه کد واقعاً بخواندش. جهتِ این خطا سکوت است، و سکوت بدترین خروجیِ
  //    این تور است — پس محافظه‌کارانه‌تر آن است که کمتر «پوشش‌داده» بشماریم.
  const src = (String(rule.match) + "\n" + String(rule.build))
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");
  const keys = new Set();
  for (const tok of src.match(/[A-Z][A-Z0-9_]+/g) ?? []) keys.add(tok);
  RULE_READS.set(rule.id, keys);
}

/**
 * آیا این تستِ ناهنجار در متنِ یافته‌ها اسم برده شده؟
 *
 * سه راهِ اسم‌بردن پذیرفته است: نامِ فارسیِ faName، هستهٔ فارسیِ آن بدون
 * پرانتزِ لاتین («PT (زمان پروترومبین)» → «زمان پروترومبین»)، و خودِ کلیدِ
 * لاتین با مرزِ واژه. مرزِ واژه لازم است وگرنه `PT` داخلِ `aPTT` می‌افتد و
 * تستِ دیگری را «توضیح‌داده‌شده» جا می‌زند — یعنی سکوت، که خطرناک‌ترین جهت است.
 */
export function textNamesTest(text, key) {
  const fa = faName(key);
  if (fa && fa !== key && text.includes(fa)) return true;
  const faCore = String(fa).replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (faCore && faCore !== key && faCore.length > 1 && text.includes(faCore)) return true;
  // RDW_SD/RDW_CV تا ۲۰۲۶-۰۹-۲۴ هر دو «RDW» نام داشتند و متنِ قاعده‌ها (مثلاً اسفروسیتوز) «RDW» می‌گوید. نام جدا شد
  // (N8)، ولی «RDW» در متن هنوز اشاره به همین دو است — بی این، RDW-CVِ همان یافته به «توضیح داده نشدند» می‌رفت.
  if ((key === "RDW_SD" || key === "RDW_CV") && /(^|[^A-Za-z])RDW([^A-Za-z_]|$)/.test(text)) return true;
  // P165-G7: serum_osmolality_abnormal «اسمولالیتهٔ خون» می‌گوید، faName «اسمولالیتهٔ سرم»؛ بی این زیرِ اورژانسِ سدیم پنهان می‌ماند و همان عدد «توضیح داده نشد» می‌گرفت.
  if (key === "OSM" && text.includes("اسمولالیتهٔ خون")) return true;
  // P194-R: متنِ قاعده‌ها «pHِ خون» (با کسره) می‌نویسد، faName «pH خون»؛ بی این، pHی که کارتِ کتواسیدوز گفته بود زیرِ «توضیح نداریم» هم می‌آمد.
  if (key === "PH" && /pHِ? خون/.test(text)) return true;
  return new RegExp(`(^|[^A-Za-z0-9_])${key}([^A-Za-z0-9_]|$)`).test(text);
}

// soon = «ظرفِ ۲۴ تا ۴۸ ساعت» — بینِ اورژانس و این هفته (تصمیمِ بازبینِ بالینی ۲۰۲۶-۰۹-۲۸، P56؛ اول برای بلاستِ کم).
const order = { emergency: 0, soon: 1, this_week: 2, routine: 3 };
const rank = (u) => (u in order ? order[u] : 3);  // urgency نامعتبر → routine
/** فوری‌ترین blocks_othersِ فهرست (Infinity اگر نباشد). */
const blockerRankOf = (findings) =>
  Math.min(...findings.filter((f) => f.blocks_others).map((f) => rank(f.urgency)));
/** یافتهٔ always_show که فقط به‌خاطر همین استثنا زیرِ یک blocker مانده و نسخهٔ کوتاهش (brief) را می‌گیرد. */
function willBrief(f, findings) {
  const br = blockerRankOf(findings);
  return Number.isFinite(br) && !!f.always_show && rank(f.urgency) > br && !!f.brief && !f.keep_under_blocker;
}

/** جملهٔ اولِ must_say — همان جمله‌ای که server.js برای key_number هم برمی‌دارد (عدد و جهت در آن است). */
// نقطهٔ پس از یک حرفِ لاتینِ تنها («E. coli»، «H. pylori»، «S. aureus») پایانِ جمله نیست — پیش‌تر متنِ تکمیلی «کشت ادرار «E.» می‌شد.
const firstSentence = (s) => String(s ?? "").split(/(?<=[.؟!])(?<!(?:^|[^A-Za-z])[A-Za-z]\.)\s/)[0].trim();
/**
 * متنِ فشردهٔ «یافتهٔ تکمیلی»: جملهٔ اولِ خودِ قاعده، بی‌هیچ متنِ تازه. برچسب و شمارش را انتخابِ یافته‌ها می‌گذارد.
 * ⚠️ فقط از همان یافته می‌خواند؛ چیزی نمی‌سازد و timeline ندارد (action و warnings و suggest نمی‌آیند — N20).
 */
// جملهٔ اولی که بی‌زمینه نامفهوم است («این اعداد…»، «برای قطعی‌شدنِ تشخیص، این آزمایش…»، «برخلافِ کمبودِ آهن…») تنها و زیرِ اورژانس
// به چیزی ارجاع می‌دهد که بیمار ندیده؛ به‌جایش headline می‌آید (عنوانِ خودبسندهٔ همان قاعده). بازبینیِ ۲۰۲۶-۰۹-۲۹، شرطِ پرسش ۲ از P60.
// ⚠️ با مرزِ واژه: «آنزیمی…» و «آنتی‌بادی…» با «آن» شروع می‌شوند و نباید گرفتار شوند (تستِ CK-MB این را گرفت).
const DANGLING_START = /^(این|آن|همین|چنین|برخلاف|برای|یک آزمایش|پس|بنابراین|همچنین)(?=[\s،—])/;
// جملهٔ اولِ تعریفی که دربارهٔ عددِ بیمار ادعایی ندارد («LDH آنزیمی است که…»، «لیپاز آنزیمی است…»، «لنفوسیت‌ها نوعی گلبول سفیدند که در
// عفونتِ ویروسی بالا می‌روند») — فهرستِ صریحِ id (نه heuristic): headline می‌آید. تأییدِ کاربر ۲۰۲۶-۰۹-۲۹، بندِ (ج) پرسش ۲ از P60.
const COMPACT_HEADLINE_ONLY = new Set(["isolated_ldh_elevation", "pancreas_pattern", "viral_lymphocytosis"]);
// یافته‌ای که هرگز «یافتهٔ تکمیلی» نمی‌شود: hematuria_pattern در جملهٔ نوار «رنگدانهٔ هموگلوبین» را می‌گوید و تورِ نام‌برداری با آن
// Hb را «نام‌برده‌شده» می‌شمرد؛ خودش هم کلیدِ graded ندارد (کیفی است)، پس چیزی از بیمار گرفته نمی‌شود. همین تأیید.
const NO_SUPPLEMENTARY_IDS = new Set(["hematuria_pattern"]);
const compactBody = (f) => {
  const s = firstSentence(f.must_say);
  const head = String(f.headline ?? "").trim();
  if (COMPACT_HEADLINE_ONLY.has(f.rule_id) && head) return head;
  return s && !DANGLING_START.test(s) ? s : head || s;
};
/**
 * متنِ نمایشیِ یافتهٔ تکمیلی: جملهٔ اول + مقدارِ کلیدهایی که به‌خاطرشان برگشت، اگر جمله عددشان را نگفته باشد —
 * همان قالبِ خطِ «توضیح داده نشدند» (نام، عدد، طبیعی). بدونِ این، عددِ CK-MB ۴۵ از گزارش می‌افتاد و فقط اسمش می‌ماند.
 * @param named ردیف‌های engineOut.abnormal که این یافته نامشان را می‌برد و هیچ متنِ دیگری نگفته بود.
 */
function compactText(f, named = [], e = null) {
  const body = compactBody(f);
  const esc = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const says = (a) => new RegExp(`(^|[^0-9.])${esc(a.value)}($|[^0-9])`).test(body);
  // درصدِ چاپ‌شده در جمله هست ولی شمارشِ مطلق نیست ⇒ فقط شمارشِ مطلق اضافه می‌شود (نه تکرارِ درصد).
  const said = (a) => e && printedOf(a.test, a, e).printed?.value != null && new RegExp(`٪?${esc(printedOf(a.test, a, e).printed.value)}($|[^0-9])`).test(body);
  const lacking = named.filter((a) => !says(a));
  const causes = typeof f.causes_brief === "string" && f.causes_brief ? ` ${f.causes_brief}` : "";   // P103: علتِ کوتاهِ تأییدشده
  if (!lacking.length) return body + causes;
  // P194 (S08): «— pH خون 7.1 (طبیعی 7.35–7.45)» بی‌حکم بود؛ جهت از graded.dir (N12).
  const dirTail = (a) => (a.dir === "low" ? " که پایین‌تر از حد طبیعی است" : a.dir === "high" ? " که بالاتر از حد طبیعی است" : "");
  const list = lacking.map((a) => (e ? ((said(a) && absOnlyQuoteFa(e, a)) || rowQuoteFa(e, a)) : `${faName(a.test)} ${a.value}${a.range ? ` (طبیعی ${a.range})` : ""}`) + dirTail(a)).join("، ");
  return `${body.replace(/[.؟!]+$/, "")} — ${list}.${causes}`;
}

// ═══ P87 تصمیمِ ۱۱ (۲۰۲۶-۱۰-۰۶، تصمیمِ کاربر): قند/LDH/پروتئینِ بی‌نامِ نمونه کنارِ ردیفِ «Fluid Type» ═══
//   عدد همچنان مقدارِ خون خوانده می‌شود و فوریت پایین نمی‌آید (کفِ ایمنی، N3: هیپوگلیسمیِ واقعی نباید گم شود)؛
//   فقط متنِ یافته شرطی می‌شود، و اقدامِ اورژانسی جملهٔ مخصوصِ مایع را می‌گیرد (مایع را در بیمارستان می‌کشند — تصمیمِ ۶).
//   انتخابِ یافته: کلید را خوانده یا نامِ آنالیت را در متن آورده — اضافه‌گیری بی‌ضرر است (جملهٔ شرطی درست است)، کم‌گیری نه.
const BARE_FLUID_TEXT = { FL_GLU: /قند|گلوکز/, FL_LDH: /LDH|لاکتات/, FL_PROT: /پروتئین/ };
function applyBareFluidVoice(findings, engineOut) {
  const bare = (engineOut?.specimen?.bareServingFluidKeys ?? []).filter((b) => b.key && engineOut.graded?.some((g) => g.test === b.key));
  if (!bare.length) return;
  for (const f of findings) {
    const text = [f.headline, f.must_say, f.brief].join(" ");
    const hits = bare.filter((b) => RULE_READS.get(f.rule_id)?.has(b.key) || BARE_FLUID_TEXT[b.twin]?.test(text));
    if (!hits.length) continue;
    const names = hits.map((b) => `«${b.name}»`).join(" و ");
    // P96: LDHی که فقط به‌خاطرِ شرطِ «≥ ۲×ULN / CBC غیرطبیعی / بیلی‌روبین» از routine بالا رفته، اگر مالِ مایع باشد دلیلی برای بالابردن ندارد (U21).
    if (f.raisedByP96 && f.urgency === "this_week") {
      f.urgency = "routine";
      f.action = "این نتیجه را با پزشک خود در میان بگذارید تا آزمایش‌های بالا درخواست شود.";
    }
    const urgent = f.urgency === "emergency" || f.urgency === "soon";
    const note = `ردیفِ ${names} روی برگهٔ شما بی‌نامِ نمونه و کنارِ ردیفِ نوعِ مایع (Fluid Type) چاپ شده است؛ ` +
      "ممکن است مقدارِ خون باشد یا مقدارِ همان مایع. ما آن را مقدارِ خون خوانده‌ایم" +
      (urgent ? "، و چون نمی‌دانیم کدام است، فوریت را پایین نیاورده‌ایم. " : "؛ اگر مالِ مایع است، این را به پزشک بگویید. ");
    f.must_say = note + (f.must_say ?? "");
    if (f.brief) f.brief = note + f.brief;
    if (f.urgency === "emergency" && f.action) {
      // جملهٔ اولِ اقدام (زمان/مکان) جای خود را به جملهٔ مایع می‌دهد؛ بقیه (مثلِ «چیزی شیرین بخورید») می‌ماند.
      const rest = String(f.action).split(/(?<=[.!؟])\s+/).slice(1).join(" ");
      f.action = FLUID_ACTION_EMERGENCY + (rest ? " " + rest : "");
    }
    f.bare_fluid_names = hits.map((b) => b.name);
  }
}

// specs/016 (research R2): یافته‌های پنهان‌شده زیرِ blocker (و نه «تکمیلی») برای نمای تخصصی. WeakMap است، نه فیلدِ
//   خروجی، چون چند تستِ freeze کلِ خروجیِ runPatterns را hash می‌کنند و WeakMap در JSON.stringify دیده نمی‌شود.
export const HIDDEN_FINDINGS = new WeakMap();

// P107 (L12، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳): در بارداری Hb < ۹ ⇒ دست‌کم this_week و ارجاعِ صریح به پزشکِ زنان/ماما، روی همان
//   یافتهٔ کم‌خونی که دیده می‌شود (یک‌بار). فقط بالا می‌برد؛ اورژانس/soon دست نمی‌خورد. بستری را applyInpatientVoice بعداً بازنویسی می‌کند.
const PREG_ANEMIA_OWNERS = ["anemia_hb_alone", "microcytic_anemia", "normocytic_anemia", "macrocytic_anemia", "iron_deficiency_panel"];
const PREG_ANEMIA_SENTENCE = "کم‌خونی در این حد در بارداری را این هفته با پزشکِ زنان یا مامای خود هم در میان بگذارید.";
const PREG_ANEMIA_SENTENCE_SOON = "کم‌خونی در این حد در بارداری را در همین مراجعه با پزشکِ زنان یا مامای خود هم در میان بگذارید.";   // کنارِ «۲۴ تا ۴۸ ساعت»، نه «این هفته»
function applyPregnancyAnemiaReferral(findings, e) {
  if (!e?.pregnant) return;
  const hb = e.graded?.find((g) => g.test === "HGB");
  if (!(hb?.value < 9)) return;
  const f = findings.find((x) => PREG_ANEMIA_OWNERS.includes(x.rule_id));
  if (!f || /زنان|ماما/.test(String(f.action ?? ""))) return;
  // بازبینیِ Opus (L4): کنارِ دستورِ فوریِ Hb (مثلاً severe_anemia_crisis) زمان‌بندیِ رقیب نمی‌آید.
  if (findings.some((x) => x.urgency === "emergency" && /anemia/.test(x.rule_id))) return;
  if (f.urgency === "routine" || f.urgency === "none") {
    f.urgency = "this_week";
    f.action = PREG_ANEMIA_SENTENCE;
  } else {
    f.action = `${String(f.action ?? "").trim()} ${f.urgency === "soon" ? PREG_ANEMIA_SENTENCE_SOON : PREG_ANEMIA_SENTENCE}`.trim();
  }
}

// P107 (بازبینیِ Opus، L1): وقتی قاعدهٔ اسید-باز مالکِ pH شد (blood_ph_abnormal کنار رفت)، عددِ pH در متنِ همان مالک نقل می‌شود.
function applyPhCitation(findings, e) {
  const ph = e?.graded?.find((g) => g.test === "PH");
  if (!ph?.abnormal || findings.some((x) => x.rule_id === "blood_ph_abnormal")) return;
  const f = findings.find((x) => PH_STANDDOWN_OWNERS.includes(x.rule_id));
  if (!f) return;
  // P193: عددِ pH با جهتش (پایین/بالا)، نه بی‌حکم. «یعنی خون اسیدی شده» را مالک خودش می‌گوید یا نمی‌گوید.
  const s = `pHِ خونِ شما ${ph.value} است (حد طبیعی ${ph.range}) و ${ph.dir === "low" ? "پایین‌تر" : "بالاتر"} از حد طبیعی است.`;
  f.must_say = `${String(f.must_say ?? "").trim()} ${s}`;
  if (f.brief) f.brief = `${String(f.brief).trim()} ${s}`;
}

// P107 (L2): کلیدهایی که کفِ فوریتِ «بحرانی» برایشان این هفته است، نه اورژانس.
// P181 (۲۰۲۶-۱۱-۲۹): GGT و ALPِ «بحرانی» (CTCAE درجهٔ ۴ = بیش از ۲۰ برابرِ حدِ بالا) کفِ اورژانس نمی‌گیرند. CTCAE سمیتِ دارو در بیمارِ
//   سرطانی را درجه می‌دهد؛ GGT یا ALPِ تنها، هر قدر بالا، خودش اقدامِ اورژانسی نمی‌خواهد (GGT ۱۰۰۰ تنها ⇒ اورژانس + has_critical بود).
//   هر عددِ همراهِ خطرناک (بیلی‌روبین، آمینوترانسفراز، کلسیم) کفِ خودش را جدا می‌آورد؛ این سقف فقط کفِ همین دو کلید است.
const FLOOR_CAP_THIS_WEEK = new Set(["CHOL", "LDL", "TG", "GGT", "ALP"]);

// P171 (specs/028 FR-009): وقتی قاعدهٔ اسید-بازِ *نمایشی* PCO2 را نقل کرده، کارتِ گازِ خون آن را (و pH/بی‌کربنات را) تکرار نمی‌کند.
//   مالکِ پنهان زیرِ blocker حساب نیست، وگرنه عدد گم می‌شود. ملاک متنِ خودِ مالک است، نه فهرستِ شرط‌ها (N18).
const ACID_BASE_OWNERS = new Set(["severe_acidosis", "normal_ag_acidosis", "metabolic_alkalosis", "bicarbonate_low_moderate", "acid_base_reading"]);
function applyGasOwner(findings, e) {
  const i = findings.findIndex((f) => f.rule_id === "blood_gas_printed_only");
  const p = pco2Row(e ?? {});
  if (i < 0 || !p) return;
  const quote = pco2QuoteFa(p).trim();
  const br = blockerRankOf(findings);
  const owned = findings.some((f) => ACID_BASE_OWNERS.has(f.rule_id) && String(f.must_say ?? "").includes(quote)
    && !(Number.isFinite(br) && rank(f.urgency) > br));
  if (!owned) return;
  const rest = RULES.find((r) => r?.id === "blood_gas_printed_only").build(e, ["PCO2"]);
  // omit_keys: عددهایی که مالک می‌گوید (pH را applyPhCitation بعداً می‌افزاید)؛ جملهٔ تکمیلیِ کارت دوباره نمی‌آوردشان.
  if (rest) findings[i] = { ...findings[i], ...rest, omit_keys: ["PCO2", "PH", "HCO3"] };
  else findings.splice(i, 1);
}

// specs/029 (P176): مالکِ بارداری یافته‌های بزرگسالِ همان عددها را برمی‌دارد و هرگز کم‌فوری‌تر از آن‌ها نمی‌شود (N29، FR-005).
//   دستور و عنوان از فوریتِ نهایی ساخته می‌شوند (N20). فیلدهای داخلیِ replaces و pregnancy_note پیش از خروجی پاک می‌شوند.
//   بازبینیِ مستقلِ ۲۰۲۶-۱۱-۲۸: یافتهٔ بزرگسالی که چیزی می‌گوید که مالک نمی‌گوید (اورژانس، «از عضله»، کلیهٔ غیرخفیف) می‌ماند.
const keepsOwnContent = (f) => f.rule_id !== "bilirubin_total_alone"
  && (f.urgency === "emergency" || f.pattern === "muscle_origin_not_liver" || (f.rule_id === "kidney" && f.urgency !== "routine"));
// جمله‌های زمان‌بندیِ بزرگسال که کنارِ دستورِ مالکِ بارداری رقیب‌اند.
const PREG_DROP_TIMELINE = [" و آزمایش‌ها باید ظرفِ دو سه روز تکرار و بررسی شوند",
  "یک آزمایش به‌تنهایی این را قطعی نمی‌کند — گاهی کم‌آبی یا یک داروی موقت هم این عدد را جابه‌جا می‌کند؛ برای اینکه «مزمن» به‌حساب بیاید باید این تغییر بیش از سه ماه پایدار بماند."];
const union = (a, b) => [...new Set([...(a ?? []), ...(b ?? [])])];
function raisePregnancy(owner, urgency) {
  const u = urgMax(owner.urgency, urgency);
  if (u === owner.urgency) return;
  owner.urgency = u;
  owner.action = pregActionFor(owner.rule_id, u);
  owner.headline = PREG_HEADLINE[u] ?? owner.headline;
}
function applyPregnancyOwners(findings, e) {
  if (e?.pregnant !== true) return;
  const get = (id) => findings.find((f) => f.rule_id === id);
  const drop = (f) => findings.splice(findings.indexOf(f), 1);
  let pe = get("pregnancy_preeclampsia_labs");
  const liver = get("pregnancy_liver");
  const prot24 = get("pregnancy_proteinuria_24h");
  // پروتئینِ ۲۴ساعته مقدم است: فوریتِ مالکِ پره‌اکلامپسی به آن منتقل می‌شود؛ مالکِ کبد می‌ماند (D2 گم نشود).
  if (pe && prot24) {
    raisePregnancy(prot24, pe.urgency);
    const more = (pe.rows_fa ?? []).filter((r) => ![prot24, liver].some((o) => o?.must_say.includes(r.head))).map((r) => r.fa);
    if (more.length) prot24.must_say = `${prot24.must_say} روی همین برگه این‌ها هم هست: ${more.join("، ")}.`;
    prot24.replaces = (pe.replaces ?? []).filter((id) => ["kidney", "proteinuria_pattern", "isolated_thrombocytopenia", "thrombocytopenia"].includes(id));
    drop(pe); pe = null;
  }
  // P183: HELLP مالکِ واحد می‌شود. پیش‌تر مالک‌های پره‌اکلامپسی و کبد کنارش ساخته نمی‌شدند و کراتینین، پروتئینِ ادرار،
  //   بیلی‌روبین و اسیدِ صفراوی زیرِ «موارد دیگر (جدا از دستور اورژانسیِ بالا)» بی‌ارتباط می‌آمدند و کبدِ چربِ حاد نام نمی‌گرفت.
  //   عددها، علت‌ها (pregnancy_note) و درخواست‌های آن دو به HELLP می‌آیند؛ دستور و فوریت همان اورژانسِ HELLP؛ یک هشدارِ علامت (PE_WARNING).
  const hellp = get("pregnancy_hellp_severe_features");
  if (hellp && (pe || liver)) {
    const said = (h) => hellp.must_say.includes(h);
    const peRows = (pe?.rows_fa ?? []).filter((r) => !said(r.head));
    const liverRows = (liver?.rows_fa ?? []).filter((r) => !said(r.head) && !peRows.some((p) => p.head === r.head));
    const rows = [...peRows, ...liverRows].map((r) => r.fa);
    hellp.must_say = hellp.must_say +
      (rows.length ? ` روی همین برگه این‌ها هم هست: ${rows.join("، ")}.` : "") +
      (pe?.pe_items?.length && pe.pattern === "pregnancy_preeclampsia_labs" ? ` ${pe.pe_items.join(" و ")} هم از نشانه‌های آزمایشگاهیِ پره‌اکلامپسی ${pe.pe_items.length > 1 ? "هستند" : "است"}.` : "") +
      (liver?.pregnancy_note ? ` ${liver.pregnancy_note}` : "") + alpLowFa(e) +   // جملهٔ ALPِ پایین که در متنِ آن دو مالک بود
      // P183-R: اسیدِ صفراویِ بی‌بازه کنارِ HELLP هیچ‌جا گفته نمی‌شد.
      (e.ungraded?.BILE_ACID?.value != null && !said(`صفراوی ${e.ungraded.BILE_ACID.value}`)
        ? ` اسیدهای صفراوی ${e.ungraded.BILE_ACID.value} روی برگه هست ولی بازهٔ مرجعش چاپ نشده؛ در بارداری این عدد برای کلستازِ بارداری مهم است و پزشکِ زنان آن را می‌سنجد.` : "");
    hellp.suggest = union(hellp.suggest, union(pe?.suggest, liver?.suggest));
    // بازبینیِ بالینی: دو نشانهٔ هشدارِ مالکِ کبد که PE_WARNING ندارد.
    hellp.warnings = [PE_WARNING, ...(liver ? ["اگر حرکتِ جنین کم شده، یا گیجی، تب و لرز، زردیِ چشم یا پوست یا استفراغِ مکرر دارید، همان لحظه به اورژانس بروید."] : [])];
    hellp.safety_warnings = union(hellp.safety_warnings, liver?.safety_warnings);
    hellp.replaces = union(pe?.replaces, liver?.replaces);
    for (const o of [pe, liver, get("bile_acids_result")]) if (o) drop(o);
    pe = null;
    for (const w of hellp.safety_warnings ?? []) if (!hellp.warnings.includes(w)) hellp.warnings.push(w);
  }
  // پره‌اکلامپسی + کبد ⇒ یک یافته، با فوریت، علت‌ها و هشدارهای هر دو.
  if (pe && liver && pe.pattern === "pregnancy_preeclampsia_labs" && findings.includes(liver)) {
    raisePregnancy(pe, liver.urgency);
    pe.must_say = `${pe.must_say} ${liver.pregnancy_note}`;
    pe.warnings = union(pe.warnings, liver.warnings);
    pe.brief_warnings = union(pe.brief_warnings, liver.brief_warnings);
    pe.safety_warnings = union(pe.safety_warnings, liver.safety_warnings);
    pe.suggest = union(pe.suggest, liver.suggest);
    pe.replaces = union(pe.replaces, liver.replaces);
    drop(liver);
  }
  const owners = findings.filter((f) => PREGNANCY_OWNER_IDS.has(f.rule_id) || f === prot24 || (f === hellp && f.replaces));
  for (const owner of owners) {
    const ids = new Set(owner.replaces ?? []);
    for (let i = findings.length - 1; i >= 0; i--) {
      const f = findings[i];
      if (f === owner || !ids.has(f.rule_id)) continue;
      if (f.pattern !== "muscle_origin_not_liver") raisePregnancy(owner, f.urgency);
      if (keepsOwnContent(f)) {
        // «تا تکرارِ آزمایش الکل ننوشید» برای باردار بی‌معناست؛ هشدارِ دارو و مکملِ مالک جایش می‌آید.
        if (f.warnings?.length) f.warnings = f.warnings.filter((w) => !/تا تکرارِ آزمایش الکل/.test(w));
        // اورژانسِ نگه‌داشته‌شده محتوایش را می‌دهد؛ دستور و زمان‌بندی را مالکِ بارداری می‌دهد (N20).
        if (f.pattern !== "muscle_origin_not_liver") {
          f.action = "";
          for (const late of PREG_DROP_TIMELINE) f.must_say = String(f.must_say).replace(late, "");
          f.must_say = f.must_say.trim();
        }
        continue;
      }
      if (f.safety_warnings?.length) {
        owner.safety_warnings = union(owner.safety_warnings, f.safety_warnings);
        owner.warnings = union(owner.warnings, f.safety_warnings);
      }
      if (f.blocks_others && owner.urgency === "emergency") owner.blocks_others = true;
      findings.splice(i, 1);
    }
  }
  // کنارِ اورژانسِ دیگر، دستورِ رقیبِ «به درمانگاهِ زنان بروید» نمی‌آید (N20).
  for (const owner of findings.filter((f) => PREGNANCY_OWNER_IDS.has(f.rule_id) || f.rule_id === "bile_acids_result"))
    if (owner.urgency !== "emergency" && findings.some((f) => f.urgency === "emergency"))
      owner.action = "این نتیجه را هم به پزشکی که شما را می‌بیند نشان دهید و بگویید باردارید.";
  for (const f of findings) { delete f.replaces; delete f.pregnancy_note; delete f.rows_fa; delete f.pe_items; }
}

export function runPatterns(engineOut) {
  const findings = [];
  // یافته‌های کم‌فوریتی که زیرِ blocker پنهان می‌شدند ولی عددی را توضیح می‌دهند که هیچ متنِ نمایشی نمی‌گوید —
  // به‌جای حذف، به‌صورتِ فشرده نشان داده می‌شوند (پر می‌شود در تورِ ایمنی ۲، مصرف می‌شود در «انتخاب یافته‌ها»).
  const rescued = new Map(); // یافته → ردیف‌های غیرطبیعیِ بی‌توضیحی که به‌خاطرشان برمی‌گردد
  // ⚠️ قاعده‌ای که throw کند، یافته‌اش بی‌صدا از گزارشِ بیمار حذف می‌شود.
  //    تا امروز فقط یک console.error می‌خورد — یعنی روی سرورِ پرودکشن هیچ‌کس
  //    نمی‌فهمید، و خروجی همچنان «کامل» به نظر می‌رسید. این همان چیزی است که
  //    انتهای N15 در CLAUDE.md می‌گوید: «گاردی که دادهٔ بد را بی‌شمارش رد کند،
  //    خطای بلند را به خطای خاموش تبدیل می‌کند.» پس شمرده می‌شود و برمی‌گردد.
  //    قفل: M93 (هیچ قاعده‌ای throw نمی‌کند) و M93b (شمارنده واقعاً می‌شمارد).
  const rulesFailed = [];
  for (const rule of RULES) {
    if (!rule?.id) continue;
    try {
      if (!rule.match(engineOut)) continue;
      const f = rule.build(engineOut);
      if (f) findings.push({ rule_id: rule.id, ...f });
    } catch (e) {
      console.error(`[Engine] Rule ${rule.id} failed:`, e.message);
      rulesFailed.push({ rule_id: rule.id, error: String(e?.message ?? e) });
    }
  }

  // منبعِ گایدلاینی را به یافته بچسبان (ادغام با آنچه خودِ build داده).
  for (const f of findings) {
    const merged = [...(RULE_SOURCES[f.rule_id] ?? []), ...(f.sources ?? [])];
    if (merged.length) f.sources = [...new Set(merged)];
  }

  // ⚠️ باگ واقعی: در پنل فقر آهن که فریتین/آهن/TIBC هر سه وارد شده بودند،
  //    به کاربر گفته می‌شد «درخواست آزمایش فریتین از پزشک».
  //    اینجا فیلتر می‌شود — نه در ساخت توصیه‌ها — چون suggest از طریق پرامپت
  //    به LLM هم می‌رود و مدل صادقانه بازگویش می‌کند. سرِ منبع باید پاک باشد.
  // P76: آزمایش‌های خودایمنیِ روی برگه (کیفی در qual یا عددیِ بی‌نمره در ungraded) هم «اندازه‌گیری‌شده»‌اند.
  // P88: ردیفِ چاپ‌شده ولی بی‌نمره (واحدِ نامعلوم و …) هم «اندازه‌گیری‌شده» است — دوباره درخواست نمی‌شود (N8، گارد L8).
  const measured = new Set([...(engineOut?.graded ?? []).map((g) => g.test), ...Object.keys(engineOut?.hemostasis ?? {}),
    ...Object.keys(engineOut?.ungraded ?? {}), ...(engineOut?.withheld ?? []),
    ...AI_KEYS.filter((id) => autoAbState(engineOut ?? {}, id).state !== "absent")]);
  { // کاملِ ادرار = پدِ خون (همان که قاعدهٔ عضله برایش ادرار می‌خواهد) یا دست‌کم دو نشانگرِ قویِ نوار؛ یک ردیف (مثلاً کتونِ سرم که «Urine Ketone» می‌شود) نه
    const q = Object.keys(engineOut?.qual ?? {});
    if (q.includes("Urine Blood") || q.filter((k) => UA_STRONG_RE.test(k)).length >= 2) measured.add("_UA");
  }
  for (const f of findings) {
    if (f.suggest?.length) {
      f.suggest = f.suggest.filter((s) => !alreadyMeasured(s, measured));
    }
  }

  applyPregnancyOwners(findings, engineOut);
  applyPregnancyPhysiology(findings, engineOut, { ketonePresent: ketoneReading(engineOut ?? {}).state === "present", highAg: findings.some((f) => f.rule_id === "high_anion_gap") });
  applyGasOwner(findings, engineOut);   // پیش از تورهای ایمنی و پس از متنِ بارداری، تا پوشش از متنِ نهایی حساب شود

  // ═══ تور ایمنی ═══
  // 🔴 باگ واقعی: WBC=258 هیچ قاعده‌ای نداشت → findings خالی →
  //    سرور گفت «نتایج شما طبیعی است».
  //
  // هیچ‌وقت نمی‌شود همه‌ی الگوها را از قبل نوشت. پس اگر تستی
  // غیرطبیعی بود ولی قاعده‌ای نداشت، یک finding عمومی بساز.
  // P231: ردیفِ جنسیت‌محورِ متناقض (برگهٔ جنسِ دیگر، کاربر «ادامه بده» زده) در تورِ «بی‌توضیح» با بازهٔ
  //   جنسِ پروفایل تکرار نمی‌شود؛ قاعده‌اش عمداً حکم نداد، پس تور نباید همان مقایسه را به بیمار بگوید.
  const netAbnormal = engineOut.sheetSex && engineOut.sheetSex !== engineOut.sex
    ? engineOut.abnormal.filter((a) => a.test !== "TESTO")
    : engineOut.abnormal;
  if (findings.length === 0 && netAbnormal.length > 0) {
    const worst = [...netAbnormal].sort(
      (a, b) => (rankOf(b) - rankOf(a))
    )[0];
    // نوزادِ < ۲۸ روز: بیلی‌روبین با بازهٔ بزرگسال سنجیده می‌شود، پس ۹ تا ۱۴ «بحرانی» درمی‌آید. اورژانسِ بیلی‌روبینِ نوزاد فقط از
    //   bilirubin_emergency (≥ ۱۵ mg/dL) می‌آید؛ این تور آن را بحرانی نمی‌شمارد و کفِ نوزادی «همین امروز» می‌گذارد (P63).
    const neoBili = (a) => isNeonate(engineOut.age) && /^BILI_/.test(a.test);
    const hasCritical = netAbnormal.some((a) => a.level === "critical" && !neoBili(a));
    const hasMarked = netAbnormal.some(
      (a) => !neoBili(a) && (a.level === "marked" || a.level === "critical" || levelGrade(a) >= 3)
    );
    // بحرانی → emergency، شدید → this_week، بقیه → routine
    const urgency = hasCritical ? "emergency" : hasMarked ? "this_week" : "routine";
    findings.push({
      rule_id: "unmatched_abnormal",
      pattern: "unmatched_abnormal",
      urgency,
      blocks_others: hasCritical,
      headline: "بعضی از نتایج خارج از محدوده طبیعی هستند",
      must_say:
        `${netAbnormal.length} مورد خارج از محدودهٔ مرجع است` +
        (worst ? `، از جمله ${faName(worst.test)} با مقدار ${worst.value} (طبیعی ${worst.range})` : "") +
        ". برای این ترکیب توضیح اختصاصی در حال حاضر در دسترس نیست.",
      action: hasCritical
        ? "همین امروز با پزشک تماس بگیرید و این برگه را همراه ببرید."
        : hasMarked
        ? "این هفته با پزشک وقت بگیرید و این برگه را همراه ببرید."
        : "نتایج را با پزشک خود در میان بگذارید.",
      suggest: [],
      warnings: [],
    });
  }

  // ═══ تور ایمنی ۲ — تستِ ناهنجارِ بی‌اشاره ═══
  // 🔴 باگ واقعی (اندازه‌گیری‌شده، ۲۰۲۶-۰۸-۰۶): تورِ بالا فقط وقتی می‌گیرد که
  //    findings خالی باشد. پس روی برگه‌ای که یک قاعدهٔ دیگر فعال شده، تستِ
  //    ناهنجارِ بی‌قاعده *اصلاً ذکر نمی‌شد* — نه پیامِ مبهم، بلکه سکوتِ کامل.
  //
  //    پنلِ سنجش: Hb 9.5 · MCV 70 · فریتین 6 · فسفر 1.0
  //    → microcytic_anemia + iron_deficiency_panel فعال شدند و فسفرِ ۱.۰
  //      (هیپوفسفاتمیِ شدید) از گزارش ناپدید شد. بیمار یک تفسیرِ کامل و
  //      قانع‌کننده دربارهٔ فقر آهن می‌خواند و خبر ندارد چیزِ دیگری هم هست.
  //      این همان کلاسِ N2/N16 است: کم‌خوانیِ خاموش در لباسِ جوابِ تمام‌شده.
  //
  // «بی‌اشاره» با شرطِ AND تعریف می‌شود — هم هیچ قاعدهٔ فعال‌شده‌ای کلید را
  // *نخوانده* باشد، هم متنِ یافته‌ها اسمش را نبرده باشد. هر کدام تنها،
  // اندازه‌گیری شد و بد بود: متن‌کاویِ خالص روی پنلِ کبدی ۶ مثبتِ کاذب داد
  // (liver_pattern دربارهٔ AST/ALT حرف می‌زند بی‌آنکه اسمشان را بیاورد)، و
  // سورس‌خوانیِ خالص روی همان پنلِ فقر آهن IRON را «پوشش‌داده» جا زد.
  // با AND، پنلِ کبدی به یک مورد رسید و شکاف‌های واقعی سرِ جایشان ماندند.
  if (findings.length > 0 && netAbnormal.length > 0) {
    // 🔴 بازبینیِ دور ۳ (R3-CR1): یافته‌ای که زیرِ یک blocker فقط briefش نشان داده می‌شود، کلیدهایی را که
    //    must_sayِ کاملش توضیح می‌داد «پوشش‌داده» می‌کرد و بعد همان متن با brief عوض می‌شد — HCTِ ۵۵ کنارِ Hbِ ۸.۳،
    //    MCH و RBCِ بالا روی برگهٔ پان‌سیتوپنی نه توضیح داشتند نه در این تور می‌آمدند (N18). چنین یافته‌ای فقط با
    //    متنی که واقعاً نشان داده می‌شود (brief و brief_warnings) پوشش می‌دهد، نه با RULE_READS.
    // 🔴 specs/009 (R6، M200): همین کلاس برای یافته‌ای که زیرِ blocker *کاملاً* پنهان می‌شود. WBC 80 + بازوفیل ۵٪ →
    //    cml_suspicion و cll_suspicion_nccn match می‌شدند، زیرِ extreme_leukocytosis پنهان می‌ماندند و BASO_ABS/LYMPH_ABS را
    //    «پوشش‌داده» می‌کردند: بازوفیلِ ۴۰۰۰ و لنفوسیتِ ۶۴۰۰ نه در متن بودند نه در این تور. یافتهٔ پنهان با RULE_READS هیچ پوششی نمی‌دهد؛ فقط اگر متنِ فشردهٔ «یافتهٔ تکمیلی» عددی را نام ببرد (rescued، پایین‌تر) پوشش با همان متن حساب می‌شود.
    const br = blockerRankOf(findings);
    const hidden = new Set(Number.isFinite(br)
      ? findings.filter((f) => rank(f.urgency) > br && !f.always_show && !f.keep_under_blocker)   // P150: همان isDemoted
      : []);
    const briefed = new Set(findings.filter((f) => willBrief(f, findings)));
    const covered = new Set();
    for (const f of findings) {
      if (briefed.has(f) || hidden.has(f)) continue;
      for (const k of RULE_READS.get(f.rule_id) ?? []) covered.add(k);
    }
    const text = findings
      .filter((f) => !hidden.has(f))
      .map((f) => briefed.has(f)
        ? [f.headline, f.brief, f.action, (f.brief_warnings ?? []).join(" ")].join(" ")
        : [f.headline, f.must_say, f.action, (f.warnings ?? []).join(" ")].join(" "))
      .join(" ");

    let orphans = netAbnormal
      .filter((a) => !covered.has(a.test) && !textNamesTest(text, a.test))
      .sort((a, b) => rankOf(b) - rankOf(a));

    // 🔴 job 40b8a901 / fff90f58: یافتهٔ پنهان‌شده‌ای که *خودش* عددی را نام می‌برد که هیچ متنِ نمایشی نمی‌گوید، قبلاً
    //    بی‌صدا حذف می‌شد و همان عدد زیرِ «توضیحِ آمادهٔ اختصاصی نداریم» می‌آمد — بیمار عددِ دارای‌توضیحِ موتور را
    //    «بی‌توضیح» می‌خواند (N18/N2). حالا چنین یافته‌ای به شکلِ فشرده برمی‌گردد. یافته‌ای که چیزِ تازه‌ای نمی‌گوید
    //    (کلیدهایش را متنِ دیگری گفته، مثلِ leukopenia زیرِ pancytopenia) پنهان می‌ماند تا اورژانس رقیق نشود؛ شمارشش در
    //    suppressed/suppressed_ids می‌ماند. ملاک، متنِ فشرده است نه RULE_READS (N18: پوششْ خاصیتِ متنِ دیده‌شده است).
    // 🔴 بازبینیِ medium ۲۰۲۶-۱۰-۱۳ (M2/M30/M31، P105): نامزدِ نجات «عددی است که متنِ نمایشی نامش را نمی‌برد»، نه «عددی که هیچ
    //    یافتهٔ نمایشی سورسش را نمی‌خواند». potassium_critical توکنِ MG را می‌خواند ولی برای Mgِ پایین عمداً ساکت است (مالک
    //    magnesium_depletion است)؛ severe_acidosis قند را، calcium_abnormal PTH را. پس Mg 1.2 زیرِ K 2.4، قندِ ۵۶ زیرِ HCO3 8.8 و PTH 4
    //    زیرِ کلسیمِ ۶٫۲ «پوشش‌داده» حساب می‌شدند و هیچ‌جای گزارش نبودند. فقط یافتهٔ *پنهانی* که خودش آن عدد را نام ببرد برمی‌گردد
    //    (فشرده، بی‌دستور)؛ تورِ «توضیح داده نشدند» بی‌تغییر است.
    //    «نام بردن» بی‌عدد کافی نیست: «کلسیمِ پایین می‌تواند از کاهشِ منیزیم باشد» Mgِ ۰٫۸ را نمی‌گوید.
    //    عددی که یافتهٔ نمایشی می‌گوید مالِ همان یافته است (قندِ ۶۵۰ زیرِ hhs_pattern): glycemiaِ پنهان تکرارِ کم‌فوریت‌ترِ همان حرف است
    //    و برنمی‌گردد (CB11). «مالک» یعنی یافتهٔ نمایشی‌ای که کلید را می‌خواند یا نام می‌برد *و* عددش را می‌گوید (hhs_pattern «قند خون» می‌گوید، نه «قند ناشتا»).
    const escN = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const shownText = (f) => briefed.has(f)
      ? [f.headline, f.brief, (f.brief_warnings ?? []).join(" ")].join(" ")
      : [f.headline, f.must_say, (f.warnings ?? []).join(" ")].join(" ");
    const quoted = (a) => a.value != null && findings.some((f) => {
      if (hidden.has(f) || f.rescue_ignores?.includes(a.test)) return false;
      const t = shownText(f);
      return (RULE_READS.get(f.rule_id)?.has(a.test) || textNamesTest(t, a.test))
        && new RegExp(`(^|[^0-9.])${escN(a.value)}($|[^0-9])`).test(t);
    });
    const unnamed = netAbnormal.filter((a) => !quoted(a));
    if (unnamed.length > 0 && hidden.size > 0) {
      const seen = (f) => `${f.headline ?? ""} ${compactBody(f)}`;
      // حریصانه، فوری‌ترین اول: یافته‌ای که فقط عددی را تکرار می‌کند که یافتهٔ نجات‌یافتهٔ قبلی گفته، پنهان می‌ماند
      // (TSH 7 در thyroid و hypothyroid_dyslipidemia_link؛ X19).
      let left = unnamed;
      for (const f of [...hidden].sort((x, y) => rank(x.urgency) - rank(y.urgency))) {
        // یافتهٔ فنی (خطای نمونه/دستگاه) یا آن‌که خودش کنار گذاشته، تکمیلی نمی‌شود؛ کلیدش به خطِ صادقانهٔ «توضیح داده نشدند» می‌رود.
        if (f.technical || f.no_supplementary || NO_SUPPLEMENTARY_IDS.has(f.rule_id)) continue;
        // خواندنِ کلید هم بس است: compactText عددِ برگه را خودش به جملهٔ فشرده می‌افزاید (hypoglycemia نامِ «قند ناشتا» را نمی‌برد).
        const named = unnamed.filter((a) => !f.omit_keys?.includes(a.test) && (textNamesTest(seen(f), a.test) || RULE_READS.get(f.rule_id)?.has(a.test)));
        // معیارِ برگشت فقط عددِ *تازه* است؛ ولی جملهٔ فشرده هر عددی را که نام می‌برد با مقدارش می‌گوید (M241g).
        if (named.some((a) => left.includes(a))) { rescued.set(f, named); left = left.filter((a) => !named.includes(a)); }
      }
      if (rescued.size > 0) {
        const extra = [...rescued.keys()].map((f) => `${f.headline ?? ""} ${compactText(f, rescued.get(f), engineOut)}`).join(" ");
        orphans = orphans.filter((a) => !textNamesTest(extra, a.test));
      }
    }

    // P194-R: applyPhCitation (پایین‌تر) pH را در متنِ همان مالک (شکاف آنیونی، …) با جهتش نقل می‌کند؛ بی این، همان pH زیرِ «توضیح نداریم» هم می‌آمد.
    const phOwner = findings.find((x) => PH_STANDDOWN_OWNERS.includes(x.rule_id));
    if (phOwner && !hidden.has(phOwner) && !findings.some((x) => x.rule_id === "blood_ph_abnormal")) orphans = orphans.filter((a) => a.test !== "PH");

    if (orphans.length > 0) {
      const hasCritical = orphans.some((a) => a.level === "critical");
      const hasMarked = orphans.some(
        (a) => a.level === "marked" || a.level === "critical" || levelGrade(a) >= 3
      );
      const urgency = hasCritical ? "emergency" : hasMarked ? "this_week" : "routine";

      // فهرست را می‌بریم تا جمله بلند نشود؛ چون بر اساس rankOf مرتب شده،
      // آن‌چه بریده می‌شود همیشه کم‌اهمیت‌ترین‌هاست و تعدادش گفته می‌شود.
      const SHOWN = 6;
      const head = orphans.slice(0, SHOWN);
      const rest = orphans.length - head.length;
      const list = head
        .map((a) => rowQuoteFa(engineOut, a))
        .join("، ");
      const tail = rest > 0 ? ` و ${rest} مورد دیگر` : "";

      findings.push({
        rule_id: "unexplained_abnormal",
        pattern: "unexplained_abnormal",
        // ⚠️ فهرستِ ساختاریِ همان کلیدها، برای مصرف‌کنندهٔ پایین‌دست.
        //    بدونِ این، فرانت فقط می‌دانست «یک جایی در این پنل چیزی بی‌توضیح
        //    ماند» و آن پرچمِ کل‌پنلی را به *هر* ردیفِ غیرطبیعی می‌چسباند —
        //    پس بیمارِ فقر آهن کنارِ Hb و MCVِ کاملاً توضیح‌داده‌شده هم
        //    «نیازمند بررسی» می‌دید. سیگنالی که دربارهٔ پنل درست است دربارهٔ
        //    یک تست غلط است؛ همان کلاسِ N18/N16 یک لایه بالاتر.
        uncovered: orphans.map((a) => a.test),
        urgency,
        // ⚠️ هرگز blocks_others نمی‌شود: این تور جای قاعده را نمی‌گیرد،
        //    فقط چیزی را که هیچ قاعده‌ای برنداشته اضافه می‌کند.
        blocks_others: false,
        // زیر یک یافتهٔ مهم‌تر پنهان نمی‌شود، ولی نسخهٔ کوتاهش را می‌گیرد —
        // همان قراردادِ always_show/brief که D-dimer هم از آن استفاده می‌کند.
        always_show: true,
        headline: orphans.length === 1 ? "یک نتیجهٔ خارج از محدوده" : "چند نتیجهٔ خارج از محدوده",
        must_say: `${list}${tail}. علت را باید با توجه به سایر نتایج و شرایط شما بررسی کرد.`,
        brief: `${list}${tail} ${orphans.length === 1 ? "خارج از محدودهٔ مرجع است" : "خارج از محدودهٔ مرجع هستند"}.`,
        action: hasCritical
          ? "همین امروز با پزشک تماس بگیرید و این برگه را همراه ببرید."
          : hasMarked
          ? "این هفته با پزشک وقت بگیرید و این برگه را همراه ببرید."
          // 🔴 برگهٔ واقعی ۲۰۲۶-۰۹-۲۴: «این موارد را …» در فهرستِ توصیه‌ها بی‌مرجع می‌ماند — آن فهرست جدا از متن است.
          : `این نتایجِ خارج از محدوده را هم موقع مراجعه با پزشک مرور کنید: ${head.map((a) => faName(a.test)).join("، ")}${tail}.`,
        suggest: [],
        warnings: [],
      });
    }

    // ═══ کفِ فوریتِ عددِ پوشش‌داده (بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵، N29 ساختاری) ═══
    // 🔴 عددی که تنها به تورِ بالا می‌رسید فوریتِ خودش را می‌گرفت (بحرانی ⇒ emergency، شدید ⇒ this_week)، ولی وقتی قاعده‌ای
    //    دیگر آن را فقط *برای زمینه* نام می‌برد یا می‌خواند، پوشش‌داده حساب می‌شد و فوریتِ همان قاعده (اغلب routine) جایش
    //    می‌نشست: Hbِ ۱۹٫۹ِ کودکِ ۱۰ ساله تنها «این هفته» بود و کنارِ TIBC/HbF/بیلی‌روبینِ غیرمستقیم «نوبتِ عادی» — یعنی هرچه
    //    برگه کامل‌تر، بیمار کمتر شنید. اصلاحِ تک‌قاعده‌ای (P73، P84) همیشه یکی را جا می‌انداخت؛ این کف برای *هر* قاعده است:
    //    فوری‌ترین یافتهٔ نمایشیِ مالکِ آن عدد دست‌کم همان فوریتِ تور را می‌گیرد، و جملهٔ اقدامش هم با آن عوض می‌شود (N20).
    //    فقط بالا می‌برد، هرگز پایین نمی‌آورد؛ یافتهٔ پنهان/brief مالک نیست (آن‌جا blocker فوریتِ بالاتر را دارد).
    // P107 (L2، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳): چربیِ خون (کلسترول ۶۰۰، TG ۱۵۰۰) خودش اقدامِ اورژانسیِ بیمارستانی نمی‌خواهد؛ کف
    //   برایش this_week است. خطرِ پانکراتیت با جملهٔ شرطیِ lipid_profile («اگر درد شدید شکم … فوراً اورژانس») گفته می‌شود.
    //   بازبینیِ Opus (M3): TG ۱۵۰۰ کنارِ لیپاز/آمیلازِ بالا الگوی پانکراتیت است ⇒ سقف برداشته می‌شود و کفِ اورژانس می‌ماند (N29).
    const pancreasHigh = engineOut.graded.some((g) => (g.test === "LIPASE" || g.test === "AMYLASE") && g.abnormal && g.dir === "high");
    const adultAge = engineOut.age == null || engineOut.age >= 16;
    // P181 (بازبینیِ کد): استثنای پانکراتیت فقط برای چربی است؛ GGT/ALP کنارِ لیپازِ بالا اورژانس نمی‌شوند (خودِ لیپاز کفِ خودش را دارد).
    // بازبینیِ بالینی (FAIL): سقفِ GGT/ALP فقط وقتی تنها‌اند. کنارِ بیلی‌روبین یا ALT/ASTِ بالا (یرقانِ انسدادی، آسیبِ کبد) کفِ اورژانس می‌ماند.
    const liverPartnerHigh = engineOut.graded.some((g) => ["BILI_T", "BILI_D", "ALT", "AST"].includes(g.test) && g.abnormal && g.dir === "high");
    const capped = (k) => FLOOR_CAP_THIS_WEEK.has(k) && (k === "GGT" || k === "ALP" ? !liverPartnerHigh : !pancreasHigh);
    const netNeedBase = (a) => a.level === "critical" ? (capped(a.test) ? "this_week" : "emergency")
      : (a.level === "marked" || levelGrade(a) >= 3) ? "this_week" : null;
    // P107h (تصمیمِ کاربر، ردیف ۶): Hb ≤ ۸٫۵ در بزرگسال (بارداری هم) ⇒ دست‌کم soon؛ فقط بالا می‌برد (N29). عددِ ۸٫۵ تصمیمِ کاربر است.
    const netNeed = (a) => {
      const base = netNeedBase(a);
      return a.test === "HGB" && a.dir === "low" && a.value <= HB_SOON_MAX && adultAge && (base == null || base === "this_week") ? "soon" : base;
    };
    const orphanSet = new Set(orphans.map((a) => a.test));
    const shownOwners = findings.filter((f) => !hidden.has(f) && !briefed.has(f) && f.rule_id !== "unexplained_abnormal");
    const textOf = (f) => [f.headline, f.must_say].join(" ");
    for (const a of engineOut.abnormal) {
      const need = netNeed(a);
      if (!need || orphanSet.has(a.test)) continue;
      // P72 (تصمیمِ کاربر): کراتینین/اورهٔ بالای بیمارِ دیالیزیِ اعلام‌شده عمداً اورژانس نیست — کف آن تصمیم را نقض نمی‌کند (M310).
      if (onDialysis(engineOut) && DIALYSIS_SILENCED_KEYS.has(a.test)) continue;
      const owners = shownOwners.filter((f) => [...(RULE_READS.get(f.rule_id) ?? [])].includes(a.test) || textNamesTest(textOf(f), a.test));
      if (!owners.length || owners.some((f) => rank(f.urgency) <= rank(need))) continue;
      // P107 (L15، N20): فوری‌ترین مالک گاهی فقط برای زمینه از عدد نام می‌برد (potassium_critical دربارهٔ منیزیم)، و کفِ اورژانس روی
      //   کارتِ پتاسیم می‌نشست در حالی که مالکِ واقعیِ منیزیم «این هفته» می‌ماند. ترجیح: یافته‌ای که سرتیترش همان آزمایش را نام می‌برد،
      //   بعد یافته‌ای که خودِ عدد را نقل می‌کند؛ میانِ هم‌رده‌ها فوری‌ترین (رفتارِ پیشین).
      const pref = (f) => (textNamesTest(f.headline ?? "", a.test) ? 0 : String(f.must_say ?? "").includes(String(a.value)) ? 1 : 2);
      const best = Math.min(...owners.map(pref));
      const top = owners.filter((f) => pref(f) === best).reduce((x, y) => (rank(y.urgency) < rank(x.urgency) ? y : x));
      if (rank(top.urgency) <= rank(need)) continue;
      top.urgency = need;
      top.action = need === "emergency"
        ? "همین امروز با پزشک تماس بگیرید و این برگه را همراه ببرید."
        : need === "soon"
          ? "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک مراجعه کنید و این برگه را همراه ببرید."
          : "این هفته با پزشک وقت بگیرید و این برگه را همراه ببرید.";
      (top.urgency_floor_from ??= []).push(a.test);
    }
  }

  // ═══ سقفِ «انحرافِ جزئی» (P108-ب، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶) ═══ — برگهٔ تقریباً سالم (هر عددِ غیرطبیعی در ردهٔ ۲/۳ و داخلِ نوارِ
  //   جزئیِ minor.js) «این هفته» نمی‌گیرد. بعد از کفِ تور (که فقط marked/critical را بالا می‌برد، پس با این تداخل ندارد).
  applyMinorCap(findings, engineOut);

  // ═══ کفِ فوریتِ نوزادی (P57 پرسش ۵) ═══ — پیش از انتخاب، تا blocks_others و ترتیب با فوریتِ نهایی کار کنند.
  applyInpatientContext(findings, engineOut, (f, k) => RULE_READS.get(f.rule_id)?.has(k) && textNamesTest(String(f.must_say ?? ""), k));   // P142-ب: بستری ⇒ یک جملهٔ اشاره؛ پیش از صداهای کودک/نوزاد تا «شما» تبدیل شود
  // P173: جملهٔ pH پیش از لحنِ کودک/نوزاد افزوده می‌شود؛ پیش‌تر بعد از آن‌ها بود و برای والدِ کودک «pHِ خونِ شما» می‌ماند.
  applyPhCitation(findings, engineOut);
  applyNeonatalFloor(findings, engineOut);
  applyNeonatalVoice(findings, engineOut);
  applyChildVoice(findings, engineOut);
  applyPregnancyAnemiaReferral(findings, engineOut);   // P107 (L12): بارداری + Hb < ۹ ⇒ ارجاع به پزشکِ زنان/ماما
  applyInpatientVoice(findings, engineOut);   // ۲۰۲۶-۱۰-۰۸: بستری ⇒ «به پرستار/پزشکِ بخش اطلاع دهید»؛ فوریت دست‌نخورده
  applyPrintedRange(findings, engineOut);   // ۲۰۲۶-۱۰-۰۷: بازهٔ چاپ‌شدهٔ برگه کنارِ بازهٔ موتور — فقط نمایش
  // P235 (f452da18): اگر عددی که یافته را ساخته از روی عکس با اطمینانِ کم خوانده شده، همین را در متنِ همان یافته یادآوری کن.
  if (Array.isArray(engineOut.lowConfidence) && engineOut.lowConfidence.length) {
    const lowVals = new Set(
      (engineOut.graded ?? [])
        .filter((g) => g.abnormal && engineOut.lowConfidence.includes(g.test))
        .map((g) => String(g.value))
    );
    const note = " توجه: این عدد از روی عکس با اطمینان کم خوانده شده؛ پیش از نگرانی حتماً آن را با عددِ چاپ‌شده روی برگهٔ اصلی مقایسه کنید.";
    for (const f of findings) {
      if (f.key_number != null && lowVals.has(String(f.key_number)) && typeof f.must_say === "string" && !f.must_say.includes("اطمینان کم خوانده شده")) {
        f.must_say = f.must_say.trimEnd() + note;
      }
    }
  }
  applyQualGloss(findings);   // بندِ ۵ (LIS ۲۰۲۶-۱۰-۰۶): «Negative» ⇒ «Negative» (منفی) — فقط معنا، بی‌تغییرِ حکم
  applyBareFluidVoice(findings, engineOut);

  // ═══ تورِ ایمنی ۳: نتیجهٔ کیفی/بی‌درجه زیرِ blocker (بازبینیِ ۲۰۲۶-۱۰-۱۳، یافتهٔ ۱۲) ═══
  // 🔴 تورِ ۲ فقط یافته‌ای را برمی‌گرداند که *عددِ graded* بی‌توضیحی را نام ببرد. کشتِ خونِ مثبت، HIV/HBsAg/HCVِ واکنش‌گر، hCGِ مثبت،
  //    VDRL و … عدد ندارند؛ پس زیرِ potassium_critical کاملاً ناپدید می‌شدند — نه در متن، نه در «توضیح داده نشدند» (N18/N28).
  //    یافتهٔ پنهانی که هیچ کلیدِ graded ِ این برگه را نمی‌خواند، دربارهٔ ردیفی است که تورِ ۲ اصلاً نمی‌بیند؛ همان قالبِ «یافتهٔ تکمیلی»
  //    را می‌گیرد (فقط جملهٔ اول، بی action/warnings/suggest — فوریت و دستورِ نهایی دست‌نخورده). یافته‌ای که کلیدِ graded می‌خواند
  //    (leukopenia زیرِ pancytopenia) همچنان به داوریِ تورِ ۲ سپرده است.
  {
    const br = blockerRankOf(findings);
    if (Number.isFinite(br)) {
      const gradedKeys = new Set((engineOut.graded ?? []).map((g) => g.test));
      for (const f of findings) {
        if (rank(f.urgency) <= br || f.always_show || rescued.has(f)) continue;
        if (f.technical || f.no_supplementary || NO_SUPPLEMENTARY_IDS.has(f.rule_id)) continue;
        if (f.rule_id === "unexplained_abnormal") continue;
        if ([...(RULE_READS.get(f.rule_id) ?? [])].some((k) => gradedKeys.has(k))) continue;
        rescued.set(f, []);
      }
    }
  }

  // ═══ انتخاب یافته‌ها ═══
  // 🔴 باگ قبلی: .find() فقط اولین blocks_others را برمی‌داشت و
  //    بقیه را دور می‌ریخت. بیمار با تروپونین مثبت + پلاکت ۳۰ +
  //    لاکتات ۶ فقط تروپونین را می‌دید — سه اورژانس ناپدید.
  //
  //    خطر واقعی: پلاکت ۳۰ یعنی خطر خونریزی. اگر پنهان بماند و
  //    بیمار برای «مشکل قلبی» آسپرین بگیرد، کشنده است.
  //
  // درست: blocks_others یعنی «موارد کم‌اهمیت‌تر را بپوشان»،
  //       نه «بقیه‌ی اورژانس‌ها را حذف کن».
  // blocks_others یعنی «موارد کم‌اهمیت‌تر را بپوشان» — یعنی هرچه فوریتش از
  // خودِ blocker پایین‌تر است. نه هاردکد "emergency": اگر روزی blocker با
  // فوریت this_week تعریف شود، فیلترِ === "emergency" خودِ blocker را هم
  // حذف می‌کرد و selected خالی می‌شد → overall_urgency اشتباهاً "none".
  const blockerRank = blockerRankOf(findings);
  const hasBlocker = Number.isFinite(blockerRank);

  // always_show: یافته‌ای که حتی زیر یک blockerِ مهم‌تر هم نباید پنهان شود
  //   (مثل D-dimer که همیشه باید دست‌کم یک اشارهٔ کوتاه داشته باشد). بقیهٔ
  //   موارد کم‌اهمیت‌تر طبق روال پنهان می‌شوند تا پیام اورژانس رقیق نشود —
  //   مگر اینکه عددی را توضیح بدهند که هیچ متنِ نمایشی نمی‌گوید (rescued، تورِ ایمنی ۲):
  //   آن‌ها «یافتهٔ تکمیلی» می‌شوند، نه حذف.
  // P147-۲ (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۴): keep_under_blocker = یافته‌ای که علتِ احتمالیِ خودِ یافتهٔ فوری است (آنتی‌بادیِ خودایمنیِ مثبت،
  //   کمپلمانِ پایین، گلومرولونفریت، اتصالِ لوپوس). زیرِ blocker کامل می‌ماند — با عدد و پیشنهادها؛ زمان‌بندیِ actionش را
  //   buildEngineRecommendations مثلِ هر اقدامِ غیرنهایی کنار می‌گذارد (pickFinalAction همان فوری‌ترین می‌ماند).
  const isDemoted = (f) => hasBlocker && rank(f.urgency) > blockerRank && !f.always_show && !f.keep_under_blocker;
  const demoted = findings.filter(isDemoted);
  const selected = findings.filter((f) => !isDemoted(f));
  // به ترتیبِ فوریت (پایدار) تا شمارهٔ «۱ از n» همان ترتیبی باشد که بعد از shown.sort دیده می‌شود.
  const supplementary = demoted.filter((f) => rescued.has(f)).sort((x, y) => rank(x.urgency) - rank(y.urgency));

  // P107 (L17، کلاسِ M155/N20): safety_warnings هشدارِ دارویی‌ای است که با کوتاه یا تکمیلی شدنِ یافته نباید بیفتد
  //   (آسپرین/NSAID کنارِ INRِ بالا یا کراتینینِ بالا). دستورِ زمان ندارد، پس با دستورِ نهاییِ اورژانس رقابت نمی‌کند.
  const withSafety = (ws, f) => [...ws, ...(f.safety_warnings ?? []).filter((w) => !ws.includes(w))];
  // یافتهٔ always_show که فقط به‌خاطر همین استثنا زیر یک blocker مانده،
  //   نسخهٔ کوتاهش (brief) را می‌گیرد تا پیام اورژانس را شلوغ نکند.
  //   brief_warnings: هشدارهایی که حتی در نسخهٔ کوتاه نباید بیفتند (مثلِ هشدارِ ناقل بودنِ HbA2 — R3-CR1).
  const shown = selected.map((f) =>
    willBrief(f, findings)
      ? { ...f, must_say: f.brief, warnings: withSafety(f.brief_warnings ?? [], f), suggest: [] }
      : f
  );
  // یافتهٔ تکمیلی: فقط جملهٔ اولِ خودِ قاعده، با برچسب و شمارش. action/warnings/suggest/protected نمی‌آیند —
  // فوریت و دستورِ نهایی و ترتیبِ اورژانس دست‌نخورده می‌ماند (این‌ها فوریتِ پایین‌تر از blocker دارند و
  // pickFinalAction/overall_urgency را عوض نمی‌کنند). forbid و key_number می‌مانند.
  supplementary.forEach((f) => {
    shown.push({
      ...f,
      // برچسب و شماره‌گذاری نیست: server.js همهٔ تکمیلی‌ها را در یک پاراگرافِ «موارد دیگر» می‌آورد (printed.js، supplementaryParagraph).
      must_say: compactText(f, rescued.get(f), engineOut),
      action: "",
      warnings: withSafety([], f),
      suggest: [],
      protected: [],
      supplementary: true,
    });
  });

  // ═══ P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): یافتهٔ «بی‌اقدام» ═══
  // روی یک برگهٔ تقریباً سالم ۱۲ کارت و یک تفسیرِ ۸۰۰ کلمه‌ای ساخته می‌شد که فقط ۵ موردش اقدامی داشت (eAG، شاخصِ آتروژنیک، کشتِ منفی،
  //   IgMِ منفی، B12ِ مرزیِ بی‌علامت …). قاعده‌ای که خودش می‌داند حرفش اقدامی ندارد `info: true` و یک `minor_line` (با عددِ خودش) می‌دهد؛
  //   اینجا آن یافته به همان یک خط تبدیل می‌شود، به مدل نمی‌رود (prompt.js) و موتور آن را در پاراگرافِ «موارد دیگر، بی‌اقدام» می‌نویسد
  //   (printed.js). حذف نمی‌شود (N18): عددش در همان خط هست. فقط routine؛ یافتهٔ فوری‌تر هرگز جمع نمی‌شود.
  for (let i = 0; i < shown.length; i++) {
    const f = shown[i];
    if (!f.info || f.urgency !== "routine" || f.supplementary) continue;
    const { key_number: _kn, ...rest } = f;
    // action هم خالی: «در فرصتِ مناسب با پزشک مطرح کنید»ِ یافتهٔ بی‌اقدام در فهرست تکرارِ دستورِ دیگر بود (buildEngineRecommendations
    //   برای برگه‌ای که *همه*‌اش بی‌اقدام است minor_action را می‌گذارد — همان دستورِ خودِ یافته که applyInpatientVoice بالاتر بازنویسی کرده، X18).
    shown[i] = { ...rest, must_say: markFaNumbers(f.minor_line ?? f.must_say), action: "", minor_action: markFaNumbers(f.action ?? ""), warnings: withSafety([], f), suggest: [], protected: [], minor: true };
    //   ↑ markFaNumbers: خطِ minor متنِ دست‌نویسِ خودِ قاعده است و «نام + شماره» از قبل در آن تنیده
    //     شده، پس joinFaNumber اینجا کار نمی‌کند. «MPV 7 fL» بدونِ نشانگر «MPV» را چپِ «7» می‌نشاند
    //     (اندازه‌گیریِ مرورگر: ۶ از ۸ جفت غلط). جزئیات و شواهد: rules/faText.js.
    //     minor_action هم نشان‌گذاری می‌شود چون برای برگه‌ای که همه‌اش بی‌اقدام است، prompt.js آن را
    //     به‌عنوان دستورِ نهایی به کاربر نشان می‌دهد (X18).
  }

  // ترتیب: فوریت، سپس یافته‌های اقدام‌دار پیش از بی‌اقدام، سپس — فقط در routine — بزرگیِ انحرافِ عددی که خودِ یافته نقل می‌کند
  //   (CK ۳۵۷ با سقفِ ۱۹۰ پیش از TG ۱۵۳ با سقفِ ۱۵۰). نسبتِ انحراف میانِ دو آزمایشِ متفاوت شدتِ بالینی نیست (پلاکتِ ۹۰ در برابرِ ASTِ ۹۰)،
  //   پس بالاتر از routine ترتیبِ قاعده‌ها می‌ماند؛ pickFinalAction هم تساوی را با همین ترتیب می‌شکند.
  const devOf = (f) => {
    let m = 0;
    const text = String(f.must_say ?? "");
    for (const g of engineOut.graded ?? []) {
      if (!g.abnormal || !text.includes(String(g.value))) continue;
      const [lo, hi] = String(g.range ?? "").split("–").map(Number);
      const r = g.dir === "high" && hi > 0 ? g.value / hi : g.dir === "low" && g.value > 0 && lo > 0 ? lo / g.value : 1;
      if (Number.isFinite(r) && r > m) m = r;
    }
    return m;
  };
  const lowTier = (u) => u === "routine";
  // یافتهٔ تکمیلی ترتیبِ خودش را دارد («۱ از n»، M241) و بیرون از این مرتب‌سازی است.
  //   تورهای «بی‌توضیح» (unexplained/unmatched) آخرِ ردهٔ خودشان می‌مانند: جملهٔ «این‌ها توضیح داده نشدند» پیش از یافتهٔ نام‌دار نمی‌آید.
  const NETS = new Set(["unexplained_abnormal", "unmatched_abnormal"]);
  const dev = new Map(shown.map((f) => [f, !lowTier(f.urgency) || f.supplementary ? 0 : NETS.has(f.rule_id) ? -1 : devOf(f)]));
  shown.sort((a, b) => rank(a.urgency) - rank(b.urgency)
    || (a.minor === true) - (b.minor === true)
    || (lowTier(a.urgency) ? dev.get(b) - dev.get(a) : 0));

  // ═══ CLSI — هشدارهای پیش‌تحلیلی ═══
  // بعد از انتخابِ یافته‌ها اجرا می‌شود، نه قبلش: هشداری که به یافتهٔ
  // پنهان‌شده بچسبد، با آن پنهان می‌شود. این‌طور اگر هدفش سرکوب شده باشد،
  // به‌عنوان هشدارِ عمومی برمی‌گردد و گم نمی‌شود.
  // ⚠️ هیچ‌کدام از این‌ها فوریت را تغییر نمی‌دهند — فقط متن اضافه می‌کنند.
  const preanalytical = attachPreanalytical(shown, preanalyticalCaveats(engineOut));
  applyCauseLinks(shown, engineOut);

  const result = {
    findings: shown,
    overall_urgency: shown[0]?.urgency ?? "none",
    has_critical: shown.some((f) => f.urgency === "emergency"),
    // چند یافته زیرِ blocker از متنِ کامل افتاد (پیش از این: همه حذف می‌شدند؛ حالا آن‌هایی که عددِ بی‌توضیح را
    // می‌گویند فشرده برمی‌گردند). suppressed_ids همهٔ آن‌هاست، supplementary_ids فقط زیرمجموعهٔ نمایش‌داده‌شده.
    suppressed: demoted.length,
    suppressed_ids: demoted.map((f) => f.rule_id),
    supplementary_ids: supplementary.map((f) => f.rule_id),
    // قاعده‌هایی که استثنا دادند و یافته‌شان از گزارش افتاد. آرایهٔ خالی یعنی
    // هیچ‌کدام نیفتاده — نه اینکه کسی نگاه نکرده. ⚠️ اگر روزی ناخالی شد،
    // یعنی بیمار یک گزارشِ ناقص گرفته و هیچ‌جای دیگری این را نمی‌گوید.
    rules_failed: rulesFailed,
    // هشدارهای پیش‌تحلیلیِ بی‌صاحب (هدفشان در این پنل یافته‌ای نداشت)
    preanalytical,
  };
  HIDDEN_FINDINGS.set(result, demoted.filter((f) => !supplementary.includes(f)));
  return result;
}
