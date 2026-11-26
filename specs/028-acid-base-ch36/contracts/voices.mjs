// Every «- «…»» line of findings.md through the child, newborn and inpatient voices; only changed or dropped output is printed.
import { readFileSync } from "node:fs";
import { childVoice, neonatalVoice } from "../../../khanesh-server/rules/neonatal.js";
import { inpatientWarning } from "../../../khanesh-server/rules/inpatient.js";

const lines = readFileSync(new URL("./findings.md", import.meta.url), "utf8").split(/\r?\n/)
  .filter((l) => l.startsWith("- «")).map((l) => l.slice(3, l.lastIndexOf("»")));
console.log(`strings ${lines.length}`);
for (const s of lines) {
  const out = [["child", childVoice(s)], ["newborn", neonatalVoice(s)], ["inpatient", inpatientWarning(s)]].filter(([, o]) => o !== s);
  if (out.length) console.log(`\n= ${s}`);
  for (const [k, o] of out) console.log(`  ${k}: ${o}`);
}
