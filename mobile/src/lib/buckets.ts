// One split for the result table, the PDF and the history card. A row the engine refused to judge
// (`abnormal: null`: unreadable printed range, tumour marker with no verdict) is NOT "in range" —
// the site's N46 lesson: every `!t.abnormal` reader must give that state its own bucket.
// Discordant two-range rows (`ranges.discordant` or `verdict: "context"` with `referenceContext`)
// get their own dedicated bucket so they are never lumped into "بدون حکم" and never double-counted.
export type TestLike = {
  abnormal?: boolean | null;
  level?: string | null;
  verdict?: string | null;
  ranges?: { discordant?: boolean } | null;
  referenceContext?: { labState?: string; engineState?: string } | null;
};
export type TestBuckets<T extends TestLike> = { out: T[]; discordant: T[]; noVerdict: T[]; rest: T[] };

export function isDiscordantTest(t: TestLike): boolean {
  return Boolean(
    t.ranges?.discordant ||
    (t.verdict === "context" && t.referenceContext && t.referenceContext.labState !== t.referenceContext.engineState),
  );
}

export function bucketTests<T extends TestLike>(tests: readonly T[]): TestBuckets<T> {
  const out: T[] = [];
  const discordant: T[] = [];
  const noVerdict: T[] = [];
  const rest: T[] = [];
  for (const t of tests) {
    if (t.abnormal === true || t.level === "critical") out.push(t);
    else if (isDiscordantTest(t)) discordant.push(t);
    else if (t.abnormal === false) rest.push(t);
    else noVerdict.push(t);
  }
  return { out, discordant, noVerdict, rest };
}
