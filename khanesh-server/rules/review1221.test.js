import test from 'node:test';
import assert from 'node:assert/strict';
import {runEngine} from './adapter.js';
import {runPatterns} from './patterns.js';
import {normalRangeParagraph} from './printed.js';
import {reviewNotice, referenceRow, requiresReview} from './referenceContext.js';
import {renderGroupedMustSay} from './groups.js';
const run=(rows,sex='M')=>runEngine({patient:{age:41,sex},tests:rows.map(([name,v,unit,reference])=>({name,value:String(v),unit,reference}))});
const runAt=(age,sex,rows)=>runEngine({patient:{age,sex},tests:rows.map(([name,v,unit,reference])=>({name,value:String(v),unit,...(reference?{reference}:{})}))});
const runDisplayed=(age,sex,rows)=>runEngine({patient:{age,sex},tests:rows.map(([name,value,reference])=>({name,value:String(value),...(reference?{reference}:{})}))});
test('LYM printed limit and severity are independent',()=>{
  for(const [value,high] of [[2.8,false],[3.3,true],[4,true],[4.1,true]]){
    const e=run([['LYM#',value,'10^3/uL','1-2.8']]);
    assert.equal(e.graded[0].abnormal,high);
    if(high)assert.doesNotMatch(normalRangeParagraph(e),/لنفوسیت/);
    if(value===3.3){
      const p=runPatterns(e);
      assert.ok(!p.findings.some(f=>f.pattern==='viral_lymphocytosis'));
      assert.ok(!p.findings.some(f=>f.pattern==='unmatched_abnormal'));
      const f=p.findings.find(f=>f.pattern==='mild_lymphocytosis_range_only');
      assert.ok(f);
      assert.equal(f.urgency,'routine');
      assert.match(f.must_say,/3300/);
      assert.doesNotMatch(f.headline+f.must_say,/جداگانه توضیح|مورد دیگر هم|توضیحِ آماده|توضیح اختصاصی در حال حاضر در دسترس نیست/);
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
 const f=runPatterns(e).findings.find(f=>f.pattern==='mild_lymphocytosis_range_only');
 assert.ok(f);
 assert.equal(f.must_say.match(/3300/g)?.length,1);
 assert.ok(!runPatterns(e).findings.some(x=>x.pattern==='unexplained_abnormal'));
 // کنترل تور unexplained_abnormal برای ردیف واقعاً بی‌قاعده کنار یک یافتهٔ دیگر
 const e2=run([['Retic',2.0,'%','0.5-1.5'],['PSA',1,'ng/mL','0-4']]);
 const u=runPatterns(e2).findings.find(x=>x.pattern==='unexplained_abnormal');
 assert.ok(u);
 assert.equal(u.must_say.match(/2(?:\.0)?/g)?.length,1);
 assert.doesNotMatch(u.headline+u.must_say,/جداگانه توضیح|مورد دیگر هم|توضیحِ آماده/);
});
test('units attached to the printed value are split and guarded without stopping other rows',()=>{
 const e=runDisplayed(63,'M',[
  ['FSH','40.5 ng/mL'],['LH','22.4 ng/mL'],['PDW','9.6 mcg/L','15-17'],['RDW-CV','14.7 mcg/L','11.5-15.6'],
  ['P-LCR','19.9 mcg/L','11-45'],['PCT','0.26 mcg/L','0.17-0.35'],['MPV','9.4 fL','6.5-12'],
  ['RBC','5.72 10*6/µL','3.7-5.4'],
 ]);
 for(const k of ['FSH','LH','PDW','RDW_CV','P_LCR','PCT']) assert.ok(e.verification.includes(k),k);
 assert.ok(e.graded.some(g=>g.test==='MPV'),'the unrelated MPV row must keep grading');
 assert.equal(e.graded.find(g=>g.test==='RBC')?.abnormal,false);
 assert.equal(referenceRow(e,e.graded.find(g=>g.test==='RBC')).verdict,'context');
 assert.ok(!e.graded.some(g=>g.test==='PCT_SEPSIS'));
});
test('PSA age bands with open ends read the full printed interval',()=>{
 const ref='<40 Years : Up to 2.0\n40-49 Years : Up to 2.5\n50-59 Years : Up to 3.5\n60-69 Years : Up to 4.5\n70-79 Years : Up to 6.5\n>= 80 Years : Up to 7.2';
 assert.equal(runAt(63,'M',[['PSA',3.11,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'within');
 assert.equal(runAt(35,'M',[['PSA',3.11,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'above');
 assert.equal(runAt(85,'M',[['PSA',8,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'above');
 assert.equal(runAt(85,'M',[['PSA',7,'ng/mL',ref]]).ungraded.PSA_TOTAL.state,'within');
});
test('raised hemoglobin uses the right section heading and the precise term',()=>{
 const e=runAt(63,'M',[['RBC',5.72,'10*6/µL','3.7-5.4'],['HGB',17.2,'g/dL','11.7-16.6'],['HCT',50.7,'%','34-48']]);
 const p=runPatterns(e);
 const f=p.findings.find(f=>f.pattern==='erythrocytosis_who_screen');
 assert.ok(f);
 assert.match(f.must_say,/پلی‌سیتمی ورا/);
 assert.doesNotMatch(f.must_say,/پرخونی مغز استخوان/);
 assert.doesNotMatch(renderGroupedMustSay(p.findings),/^کم‌خونی و آهن:/);
});
test('soft unit conflicts become warnings while high-risk ambiguity still blocks',()=>{
 const soft=run([['MPV',10,'fL','7-12'],['PCT',0.26,'mcg/L','0.17-0.35'],['FSH',40.5,'ng/mL']],'F');
 assert.ok(soft.verificationSoft.includes('PCT'));
 assert.ok(soft.verificationSoft.includes('FSH'));
 assert.equal(requiresReview(soft,runPatterns(soft)),false,'the rest of the sheet must be published with a warning');
 assert.match(reviewNotice(soft),/PCT/);
 const hard=run([['PCT',4.32]],'M');
 assert.ok(hard.verification.includes('PCT'));
 assert.ok(!(hard.verificationSoft??[]).includes('PCT'));
 assert.equal(requiresReview(hard,runPatterns(hard)),true,'an unranged high PCT is still blocking');
});
