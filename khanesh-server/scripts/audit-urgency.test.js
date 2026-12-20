import test from "node:test";
import assert from "node:assert/strict";
import {audit,probe} from "./audit-urgency.mjs";
const row=(name,value,unit)=>({name,value:String(value),unit});

test("Unit audit keeps both escalations and downgrades observable",()=>{
  const data=audit();
  const pct=data.find(d=>d.row.name==="PCT");
  assert.equal(pct.control.status,"emergency");
  for(const k of ["missing","unreadable","unrelated"]) assert.equal(pct.variants[k].status,"verify");
  for(const {row,control,variants,signals} of data){
    for(const [k,v] of Object.entries(variants)){
      if(v.status==="emergency"&&!v.verification) assert.ok(signals.includes(k+":check_warning"),row.name);
      if(control.status==="emergency"&&!["emergency","verify"].includes(v.status))
        assert.ok(signals.includes(k+":check_downgrade"),row.name);
    }
  }
});

test("Specimen and marker names must not trigger unrelated serum emergencies",()=>{
  for(const [name,value,unit,key] of [
    ["Urine Potassium",7.8,"mmol/L","K"],["Urine Sodium",115,"mmol/L","NA"],
    ["Urine WBC",110,"/HPF","WBC"],["Urine Creatinine",9,"mg/dL","CREAT"],
    ["CA 125",14.8,"U/mL","CA"],["PCT",4.32,"mL/L","PCT_SEPSIS"]
  ]){
    const v=probe([row(name,value,unit)]);
    assert.ok(!v.graded.includes(key),name);
    assert.notEqual(v.status,"emergency",name);
  }
});

test("Equivalent scales preserve the same urgent rule",()=>{
  for(const [name,x,u,y,v] of [
    ["PCT",4.32,"ng/mL",4320,"pg/mL"],["Hemoglobin",5,"g/dL",50,"g/L"],
    ["Platelet",8,"10^3/uL",8000,"/uL"],["FBS",35,"mg/dL",1.94,"mmol/L"]
  ]){
    const a=probe([row(name,x,u)]), b=probe([row(name,y,v)]);
    assert.equal(a.status,"emergency",name);
    assert.equal(b.status,a.status,name);
    assert.deepEqual(b.rules,a.rules,name);
    assert.deepEqual(b.graded,a.graded,name);
  }
});
test("Ambiguous PCT cannot mask an independent emergency in either order",()=>{
  const rows=[row("PCT",4.32),row("Potassium",7.8,"mmol/L")];
  for(const tests of [rows,[...rows].reverse()]){
    const p=probe(tests);
    assert.equal(p.status,"emergency");
    assert.ok(p.verification);
    assert.ok(p.rules.includes("hyperkalemia"));
    assert.ok(!p.rules.includes("sepsis_markers"));
  }
});

test("No exceptions: every uncertain emergency probe goes to verification",()=>{
  const data=audit();
  const cases=data.filter(d=>d.control.status==="emergency");
  assert.equal(cases.length,28);
  for(const {row,variants,signals} of data){
    assert.deepEqual(signals,[],row.name);
    if(!cases.some(c=>c.row.name===row.name))continue;
    for(const [kind,v] of Object.entries(variants)){
      assert.equal(v.status,"verify",row.name+" "+kind);
      assert.ok(v.verification);
      if(row.name!=="PCT"||kind==="lowConfidence")assert.ok(v.immediateReview);
    }
  }
});
test("Specimen conflict and uncertain OCR cannot erase an independent emergency",()=>{
  const wrong={...row("Potassium",7.8,"mmol/L"),specimen:"Urine"};
  assert.equal(probe([wrong]).status,"verify");
  for(const suspect of [wrong,row("Potassium",7.8,"ml/12 hrs"),{...row("Potassium",7.8,"mmol/L"),confidence:"low"}]){
    const v=probe([suspect,row("Sodium",115,"mmol/L")]);
    assert.equal(v.status,"emergency");
    assert.ok(v.graded.includes("NA"));
    assert.ok(!v.graded.includes("K"));
    assert.ok(v.verification);
  }
});
test("Unrelated unitless ALT does not inherit potassium urgency",()=>{
  const mixed=probe([row("Potassium",7.8,"mmol/L"),row("ALT",45)]);
  assert.equal(mixed.status,"emergency");
  assert.equal(mixed.immediateReview,false);
  assert.ok(mixed.graded.includes("ALT"));
});

test("Equivalent units for the expanded emergency markers keep the same classification",()=>{
  for(const [name,x,u,y,v] of [
    ["Hematocrit",15,"%",0.15,"L/L"],
    ["Lactate",10,"mmol/L",90,"mg/dL"],
    ["Urea",300,"mg/dL",100,"mmol/L"],
    ["2hpp",20,"mg/dL",1.1,"mmol/L"],
    ["Blood Sugar",20,"mg/dL",1.1,"mmol/L"],
    ["D-dimer",9000,"ng/mL",9,"µg/mL FEU"],
    ["Fibrinogen",100,"mg/dL",1,"g/L"],
    ["PT",40,"sec",40,"s"],
    ["INR",12,"",12,"ratio"],
    ["Lymphocytes Abs",100,"/µL",0.1,"K/µL"],
    ["HCO3",8,"mEq/L",8,"mmol/L"]
  ]){
    const a=probe([row(name,x,u)]), b=probe([row(name,y,v)]);
    assert.equal(b.verification,false,name);
    assert.equal(b.status,a.status,name);
  }
});

test("INR has no unit by design; an unrelated unit still needs verification",()=>{
  const ok=probe([row("INR",12,"")]);
  assert.equal(ok.status,"emergency");
  assert.equal(ok.verification,false);
  const bad=probe([row("INR",12,"ml/12 hrs")]);
  assert.equal(bad.status,"verify");
  assert.equal(bad.verification,true);
});

test("DIC with a suspect contributing unit is verified instead of silently downgraded",()=>{
  const v=probe([
    row("Platelet",50,"10^3/uL"),
    row("PT",25,"sec"),
    row("D-dimer",9000,"ml/12 hrs")
  ]);
  assert.equal(v.status,"verify");
  assert.equal(v.verification,true);
});

test("Suspect new emergency markers are withheld while an independent emergency stays",()=>{
  const v=probe([row("HCO3",8,"???"),row("Potassium",7.8,"mmol/L")]);
  assert.equal(v.status,"emergency");
  assert.ok(v.verification);
  assert.ok(v.graded.includes("K"));
  assert.ok(!v.graded.includes("HCO3"));
});
