import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { searchTests } from "@/content/khanesh/testSearch";
import { pageFor, routeKey } from "@/lib/encyclopedia";
import { bandOf, bySection, chartOf, type EngineTest, ZONES } from "@/lib/engine";
import { bucketTests, isDiscordantTest } from "@/lib/buckets";
import { parseRange } from "@/lib/history";

import { C, Card, faDigits, ltr, styles as u, T, TONE } from "./ui";

// Renders the server's engine verdict as-is: name/fa/range/flags come from the API, nothing is judged here.
// State and fallback labels follow khanesh/src/resultModel.js normTest/flagInfo (engine flags only).
export function stateOf(t: EngineTest) {
  if (t.level === "critical") return { tone: "bad", label: "مقدار بحرانی" };
  if (t.abnormal) return { tone: "warn", label: t.dir === "high" ? "بالاتر از محدوده" : t.dir === "low" ? "پایین‌تر از محدوده" : "خارج از محدوده" };
  if (isDiscordantTest(t)) return { tone: "disc", label: "اختلاف بازهٔ آزمایشگاه و آزمایار اپ" };
  if (t.abnormal === false) return { tone: "good", label: "در محدوده مرجع" };
  return { tone: "none", label: "بدون محدوده مرجع" };
}

/** Encyclopedia page for a result row: the engine key first (AST, ALT, ESR… are page keys), then the site's name search; null when none. */
export function guideHref(name: string, key?: string): string | null {
  // Urine rows: name search would land on the 24 h urine protein page; they all belong to the full urinalysis page.
  if (key?.startsWith("URINE_")) return "/test/u-a";
  const k = key?.toLowerCase();
  if (k && pageFor(k)) return `/test/${k}`;
  const hit = searchTests(name, 1)[0] as { to?: string } | undefined;
  return hit?.to ?? (key ? ((searchTests(key, 1)[0] as { to?: string } | undefined)?.to ?? null) : null);
}

const ROW_TONE: Record<string, string> = { ...TONE, disc: "#5B45D6" };

export function ResultList({ tests }: { tests: EngineTest[] }) {
  const [open, setOpen] = useState(false);
  // Out-of-range first and open; discordant second and visible; the rest folds away.
  const sorted = bySection(tests);
  const { out, discordant, noVerdict, rest } = bucketTests(sorted);
  const showRest = open || (out.length === 0 && discordant.length === 0);
  const allThresholds = sorted.flatMap((t) => (t.clinicalThresholds ?? []).map((th) => ({ test: t, th })));
  const row = (t: EngineTest) => {
    const st = stateOf(t);
    const label = t.fa ?? st.label;
    const href = guideHref(t.name, t.key);
    const chart = chartOf(t);
    const band = !chart ? bandOf(t, parseRange(t.range)) : null;
    const color = ROW_TONE[st.tone] ?? C.muted;
    const singleBand = chart ? (chart.engine ?? chart.lab) : null;
    return (
      <Pressable key={t.key} disabled={!href} onPress={() => href && router.push({ pathname: "/test/[key]", params: { key: routeKey(href) } })} style={s.row} accessibilityHint={href ? "راهنمای این آزمایش" : undefined}>
        <View style={[s.dot, { backgroundColor: color }]} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={[u.row, { justifyContent: "space-between" }]}>
            <T b style={{ flexShrink: 1 }}>{t.name}</T>
            {st.tone === "warn" || st.tone === "bad" || st.tone === "disc" ? (
              <View style={[s.value, { backgroundColor: st.tone === "bad" ? C.badSoft : st.tone === "disc" ? "rgba(91,69,214,0.12)" : C.amberSoft }]}>
                <T b style={{ fontSize: 16, color: st.tone === "bad" ? C.bad : st.tone === "disc" ? "#5B45D6" : C.noteInk }}>{ltr(`${t.value}${t.unit ? ` ${t.unit}` : ""}`)}</T>
              </View>
            ) : (
              <T b style={{ color }}>{ltr(`${t.value}${t.unit ? ` ${t.unit}` : ""}`)}</T>
            )}
          </View>
          <View style={[u.row, { justifyContent: "space-between" }]}>
            <T style={[u.muted, { color, flexShrink: 1 }]}>{label}</T>
            {!!t.range && !chart?.dual && <T style={u.muted}>محدوده: {ltr(t.range)}</T>}
          </View>
          {t.ranges?.lab?.valid && t.ranges?.engine?.valid && chart?.dual && (
            <View style={{ gap: 2 }}>
              <T style={[u.muted, { fontSize: 11 }]}>آزمایشگاه: {ltr(t.ranges.lab.label ?? "")} — {t.ranges.lab.statusFa}</T>
              <T style={[u.muted, { fontSize: 11 }]}>مرجع آزمایار اپ: {ltr(t.ranges.engine.label ?? "")} — {t.ranges.engine.statusFa}</T>
            </View>
          )}
          {chart ? (
            <View style={[s.scaleWrap, chart.dual && s.scaleWrapDual]}>
              <View style={s.scaleRail} />
              {chart.dual && chart.lab && chart.engine ? (
                <>
                  <View style={[s.barLab, { left: `${chart.lab.startPct}%`, width: `${chart.lab.widthPct}%` }]} />
                  <View style={[s.barApp, { left: `${chart.engine.startPct}%`, width: `${chart.engine.widthPct}%` }]} />
                </>
              ) : singleBand ? (
                <View style={[chart.lab && !chart.engine ? s.barLabSingle : s.barAppSingle, { left: `${singleBand.startPct}%`, width: `${singleBand.widthPct}%` }]} />
              ) : null}
              {chart.thresholds.map((th) => (
                <View key={th.id} style={[s.thrMark, { left: `${th.pct}%` }]} />
              ))}
              <View style={[s.mark, { left: `${chart.markerPct}%`, backgroundColor: color, top: chart.dual ? 4 : -4 }]} />
            </View>
          ) : band ? (
            <View style={s.band}>
              {ZONES.map((z, i) => (
                <View key={i} style={{ flex: z.w, borderRadius: 999, backgroundColor: BAND[z.tone], opacity: z.tone === "good" || i === band.zone ? 1 : 0.4 }} />
              ))}
              <View style={[s.mark, { left: `${band.pos * 100}%`, backgroundColor: BAND[ZONES[band.zone].tone] }]} />
            </View>
          ) : t.ranges?.chartReason ? (
            <T style={[u.muted, { fontSize: 11 }]}>{t.ranges.chartReason}</T>
          ) : null}
        </View>
        {/* Fixed slot so every row's text and band share the same edges, linked or not. */}
        <View style={{ width: 16 }}>{href && <Ionicons name="chevron-back" size={16} color={C.muted} />}</View>
      </Pressable>
    );
  };
  return (
    <Card delay={240} style={u.soft}>
      <T b style={u.h2}>{out.length ? "خارج از محدوده" : "نتیجهٔ آزمایش‌ها"}</T>
      {out.map(row)}
      {discordant.length > 0 && (
        <>
          <T b style={{ paddingVertical: 8, color: "#5B45D6" }}>اختلاف بازهٔ آزمایشگاه و آزمایار اپ ({faDigits(discordant.length)})</T>
          <T style={[u.muted, { fontSize: 11, marginBottom: 4 }]}>نوار بالایی: بازهٔ چاپ‌شدهٔ آزمایشگاه · نوار پایینی: بازهٔ مرجع آزمایار اپ</T>
          {discordant.map(row)}
        </>
      )}
      {noVerdict.length > 0 && (
        <>
          <T b style={{ paddingVertical: 8 }}>بدون حکم ({faDigits(noVerdict.length)})</T>
          {noVerdict.map(row)}
        </>
      )}
      {!!(out.length || discordant.length) && !!rest.length && (
        <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={[u.row, { justifyContent: "space-between", paddingVertical: 8 }]}>
          <T b>در محدودهٔ مرجع ({faDigits(rest.length)})</T>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={C.muted} />
        </Pressable>
      )}
      {showRest && rest.map(row)}
      {allThresholds.length > 0 && (
        <View style={s.thrCard}>
          <T b style={{ fontSize: 13 }}>آستانه‌های تصمیم‌گیری بالینی</T>
          <T style={[u.muted, { fontSize: 11 }]}>آستانهٔ بالینی با بازهٔ مرجع متفاوت است و به‌تنهایی تشخیص قطعی نیست.</T>
          {allThresholds.map(({ test, th }, idx) => (
            <T key={`${test.key}-${th.id}-${idx}`} style={{ fontSize: 12 }}>
              • {test.name} ({ltr(`${test.value}${test.unit ? ` ${test.unit}` : ""}`)}): {th.name} ({ltr(th.valueText)}) — {th.statusFa}. {th.purpose}
            </T>
          ))}
        </View>
      )}
      {tests.length === 0 && <T>نتیجه‌ای برای نمایش نیست.</T>}
    </Card>
  );
}

// Band colours are fixed (same in both themes) so green / yellow / red read at a glance; the row text keeps TONE.
const BAND = { good: "#10B981", warn: "#FBBF24", bad: "#F87171" } as const;

// Native RTL swaps `left`; this keeps the band LTR. react-native-web never swaps `left` and rejects the prop,
// but it does mirror flex rows under `dir=rtl`, so the zones are reversed back there.
const LTR = Platform.OS === "web" ? ({ flexDirection: "row-reverse" } as const) : ({ direction: "ltr" } as const);

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.hair },
  value: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  band: { flexDirection: "row", ...LTR, height: 6, gap: 3, marginTop: 8 },
  scaleWrap: { position: "relative", ...(Platform.OS === "web" ? {} : { direction: "ltr" as const }), height: 6, marginTop: 8, justifyContent: "center" },
  scaleWrapDual: { height: 22 },
  scaleRail: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 999, backgroundColor: "rgba(120,130,160,0.18)" },
  barLab: { position: "absolute", top: 2, height: 7, borderRadius: 4, backgroundColor: "rgba(15,118,110,0.48)", borderWidth: 1, borderColor: "#0F766E" },
  barApp: { position: "absolute", bottom: 2, height: 7, borderRadius: 4, backgroundColor: "rgba(47,74,224,0.42)", borderWidth: 1, borderColor: "#2F4AE0" },
  barLabSingle: { position: "absolute", top: 0, bottom: 0, borderRadius: 999, backgroundColor: "rgba(15,118,110,0.45)" },
  barAppSingle: { position: "absolute", top: 0, bottom: 0, borderRadius: 999, backgroundColor: "rgba(16,185,129,0.55)" },
  thrMark: { position: "absolute", top: -2, bottom: -2, width: 2, backgroundColor: "#B45309" },
  thrCard: { marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.hair, gap: 4 },
  // White ring and soft shadow keep the marker readable on any segment colour.
  mark: { position: "absolute", top: -4, width: 14, height: 14, borderRadius: 7, marginLeft: -7, borderWidth: 2, borderColor: "#fff", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
});
