import test from "node:test";
import assert from "node:assert/strict";
import {supplement} from "./supplement.js";
test("Keep urgent information and mention non-lab material without deriving a diagnosis",()=>{
  const out={summary:"فوری",interpretation:"مراجعه فوری",urgency:"emergency"};
  supplement(out,{unreadable_notes:["هیدرونفروز دیده نشد"],tests:[{name:"Protein Electrophoresis",value:"See Attach Elec"}]},{empty:[2]});
  assert.equal(out.supplemental_notes.length,3);
  assert.match(out.interpretation,/پیوست/);
  assert.match(out.interpretation,/هیدرونفروز/);
  assert.match(out.interpretation,/بعضی صفحه‌ها/);
  assert.doesNotMatch(out.interpretation,/همهٔ صفحه‌ها قابل خواندن نبودند/);
  assert.match(out.summary,/^فوری/);
  assert.equal(out.urgency,"emergency");
});
test("Special fractions use strict printed cutoffs and no standard LDL or Lp(a) target",()=>{
  for(const name of ["apoB100-calc","LDL-R (Real)-C","Lp(a) Cholesterol"]){
    for(const [reference,expected] of [["<40",/بالاتر/],["≤40",/داخل/],["40-12",/نیاز به بررسی/],["10-20 or 30",/نیاز به بررسی/]]){
      const out={};
      supplement(out,{tests:[{name,value:40,reference,unit:"mg/dL"}]});
      assert.match(out.interpretation,expected);
    }
  }
});
