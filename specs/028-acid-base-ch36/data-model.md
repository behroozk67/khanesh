# Data model: specs/028

In-memory engine values only. No stored data, no API field is removed.

## KetoneReading (Phase A)

| Field | Values | Rule |
|---|---|---|
| `state` | `present`, `mild`, `absent`, `unreadable`, `none` | research R1; best of all ketone rows: present > mild > unreadable > absent. Whether `mild` counts as present is D1 |
| `source` | `blood`, `urine`, none | of the row that decided `state` |
| `name`, `raw` | printed row | quoted in text; never converted (N5) |

Readers: `severe_acidosis`, `dka_pattern`, `hhs_pattern`, severe-glucose finding, `dkaOwns`/`hhsOwns` (hence potassium), `bhb_result`, `bicarbonate_low_moderate`. Invariant: `dkaOwns(e)` equals `dka_pattern.match(e)` for every sheet.

## Glucose state in `dka_pattern` text (Phase A)

`high` (highest glucose on the sheet, fasting, random or 2-hour, ≥ 250) · `not_high` (every glucose present is below 250) · `absent`. One sentence set per state (contract).

## BloodRangePh (Phase A)

True when the printed pH range lies wholly inside 6.8–7.8, the value is outside that range and the page is not urine or strip. Outcome: blood pH (value inside 6.8–7.8) or unrecognised row.

## AcidBaseReading (Phase B)

One label per sheet from graded pH, PCO2, bicarbonate: `resp_acid`, `resp_alk` (pH and PCO2 abnormal with matching effect, bicarbonate not pushing the same way), `both_acid`, `both_alk` (all three push one way), `none` (anything missing, pH in range, or directions disagree). `expected_band_outside` is added only when Phase C is approved. Pregnancy and age under 16 keep labels but get no band (FR-011).
