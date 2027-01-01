// Unit compatibility guard for every numeric engine key.
//
// The conversion tables in units.js know how to *convert* a unit, but they only
// cover the analytes that have an SI conversion. Other markers (FSH/LH, PDW,
// blood counts, TSH, ferritin, ...) used to accept any printed unit silently:
// "FSH 40.5 ng/mL" and "PDW 9.6 mcg/L" were graded as if the unit were the
// expected one. A unit that is present but incompatible must stop that row
// before grading, keep the original value/unit for the patient, and ask for
// confirmation. It must not block the rest of the sheet.
//
// This module only answers "is this printed unit compatible with this key?".
// It never converts values and never decides a diagnosis.
import { UNIT_PROFILE, PRINTED_ONLY_CONVERSIONS, EXTRA_PRINTED_UNITS, recognizedUnit, normUnit } from "./units.js";
import { checkCaseSensitiveTrap } from "./unitDisplay.js";
import { getUnit } from "./refs.js";
import { EMERGENCY_TRACKED_KEYS } from "./criticalMarkers.js";

const clean = (unit) => normUnit(String(unit ?? "").replace(/⚠️?/g, ""));

// Normalize only the spellings that matter for recognition. Do not alter the
// value that is stored or shown to the patient.
const famText = (unit) => clean(unit)
  // P254 (1eb58a56): خطای چرخش اسلش/جهتِ OCR در واحد شمارش خام («µl/»، «µ/l»، «mm3/»):
  // پیش از تبدیل [µμ]→u نرمال می‌شود تا «µ/l» هرگز با واحد آنزیمی «U/L» اشتباه نشود.
  .replace(/^[µμ]\/l$/, "/ul")
  .replace(/^(?:[µμu]l|mm\^?3|mm³|cumm|cu\.?mm|cmm)\/$/, (m) => "/" + m.slice(0, -1))
  .replace(/[µμ]/g, "u")
  .replace(/×/g, "x")
  .replace(/10³/g, "10^3").replace(/10⁶/g, "10^6").replace(/10⁹/g, "10^9").replace(/10¹²/g, "10^12")
  .replace(/³/g, "3").replace(/⁶/g, "6").replace(/⁹/g, "9")
  // Safe, observed spelling/OCR equivalents. None changes the scale.
  .replace(/^\*/, "")
  .replace(/cu\.mm/g, "cumm")
  .replace(/cumi(?=$|\/)/g, "cumm")
  .replace(/^m\.(eq|mol)\//, "m$1/")
  .replace(/^md\/dl$/, "mg/dl")
  .replace(/\/lit(?:er|re)?s?(?=$|\/)/g, "/l")
  .replace(/\/(?:micl|mici|mcl|microlit(?:er|re)?s?)$/g, "/ul")
  .replace(/^(?:flt|f\.l\.?|femtolit(?:er|re)?s?)$/, "fl")
  .replace(/(?<![a-z])(?:milion|millon|miliion|mln)(?![a-z])/g, "million")
  .replace(/^(?:microiu|micoiu|miciu)\//, "uiu/")
  .replace(/^(?:microu|micou|micu)\//, "uu/")
  .replace(/^(?:micromol|micomol|micmol)\//, "umol/")
  .replace(/^(?:micrograms?|microgr|microgm|microg|micogr|micog|micgr|micgm|micg|mcgr|ugr)\//, "ug/");

const rawCount = (u) => /^(?:\/(?:ul|mm3|cumm|cmm)|mm3|cumm|cmm|cells\/(?:ul|mm3)|cell\/(?:ul|mm3))$/.test(u);
const countK = (u) => /^(?:x?10(?:\^?3|\*3|e3)|x?(?:1000|k|thousand))(?:\/?(?:ul|mm\^?3|cumm|cmm|unit))$/.test(u) ||
  /^x?10(?:\^?9|\*9|e9)\/l$/.test(u) || rawCount(u);
const countM = (u) => /^(?:x?10(?:\^?6|\*6|e6)|x?(?:1000000|m|mil|million|mill))(?:\/?(?:ul|mm\^?3|cumm|cmm|unit))$/.test(u) ||
  /^x?(?:million|mill|mil)\/mm?$/.test(u) ||
  /^x?10(?:\^?12|\*12|e12)\/l$/.test(u) || rawCount(u);
const percent = (u) => /^(?:%|٪|％|percent|pct|\/100wbc|per100wbc|per100wbcs?)$/.test(u);
const enzyme = (u) => /^(?:i?u|mu)\/(?:l|liter|litre)$/.test(u) || /^mu\/ml$/.test(u);
const mgdl = (u) => /^(?:mg\/dl|mg%|mgr\/dl|mgr%|mg\/100ml|mg\/deciliter|%mg|%mgr)$/.test(u);
const gdl = (u) => /^(?:g\/dl|gr\/dl|gm\/dl|g%|gr%|gm%|g\/100ml|%g|%gr|%gm)$/.test(u);
const ugdl = (u) => /^(?:ugr?\/dl|mcgr?\/dl|ug%|mcg%|%ug|%mcg|micgr?\/dl|microgr?\/dl|microgram(?:s)?\/dl)$/.test(u);
const ngml = (u) => /^(?:ng\/ml|ug\/l|mcg\/l)$/.test(u);
const pgml = (u) => /^(?:pg\/ml|ng\/l)$/.test(u);
const mgl = (u) => /^(?:mg\/l|ug\/ml|mcg\/ml)$/.test(u);
const mmol = (u) => /^mmol\/l$/.test(u);
const umol = (u) => /^umol\/l$/.test(u);
const electrolyte = (u) => /^(?:m?mol|m?eq)\/l$/.test(u);
const iuml = (u) => /^i?u\/ml$/.test(u);
const tsh = (u) => /^(?:uiu\/ml|uu\/ml|miu\/l|mu\/l|mlu\/l)$/.test(u);
const gonad = (u) => /^(?:miu\/ml|mlu\/ml|i?u\/l)$/.test(u);
const hcg = gonad;
const amh = (u) => /^(?:ng\/ml|ug\/l|mcg\/l|pmol\/l)$/.test(u);
const pdw = (u) => /^(?:fl|flit|%)$/.test(u);
const pltcrit = (u) => /^(?:%|percent|m?l\/l|cl\/l|ml\/dl|ml\/100ml|ratio|fraction|10\^-?[23])$/.test(u);
const lpa = (u) => /^(?:mg\/dl|nmol\/l)$/.test(u);
const trace = (u) => ugdl(u) || /^(?:ug\/l|mcg\/l|umol\/l)$/.test(u);
const cerulo = (u) => /^(?:mg\/dl|mg%|g\/l|mg\/l)$/.test(u);
const mgg = (u) => /^(?:mg\/g(?:cr|creat|creatinine)?)$/.test(u);
const ucop = (u) => /^(?:u?g|mcg|umol)\/(?:24h|24hr|24hrs|d|day)$/.test(u);
const mg24 = (u) => /^(?:mg|ug|mcg|umol)\/(?:24h|24hr|24hrs|d|day)$/.test(u);
const zpp = (u) => /^(?:(?:umol|micromol)\/mol(?:heme)?|ug\/dl|mcg\/dl)$/.test(u);
const stfr = (u) => /^(?:mg\/l|ug\/ml|mcg\/ml|nmol\/l)$/.test(u);
const mma = (u) => /^(?:umol|nmol)\/l$/.test(u);
const upcr = (u) => /^(?:mg\/g|mg\/mmol|mg\/mg|g\/g)$/.test(u);
const sweat = (u) => /^(?:mmol|meq)\/l$/.test(u);
const glucose = (u) => /^(?:mg\/dl|mmol\/l)$/.test(u);
const t3up = (u) => /^(?:%|ratio|fraction)$/.test(u);
const reninpra = (u) => /^(?:ng\/ml\/(?:h|hr|hour)|(?:ug|mcg)\/l\/(?:h|hr|hour))$/.test(u);
const renindrc = (u) => /^(?:miu\/l|mu\/l|uiu\/ml|uu\/ml|pg\/ml)$/.test(u);
const ddimer = (u) => /^(?:mg\/l|ug\/ml|mcg\/ml|ng\/ml|ug\/l|mcg\/l)(?:feu|ddu)?$/.test(u);
const hba1c = (u) => /^(?:%|percent|hb%|mmol\/mol)$/.test(u);
const mmhg = (u) => /^mmhg$/.test(u);
const igf1 = (u) => /^(?:ng\/ml|ug\/l|nmol\/l)$/.test(u);

const FAMILY = {
  percent, countK, countM, absolute: (u) => countK(u), fL: (u) => u === "fl" || u === "flit",
  pg: (u) => u === "pg" || u === "pgm" || u === "pgr", mmh: (u) => /^mm\/(?:h|hr|hour|1h|1hr|1sth|1sthr|firsth|firsthr|firsthour)$/.test(u),
  enzyme, mgdl, gdl, ugdl, ngml, pgml, mgl, mmol, umol, electrolyte, iuml, tsh,
  gonad, hcg, amh, pdw, pltcrit, lpa, trace, cerulo, mgg, ucop, mg24, zpp, stfr,
  mma, upcr, sweat, glucose, t3up, reninpra, renindrc, ddimer, hba1c, mmhg, igf1,
  sec: (u) => /^(?:s|sec|secs|second|seconds)$/.test(u),
  ml: (u) => u === "ml", millionml: (u) => /^(?:million|mil|m|10\^?6)\/ml$/.test(u),
  osmol: (u) => /^(?:mosm\/(?:kg|l))$/.test(u),
  udl: (u) => u === "u/dl",
  ngdl: (u) => u === "ng/dl",
  ugl: (u) => /^(?:ug\/l|mcg\/l)$/.test(u),
  hba: (u) => /^(?:%|percent|fraction)$/.test(u),
  pct: (u) => /^(?:%|percent)$/.test(u),
};

// Canonical units used by the engine, keyed by the normalized form.
const CANON_FAMILY = {
  "k/ul": "countK", "m/ul": "countM", "/ul": "absolute", "fl": "fL", "pg": "pg",
  "mm/h": "mmh", "u/l": "enzyme", "mg/dl": "mgdl", "g/dl": "gdl", "ug/dl": "ugdl",
  "ng/ml": "ngml", "pg/ml": "pgml", "mg/l": "mgl", "meq/l": "electrolyte", "mmol/l": "mmol",
  "umol/l": "umol", "iu/ml": "iuml", "uu/ml": "tsh", "s": "sec", "sec": "sec",
  "ml": "ml", "million/ml": "millionml", "mosm/kg": "osmol", "mg/24h": "mg24",
  "mg/g": "mgg", "u/dl": "udl", "ng/dl": "ngdl", "ug/l": "ugl", "mmol/mol": "hba1c",
  "%": "percent",
};

// Keys with no reference-table unit. The units below are the ones the
// printed-range readers and the specialised reviewers already understand.
const EXPLICIT = {
  FSH: ["gonad"], LH: ["gonad"], FSH_D3: ["gonad"], LH_D3: ["gonad"], HCG: ["hcg"],
  AMH: ["amh"], PDW: ["pdw"], P_LCR: ["percent"], PLT_CRIT: ["pltcrit"],
  LPA: ["lpa"], T3UP: ["t3up"], HBA: ["hba"], HBS: ["hba"], HBC: ["hba"], HBE: ["hba"],
  NEUT_PCT: ["percent"], LYMPH_PCT: ["percent"], MONO_PCT: ["percent"], EOS_PCT: ["percent"],
  BASO_PCT: ["percent"], BAND_PCT: ["percent"], NRBC_PCT: ["percent"], IMG_PCT: ["percent"],
  NRBC_ABS: ["absolute"], IMG_ABS: ["absolute"], P_LCC: ["absolute"],
  CERULOPLASMIN: ["cerulo"], U_COPPER_24H: ["ucop"], BILE_ACID: ["umol"],
  ZPP: ["zpp"], STFR: ["stfr"], MMA: ["mma"], COPPER: ["trace"], ZINC: ["trace"],
  U_OSM: ["osmol"], U_NA: ["electrolyte"], UPCR: ["upcr"], SWEAT_CL: ["sweat"],
  GLU_1H: ["glucose"], GLU_3H: ["glucose"], GLU_GCT: ["glucose"],
  IGF1: ["igf1"], GH: ["ngml"], RENIN_PRA: ["reninpra"], RENIN_DRC: ["renindrc"],
  DDIMER: ["ddimer"], FERRITIN: ["ngml"], HBA1C: ["hba1c"],
  PCO2: ["mmhg"], PO2: ["mmhg"], SO2: ["percent"], BE: ["electrolyte"],
};

const has = (key) => Boolean(
  UNIT_PROFILE[key] || PRINTED_ONLY_CONVERSIONS[key] || getUnit(key) || EXPLICIT[key]
);

/** True/False when a rule exists; null when this key has no unit rule. */
export function unitAllowed(key, unit) {
  const raw = String(unit ?? "").trim();
  if (!raw) return null;
  // P253 (62056345): واحدهای هم‌ارزِ دوتایی با پرانتز — مثل «mEq/L (mmol/L)» برای سدیم/پتاسیم/کلر،
  // «U/L (IU/L)» برای آنزیم‌ها یا «ng/mL (µg/L)» برای فریتین. فقط وقتی هر دو بخش برای همین کلید
  // مجاز و هم‌مقیاس باشند (نه «mg/dL (mmol/L)» روی قند که دو مقیاس متفاوت دارد).
  const dual = raw.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (dual) {
    const p1 = dual[1].trim(), p2 = dual[2].trim();
    if (p1 && p2) {
      const a1 = unitAllowed(key, p1);
      const a2 = unitAllowed(key, p2);
      if (a1 === true && a2 === true) {
        if (UNIT_PROFILE[key]) {
          const r1 = recognizedUnit(key, p1.replace(/⚠️?/g, ""));
          const r2 = recognizedUnit(key, p2.replace(/⚠️?/g, ""));
          if (r1 && r2 && r1.id === r2.id) return true;
          return false;
        }
        const pr = PRINTED_ONLY_CONVERSIONS[key];
        if (pr) {
          const s1 = pr.si.test(famText(p1));
          const s2 = pr.si.test(famText(p2));
          return s1 === s2;
        }
        return true;
      }
      return false;
    }
  }
  if (checkCaseSensitiveTrap(raw, key)) return false;
  const u = famText(raw);
  const canon = clean(getUnit(key));
  const canonFam = canon ? CANON_FAMILY[famText(canon)] : null;
  if (canon && famText(canon) === u) return true;

  if (UNIT_PROFILE[key]) {
    if (recognizedUnit(key, raw.replace(/⚠️?/g, ""))) return true;
    if (EXTRA_PRINTED_UNITS[key]?.some(([re]) => re.test(u))) return true;
    if (canonFam && FAMILY[canonFam]?.(u)) return true;
    return false;
  }

  const printed = PRINTED_ONLY_CONVERSIONS[key];
  if (printed) {
    if (printed.si.test(u)) return true;
    const convFam = CANON_FAMILY[famText(printed.conv)];
    if (convFam && FAMILY[convFam]?.(u)) return true;
    if (canonFam && FAMILY[canonFam]?.(u)) return true;
    if (EXTRA_PRINTED_UNITS[key]?.some(([re]) => re.test(u))) return true;
    // HCT and MCHC are printed as %/g/dL although the conversion target is
    // different; both are normal units for them.
    if (key === "HCT" && percent(u)) return true;
    if (key === "MCHC" && (percent(u) || gdl(u))) return true;
    if (key === "ATIII" && (percent(u) || iuml(u))) return true;
    return false;
  }

  const allowed = [
    ...(canonFam ? [canonFam] : []),
    ...(EXPLICIT[key] ?? []),
  ];
  if (!allowed.length) return has(key) ? false : null;
  return allowed.some((f) => FAMILY[f]?.(u));
}

export function hasUnitRule(key) {
  return has(key);
}

/**
 * The new guard is for markers that have no SI / printed-only conversion
 * path of their own. Those established paths already route unknown units to
 * unit_unknown and their rules/tests define whether printed-range fallback is
 * allowed (T3, CRP-Q, T4, ALDO, ...). Never override them here.
 */
export function isUnitGuardCandidate(key) {
  return Boolean(key) && has(key) && !UNIT_PROFILE[key] && !PRINTED_ONLY_CONVERSIONS[key];
}

/** Emergency-capable markers keep their own grading/gate so urgency is not hidden. */
export const isEmergencyTrackedKey = (key) => EMERGENCY_TRACKED_KEYS.has(key);

export function isUnitGuardTarget(key) {
  return isUnitGuardCandidate(key) && !EMERGENCY_TRACKED_KEYS.has(key);
}

// A trailing token can be a unit even when it is one we do not accept. This
// lets us separate it from the number and ask for confirmation instead of
// silently grading "40.5 ng/mL" as if "ng/mL" were mIU/mL. Keep the test
// conservative: free prose after the number ("95 fasting") is a value note,
// not a unit. Slash/percent/micro signs and count scales are the real signals.
export function looksLikeUnitToken(text) {
  const s = String(text ?? "").trim();
  if (!s || s.length > 40 || /[=|]/.test(s)) return false;
  if (/[\/%^µμ]/.test(s)) return true;
  if (/^(?:x?10(?:\^?[0-9]+|\*[0-9]+|e[0-9]+)|x?(?:1000|1000000|k|m))(?:\/?[a-z0-9³]+)?$/i.test(s)) return true;
  return /^(?:mg|mcg|ug|g|kg|ng|pg|pgr|pgm|iu|u|miu|uiu|l|ml|dl|fl|flit|sec|s|min|hr|h|mmol|umol|mosm|mm3|cumm|cmm|millimeter|millimeters|ratio|fraction|percent|pct|units?)$/i.test(s);
}
