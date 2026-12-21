// Markers whose unit/value uncertainty can change an emergency classification.
// Shared by the urgency gate (urgencyEvidence.js) and the unit guard. Keeping
// one list prevents a new guard from accidentally bypassing the publication
// safety net.
export const EMERGENCY_TRACKED_KEYS = new Set(
  ("K NA GLU_F GLU_RANDOM GLU_2H HGB HCT CA PLT WBC MG CREAT UREA UREA_N LYMPH_ABS " +
   "TROPONIN_I BILI_T AMYLASE ALT AST NEUT_ABS PHOS CK LACTATE NH3 HCO3 INR PT FIB " +
   "DDIMER PCT_SEPSIS").split(" ")
);
