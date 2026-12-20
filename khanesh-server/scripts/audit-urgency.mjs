// Run from khanesh-server: node scripts/audit-urgency.mjs [--json] [--strict]
// Synthetic probes only. Values are test inputs, not diagnostic thresholds.
// A changed or unchanged emergency classification is a review signal, not
// proof of a false positive or a missed emergency. No clinical action here.
import { runEngine } from "../rules/adapter.js";
import { runPatterns } from "../rules/patterns.js";
import { requiresReview, reviewNotice } from "../rules/referenceContext.js";
import { checkUrgency } from "../rules/urgencyEvidence.js";
import { pathToFileURL } from "node:url";

const examples = [
  ["PCT",4.32,"ng/mL"],["Potassium",7.8,"mmol/L"],["Sodium",115,"mmol/L"],
  ["FBS",35,"mg/dL"],["Hemoglobin",5,"g/dL"],["Calcium",14.8,"mg/dL"],
  ["Platelet",8,"10^3/uL"],["WBC",110,"10^3/uL"],["Magnesium",7,"mg/dL"],
  ["Creatinine",9,"mg/dL"],["Troponin I",2,"ng/mL"],["Bilirubin Total",22,"mg/dL"],
  ["Triglycerides",2200,"mg/dL"],["Amylase",1600,"U/L"],["Lipase",1900,"U/L"],
  ["D-dimer",5500,"ng/mL"],["ALT",3000,"U/L"],["AST",3000,"U/L"],
  ["Neutrophils",0.2,"10^3/uL"],["Phosphorus",0.5,"mg/dL"],["CK",13000,"U/L"],
  ["CRP",200,"mg/L"],["PT",70,"sec"],["INR",12,""],["pH",7.1,""],
  ["HCO3",8,"mEq/L"],["Lactate",10,"mmol/L"],["Ammonia",300,"µmol/L"],
  ["Hematocrit",15,"%"],["Lymphocytes Abs",100,"/µL"],["Urea",300,"mg/dL"],
  ["BUN",300,"mg/dL"],["Blood Sugar",20,"mg/dL"],["2hpp",20,"mg/dL"],
  ["Fibrinogen",100,"mg/dL"]
];

export function probe(tests) {
  const input={patient:{age:38,sex:"F"},tests};
  const raw=runEngine(input);
  const initial=runPatterns(raw);
  const gate=checkUrgency(input,raw,initial);
  const e=gate?.clean??raw;
  const p=gate?.clean?runPatterns(e):initial;
  const blocked=!!gate?.error||requiresReview(e,p);
  return {
    status: blocked ? "verify" : p.overall_urgency,
    rawUrgency:initial.overall_urgency,
    immediateReview:!!gate,
    critical: !blocked && !!p.has_critical,
    verification: !!gate||!!reviewNotice(e),
    graded: e.graded.map(g=>g.test),
    lowConfidence: e.lowConfidence??[],
    rules: p.findings.map(f=>f.pattern),
    text: blocked?[gate?.error.error??reviewNotice(e)]:p.findings.map(f=>f.must_say).filter(Boolean)
  };
}

export function audit() {
  return examples.map(([name,value,unit])=>{
    const row={name,value:String(value),unit};
    const control=probe([row]);
    const variants={
      ...(unit ? {missing:probe([{name,value:String(value)}])} : {}),
      unrelated:probe([{...row,unit:"ml/12 hrs"}]),
      unreadable:probe([{...row,unit:"???"}]),
      lowConfidence:probe([{...row,confidence:"low"}])
    };
    const signals=[];
    for(const [kind,v] of Object.entries(variants)){
      if(v.status==="emergency" && !v.verification) signals.push(kind+":check_warning");
      if(control.status==="emergency" && !["emergency","verify"].includes(v.status))
        signals.push(kind+":check_downgrade");
    }
    return {row,control,variants,signals};
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=audit();
  if(process.argv.includes("--json")) console.log(JSON.stringify(data,null,2));
  else console.table(data.map(({row,control,variants,signals})=>({
    name:row.name,control:control.status,
    ...Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,v.status])),
    flags:signals.length
  })));
  if(process.argv.includes("--strict") && data.some(x=>x.signals.length)) process.exitCode=1;
}
