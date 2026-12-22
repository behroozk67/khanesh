// Patient-facing provenance only. Never replace the clinical grades or urgency.
import { faName } from "./names.js";
import { getRef } from "./refs.js";
import { unitAllowed } from "./unitGuard.js";
import { protein24mg } from "./patterns_specimen.js";

const units = {
  GLU_F:"mg/dl", HBA1C:"%", HDL:"mg/dl", LDL:"mg/dl", CHOL:"mg/dl", TG:"mg/dl",
  RBC:"10^6/ul", RDW_CV:"%", MCH:"pg", MCHC:"g/dl", MCV:"fl", HCT:"%", HGB:"g/dl",
  CREAT:"mg/dl", BILI_T:"mg/dl", BILI_D:"mg/dl", FERRITIN:"ng/ml",
  CRP_Q:"mg/l", ALT:"u/l", AST:"u/l", GGT:"u/l", MPV:"fl", RDW_SD:"fl",
  ALP:"u/l", CK:"u/l", ALB:"g/dl", URIC:"mg/dl", B12:"pg/ml", T3:"ng/dl", FT3:"pg/ml", FT4:"ng/dl",
  MG:"mg/dl", AMYLASE:"u/l", IRON:"mcg/dl", ZINC:"mcg/dl"
};
export function bounds(raw,sex) {
  let s=String(raw??"").trim().replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)).replace(/٫/g,".");
  const label=s.match(/^(male|female|men|women|مرد|زن)\s*:\s*(.*)$/i);
  if(label){
    if(sex!== (/^(male|men|مرد)$/i.test(label[1])?"M":"F")) return;
    s=label[2];
  }
  const pair=s.match(/^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)$/);
  if(pair && +pair[1]<+pair[2]) return {lo:+pair[1],hi:+pair[2],label:pair[1]+"–"+pair[2]};
  const one=s.match(/^(<=|>=|[<>≤≥]|up to)\s*(\d+(?:\.\d+)?)$/i);
  if(!one||+one[2]<=0)return;
  const op=one[1].toLowerCase().replace("up to","≤").replace("<=","≤").replace(">=","≥");
  return {[/[<≤]/.test(op)?"hi":"lo"]:+one[2],op,label:op+one[2]};
}
export const state=(x,b)=>x<b.lo||(x===b.lo&&b.op===">")?"low":x>b.hi||(x===b.hi&&b.op==="<")?"high":"within";
const position={low:"پایین‌تر از",high:"بالاتر از",within:"داخل"};
export function references(graded,rows,ctx){
  const result={};
  if(ctx.pregnant||ctx.sexConflict||ctx.age==null||ctx.age<1)return result;
  for(const g of graded){
    const k=g.test, t=rows[k];
    if(!units[k]||!t||t.confidence==="low"||unitAllowed(k,t.unit)!==true||
       Number(t.value)!==g.value||!Number.isFinite(g.value))continue;
    const lab=bounds(t.reference,ctx.sex);
    const ref=getRef(k,ctx.sex,ctx.age);
    if(!lab||!Array.isArray(ref)||!ref.every(Number.isFinite)||ref.length!==2)continue;
    const [lo,hi]=ref;
    if(!(hi>lo))continue;
    const engine=lo+"–"+hi;
    const labState=state(g.value,lab), engineState=state(g.value,{lo,hi});
    // ADA adult screening bands. Do not infer a diagnosis or a treatment target.
    let decision=null;
    if(ctx.age>=18 && !ctx.knownDiabetes){
      if(k==="GLU_F"&&g.value>=100&&g.value<126)decision="۱۰۰ تا ۱۲۵ میلی‌گرم در دسی‌لیتر";
      if(k==="HBA1C"&&g.value>=5.7&&g.value<6.5)decision="۵٫۷ تا ۶٫۴ درصد";
    }
    if(!decision && lab.lo===lo && lab.hi===hi)continue;
    const note=faName(k)+" با مقدار "+g.value+" "+position[labState]+" محدودهٔ چاپ‌شدهٔ آزمایشگاه ("+lab.label+") و "+position[engineState]+" محدودهٔ مرجعِ آزمایار اپ ("+engine+") است."+
      (decision?" در غربالگری بزرگسالان، "+decision+" بازهٔ پیش‌دیابت است. برای تأیید نتیجه با پزشک مشورت کنید.":"");
    result[k]={lab:lab.label,engine,unit:units[k],labState,engineState,decision,note};
  }
  return result;
}
export function referenceRow(e,g){
  const c=e.referenceContext?.[g.test];
  if(!c)return {};
  const row={referenceContext:c,refSource:"آزمایشگاه ("+c.lab+")، مرجع آزمایار اپ ("+c.engine+")"+(c.decision?"، معیار غربالگری پیش‌دیابت ("+c.decision+")":"")};
  if(!g.abnormal&&c.labState!=="within")Object.assign(row,{abnormal:null,verdict:"context",nearLimit:false,fa:"خارج از محدودهٔ چاپ‌شدهٔ آزمایشگاه"});
  return row;
}
export function explain(out,e){
  const list=Object.values(e.referenceContext??{});
  const differences=list.filter(c=>c.labState!==c.engineState||c.decision);
  if(!differences.length)return;
  const paragraph=differences.map(c=>c.note).join("\n");
  if(!out.interpretation?.includes(paragraph))out.interpretation=[out.interpretation,paragraph].filter(Boolean).join("\n\n");
  const caution="محدودهٔ آزمایشگاه و معیار تفسیر بعضی نتایج متفاوت‌اند. توضیح هر مورد در ادامه آمده است.";
  if(!out.summary?.includes(caution))out.summary=[out.summary,caution].filter(Boolean).join(" ");
}

// Do not suppress another urgent finding while asking for source verification.
export function reviewNotice(e, { blocking = false } = {}){
  const messages=[];
  const soft = new Set(e.verificationSoft ?? []);
  for(const row of e.specimen?.u24??[]){
    // A plain result with no unit is already reported as uninterpreted by
    // specimenLine. Do not reject the rest of that report (API T54/T56).
    if (!row.unit && !row.conflict && row.confidence !== "low" &&
        /^[0-9۰-۹٠-٩]+(?:[.٫][0-9۰-۹٠-٩]+)?$/.test(row.raw)) continue;
    if(row.id==="U24_PROT" && protein24mg(row)==null){
      messages.push("مقدار یا واحد پروتئین ادرار ۲۴ساعته نیازمند تأیید است؛ از روی این ردیف نمی‌توان میزان دفع را تعیین کرد. چون ممکن است نتیجه مهم باشد، اصل برگه را با پزشک یا آزمایشگاه بررسی کنید.");
    }
  }
  for(const k of e.suspectIntervals??[]){
    messages.push("عدد "+faName(k)+" با اطمینان پایین خوانده شده و بازهٔ روی برگه نامعتبر به نظر می‌رسد. عدد، واحد و دو حد بازه را با اصل برگه یا آزمایشگاه بررسی کنید.");
  }
  for(const k of e.verification??[]){
    const isSoft = soft.has(k);
    if (blocking && isSoft) continue;
    if (isSoft) {
      messages.push(k==="PCT"
        ? "ردیف PCT با واحدی دیده شد که با پروکلسی‌تونین سازگار نیست و ممکن است هماتوکریت پلاکتی باشد؛ این ردیف تفسیر نشد. مقدار و واحد آن را با آزمایشگاه یا پزشک بررسی کنید."
        : "واحد "+faName(k)+" با نوع آزمایش سازگار نیست. این ردیف تفسیر نشد؛ مقدار و واحد آن را با آزمایشگاه یا پزشک بررسی کنید.");
      continue;
    }
    messages.push(k==="PCT" ? "PCT نیازمند تأیید نام و واحد آزمایش است. این مخفف می‌تواند به پلاکت‌کریت یا پروکلسی‌تونین اشاره کند. از روی عدد به‌تنهایی نمی‌توان نوع آزمایش را تعیین کرد. چون ممکن است نتیجه مهم باشد، همین حالا نام کامل و واحد را با آزمایشگاه یا پزشک بررسی کنید." :
      k==="PRL" ? "واحد چاپ‌شدهٔ پرولاکتین با مقیاس بازهٔ مرجع سازگار نیست. ممکن است ng/mL یا mIU/L باشد؛ برای جلوگیری از تفسیر اشتباه، عدد و واحد و بازه را با آزمایشگاه بررسی کنید." :
      "واحد "+faName(k)+" با نوع آزمایش سازگار نیست. پیش از تفسیر، عدد و واحد را با آزمایشگاه بررسی کنید.");
  }
  const conflicts=new Set([...(e.unitlessConflicts??[]),...(e.valueConflicts??[]).map(c=>c.key)]);
  for(const key of conflicts){
    messages.push("برای "+faName(key)+" چند مقدار متفاوت وجود دارد. تاریخ و مشخصات برگه‌ها را بررسی و هر نوبت را جداگانه ارسال کنید.");
  }
  return messages.join(" ");
}
export function requiresReview(e,patterns){
  return Boolean(reviewNotice(e, { blocking: true })) && !patterns.has_critical && !["emergency","soon"].includes(patterns.overall_urgency);
}
