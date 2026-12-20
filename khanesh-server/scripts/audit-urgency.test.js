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

// Observed open issues, not approved behavior. Remove entries when resolved.
// A new assay or a switch from one failure mode to another fails CI.
test("No additional unverified emergency or silent downgrade beyond the audit baseline",()=>{
  const retained=new Set(["Potassium","Sodium","FBS","Hemoglobin","Calcium","Platelet","WBC",
    "Magnesium","Creatinine","Amylase","ALT","AST","Neutrophils","CK"]);
  const dropped=new Set(["Troponin I","Bilirubin Total","Phosphorus"]);
  for(const {row:{name},control,signals} of audit()){
    const known=retained.has(name)||dropped.has(name)||name==="PCT";
    if(known) assert.equal(control.status,"emergency",name+" control changed");
    for(const signal of signals){
      const [variant,type]=signal.split(":");
      const allowed=variant==="lowConfidence" ? known&&type==="check_warning"
        : type==="check_warning" ? retained.has(name) : dropped.has(name);
      assert.ok(allowed,name+" "+signal);
    }
  }
});
