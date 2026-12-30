// ============================================================
// P251 — ایزوله‌سازیِ ردیف‌های نامطمئن/ناسازگار و تفسیرِ بقیهٔ برگه
//
// قاعده: پس از عبور از نگهبانِ فوریت (`checkUrgency`)، اگر یک، دو یا چند ردیفِ
// غیراورژانسی دارای واحد ناسازگار، چند مقدارِ متفاوت، بازهٔ معکوسِ کم‌اطمینان،
// ابهامِ نام/واحدِ PCT، تعارضِ واحد/بازهٔ PRL یا پروتئینِ ادرار ۲۴ساعتهٔ تأییدنشده
// باشند، فقط همان ردیف(ها) کنار گذاشته می‌شوند و بقیهٔ برگه تفسیر می‌گردد.
// نامِ چاپ‌شدهٔ ردیف‌های کنارگذاشته‌شده در `unmapped` (`_engine.unread`) می‌آید و
// علتشان در `ocr_warnings` و خلاصه به بیمار اعلام می‌شود.
// خطای کامل (`422 VERIFY_REPORT`) فقط وقتی برمی‌گردد که هیچ ردیفِ قابل‌تفسیر
// دیگری باقی نماند (یا `checkUrgency` پیش‌تر اورژانسِ بالقوهٔ تأییدنشده گرفته باشد).
// ============================================================

import { runEngine, keyForName, getKeyRowSources } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { faName } from "./names.js";
import { protein24mg } from "./patterns_specimen.js";
import { reviewNotice, requiresReview } from "./referenceContext.js";

const PLAIN_NUM_RE = /^[0-9۰-۹٠-٩]+(?:[.٫][0-9۰-۹٠-٩]+)?$/;

function isUnverifiedU24Prot(row) {
  if (!row || row.id !== "U24_PROT") return false;
  if (!row.unit && !row.conflict && row.confidence !== "low" && PLAIN_NUM_RE.test(String(row.raw ?? ""))) return false;
  return protein24mg(row) == null;
}

/** آیا در خروجیِ موتور حداقل یک محتوای معتبر و قابل‌تفسیر باقی مانده است؟ */
export function hasInterpretableContent(engine, patterns, { qualAllReadNegative } = {}) {
  if (!engine) return false;
  if ((engine.graded?.length ?? 0) > 0) return true;
  if (Object.values(engine.ungraded ?? {}).some((u) => u && u.reason !== "no_range")) return true;
  if ((engine.noRef?.length ?? 0) > 0) return true;
  if (Object.keys(engine.hemostasis ?? {}).some((k) => k !== "PT_CONTROL")) return true;
  if (Object.keys(engine.prenatal?.markers ?? {}).length > 0 || Object.keys(engine.prenatal?.risk ?? {}).length > 0) return true;
  if ((engine.flow?.markers?.length ?? 0) > 0) return true;
  const p = patterns ?? runPatterns(engine);
  if (Object.keys(engine.qual ?? {}).length > 0) {
    if ((p.findings?.length ?? 0) > 0) return true;
    if (typeof qualAllReadNegative === "function" && qualAllReadNegative(engine, p)) return true;
  }
  const specCount = (engine.specimen?.fluid?.length ?? 0) + (engine.specimen?.u24?.length ?? 0);
  if (specCount > 0 && (p.findings?.length ?? 0) > 0) return true;
  return false;
}

function collectKeyIndices(inputTests, engine, key) {
  const sources = getKeyRowSources(engine)?.get(key);
  const out = [];
  if (sources && sources.size > 0) {
    for (const [idx, name] of sources.entries()) {
      if (idx >= 0 && idx < inputTests.length) out.push({ idx, name: name || String(inputTests[idx]?.name ?? "") });
    }
    if (out.length) return out;
  }
  // Fallback مطمئن اگر ردیف از مسیر فرعی وارد شده باشد
  for (let i = 0; i < inputTests.length; i++) {
    const r = inputTests[i];
    if (!r?.name) continue;
    const nm = String(r.name).trim();
    if (key === "PCT" && /^p\.?c\.?t\.?$/i.test(nm)) { out.push({ idx: i, name: nm }); continue; }
    if (key === "U24_PROT" && /24\s*h|۲۴\s*ساعت|protein/i.test(nm)) {
      const matched = (engine.specimen?.u24 ?? []).some((u) => u.id === "U24_PROT" && String(u.name ?? "").trim() === nm);
      if (matched) { out.push({ idx: i, name: nm }); continue; }
    }
    const k = keyForName(nm);
    if (k === key) { out.push({ idx: i, name: nm }); continue; }
    if (key.endsWith("_ABS") && k === key.replace("_ABS", "_PCT")) { out.push({ idx: i, name: nm }); }
  }
  return out;
}

function conflictDrivesEmergency(input, tests, indices, patterns) {
  if (!patterns.has_critical && patterns.overall_urgency !== "emergency") return false;
  const drop = new Set(indices);
  const rest = tests.filter((_, i) => !drop.has(i));
  if (!rest.length) return true;
  const other = runPatterns(runEngine({ ...input, tests: rest }));
  const origAlarms = (patterns.findings ?? []).filter((f) => f.urgency === "emergency").map((f) => f.pattern);
  const otherAlarms = (other.findings ?? []).filter((f) => f.urgency === "emergency").map((f) => f.pattern);
  return !(other.has_critical || other.overall_urgency === "emergency")
    || origAlarms.some((id) => !otherAlarms.includes(id));
}

function collectBlockingItems(input, tests, engine, patterns) {
  const items = new Map(); // key -> { key, reason, unit?, values?, urgent, rows: [{idx, name}] }
  const soft = new Set(engine.verificationSoft ?? []);

  // ۱) واحد ناسازگار / ابهامِ PCT / تعارضِ واحد-بازهٔ PRL که هنوز soft نشده‌اند
  for (const k of engine.verification ?? []) {
    if (soft.has(k)) continue;
    const rows = collectKeyIndices(tests, engine, k);
    if (!rows.length) continue;
    const reason = k === "PCT" ? "pct_ambiguous" : k === "PRL" ? "prl_conflict" : "unit";
    const unit = engine.verificationUnits?.[k] ?? engine.printedUnits?.[k] ?? null;
    items.set(k, { key: k, reason, ...(unit ? { unit } : {}), urgent: k === "PCT", rows });
  }

  // ۲) بازهٔ معکوس همراه با اطمینان پایین
  for (const k of engine.suspectIntervals ?? []) {
    if (items.has(k)) continue;
    const rows = collectKeyIndices(tests, engine, k);
    if (!rows.length) continue;
    items.set(k, { key: k, reason: "suspect_interval", urgent: false, rows });
  }

  // ۳) چند مقدار متفاوت برای یک آزمایش (valueConflicts / unitlessConflicts)
  // تعارضِ اورژانس‌ساز (مثل Potassium 7.0 + K 4.2 در VC1) برای حفظ ایمنی کنار گذاشته نمی‌شود.
  const conflictMap = new Map();
  for (const c of engine.valueConflicts ?? []) {
    const vals = [c.kept?.value, ...(c.dropped ?? []).map((d) => d.value)].filter((v) => v != null).map(String);
    conflictMap.set(c.key, vals);
  }
  for (const k of engine.unitlessConflicts ?? []) {
    if (!conflictMap.has(k)) conflictMap.set(k, []);
  }
  for (const [k, values] of conflictMap.entries()) {
    if (items.has(k)) continue;
    const rows = collectKeyIndices(tests, engine, k);
    if (!rows.length) continue;
    if (conflictDrivesEmergency(input, tests, rows.map((r) => r.idx), patterns)) continue;
    items.set(k, { key: k, reason: "conflict", values, urgent: false, rows });
  }

  // ۴) پروتئین ادرار ۲۴ساعته با واحد/مقدار تأییدنشده
  if ((engine.specimen?.u24 ?? []).some(isUnverifiedU24Prot) && !items.has("U24_PROT")) {
    const rows = collectKeyIndices(tests, engine, "U24_PROT");
    if (rows.length) {
      items.set("U24_PROT", { key: "U24_PROT", reason: "u24_unverified", urgent: false, rows });
    }
  }

  return items;
}

/**
 * پس از `checkUrgency` فراخوانی می‌شود.
 * - اگر هیچ ردیفِ مسدودکننده/نامطمئنِ تازه‌ای نباشد: `null` برمی‌گرداند.
 * - اگر با کنار گذاشتنِ ردیف‌های نامطمئن هیچ ردیفِ قابل‌تفسیر دیگری باقی نماند: `{ blocked: true }` (خطای کامل 422).
 * - اگر ردیف‌های معتبرِ دیگری باقی بمانند: خروجیِ موتورِ تمیز را با فهرستِ کاملِ ردیف‌های کنارگذاشته‌شده
 *   در `unmapped` (`_engine.unread`)، `verificationSoft`، `verificationSoftNames` و `verificationReasons` برمی‌گرداند.
 */
export function isolateUnreliableRows(input, engine, patterns, { qualAllReadNegative } = {}) {
  const origTests = Array.isArray(input?.tests) ? input.tests : [];
  if (!origTests.length || !engine) return null;

  const initialItems = collectBlockingItems(input, origTests, engine, patterns);
  if (!initialItems.size) return null;

  // ممکن است حذف یک ردیف در گذر اول باعث کشف تعارض غیرِاورژانسی دیگری شود (حداکثر ۳ گذر).
  const droppedOrigIdx = new Set();
  const excludedMeta = new Map(); // key -> { key, reason, unit?, values?, urgent, rawNames: Set<string> }

  let curTests = origTests;
  let curOrigMap = origTests.map((_, i) => i);
  let curEngine = engine;
  let curPatterns = patterns;

  for (let pass = 0; pass < 3; pass++) {
    const items = pass === 0 ? initialItems : collectBlockingItems({ ...input, tests: curTests }, curTests, curEngine, curPatterns);
    if (!items.size) break;

    let removedThisPass = 0;
    for (const [k, info] of items.entries()) {
      let entry = excludedMeta.get(k);
      if (!entry) {
        entry = {
          key: k,
          reason: info.reason,
          ...(info.unit ? { unit: info.unit } : {}),
          ...(info.values?.length ? { values: info.values } : {}),
          urgent: Boolean(info.urgent),
          rawNames: new Set(),
        };
        excludedMeta.set(k, entry);
      }
      for (const r of info.rows) {
        const oi = curOrigMap[r.idx];
        if (oi != null && !droppedOrigIdx.has(oi)) {
          droppedOrigIdx.add(oi);
          removedThisPass++;
        }
        const nm = String(origTests[oi]?.name ?? r.name ?? "").trim();
        if (nm) entry.rawNames.add(nm);
      }
    }
    if (!removedThisPass) break;

    const nextTests = [];
    const nextOrigMap = [];
    for (let i = 0; i < origTests.length; i++) {
      if (droppedOrigIdx.has(i)) continue;
      nextTests.push(origTests[i]);
      nextOrigMap.push(i);
    }

    if (!nextTests.length) {
      return { blocked: true };
    }

    curTests = nextTests;
    curOrigMap = nextOrigMap;
    curEngine = runEngine({ ...input, tests: curTests }, { diagnostics: true });
    curPatterns = runPatterns(curEngine);
  }

  // اگر هیچ ردیفِ قابل‌تفسیر دیگری باقی نمانده (یا همچنان blocking باقی مانده)، خطای کامل 422 برگردانده شود.
  if (!hasInterpretableContent(curEngine, curPatterns, { qualAllReadNegative })) {
    return { blocked: true };
  }
  if (requiresReview(curEngine, curPatterns)) {
    return { blocked: true };
  }

  // ادغامِ اطلاعاتِ ردیف‌های کنارگذاشته‌شده در `curEngine` (یک منبع واحد برای unread، هشدارها و خلاصه)
  const unmapped = [...(curEngine.unmapped ?? [])];
  const verification = [...(curEngine.verification ?? [])];
  const verificationSoft = [...(curEngine.verificationSoft ?? [])];
  const verificationSoftNames = [...(curEngine.verificationSoftNames ?? [])];
  const verificationUnits = { ...(curEngine.verificationUnits ?? {}) };
  const verificationReasons = { ...(curEngine.verificationReasons ?? {}) };

  const excluded = [];
  const verificationItems = [];
  const urgentKeys = [];

  for (const entry of excludedMeta.values()) {
    const rawNames = [...entry.rawNames];
    if (!verification.includes(entry.key)) verification.push(entry.key);
    if (!verificationSoft.includes(entry.key)) verificationSoft.push(entry.key);
    if (entry.unit && !(entry.key in verificationUnits)) verificationUnits[entry.key] = entry.unit;
    verificationReasons[entry.key] = {
      reason: entry.reason,
      ...(entry.values?.length ? { values: entry.values } : {}),
      ...(entry.urgent ? { urgent: true } : {}),
    };
    for (const nm of rawNames) {
      if (!unmapped.includes(nm)) unmapped.push(nm);
      if (!verificationSoftNames.includes(nm)) verificationSoftNames.push(nm);
    }
    excluded.push({
      key: entry.key,
      name: faName(entry.key),
      rawNames,
      reason: entry.reason,
      ...(entry.unit ? { unit: entry.unit } : {}),
      ...(entry.values?.length ? { values: entry.values } : {}),
      urgent: entry.urgent,
    });
    if (entry.urgent) {
      urgentKeys.push(entry.key);
      verificationItems.push(
        entry.key === "PCT"
          ? { test: "PCT", name: "PCT", fields: ["name", "unit"] }
          : { test: entry.key, name: faName(entry.key), ...(entry.unit ? { unit: entry.unit } : {}) }
      );
    }
  }

  curEngine.unmapped = unmapped;
  curEngine.verification = verification;
  curEngine.verificationSoft = verificationSoft;
  curEngine.verificationSoftNames = verificationSoftNames;
  if (Object.keys(verificationUnits).length) curEngine.verificationUnits = verificationUnits;
  if (Object.keys(verificationReasons).length) curEngine.verificationReasons = verificationReasons;
  // P252: بازاجرای runPatterns پس از الصاق verificationSoft تا الگوهایی مثل differential_without_wbc
  // بدانند WBC روی برگه بوده ولی به‌دلیل واحد نامعتبر کنار گذاشته شده است.
  curPatterns = runPatterns(curEngine);

  let urgentNotice = null;
  if (urgentKeys.length) {
    urgentNotice = reviewNotice({
      verification: urgentKeys,
      verificationSoft: urgentKeys,
      verificationUnits,
      verificationReasons,
    }, { skipValueConflicts: true });
  }

  return {
    blocked: false,
    engine: curEngine,
    patterns: curPatterns,
    excluded,
    urgentNotice,
    verificationItems,
  };
}
