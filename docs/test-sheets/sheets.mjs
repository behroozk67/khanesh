// برگه‌های ساختگی برای آزمودنِ تفسیر. هر مقدار فقط یک‌بار اینجا نوشته می‌شود: هم عکس از آن ساخته می‌شود، هم خروجیِ مرجع.
// ردیف: [نام، نتیجه، واحد، محدودهٔ مرجع، پرچم]. بخش‌ها: [سرتیتر، [ردیف‌ها]].
const URINE_OK = ["Urine Analysis", [
  ["Color", "Yellow", "", "", ""], ["Appearance", "Clear", "", "", ""], ["Specific Gravity", "1.018", "", "1.005 - 1.030", ""],
  ["pH", "6.0", "", "5.0 - 8.0", ""], ["Protein", "Negative", "", "Negative", ""], ["Glucose", "Negative", "", "Negative", ""],
  ["Ketone", "Negative", "", "Negative", ""], ["Blood", "Negative", "", "Negative", ""], ["Nitrite", "Negative", "", "Negative", ""],
  ["WBC", "1-2", "/HPF", "0 - 5", ""], ["RBC", "0-1", "/HPF", "0 - 2", ""], ["Bacteria", "Not Seen", "", "", ""],
]];

// یک برگهٔ تک‌صفحه‌ای از ردیف‌های "نام|نتیجه|واحد|محدوده|پرچم".
function one(id, title, sex, years, conditions, sections) {
  const age = `${years} سال`;
  return { id, title,
    profile: { label: `${sex}، ${years} ساله`, sex, age, conditions },
    pages: [{ patient: { sex, age }, sections: Object.entries(sections).map(([t, rows]) => [t, rows.map((r) => r.split("|"))]) }] };
}

export const SHEETS = [
  {
    id: "S01", title: "کاملاً طبیعی",
    profile: { label: "مرد، ۳۸ ساله", sex: "مرد", age: "38 سال" },
    pages: [{ patient: { sex: "مرد", age: "38 سال" }, sections: [
      ["Hematology", [
        ["WBC", "6.4", "10*3/µL", "4.0 - 11.0", ""], ["RBC", "5.05", "10*6/µL", "4.5 - 5.9", ""], ["Hemoglobin", "15.1", "g/dL", "13.5 - 17.5", ""],
        ["Hematocrit", "45.0", "%", "41 - 53", ""], ["MCV", "89.1", "fL", "80 - 100", ""], ["MCH", "29.9", "pg", "27 - 33", ""],
        ["MCHC", "33.6", "g/dL", "32 - 36", ""], ["Platelet", "245", "10*3/µL", "150 - 450", ""],
      ]],
      ["Biochemistry", [
        ["Fasting Blood Sugar", "88", "mg/dL", "70 - 99", ""], ["Urea", "30", "mg/dL", "15 - 45", ""], ["Creatinine", "1.0", "mg/dL", "0.7 - 1.3", ""],
        ["Cholesterol", "172", "mg/dL", "< 200", ""], ["Triglyceride", "110", "mg/dL", "< 150", ""], ["HDL Cholesterol", "50", "mg/dL", "> 40", ""],
        ["LDL Cholesterol", "92", "mg/dL", "< 130", ""], ["AST (SGOT)", "22", "U/L", "< 40", ""], ["ALT (SGPT)", "24", "U/L", "< 41", ""],
        ["Uric Acid", "5.2", "mg/dL", "3.5 - 7.2", ""],
      ]],
      URINE_OK,
    ] }],
  },
  {
    id: "S02", title: "کودک: گلبولِ قرمزِ بالا",
    profile: { label: "پسر، ۴ ساله", sex: "مرد", age: "4 سال" },
    pages: [{ patient: { sex: "مرد", age: "4 سال" }, sections: [
      ["Hematology", [
        ["WBC", "9.8", "10*3/µL", "5.5 - 15.5", ""], ["RBC", "5.95", "10*6/µL", "3.9 - 5.3", "H"], ["Hemoglobin", "11.9", "g/dL", "11.5 - 13.5", ""],
        ["Hematocrit", "37.5", "%", "34 - 40", ""], ["MCV", "63.0", "fL", "75 - 87", "L"], ["MCH", "20.0", "pg", "24 - 30", "L"],
        ["MCHC", "31.7", "g/dL", "31 - 37", ""], ["RDW-CV", "14.0", "%", "11.5 - 14.5", ""], ["Platelet", "320", "10*3/µL", "150 - 450", ""],
      ]],
      ["Biochemistry", [
        ["Alkaline Phosphatase", "285", "U/L", "", ""], ["Creatinine", "0.4", "mg/dL", "0.3 - 0.7", ""], ["Ferritin", "42", "ng/mL", "7 - 140", ""],
        ["Calcium", "9.8", "mg/dL", "8.8 - 10.8", ""], ["Phosphorus", "5.1", "mg/dL", "", ""],
      ]],
    ] }],
  },
  {
    id: "S03", title: "بارداریِ هفتهٔ ۳۶: زردی و پروتئینِ ادرار",
    profile: { label: "زن، ۳۰ ساله، باردار هفتهٔ ۳۶", sex: "زن", age: "30 سال", pregnant: true, gestWeeks: 36 },
    pages: [{ patient: { sex: "زن", age: "30 سال" }, sections: [
      ["Hematology", [
        ["WBC", "10.8", "10*3/µL", "4.0 - 11.0", ""], ["Hemoglobin", "11.4", "g/dL", "12 - 16", "L"], ["Platelet", "95", "10*3/µL", "150 - 450", "L"],
      ]],
      ["Biochemistry", [
        ["ALT (SGPT)", "96", "U/L", "< 31", "H"], ["AST (SGOT)", "84", "U/L", "< 31", "H"], ["Bilirubin Total", "3.4", "mg/dL", "0.1 - 1.2", "H"],
        ["Bilirubin Direct", "1.9", "mg/dL", "< 0.3", "H"], ["Total Bile Acid", "46", "µmol/L", "< 10", "H"], ["Alkaline Phosphatase", "260", "U/L", "64 - 306", ""],
        ["Creatinine", "1.2", "mg/dL", "0.5 - 0.9", "H"], ["Uric Acid", "6.8", "mg/dL", "2.6 - 6.0", "H"],
      ]],
      ["Serology", [["CRP", "12", "mg/L", "< 6", "H"]]],
      ["Urine Analysis", [["Protein", "2+", "", "Negative", ""], ["Glucose", "Negative", "", "Negative", ""], ["Blood", "Negative", "", "Negative", ""]]],
    ] }],
  },
  {
    id: "S04", title: "بارداریِ هفتهٔ ۱۰: تیروئید و قند",
    profile: { label: "زن، ۲۹ ساله، باردار هفتهٔ ۱۰", sex: "زن", age: "29 سال", pregnant: true, gestWeeks: 10 },
    pages: [{ patient: { sex: "زن", age: "29 سال" }, sections: [
      ["Hormone", [["TSH", "0.05", "mIU/L", "0.4 - 4.2", "L"], ["Free T4", "2.6", "ng/dL", "0.8 - 1.8", "H"], ["Beta HCG", "98000", "mIU/mL", "", ""]]],
      ["Biochemistry", [["Fasting Blood Sugar", "96", "mg/dL", "70 - 99", ""], ["Creatinine", "0.6", "mg/dL", "0.5 - 0.9", ""]]],
      ["Hematology", [["Hemoglobin", "11.2", "g/dL", "12 - 16", "L"], ["MCV", "84", "fL", "80 - 100", ""], ["Platelet", "230", "10*3/µL", "150 - 450", ""]]],
    ] }],
  },
  {
    id: "S05", title: "نوجوان: فقرِ آهن و نوتروفیلِ پایین",
    profile: { label: "دختر، ۱۲ ساله", sex: "زن", age: "12 سال" },
    pages: [{ patient: { sex: "زن", age: "12 سال" }, sections: [
      ["Hematology", [
        ["WBC", "3.9", "10*3/µL", "4.5 - 13.5", "L"], ["RBC", "4.55", "10*6/µL", "4.0 - 5.2", ""], ["Hemoglobin", "11.3", "g/dL", "11.5 - 15.5", "L"],
        ["Hematocrit", "35.0", "%", "35 - 45", ""], ["MCV", "77.0", "fL", "77 - 95", ""], ["MCH", "24.8", "pg", "25 - 33", "L"],
        ["MCHC", "32.3", "g/dL", "31 - 37", ""], ["Platelet", "410", "10*3/µL", "150 - 450", ""],
        ["Neutrophils", "31", "%", "40 - 70", "L"], ["Lymphocytes", "58", "%", "25 - 50", "H"], ["Monocytes", "8", "%", "2 - 10", ""], ["Eosinophils", "3", "%", "1 - 5", ""],
      ]],
      ["Biochemistry", [["Ferritin", "6", "ng/mL", "13 - 150", "L"], ["Vitamin D (25-OH)", "14", "ng/mL", "30 - 100", "L"]]],
    ] }],
  },
  {
    id: "S06", title: "انسدادِ صفرا",
    profile: { label: "مرد، ۵۵ ساله", sex: "مرد", age: "55 سال" },
    pages: [{ patient: { sex: "مرد", age: "55 سال" }, sections: [
      ["Biochemistry", [
        ["Bilirubin Total", "6.2", "mg/dL", "0.1 - 1.2", "H"], ["Bilirubin Direct", "4.4", "mg/dL", "< 0.3", "H"], ["Alkaline Phosphatase", "640", "U/L", "80 - 306", "H"],
        ["Gamma GT", "610", "U/L", "< 55", "H"], ["ALT (SGPT)", "118", "U/L", "< 41", "H"], ["AST (SGOT)", "92", "U/L", "< 40", "H"],
        ["Albumin", "3.4", "g/dL", "3.5 - 5.2", "L"], ["LDH", "338", "U/L", "Adult: <65year up to 480 / >65year up to 530", ""],
        ["Fasting Blood Sugar", "112", "mg/dL", "70 - 99", "H"],
      ]],
      ["Hemostasis", [["PT", "15.8", "sec", "11 - 13.5", "H"], ["INR", "1.4", "", "0.9 - 1.1", "H"]]],
    ] }],
  },
  {
    id: "S07", title: "گازِ خون: احتباسِ دی‌اکسیدکربن",
    profile: { label: "مرد، ۶۸ ساله", sex: "مرد", age: "68 سال" },
    pages: [{ patient: { sex: "مرد", age: "68 سال" }, sections: [
      ["Arterial Blood Gas", [
        ["pH", "7.38", "", "7.35 - 7.45", ""], ["PCO2", "60", "mmHg", "35 - 45", "H"], ["PO2", "52", "mmHg", "80 - 100", "L"],
        ["HCO3", "34", "mmol/L", "22 - 26", "H"], ["O2 Saturation", "86", "%", "95 - 100", "L"],
      ]],
      ["Biochemistry", [["Sodium", "138", "mmol/L", "136 - 145", ""], ["Potassium", "4.4", "mmol/L", "3.5 - 5.1", ""], ["Chloride", "94", "mmol/L", "98 - 107", "L"]]],
    ] }],
  },
  {
    id: "S08", title: "کتواسیدوز",
    profile: { label: "مرد، ۲۴ ساله", sex: "مرد", age: "24 سال" },
    pages: [{ patient: { sex: "مرد", age: "24 سال" }, sections: [
      ["Biochemistry", [
        ["Blood Sugar (Random)", "468", "mg/dL", "70 - 140", "H"], ["Sodium", "128", "mmol/L", "136 - 145", "L"], ["Potassium", "5.9", "mmol/L", "3.5 - 5.1", "H"],
        ["Chloride", "93", "mmol/L", "98 - 107", "L"], ["Urea", "62", "mg/dL", "15 - 45", "H"], ["Creatinine", "1.5", "mg/dL", "0.7 - 1.3", "H"],
        ["BHB", "5.4", "mmol/L", "< 0.6", "H"],
      ]],
      ["Blood Gas", [["pH", "7.10", "", "7.35 - 7.45", "L"], ["HCO3", "9", "mmol/L", "22 - 26", "L"], ["PCO2", "22", "mmHg", "35 - 45", "L"]]],
      ["Urine Analysis", [["Ketone", "3+", "", "Negative", ""], ["Glucose", "4+", "", "Negative", ""]]],
    ] }],
  },
  {
    id: "S09", title: "سالمندِ دیابتی: قند، کلیه، پروستات",
    profile: { label: "مرد، ۶۴ ساله، دیابت نوع ۲", sex: "مرد", age: "64 سال", conditions: ["dm2"] },
    pages: [{ patient: { sex: "مرد", age: "64 سال" }, sections: [
      ["Biochemistry", [
        ["HbA1c", "7.8", "%", "4.0 - 5.6", "H"], ["Fasting Blood Sugar", "152", "mg/dL", "70 - 99", "H"], ["LDL Cholesterol", "114", "mg/dL", "< 130", ""],
        ["HDL Cholesterol", "38", "mg/dL", "> 40", "L"], ["Triglyceride", "210", "mg/dL", "< 150", "H"], ["Creatinine", "1.4", "mg/dL", "0.7 - 1.3", "H"],
        ["Urea", "52", "mg/dL", "15 - 45", "H"], ["Potassium", "5.3", "mmol/L", "3.5 - 5.1", "H"],
      ]],
      ["Urine Chemistry", [["Albumin/Creatinine Ratio", "3.2", "mg/mmol", "< 3.0", "H"]]],
      ["Tumor Marker", [
        ["PSA Total", "4.2", "ng/mL", "40-49 y: < 2.5 / 50-59 y: < 3.5 / 60-69 y: < 4.5", ""],
        ["Free PSA", "0.55", "ng/mL", "", ""], ["Free PSA / Total PSA", "13", "%", "> 25", "L"], ["CEA", "7.0", "ng/mL", "Non smoker: < 5 / Smokers: < 10", ""],
      ]],
    ] }],
  },
  {
    id: "S10", title: "نوزادِ ۴ روزه",
    profile: { label: "پسر، ۴ روزه", sex: "مرد", age: "4 روز" },
    pages: [{ patient: { sex: "مرد", age: "4 روز" }, sections: [
      ["Hematology", [["WBC", "15.2", "10*3/µL", "9.0 - 30.0", ""], ["Hemoglobin", "17.2", "g/dL", "14.5 - 22.5", ""], ["Platelet", "210", "10*3/µL", "150 - 450", ""]]],
      ["Biochemistry", [
        ["Bilirubin Total", "14.8", "mg/dL", "", ""], ["Bilirubin Direct", "0.5", "mg/dL", "< 0.6", ""], ["Blood Sugar", "36", "mg/dL", "40 - 90", "L"],
        ["HCO3", "14.5", "mmol/L", "17 - 24", "L"], ["Sodium", "139", "mmol/L", "133 - 146", ""], ["Potassium", "5.6", "mmol/L", "3.7 - 5.9", ""],
        ["Calcium", "9.1", "mg/dL", "7.6 - 10.4", ""],
      ]],
      ["Serology", [["CRP", "Negative", "", "", ""]]],
    ] }],
  },
  {
    id: "S11", title: "عکسِ کج، رقمِ فارسی، واحدهای SI", degrade: true,
    profile: { label: "زن، ۴۵ ساله", sex: "زن", age: "45 سال" },
    pages: [{ patient: { sex: "زن", age: "45 سال" }, patientLine: "نام بیمار: خانم نمونه — سن: ۴۵ سال", sections: [
      ["Biochemistry", [
        ["قند خون ناشتا", "۵٫۱", "mmol/L", "3.9 - 5.5", ""], ["اوره", "۲۸", "mg/dL", "15 - 45", ""], ["کراتینین", "۷۰", "µmol/L", "45 - 90", ""],
        ["کلسترول تام", "۶٫۹", "mmol/L", "< 5.2", "H"], ["تری گلیسیرید", "۱٫۴", "mmol/L", "< 1.7", ""], ["اسید اوریک", "4,8", "mg/dL", "2.6 - 6.0", ""],
        ["HbA1c", "37", "mmol/mol", "20 - 38", ""],
      ]],
      ["Hematology", [
        ["WBC", "7000", "/µL", "4.4 - 11.0 x10^3", ""], ["Hemoglobin", "132", "g/L", "120 - 160", ""], ["Platelet", "265000", "/µL", "150000 - 450000", ""],
        ["ESR 1st hr", "18", "mm/h", "< 20", ""],
      ]],
    ] }],
  },
  {
    id: "S12", title: "چند عددِ بحرانی، دو صفحه، و یک آزمایشِ ناشناخته",
    profile: { label: "زن، ۵۲ ساله", sex: "زن", age: "52 سال" },
    pages: [
      { patient: { sex: "زن", age: "52 سال" }, sections: [
        ["Hematology", [
          ["WBC", "2.1", "10*3/µL", "4.0 - 11.0", "L"], ["Hemoglobin", "6.4", "g/dL", "12 - 16", "L"], ["MCV", "92", "fL", "80 - 100", ""],
          ["Platelet", "12", "10*3/µL", "150 - 450", "L"], ["Neutrophils", "18", "%", "40 - 70", "L"], ["Lymphocytes", "74", "%", "20 - 45", "H"], ["Blasts", "6", "%", "0", "H"],
        ]],
        ["Biochemistry", [["Potassium", "6.9", "mmol/L", "3.5 - 5.1", "H"], ["Sodium", "118", "mmol/L", "136 - 145", "L"]]],
      ] },
      { patient: { sex: "زن", age: "52 سال" }, note: "Sample slightly hemolyzed.", sections: [
        ["Biochemistry", [
          ["Potassium", "4.1", "mmol/L", "3.5 - 5.1", ""], ["Creatinine", "0.9", "mg/dL", "0.5 - 0.9", ""], ["Calcium", "7.1", "mg/dL", "8.6 - 10.2", "L"],
          ["Troponin I", "2.4", "ng/mL", "< 0.04", "H"], ["Serum Tryptase", "28.5", "µg/L", "< 11.4", "H"],
        ]],
      ] },
    ],
  },
  {
    id: "S13", title: "سرولوژی، مقدارهای سانسورشده و کیفی",
    profile: { label: "زن، ۳۴ ساله", sex: "زن", age: "34 سال" },
    pages: [{ patient: { sex: "زن", age: "34 سال" }, sections: [
      ["Hormone", [["TSH", "< 0.01", "mIU/L", "0.4 - 4.2", "L"], ["Free T4", "1.2", "ng/dL", "0.8 - 1.8", ""], ["Anti TPO", "20", "IU/mL", "< 30", ""]]],
      ["Serology", [
        ["RF", "18", "IU/mL", "< 15", "H"], ["CRP", "3+", "", "Negative", ""], ["ANA", "1/320", "", "< 1/80", "H"], ["Wright", "1/160", "", "< 1/80", ""],
        ["2ME", "Negative", "", "", ""], ["HBs Ag", "Negative", "", "", ""], ["Anti HBs", "> 1000", "mIU/mL", "> 10 : Immune", ""], ["HCV Ab", "Non Reactive", "", "", ""],
      ]],
      ["Urine Analysis", [
        ["Protein (Urine)", "2+", "", "Negative", ""], ["Blood/Hb (Urine)", "Trace", "", "Negative", ""], ["Nitrite", "Negative", "", "Negative", ""],
        ["RBC (Urine)", "12-15", "/HPF", "0 - 2", ""], ["WBC (Urine)", "2-3", "/HPF", "0 - 5", ""], ["Cast", "RBC cast 1-2", "/LPF", "", ""],
      ]],
    ] }],
  },
  // S14–S33: بیمارانِ سرپاییِ مزمن و غیراورژانسی. ردیف: "نام|نتیجه|واحد|محدوده|پرچم".
  one("S14", "دیابتِ تازه‌کشف", "مرد", 48, [], {
    Biochemistry: ["F.B.S|138|mg/dL|70 - 99|H", "BS 2hpp|236|mg/dL|< 140|H", "Hb A1c|7.1|%|4.0 - 5.6|H", "Triglycerides|190|mg/dL|< 150|H", "Creatinine|1.0|mg/dL|0.7 - 1.3|"],
    "Urine Analysis": ["Glucose|1+||Negative|", "Protein|Negative||Negative|", "Ketone|Negative||Negative|"],
  }),
  one("S15", "دیابتِ کنترل‌شده با متفورمین", "زن", 58, ["dm2"], {
    Biochemistry: ["Fasting Blood Sugar|112|mg/dL|70 - 99|H", "2 Hours Post Prandial Glucose|152|mg/dL|< 140|H", "HbA1c|6.4|%|4.0 - 5.6|H", "Creatinine|0.8|mg/dL|0.5 - 0.9|", "Vitamin B12|186|pg/mL|200 - 900|L", "LDL Cholesterol|82|mg/dL|< 130|"],
    "Urine Chemistry": ["Urine Albumin (Microalbumin)|12|mg/L|< 20|", "Albumin/Creatinine Ratio|14|mg/g|< 30|"],
  }),
  one("S16", "پیش‌دیابت و مقاومت به انسولین", "زن", 36, [], {
    Biochemistry: ["Fasting Blood Sugar|108|mg/dL|70 - 99|H", "HbA1c|5.9|%|4.0 - 5.6|H", "Insulin (Fasting)|22|µIU/mL|2.6 - 24.9|", "HOMA-IR|5.9||< 2.5|H", "Triglyceride|165|mg/dL|< 150|H", "HDL Cholesterol|42|mg/dL|> 50|L", "Uric Acid|6.3|mg/dL|2.6 - 6.0|H"],
  }),
  one("S17", "دیابت با درگیریِ زودرسِ کلیه", "مرد", 61, ["dm2"], {
    Biochemistry: ["HbA1c|9.4|%|4.0 - 5.6|H", "Fasting Blood Sugar|214|mg/dL|70 - 99|H", "Creatinine|1.3|mg/dL|0.7 - 1.3|", "Urea|44|mg/dL|15 - 45|", "Potassium|4.8|mmol/L|3.5 - 5.1|", "eGFR|58|mL/min/1.73m2|> 60|L"],
    "Urine Chemistry": ["Urine Albumin/Creatinine Ratio|186|mg/g|< 30|H"],
  }),
  one("S18", "چربیِ مخلوط", "مرد", 45, [], {
    "Lipid Profile": ["Cholesterol Total|248|mg/dL|< 200|H", "Triglyceride|310|mg/dL|< 150|H", "HDL Cholesterol|34|mg/dL|> 40|L", "LDL Cholesterol (Direct)|156|mg/dL|< 130|H", "VLDL|62|mg/dL|< 30|H", "Non-HDL Cholesterol|214|mg/dL|< 130|H", "Cholesterol/HDL Ratio|7.3||< 5|H"],
    Biochemistry: ["Fasting Blood Sugar|96|mg/dL|70 - 99|", "TSH|2.1|mIU/L|0.4 - 4.2|"],
  }),
  one("S19", "بیمارِ قلبی روی استاتین", "مرد", 66, ["chd", "lipid"], {
    "Lipid Profile": ["Cholesterol|138|mg/dL|< 200|", "LDL Cholesterol|68|mg/dL|< 130|", "HDL Cholesterol|41|mg/dL|> 40|", "Triglyceride|128|mg/dL|< 150|"],
    Biochemistry: ["SGPT (ALT)|58|U/L|< 41|H", "SGOT (AST)|44|U/L|< 40|H", "CPK|290|U/L|39 - 308|", "Creatinine|1.1|mg/dL|0.7 - 1.3|", "NT-proBNP|96|pg/mL|< 125|"],
  }),
  one("S20", "خطرِ ارثی: LDL خیلی بالا", "زن", 31, [], {
    "Lipid Profile": ["Cholesterol|342|mg/dL|< 200|H", "LDL Cholesterol|252|mg/dL|< 130|H", "HDL Cholesterol|55|mg/dL|> 50|", "Triglyceride|118|mg/dL|< 150|", "Apo B|162|mg/dL|60 - 117|H", "Apo A1|140|mg/dL|108 - 225|", "Lipoprotein (a)|78|mg/dL|< 30|H"],
    Hormone: ["TSH|2.6|mIU/L|0.4 - 4.2|"],
  }),
  one("S21", "غربالگریِ قلب و عروق", "مرد", 54, ["htn"], {
    Biochemistry: ["Cholesterol|205|mg/dL|< 200|H", "LDL Cholesterol|131|mg/dL|< 130|H", "HDL Cholesterol|44|mg/dL|> 40|", "hs-CRP|4.6|mg/L|< 1.0|H", "Homocysteine|19|µmol/L|5 - 15|H", "Uric Acid|7.8|mg/dL|3.5 - 7.2|H", "Sodium|141|mmol/L|136 - 145|", "Potassium|3.4|mmol/L|3.5 - 5.1|L"],
  }),
  one("S22", "کم‌کاریِ تیروئیدِ هاشیموتو", "زن", 33, [], {
    Hormone: ["TSH|12.4|µIU/mL|0.4 - 4.2|H", "Free T4|0.7|ng/dL|0.8 - 1.8|L", "Anti TPO|480|IU/mL|< 34|H", "Anti Thyroglobulin|210|IU/mL|< 115|H"],
    Biochemistry: ["Cholesterol|232|mg/dL|< 200|H", "LDL Cholesterol|148|mg/dL|< 130|H"],
  }),
  one("S23", "کم‌کاریِ درمان‌شده (طبیعی)", "زن", 50, ["hypothyroid"], {
    Hormone: ["TSH|2.2|µIU/mL|0.4 - 4.2|", "T4|8.4|µg/dL|4.5 - 12|", "T3|1.2|ng/mL|0.8 - 2.0|", "T3 Uptake|30|%|24 - 37|"],
    Biochemistry: ["Fasting Blood Sugar|92|mg/dL|70 - 99|", "25 OH Vitamin D|34|ng/mL|30 - 100|"],
  }),
  one("S24", "پرکاریِ تیروئید (گریوز)", "زن", 27, [], {
    Hormone: ["TSH|0.01|µIU/mL|0.4 - 4.2|L", "Free T4|3.1|ng/dL|0.8 - 1.8|H", "Free T3|9.8|pg/mL|2.0 - 4.4|H", "TRAb|8.2|IU/L|< 1.75|H"],
    Hematology: ["WBC|5.1|10*3/µL|4.0 - 11.0|", "Neutrophils|52|%|40 - 70|"],
    Biochemistry: ["SGPT (ALT)|36|U/L|< 31|H", "Alkaline Phosphatase|320|U/L|64 - 306|H"],
  }),
  one("S25", "آرتریتِ روماتوئید", "زن", 44, [], {
    Serology: ["RF (Quantitative)|86|IU/mL|< 15|H", "Anti CCP|240|U/mL|< 20|H", "CRP|28|mg/L|< 6|H", "ANA|Negative||Negative|"],
    Hematology: ["ESR 1st hr|52|mm/h|< 20|H", "Hemoglobin|11.0|g/dL|12 - 16|L", "MCV|84|fL|80 - 100|", "Platelet|468|10*3/µL|150 - 450|H"],
    Biochemistry: ["Uric Acid|4.4|mg/dL|2.6 - 6.0|", "SGPT (ALT)|22|U/L|< 31|"],
  }),
  one("S26", "شکِ لوپوس", "زن", 26, [], {
    Serology: ["ANA (IFA)|1/640 Homogeneous||< 1/80|H", "Anti ds-DNA|180|IU/mL|< 30|H", "C3|58|mg/dL|90 - 180|L", "C4|6|mg/dL|10 - 40|L", "Anti Phospholipid IgG|8|U/mL|< 12|"],
    Hematology: ["WBC|3.2|10*3/µL|4.0 - 11.0|L", "Hemoglobin|10.8|g/dL|12 - 16|L", "Platelet|128|10*3/µL|150 - 450|L"],
    "Urine Analysis": ["Protein|2+||Negative|", "RBC|10-12|/HPF|0 - 2|H"],
    Biochemistry: ["Creatinine|0.8|mg/dL|0.5 - 0.9|"],
  }),
  one("S27", "سلیاک با کم‌خونی", "زن", 29, [], {
    Serology: ["Anti tTG IgA|120|U/mL|< 10|H", "Total IgA|210|mg/dL|70 - 400|", "HLA-B27|Negative|||"],
    Hematology: ["Hemoglobin|10.2|g/dL|12 - 16|L", "MCV|72|fL|80 - 100|L"],
    Biochemistry: ["Ferritin|7|ng/mL|13 - 150|L", "Folic Acid|3.1|ng/mL|4.6 - 18.7|L", "Vitamin D (25-OH)|16|ng/mL|30 - 100|L", "Calcium|8.7|mg/dL|8.6 - 10.2|"],
  }),
  one("S28", "پنلِ تومورمارکرِ چکاپ، همه طبیعی", "زن", 47, [], {
    "Tumor Marker": ["CEA|1.8|ng/mL|< 5|", "CA 125|18|U/mL|< 35|", "CA 15-3|14|U/mL|< 31|", "CA 19-9|11|U/mL|< 37|", "AFP|3.0|ng/mL|< 8.5|", "HE4|48|pmol/L|< 70|"],
  }),
  one("S29", "مارکرِ کمی بالا در فردِ بی‌سابقه", "زن", 39, [], {
    "Tumor Marker": ["CA 125|52|U/mL|< 35|H", "CA 19-9|44|U/mL|< 37|H", "CEA|2.4|ng/mL|< 5|", "AFP|2.1|ng/mL|< 8.5|"],
    Hematology: ["Hemoglobin|12.6|g/dL|12 - 16|", "Platelet|260|10*3/µL|150 - 450|"],
  }),
  one("S30", "پایشِ شیمی‌درمانی", "زن", 55, ["cancer"], {
    Hematology: ["WBC|3.1|10*3/µL|4.0 - 11.0|L", "Neutrophils|48|%|40 - 70|", "Hemoglobin|10.4|g/dL|12 - 16|L", "Platelet|132|10*3/µL|150 - 450|L"],
    Biochemistry: ["SGPT (ALT)|52|U/L|< 31|H", "Creatinine|0.9|mg/dL|0.5 - 0.9|", "Magnesium|1.5|mg/dL|1.6 - 2.6|L"],
    "Tumor Marker": ["CA 15-3|48|U/mL|< 31|H", "CEA|6.2|ng/mL|< 5|H"],
  }),
  one("S31", "عفونتِ سادهٔ ادرار", "زن", 28, [], {
    "Urine Analysis": ["Appearance|Cloudy||Clear|", "Nitrite|Positive||Negative|H", "Leukocyte Esterase|2+||Negative|H", "WBC|25-30|/HPF|0 - 5|H", "RBC|4-6|/HPF|0 - 2|H", "Bacteria|Many||Not Seen|", "Epithelial Cells|1-2|/HPF||"],
    "Urine Culture": ["Culture|E. coli|||", "Colony Count|> 100000|CFU/mL||"],
  }),
  one("S32", "نمونهٔ ادرارِ آلوده", "زن", 35, [], {
    "Urine Analysis": ["Appearance|Semi Turbid||Clear|", "Nitrite|Negative||Negative|", "Leukocyte Esterase|1+||Negative|", "WBC|8-10|/HPF|0 - 5|H", "RBC|1-2|/HPF|0 - 2|", "Bacteria|Moderate|||", "Epithelial Cells|Many|/HPF||", "Mucus|Moderate|||", "Crystals|Ca Oxalate (Few)|||"],
    "Urine Culture": ["Culture|Mixed growth|||"],
  }),
  one("S33", "سنگِ ادراری و نقرس", "مرد", 42, [], {
    "Urine Analysis": ["Specific Gravity|1.030||1.005 - 1.030|", "pH|5.0||5.0 - 8.0|", "Blood|2+||Negative|H", "RBC|15-20|/HPF|0 - 2|H", "WBC|2-4|/HPF|0 - 5|", "Nitrite|Negative||Negative|", "Crystals|Uric Acid (Many)|||"],
    Biochemistry: ["Uric Acid|8.9|mg/dL|3.5 - 7.2|H", "Calcium|9.6|mg/dL|8.6 - 10.2|", "Creatinine|1.1|mg/dL|0.7 - 1.3|", "Urea|34|mg/dL|15 - 45|"],
  }),
];

export const imageName = (s, i) => `${s.id}${s.pages.length > 1 ? `-p${i + 1}` : ""}.png`;
