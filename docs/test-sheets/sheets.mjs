// برگه‌های ساختگی برای آزمودنِ تفسیر. هر مقدار فقط یک‌بار اینجا نوشته می‌شود: هم عکس از آن ساخته می‌شود، هم خروجیِ مرجع.
// ردیف: [نام، نتیجه، واحد، محدودهٔ مرجع، پرچم]. بخش‌ها: [سرتیتر، [ردیف‌ها]].
const URINE_OK = ["Urine Analysis", [
  ["Color", "Yellow", "", "", ""], ["Appearance", "Clear", "", "", ""], ["Specific Gravity", "1.018", "", "1.005 - 1.030", ""],
  ["pH", "6.0", "", "5.0 - 8.0", ""], ["Protein", "Negative", "", "Negative", ""], ["Glucose", "Negative", "", "Negative", ""],
  ["Ketone", "Negative", "", "Negative", ""], ["Blood", "Negative", "", "Negative", ""], ["Nitrite", "Negative", "", "Negative", ""],
  ["WBC", "1-2", "/HPF", "0 - 5", ""], ["RBC", "0-1", "/HPF", "0 - 2", ""], ["Bacteria", "Not Seen", "", "", ""],
]];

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
];

export const imageName = (s, i) => `${s.id}${s.pages.length > 1 ? `-p${i + 1}` : ""}.png`;
