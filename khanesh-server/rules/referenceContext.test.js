import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { normalRangeParagraph } from "./printed.js";
import { buildNormalResult } from "./prompt.js";
import { explain, referenceRow, requiresReview, reviewNotice } from "./referenceContext.js";

const run=(rows,age=35,sex="F")=>runEngine({patient:{age,sex},tests:rows.map(([name,value,unit,reference])=>({name,value:String(value),unit,reference}))});
for(const [name,value,unit,range] of [
  ["FBS",100,"mg/dL","70-110"],["FBS",104,"mg/dL","70-110"],
  ["HbA1c",5.9,"%","< 6.5"],["HbA1c",5.7,"%","0-6.4"]
]){
  test("Separate lab, reference and screening band "+name+value,()=>{
    const e=run([[name,value,unit,range]]);
    const c=referenceRow(e,e.graded[0]).referenceContext;
    assert.equal(c.labState,"within");
    assert.equal(c.engineState,"high");
    assert.ok(c.decision);
    const out={summary:"",interpretation:""};
    explain(out,e);
    const text=out.interpretation;
    explain(out,e);
    assert.equal(text,out.interpretation);
    for(const s of [c.lab,c.engine,c.decision])assert.ok(text.includes(s));
  });
}
for(const row of [["RDW",13.9,"%","9.5-13.7"],["Creatinine",0.85,"mg/dL","0.59-0.81"],
  ["MCHC",32.9,"g/dL","33-37"],["MCH",27.5,"pg","28-33"],["Bilirubin Total",1.28,"mg/dL","0.1-1.2"],
  ["HDL",60,"mg/dL",">65"]]){
  test("Never reassure for discordant "+row[0],()=>{
    const e=run([row]),g=e.graded[0];
    assert.equal(referenceRow(e,g).verdict,"context");
    assert.equal(normalRangeParagraph(e),"");
    assert.match(buildNormalResult(e).summary,/بیرون/);
  });
}
test("No comparison across units, inverted intervals or pregnancy",()=>{
  assert.ok(!run([["Magnesium",2.3,"mg/dL","6 - 2.5"]]).referenceContext);
  assert.ok(!run([["FBS",6,"mmol/L","3-6.5"]]).referenceContext);
  assert.ok(!runEngine({patient:{sex:"F",age:32,pregnant:true},tests:[{name:"FBS",value:"104",unit:"mg/dL",reference:"70-110"}]}).referenceContext);
});
test("Unsupported units never grade; non-urgent conflicts warn, ambiguous PCT blocks",()=>{
  for(const row of [["RBC",6.1,"x10^3/µL"],["Ferritin",177.7,"mg/dL"],["RDW-CV",11.9,"ml/12 hrs"]]){
    const e=run([row]);
    assert.equal(e.graded.length,0,row[0]);
    assert.ok(reviewNotice(e),row[0]);
    assert.ok((e.verificationSoft??[]).includes(row[0]==="Ferritin"?"FERRITIN":row[0].replace("-","_").toUpperCase()),row[0]);
    assert.equal(requiresReview(e,runPatterns(e)),false,row[0]);  // warn, do not drop the whole sheet
  }
  const pct=run([["PCT",4.32]]);
  assert.equal(pct.graded.length,0);
  assert.ok(requiresReview(pct,runPatterns(pct)));
  assert.ok(!(pct.verificationSoft??[]).includes("PCT"));
});
test("Independent emergency overrides review gate",()=>{
  const e=run([["PCT",4.32],["Potasium",7.8,"mmol/L"]]);
  const p=runPatterns(e);
  assert.ok(reviewNotice(e));
  assert.equal(p.overall_urgency,"emergency");
  assert.ok(!requiresReview(e,p));
});
test("Discrepant LDL must not release a routine interpretation",()=>{
  const e=run([["LDL",68,"mg/dL"],["LDL",156,"mg/dL"]]);
  assert.ok(requiresReview(e,runPatterns(e)));
});
test("Positive culture, no assumed susceptibility report",()=>{
 const e=run([["Nitrite","Positive"],["Culture","E. coli"],["Colony Count","> 100000","CFU/mL"]]);
 const text=runPatterns(e).findings.map(f=>f.must_say).join(" ");
 assert.match(text,/E\. coli/);
 assert.doesNotMatch(text,/نیتریتِ تنها|آنتی‌بیوگرامِ همین کشت/);
});
test("No redundant glucose suggestion for child",()=>{
 const e=run([["LDL",116.7,"mg/dL"],["FBS",81,"mg/dL"]],6);
 const f=runPatterns(e).findings.find(f=>f.pattern==="lipid_profile"||f.rule_id==="lipid_profile");
 assert.ok(f && !f.suggest.includes("قند خون"));
});
test("Disagreement survives missing-unit routing",()=>{
  const e=run([["LDL",156],["LDL",68]]);
  assert.ok(requiresReview(e,runPatterns(e)));
  assert.match(reviewNotice(e),/چند مقدار/);
  assert.equal(reviewNotice(run([["LDL",68],["LDL",68]])),"");
});
test("Low-confidence abnormal with reversed bounds requires confirmation but does not mask urgency",()=>{
  const mg={name:"Magnesium",value:"2.3",unit:"mg/dL",reference:"6 - 2.5",confidence:"low"};
  const result=(...tests)=>runEngine({patient:{age:35,sex:"F"},tests});
  const e=result(mg);
  assert.match(reviewNotice(e),/منیزیم/);
  assert.ok(requiresReview(e,runPatterns(e)));
  assert.equal(reviewNotice(result({...mg,reference:"1.7-2.2"})),"");
  const urgent=result(mg,{name:"Potassium",value:"7.8",unit:"mmol/L"});
  assert.equal(runPatterns(urgent).overall_urgency,"emergency");
  assert.ok(!requiresReview(urgent,runPatterns(urgent)));
});

test("1bb6561a: ambiguous PCT has no sepsis grade or emergency",()=>{
  for(const unit of [undefined,""," ","m1/L","unknown"]){
    const e=runEngine({tests:[{name:"PCT",value:"4.32",unit}]});
    const p=runPatterns(e);
    assert.deepEqual(e.verification,["PCT"]);
    assert.ok(!e.graded.some(g=>g.test==="PCT_SEPSIS"));
    assert.ok(!p.has_critical);
    assert.notEqual(p.overall_urgency,"emergency");
    assert.ok(requiresReview(e,p));
    assert.match(reviewNotice(e),/تأیید نام و واحد/);
  }
  const plt=run([["PCT",4.32,"mL/L"]]);
  assert.equal(plt.ungraded.PLT_CRIT?.reason,"platelet_index");
  assert.equal(reviewNotice(plt),"");
  const pct=run([["PCT",4.32,"ng/mL"]]);
  assert.equal(runPatterns(pct).overall_urgency,"emergency");
  assert.equal(reviewNotice(pct),"");
});
