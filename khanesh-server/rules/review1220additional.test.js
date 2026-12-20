import test from "node:test";
import assert from "node:assert/strict";
import {runEngine} from "./adapter.js";
import {runPatterns} from "./patterns.js";
import {reviewNotice,requiresReview} from "./referenceContext.js";
const r=(name,value,unit,reference)=>({name,value:String(value),unit,reference});
const engine=(tests,age=40,sex="M")=>runEngine({patient:{age,sex},tests});
test("d7502e64: child creatinine cannot inherit adult printed interval and MCV difference is visible",()=>{
 const e=engine([r("Creatinine",1.2,"mg/dL","0.7-1.4"),r("MCV",78.8,"fL","81.2-100")],4);
 assert.equal(e.graded.find(g=>g.test==="CREAT").abnormal,true);
 assert.equal(e.referenceContext.CREAT.labState,"within");
 assert.equal(e.referenceContext.MCV.labState,"low");
 assert.equal(e.referenceContext.MCV.engineState,"within");
});
test("bd1ba154: adult marked 24h protein preserved with accepted units",()=>{
 for(const [name,value,unit] of [["Urine Protein 24 h",3545.4,"mg/24 h"],["24 h Urine Protein",3.5454,"g/day"],["Urine Protein",3545.4,"mg/24 h"]]){
   const p=runPatterns(engine([r(name,value,unit,"<150"),r("Creatinine",1.35,"mg/dL","0.7-1.4")]));
   const f=p.findings.find(f=>f.pattern==="adult_proteinuria_24h");
   assert.ok(f,name);
   assert.equal(f.urgency,"soon");
   assert.match(f.must_say,/به‌تنهایی تشخیص/);
 }
});
test("Adult threshold is not applied to child, low confidence, unlike units or duplicate conflicts",()=>{
 const base=r("Urine Protein 24 h",3545.4,"mg/24 h");
 for(const e of [engine([base],4),engine([{...base,unit:"mg/dL"}]),engine([{...base,confidence:"low"}]),engine([base,{...base,value:"100"}]),engine([{...base,value:"3545.4 g/day"}])]){
   assert.ok(!runPatterns(e).findings.some(f=>f.pattern==="adult_proteinuria_24h"));
   if(e.age>=18) assert.match(reviewNotice(e),/پروتئین ادرار ۲۴ساعته نیازمند تأیید/);
 }
});
test("PRL printed unit and reference conflict is explicit; valid ng/mL and mIU/L stay distinct",()=>{
 const e=engine([r("Prolactin",152.2,"ng/mL","33-413")],35,"F");
 assert.ok(requiresReview(e,runPatterns(e)));
 assert.match(reviewNotice(e),/پرولاکتین/);
 assert.ok(!e.graded.some(g=>g.test==="PRL"));
 assert.equal(engine([r("Prolactin",152.2,"ng/mL","0-25")],35,"F").graded[0].value,152.2);
 assert.ok(Math.abs(engine([r("Prolactin",152.2,"mIU/L","33-413")],35,"F").graded[0].value-7.18)<0.02);
});
