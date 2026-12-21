// Publication guard. Engine grades remain available internally. A hypothetical
// unit is used only to detect a potential downgrade, never to report a result.
import { keyForName, runEngine, sectionKind } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { normUnit, recognizedUnit } from "./units.js";
import { getUnit } from "./refs.js";
import { faName } from "./names.js";
import { EMERGENCY_TRACKED_KEYS as tracked } from "./criticalMarkers.js";
const alternate=new Set(["TROPONIN_I","BILI_T","PHOS","GLU_RANDOM","GLU_2H"]);
const urgent=p=>p.has_critical || p.overall_urgency==="emergency";
const counts=new Set(["WBC","PLT","NEUT_ABS","LYMPH_ABS"]);

function supported(k,u){
  // INR is dimensionless; an empty unit is its normal form, not missing evidence.
  if(!u)return k==="INR";
  if(recognizedUnit(k,u)||u===normUnit(getUnit(k)))return true;
  if(k==="K"||k==="NA")return /^(mmol|meq)\/l$/.test(u);
  if(counts.has(k))return /^(?:(?:x|×)?10(?:\^?3|³)|k|cells?)?\/[uµμ]l$|^(?:x|×)?10(?:\^?9|⁹)\/l$/.test(u);
  if(k==="PCT_SEPSIS")return /^(ng\/ml|[µμu]g\/l|mcg\/l|pg\/ml|ng\/l)$/.test(u);
  if(k==="HCT")return /^(l\/l|fraction)$/.test(u);
  if(k==="LACTATE")return /^mg\/dl$/.test(u);
  if(k==="FIB")return /^g\/l$/.test(u);
  if(k==="HCO3")return /^(m?eq|mmol)\/l$/.test(u);
  if(k==="PT")return /^(s|sec|secs|second|seconds)$/.test(u);
  if(k==="INR")return /^ratio$/.test(u);
  if(k==="DDIMER")return /^(ng\/ml|[µμu]g\/l|[µμu]g\/ml|mg\/l)(?:feu|ddu)?$/.test(u);
  return /^(AMYLASE|AST|ALT|CK)$/.test(k)&&/^i?u\/l$/.test(u);
}
function identity(row){
  const name=String(row.name??"").trim();
  const k=keyForName(name);
  if(k==="NEUT_PCT" && !/[%٪]/.test(name+String(row.unit??"")))return "NEUT_ABS";
  if(/^p\.?c\.?t\.?$/i.test(name))return "PCT_SEPSIS";
  if(!k&&/troponin|ctni|ctnt|تروپونین/i.test(name))return "TROPONIN_I";
  return k;
}
function reasons(row,k){
  const fields=[];
  const attached=String(row.value??"").match(/^\s*[<>≤≥]?\s*[\d۰-۹٠-٩.,٫]+\s*([^\d\s۰-۹٠-٩.,٫].*)$/);
  const u=normUnit(row.unit)||normUnit(attached?.[1]);
  if(!supported(k,u))fields.push("unit");
  if(row.confidence==="low")fields.push("value");
  const context=[row.section,row.specimen,row.sampleType,row.sample_type].filter(Boolean).join(" ");
  if(["urine","stool"].includes(sectionKind(context))||/\b(urine|csf|stool|semen|pleural|ascitic)\b|ادرار|مدفوع|مایع نخاعی/i.test(context))fields.push("specimen");
  return fields;
}

export function checkUrgency(input,engine,patterns){
  const rows=input.tests??[];
  const active=new Set(engine.graded.filter(g=>g.abnormal).map(g=>g.test));
  for(const [key,v] of Object.entries(engine.ungraded??{}))if(v.reason==="unit_unknown")active.add(key);
  // The unit guard withholds an incompatible printed unit before grading, so
  // the emergency gate can no longer discover it from graded/unit_unknown.
  // Put those keys back in the gate explicitly; PCT's guard key is the short
  // input name while the gate tracks PCT_SEPSIS.
  for(const key of engine.verification??[]) active.add(key==="PCT"?"PCT_SEPSIS":key);
  const groups=new Map();
  for(const row of rows){
    if(!row?.name)continue;
    const k=identity(row);
    if(!tracked.has(k)||!active.has(k))continue;
    const fields=reasons(row,k);
    if(!fields.length)continue;
    if(!groups.has(k))groups.set(k,{tests:[],fields:new Set()});
    const group=groups.get(k);
    group.tests.push(row);
    for(const field of fields)group.fields.add(field);
  }
  if(!groups.size)return null;
  // Bound extra evaluations by the number of supported markers, not the
  // number of pages. Never transfer one marker's urgency to another.
  const flagged=[], exclude=new Set();
  const assess=tests=>runPatterns(runEngine({...input,tests}));
  const alarms=p=>p.findings.filter(f=>f.urgency==="emergency").map(f=>f.pattern);
  for(const [k,{tests,fields}] of groups){
    let implicated=urgent(patterns)&&(tests.length===rows.length||urgent(assess(tests)));
    if(!implicated && alternate.has(k)&&fields.has("unit")){
      implicated=urgent(assess(tests.map(t=>({...t,unit:getUnit(k)}))));
    }
    if(!implicated && urgent(patterns)){
      const omit=new Set(tests);
      const other=assess(rows.filter(r=>!omit.has(r)));
      implicated=!urgent(other)||alarms(patterns).some(id=>!alarms(other).includes(id));
    }
    if(!implicated)continue;
    flagged.push({test:k,fields:[...fields]});
    for(const row of tests)exclude.add(row);
  }
  if(!flagged.length)return null;
  const names=[...new Set(flagged.map(x=>faName(x.test)))].join("، ");
  const message="برای "+names+"، عدد، واحد یا نوع نمونه نیاز به تأیید دارد. ممکن است نتیجه مهم و نیازمند رسیدگی فوری باشد. همین حالا با پزشک یا اورژانس تماس بگیرید و اصل برگه را برای بررسی همراه داشته باشید. منتظر ارسال دوبارهٔ عکس نمانید.";
  const remaining=rows.filter(r=>!exclude.has(r));
  if(remaining.length){
    const clean=runEngine({...input,tests:remaining},{diagnostics:true});
    if(urgent(runPatterns(clean)))return {clean,message,flagged,remaining};
  }
  return {error:{code:"VERIFY_REPORT",error:message,verification_required:flagged[0],
    verification_items:flagged,requires_immediate_review:true}};
}
