// Every «- «…»» line of findings.md through the child and newborn voices; «- (warning) «…»» lines also through the inpatient voice. Only changes are printed.
import { readFileSync } from "node:fs";
import { childVoice, neonatalVoice } from "../../../khanesh-server/rules/neonatal.js";
import { inpatientWarning } from "../../../khanesh-server/rules/inpatient.js";

const lines = readFileSync(new URL("./findings.md", import.meta.url), "utf8").split(/\r?\n/)
  .filter((l) => /^- (\(warning\) )?«/.test(l)).map((l) => ({ s: l.slice(l.indexOf("«") + 1, l.lastIndexOf("»")), warn: l.startsWith("- (warning)") }));
console.log(`strings ${lines.length}`);
for (const { s, warn } of lines) {
  const out = [["child", childVoice(s)], ["newborn", neonatalVoice(s)], ...(warn ? [["inpatient", inpatientWarning(s)]] : [])].filter(([, o]) => o !== s);
  if (out.length) console.log(`\n= ${s}`);
  for (const [k, o] of out) console.log(`  ${k}: ${o}`);
}
