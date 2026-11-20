# R0: primary sources (researcher agent, 2026-11-20)

**Caveat, from the agent:** the quotes were reproduced by a fetch model and have not been byte-checked. Each must be confirmed in a browser before it is quoted to a patient.

## 1. Endocrine Society 2016 PA guideline (Funder et al., JCEM 101:1889; https://academic.oup.com/jcem/article/101/5/1889/2804729)

- **Rec 1.2:**
  > "We recommend using the plasma aldosterone/renin ratio (ARR) to detect possible cases of PA in these patient groups."
- **Table 6 footnote b:**
  > "The most commonly adopted cutoff values are 30 for PAC and PRA in conventional units (equivalent to 830 when PAC is in SI units) and 750 when PAC is expressed in SI units (equivalent to 27 in conventional units)."
- **Table 6 options:** 20 / 30 / 40 ng/dL per ng/mL/h.
- **Units:**
  - The guideline gives no standalone factor from aldosterone ng/dL to pmol/L. It prints only pairs: 20 ng/dL = 550 pmol/L; 15 = 410; 30 = 830 or 831.
  - PRA→DRC factor: 8.2 (12 for one automated assay). DRC assays are "still in evolution".
- **The value 23.6 was not found.** About 66k characters at the end of the page (the reference list) were not fully read.
- **Some investigators require a minimum PAC of > 15 ng/dL** (Section 1 Remarks). This bears on the aldosterone-floor question.

## 2. SIADH, Spasovski 2014 (Eur J Endocrinol 170:G1; https://academic.oup.com/ejendo/article/170/3/G1/6668028)

Table 6, essential criteria:
> "Urine osmolality >100 mOsm/kg at some level of decreased effective osmolality"
> "Urine sodium concentration >30 mmol/l with normal dietary salt and water intake"

## 3. Iranian spellings

No real Iranian lab catalogue page was found for any of the eight tests.

- **Found on non-lab Persian health sites only** (delgarm.com, kantesti.net):
  - «فعالیت رنین پلاسما» (ng/mL/h)
  - «آلدوسترون» (ng/dL)
  - «غلظت مستقیم رنین» (mU/L, pg/mL)
  - «نسبت آلدوسترون به رنین»
- **Not found:** GH, IGF-1, urine osmolality, spot urine sodium.

## Decisions taken from R0 (implementation)

- **ARR cut-off.** The engine uses **30** (ES 2016, conventional units), cited as `ES_PA_2016`. Tietz's 23.6 is recorded in P165 as a conflict. 23.6 is the more sensitive of the two, and the reviewer may choose it.
- **Aldosterone units.** Only ng/dL is used, plus pg/mL (÷10, which is the definition of the units). pmol/L is not converted (no stated factor), so it is read as `unreadable`.
- **PRA units.** Only ng/mL/h and µg/L/h (identical) are used. pmol/L/min is not converted. DRC is quote-only.
- **Aldosterone floor.** The ES Remarks mention PAC > 15 ng/dL. It is not implemented as a gate. The text sentence about aldosterone not being high stays, and the question goes to P165.
- **SIADH.** `UNA_SIADH_MIN = 30` and `UOSM_SIADH_MIN = 100`, cited as `ESE_HYPONATREMIA_2014`. The extraction's 20–40 is recorded as a conflict.
- **Spellings.** The seed list from data-model.md plus the non-lab Persian names, marked unverified in P165 (N56). No fuzzy widening.
