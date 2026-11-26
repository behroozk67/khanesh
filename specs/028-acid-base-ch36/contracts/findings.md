# Patient-facing text contract (specs/028)

Draft for reviewer approval (P173). `{…}` is a value printed on the sheet or calculated from it. Every `- «…»` line is a finding text (`must_say`) and is run through the child and newborn voices by `voices.mjs` (output: `voices.txt`). The inpatient voice rewrites only `action` and `warnings`; a line tagged `- (warning) «…»` is also run through it, and no new warning is drafted. Strings for blocked stories are not drafted.

New red-flag sentences go in `warnings`, never in `action`: the inpatient voice drops conditional sentences from `action`.

## Phase A

### US2: `dka_pattern` (replaces the fixed opening; urgency, headline, action and warnings unchanged)

Ketone sentence, chosen by the row that proves it:

- «کتونِ خونِ شما {ketone} است و بالاتر از حدِ معمول.»
- «کتونِ خونِ شما «{ketone}» گزارش شده است.»
- «کتونِ ادرارِ شما «{ketone}» گزارش شده است.»
- «کتونِ شما «{ketone}» گزارش شده است.»

The urine sentence only when the row name says urine; a bare «Ketone» row gets the sentence without a specimen (N5). `dka_pattern` reached with a mild blood ketone (only through bicarbonate below 18) uses the first sentence.

Glucose 250 or higher (existing sentences stay; the ketone sentence is inserted after the glucose value).

Glucose on the sheet, below 250:

- «بی‌کربناتِ خونِ شما {hco3} است و پایین‌تر از حد طبیعی. قندِ خون شما {glu} است و در حدِ بسیار بالا نیست.»
- «این ترکیب می‌تواند نشانهٔ تجمعِ کتون در خون (کتواسیدوز) باشد و نیاز به رسیدگیِ فوریِ پزشکی دارد.»
- «کتواسیدوز با قندِ نه‌چندان بالا هم رخ می‌دهد، مثلاً در گرسنگیِ طولانی، مصرفِ الکل یا دیابت.»

No glucose on the sheet:

- «بی‌کربناتِ خونِ شما {hco3} است و پایین‌تر از حد طبیعی. قندِ خون روی این برگه نیست و باید همین حالا اندازه‌گیری شود.»
- «این ترکیب می‌تواند نشانهٔ تجمعِ کتون در خون (کتواسیدوز) باشد و نیاز به رسیدگیِ فوریِ پزشکی دارد.»
- «از علت‌های کتواسیدوز دیابت، گرسنگیِ طولانی و مصرفِ الکل است.»

### US2: `severe_hyperglycemia_uncertain_ketosis` (ketone part of the evidence sentence)

- «کتونِ خونِ شما {ketone} است و در حدِ معمول»
- «کتونِ خونِ شما {ketone} است و بالاتر از حدِ معمول.»
- «کتونِ خونِ شما {ketone} است؛ بالاتر از حدِ معمول، ولی پایین‌تر از حدی که برای کتواسیدوز در نظر گرفته می‌شود.»
- «کتونِ روی برگه {ketone} است ولی واحدش خوانا نیست و دربارهٔ آن قضاوت نمی‌کنیم»

The urine-strip caveat is added only after a negative **urine** ketone, and `hhs_pattern` the same. After a normal blood ketone the existing neutral closing («بنابراین این عدد را با علائمِ خودتان کنار هم بگذارید، نه به‌تنهایی.») stays; no new reassurance.

### US2: `hhs_pattern`

Reuses, each as its own sentence after the existing text: the mild sentence, the unreadable sentence (closed with «.»), and the normal-blood sentence (closed with «.»). The urine-strip caveat only after a negative urine ketone.

### US2: `bicarbonate_low_moderate` (only when a ketone row is on the sheet and not positive; «کتون» leaves the doctor's test list)

- «کتونِ خونِ روی همین برگه در حدِ معمول است، که کتواسیدوز را کم‌احتمال می‌کند.»
- «کتونِ ادرارِ شما منفی است، ولی این کتواسیدوز را قطعی رد نمی‌کند.»

### US3: `severe_acidosis` when neither bicarbonate nor PCO2 is on the sheet

- «خون شما بیش از حد اسیدی شده است و نیاز به رسیدگی فوری دارد. علت می‌تواند تنفسی یا متابولیک باشد؛ برای جداکردنِ آن بی‌کربنات و فشارِ دی‌اکسیدِ کربنِ خون لازم است که روی این برگه نیست.»

US3 adds no other string: a blood-range pH and the new names reach existing findings.

## Phase B

### US4: `high_anion_gap` (replaces the fixed cause sentence)

- «قند خونِ همین برگه {glu} است و بالا نیست، پس کتواسیدوزِ دیابتی کم‌احتمال‌تر است.»
- «قندِ طبیعی کتواسیدوزِ ناشی از گرسنگی یا الکل را رد نمی‌کند.»
- «قند خونِ همین برگه {glu} و بالاست، که کتواسیدوز را هم مطرح می‌کند.»
- «کراتینین {creat} در محدوده است، پس کاهشِ کارِ کلیه توضیحِ محتملی نیست.»
- «کراتینین {creat} بالاست و کاهشِ کارِ کلیه می‌تواند در این شکاف سهم داشته باشد.»
- «لاکتات {lac} در محدوده است، پس اسیدِ لاکتیک توضیحِ محتملی نیست.»
- «لاکتات {lac} بالاست و می‌تواند توضیحِ این شکاف باشد.»
- «{missing} روی این برگه نیست.»
- «پزشک باید علت‌های کمتر شایع را هم در نظر بگیرد.»
- «از آن جمله‌اند الکلِ صنعتی یا ضدیخ، مسمومیت با سالیسیلات (آسپرین) و مصرفِ طولانیِ استامینوفن.»

### US5: `chloride_abnormal_alone` (routine; action «در نوبتِ عادی با پزشک مطرح کنید.»)

- «کلرِ خون شما {cl} است (حد طبیعی {range}) و بالاتر از حد طبیعی. از علت‌های آن کم‌آبی، اسهال، دریافتِ سرمِ نمکی، دیابتِ بی‌مزه و تنفسِ بیش از حد است. این عدد به‌تنهایی تشخیصی نمی‌دهد.»
- «کلرِ خون شما {cl} است (حد طبیعی {range}) و پایین‌تر از حد طبیعی. از علت‌های آن استفراغِ طولانی، تخلیهٔ معده با سوند، دفع از راهِ کلیه و جبرانِ یک مشکلِ تنفسی است. این عدد به‌تنهایی تشخیصی نمی‌دهد.»
- «کلر همراهِ سدیم و بی‌کربنات معنا پیدا می‌کند؛ {partners}.»

### US6/US7: `acid_base_reading` (routine; opens with the existing `pco2QuoteFa` sentence, the only place the PCO2 number appears, so `applyGasOwner` recognises it, FR-009)

{pco2Quote}, then one of:

- «pHِ خون {ph} غیرطبیعی است و بی‌کربنات {hco3} و فشارِ دی‌اکسیدِ کربن هر دو در جهتی تغییر کرده‌اند که آن را توضیح می‌دهد.»
- «پس احتمالاً هم یک علتِ تنفسی و هم یک علتِ غیرتنفسی (متابولیک) در کار است.»
- «pHِ خون {ph} پایین‌تر از بازهٔ برگه است؛ این الگو اسیدی‌شدنِ خون را بیشتر به سمتِ علتِ تنفسی می‌برد.»
- «pHِ خون {ph} بالاتر از بازهٔ برگه است؛ این الگو قلیایی‌شدنِ خون را بیشتر به سمتِ علتِ تنفسی می‌برد.»
- «این تشخیص نیست؛ پزشک آن را با حالِ شما و نوعِ نمونه (وریدی یا شریانی) می‌سنجد.»
- «در بارداری، به‌ویژه سه‌ماههٔ سوم، تندترشدنِ تنفس می‌تواند در این الگو سهم داشته باشد.»

`blood_ph_abnormal` drops «تا معلوم شود علت تنفسی است یا متابولیک» only when this finding is shown.

### US8: false low sodium by osmolality (the «آبِ بدن نسبت به نمک زیاد شده» sentence is withheld)

- «اسمولالیتهٔ خونِ همین برگه {osm} در محدوده است، در حالی که سدیم پایین است؛ گاهی این یعنی سدیم به‌خاطرِ چربی یا پروتئینِ زیادِ خون کمتر از مقدارِ واقعی اندازه شده است. پیش از هر درمانی، پزشک ممکن است سدیم را با روشِ دیگری دوباره بسنجد.»
