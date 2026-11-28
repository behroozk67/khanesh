// probe: what the engine says today about pregnancy panels (spec 029 gap analysis)
import { pathToFileURL } from "node:url";
const root = "C:/Users/surface/Desktop/khanesh-project/khanesh-server/rules/";
const { runEngine } = await import(pathToFileURL(root + "adapter.js"));
const { runPatterns } = await import(pathToFileURL(root + "patterns.js"));

const t = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });
const only = process.argv[2];
const full = process.argv.includes("--full");

export function run(label, patient, tests) {
  if (only && only !== "--full" && !label.startsWith(only)) return;
  const e = runEngine({ patient: { sex: "F", age: 29, pregnant: true, ...patient }, tests });
  const r = runPatterns(e);
  console.log(`\n=== ${label}  [${JSON.stringify(patient)}] urgency=${r.overall_urgency ?? r.urgency}`);
  console.log("rows: " + e.graded.map((g) => `${g.test}=${g.value}${g.abnormal ? "(" + g.dir + ")" : ""}`).join(" "));
  if (e.unmapped?.length) console.log("unmapped: " + JSON.stringify(e.unmapped.map((u) => u.name ?? u)));
  const un = Object.keys(e.ungraded ?? {});
  if (un.length) console.log("ungraded: " + un.map((k) => `${k}:${e.ungraded[k].reason}`).join(" "));
  const fs = r.findings ?? [];
  for (const f of fs) {
    console.log(`- ${f.rule_id ?? f.pattern} [${f.urgency}] ${f.headline}`);
    if (full) {
      console.log("    must_say: " + f.must_say);
      if (f.action) console.log("    action: " + f.action);
      if (f.warnings?.length) console.log("    warnings: " + f.warnings.join(" | "));
      if (f.suggest?.length) console.log("    suggest: " + f.suggest.join("، "));
    }
  }
}

// ── 1) physiological values of a healthy pregnancy (Table 44.2 direction) ──
run("A1 normal 3rd tri biochem", { gestWeeks: 34 }, [
  t("ALP", 260, "U/L", "40-130"), t("Albumin", 3.1, "g/dL", "3.5-5.2"), t("Total Protein", 5.9, "g/dL", "6.4-8.3"),
  t("BUN", 6, "mg/dL", "7-20"), t("Creatinine", 0.45, "mg/dL", "0.6-1.1"), t("Uric Acid", 4.5, "mg/dL", "2.6-6.0"),
  t("CK", 20, "U/L", "26-192"), t("Mg", 1.5, "mg/dL", "1.6-2.6"), t("Calcium", 8.3, "mg/dL", "8.6-10.2"),
]);
run("A2 normal 3rd tri heme/coag", { gestWeeks: 34 }, [
  t("WBC", 13200, "/uL", "4000-11000"), t("Hb", 11.2, "g/dL", "12-16"), t("Hct", 33, "%", "36-46"), t("MCV", 90, "fL", "80-100"),
  t("PLT", 190000, "/uL", "150000-450000"), t("ESR", 55, "mm/hr", "0-20"), t("Fibrinogen", 520, "mg/dL", "200-400"),
  t("D-Dimer", 1.2, "mg/L FEU", "<0.5"), t("PT", 11, "sec", "11-14"), t("aPTT", 24, "sec", "25-35"),
]);
run("A3 normal 3rd tri hormones", { gestWeeks: 34 }, [
  t("Cortisol AM", 40, "ug/dL", "6-23"), t("Prolactin", 180, "ng/mL", "4-23"), t("Aldosterone", 60, "ng/dL", "3-16"),
  t("PTH", 70, "pg/mL", "15-65"), t("1,25 (OH)2 Vitamin D", 110, "pg/mL", "20-79"), t("Total T4", 13.5, "ug/dL", "5.1-14.1"),
  t("T3", 220, "ng/dL", "80-200"), t("TBG", 45, "ug/mL", "13-39"),
]);
run("A4 normal 3rd tri iron/lipid/lytes", { gestWeeks: 34 }, [
  t("Transferrin", 480, "mg/dL", "200-360"), t("TIBC", 500, "ug/dL", "250-450"), t("Iron", 60, "ug/dL", "50-170"),
  t("Ferritin", 18, "ng/mL", "15-150"), t("Cholesterol", 290, "mg/dL", "<200"), t("Triglyceride", 320, "mg/dL", "<150"), t("LDL", 170, "mg/dL", "<130"),
  t("HCO3", 19, "mmol/L", "22-29"), t("Na", 135, "mmol/L", "136-145"), t("K", 3.8, "mmol/L", "3.5-5.1"), t("Cl", 106, "mmol/L", "98-107"),
]);
run("A5 normal pregnancy urine", { gestWeeks: 30 }, [
  { name: "Glucose", value: "1+", kind: "urine" }, { name: "Protein", value: "Trace", kind: "urine" }, t("FBS", 78, "mg/dL", "70-100"),
]);

// ── 2) pregnancy liver disease ──
run("B1 AFLP 37w", { gestWeeks: 37 }, [
  t("Bilirubin Total", 7.2, "mg/dL", "0.2-1.2"), t("AST", 180, "U/L", "5-40"), t("ALT", 140, "U/L", "5-40"),
  t("Uric Acid", 8.1, "mg/dL", "2.6-6.0"), t("FBS", 48, "mg/dL", "70-100"), t("PLT", 190000, "/uL", "150000-450000"),
]);
run("B2 cholestasis 33w", { gestWeeks: 33 }, [
  t("ALP", 420, "U/L", "40-130"), t("AST", 70, "U/L", "5-40"), t("ALT", 85, "U/L", "5-40"), t("Bilirubin Total", 1.6, "mg/dL", "0.2-1.2"),
  t("Total Bile Acid", 48, "umol/L", "<10"),
]);
run("B3 bile acid only 33w", { gestWeeks: 33 }, [t("Bile Acids", 45, "umol/L", "0-10"), t("ALT", 25, "U/L", "5-40")]);
run("B4 hyperemesis 9w", { gestWeeks: 9 }, [
  t("AST", 80, "U/L", "5-40"), t("ALT", 120, "U/L", "5-40"), t("Bilirubin Total", 1.7, "mg/dL", "0.2-1.2"), t("K", 3.0, "mmol/L", "3.5-5.1"),
  t("Na", 132, "mmol/L", "136-145"), { name: "Ketone", value: "3+", kind: "urine" },
]);
run("B5 HELLP 31w", { gestWeeks: 31 }, [t("PLT", 70000, "/uL", "150000-450000"), t("AST", 210, "U/L", "5-40"), t("ALT", 190, "U/L", "5-40"), t("LDH", 900, "U/L", "125-220")]);
run("B6 ALT mild 36w alone", { gestWeeks: 36 }, [t("ALT", 60, "U/L", "5-40"), t("AST", 52, "U/L", "5-40")]);

// ── 3) preeclampsia lab features without 24h protein ──
run("C1 creat 1.3 28w", { gestWeeks: 28 }, [t("Creatinine", 1.3, "mg/dL", "0.5-1.1")]);
run("C2 creat 1.0 28w", { gestWeeks: 28 }, [t("Creatinine", 1.0, "mg/dL", "0.5-1.1"), t("Urea", 38, "mg/dL", "15-45")]);
run("C3 plt 90 34w", { gestWeeks: 34 }, [t("PLT", 90000, "/uL", "150000-450000")]);
run("C4 liver 2x 34w", { gestWeeks: 34 }, [t("AST", 95, "U/L", "5-40"), t("ALT", 105, "U/L", "5-40"), t("PLT", 210000, "/uL", "150000-450000")]);
run("C5 dip 1+ 30w", { gestWeeks: 30 }, [{ name: "Protein", value: "1+", kind: "urine" }]);
run("C6 dip 1+ + plt 95 + uric 32w", { gestWeeks: 32 }, [{ name: "Protein", value: "2+", kind: "urine" }, t("PLT", 95000, "/uL", "150000-450000"), t("Uric Acid", 7.5, "mg/dL", "2.6-6.0")]);
run("C7 24h prot 450 33w", { gestWeeks: 33 }, [{ name: "Urine Protein 24h", value: "450", unit: "mg/24h" }]);

// ── 4) obstetric bedside tests / screening ──
run("D1 PAMG-1", { gestWeeks: 30 }, [t("PAMG-1", "Positive", ""), t("AmniSure", "Positive", "")]);
run("D2 fFN", { gestWeeks: 29 }, [t("Fetal Fibronectin", "Negative", ""), t("fFN", 12, "ng/mL", "<50")]);
run("D3 FLM", { gestWeeks: 36 }, [t("Lamellar Body Count", 25000, "/uL", ""), t("L/S Ratio", 1.4, "", ">2"), t("Phosphatidylglycerol", "Negative", "")]);
run("D4 screen others", { gestWeeks: 17 }, [t("uE3", 0.9, "ng/mL", ""), t("Inhibin A", 200, "pg/mL", ""), t("HPL", 4, "mg/L", ""), t("AFP", 45, "ng/mL", "<8")]);
run("D5 hCG serum 6", { gestWeeks: undefined, pregnant: false, age: 47 }, [t("Beta HCG", 8, "mIU/mL", "<5")]);
run("D6 hCG pregnant 90000", { gestWeeks: 9 }, [t("Beta HCG", 95000, "mIU/mL", "<5")]);
const u = (name, value) => ({ name, value: String(value), section: "Urinalysis" });
run("E1 urine normal preg", { gestWeeks: 30 }, [u("Urine Glucose", "1+"), u("Urine Protein", "Trace"), t("FBS", 78, "mg/dL", "70-100")]);
run("E2 dip 1+ 30w", { gestWeeks: 30 }, [u("Urine Protein", "1+")]);
run("E3 dip 2+ plt 95 uric 32w", { gestWeeks: 32 }, [u("Urine Protein", "2+"), t("PLT", 95000, "/uL", "150000-450000"), t("Uric Acid", 7.5, "mg/dL", "2.6-6.0")]);
run("E4 dip 1+ creat 1.3 34w", { gestWeeks: 34 }, [u("Urine Protein", "1+"), t("Creatinine", 1.3, "mg/dL", "0.5-1.1")]);
run("E5 UPCR 0.5 34w", { gestWeeks: 34 }, [t("Urine Protein/Creatinine Ratio", 0.5, "mg/mg", "<0.2")]);
run("E6 WBC 15 term", { gestWeeks: 39 }, [t("WBC", 15500, "/uL", "4000-11000")]);
run("E7 AFLP no sugar low 37w", { gestWeeks: 37 }, [t("Bilirubin Total", 7.2, "mg/dL", "0.2-1.2"), t("AST", 180, "U/L", "5-40"), t("ALT", 140, "U/L", "5-40")]);
run("E8 HCO3 17 preg", { gestWeeks: 34 }, [t("HCO3", 17, "mmol/L", "22-29")]);
run("E9 ALP 500 preg alone", { gestWeeks: 36 }, [t("ALP", 500, "U/L", "40-130")]);
run("F1 pregnant no GA creat 1.3", {}, [t("Creatinine", 1.3, "mg/dL", "0.5-1.1")]);
