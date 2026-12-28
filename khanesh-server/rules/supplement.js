import { bounds, state } from "./referenceContext.js";
import { normUnit } from "./units.js";

// Preserve the distinction between a report observation and an engine grade.
const markers = new Map([
  ["apob100calc","آپو بی ۱۰۰ محاسبه‌شده"],
  ["ldlrrealc","کلسترول LDL-R (Real)"],
  ["lpacholesterol","کلسترول لیپوپروتئین (a)"],
]);
export function supplement(out,ocr,pages){
  if(!ocr)return;
  const notes=new Set();
  const rows=ocr.tests??[];
  const source=[...(ocr.unreadable_notes??[]), ...rows.map(t=>[t.name,t.value].join(" "))].join("\n");
  if(/هیدرونفروز|hydronephrosis/i.test(source))
    notes.add("در متن برگه به هیدرونفروز اشاره شده است. مثبت یا منفی بودن این یافته در این تفسیر بررسی نشده است. گزارش اصلی را به پزشک نشان دهید.");
  else if(/سونوگرافی|ultrasound|sonography/i.test(source))
    notes.add("بخش سونوگرافی در این تفسیر بررسی نشده است. گزارش اصلی را به پزشک نشان دهید.");
  if(pages?.failed?.length || pages?.empty?.length)
    notes.add("بعضی صفحه‌ها به‌طور کامل خوانده نشدند. از هر صفحهٔ ناقص، عکس کامل و واضح بدون بازتاب نور بفرستید.");
  for(const t of rows){
    const name=String(t.name??"").toLowerCase().replace(/[\s()._-]/g,"");
    if(/^(serum)?proteinelectrophoresis$/.test(name)&&/attach|پیوست/i.test(t.value))
      notes.add("نتیجهٔ الکتروفورز پروتئین در پیوست ذکر شده است. این پیوست تفسیر نشده و باید همراه برگه بررسی شود.");
    const marker=markers.get(name);
    if(!marker)continue;
    const b=bounds(t.reference);
    const x=Number(t.value);
    if(!b || !Number.isFinite(x) || !/^\d+(?:\.\d+)?$/.test(String(t.value).trim()) ||
      t.confidence==="low" || normUnit(t.unit)!=="mg/dl"){
      notes.add(marker+" نیاز به بررسی عدد، واحد و بازه در گزارش اصلی دارد.");
      continue;
    }
    const pos={within:"داخل",high:"بالاتر از",low:"پایین‌تر از"}[state(x,b)];
    notes.add(marker+" با مقدار "+x+" mg/dL "+pos+" محدودهٔ چاپ‌شده ("+b.label+") است. این مقایسه فقط بر اساس برگه است.");
  }
  if(!notes.size)return;
  const uninterpreted = !out._engine && /این برگه تفسیر نشد/.test(String(out.summary ?? ""));
  if(!uninterpreted){
    const scope="این جمع‌بندی فقط ردیف‌های تفسیرشده را پوشش می‌دهد.";
    out.summary=out.urgency==="emergency" || out.urgency==="soon" || out.has_critical ? [out.summary,scope].filter(Boolean).join(" ") : [scope,out.summary].filter(Boolean).join(" ");
  }
  out.interpretation=[out.interpretation,...notes].filter(Boolean).join("\n\n");
  out.supplemental_notes=[...notes];
}
