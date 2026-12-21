import test from 'node:test';
import assert from 'node:assert/strict';
import {runEngine} from './adapter.js';
import {runPatterns} from './patterns.js';
import {normalRangeParagraph} from './printed.js';
import {reviewNotice, referenceRow} from './referenceContext.js';
const run=(rows,sex='M')=>runEngine({patient:{age:41,sex},tests:rows.map(([name,v,unit,reference])=>({name,value:String(v),unit,reference}))});
test('LYM printed limit and severity are independent',()=>{
  for(const [value,high] of [[2.8,false],[3.3,true],[4,true],[4.1,true]]){
    const e=run([['LYM#',value,'10^3/uL','1-2.8']]);
    assert.equal(e.graded[0].abnormal,high);
    if(high)assert.doesNotMatch(normalRangeParagraph(e),/لنفوسیت/);
    if(value===3.3){
      const p=runPatterns(e);
      assert.ok(!p.findings.some(f=>f.pattern==='viral_lymphocytosis'));
      const f=p.findings.find(f=>f.pattern==='unmatched_abnormal');
      assert.match(f.must_say,/3300/);
      assert.doesNotMatch(f.headline+f.must_say,/جداگانه توضیح|مورد دیگر هم|توضیحِ آماده/);
    }
  }
});
test('PCT conflict in CBC needs verification, controls preserve distinct identities',()=>{
 const cbc=['MPV',10,'fL','7-12'];
 for(const unit of ['mcg/L','ng/mL']){
  const e=run([cbc,['PCT',0.26,unit,'0.17-0.35']]);
  assert.match(reviewNotice(e),/PCT/);
  assert.ok(!e.graded.some(g=>g.test==='PCT_SEPSIS'));
 }
 assert.ok(run([cbc,['PCT',0.26,'%','0.17-0.35']]).ungraded.PLT_CRIT);
 assert.ok(run([cbc,['PCT',4.5,'ng/mL','<0.5']]).graded.some(g=>g.test==='PCT_SEPSIS'&&g.abnormal));
});
test('incompatible units excluded before grading or cycle reasoning',()=>{
 const e=run([['FSH',40.5,'ng/mL'],['LH',22.4,'ng/mL'],['PDW',9.6,'mcg/L','15-17'],['RDW-CV',12,'mcg/L'],['P-LCR',30,'mcg/L']],'F');
 for(const k of ['FSH','LH','PDW','RDW_CV','P_LCR'])assert.ok(e.verification.includes(k),k);
});
test('RBC difference visible outside normal list',()=>{
 const e=run([['RBC',5.72,'10^6/uL','3.7-5.4']]);
 assert.equal(referenceRow(e,e.graded[0]).verdict,'context');
 assert.doesNotMatch(normalRangeParagraph(e),/5\.72/);
});
test('multiline PSA age bands with different limits',()=>{
 const ref='40-49 y: < 2.5\n50-59 y: < 3.5';
 assert.equal(run([['PSA',3,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'above');
 assert.equal(run([['PSA',2,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'within');
});
test('mixed report includes the other result exactly once',()=>{
 const e=run([['LYM#',3.3,'10^3/uL','1-2.8'],['PSA',1,'ng/mL','0-4']]);
 const f=runPatterns(e).findings.find(f=>f.pattern==='unexplained_abnormal');
 assert.equal(f.must_say.match(/3300/g)?.length,1);
 assert.doesNotMatch(f.headline+f.must_say,/جداگانه توضیح|مورد دیگر هم|توضیحِ آماده/);
});
