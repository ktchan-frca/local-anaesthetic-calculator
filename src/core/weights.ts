/** Dosing-weight helpers. All weights in kg, heights in cm. */

export type Sex = 'male' | 'female';

export function bmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

/**
 * Ideal body weight, Devine formula.
 * Extrapolation below 152.4 cm (5 ft) is flagged by the UI.
 */
export function idealBodyWeightKg(sex: Sex, heightCm: number): number {
  const base = sex === 'male' ? 50 : 45.5;
  return base + 0.906 * (heightCm - 152.4);
}

/** Lean body weight, Janmahasatian formula. */
export function leanBodyWeightKg(
  sex: Sex,
  weightKg: number,
  heightCm: number,
): number {
  const b = bmi(weightKg, heightCm);
  return sex === 'male'
    ? (9270 * weightKg) / (6680 + 216 * b)
    : (9270 * weightKg) / (8780 + 244 * b);
}

/** Adjusted body weight: IBW + 0.4 x (actual - IBW). */
export function adjustedBodyWeightKg(
  sex: Sex,
  weightKg: number,
  heightCm: number,
): number {
  const ibw = idealBodyWeightKg(sex, heightCm);
  return ibw + 0.4 * (weightKg - ibw);
}

export type DosingWeightBasis = 'actual' | 'lean' | 'ideal' | 'adjusted' | 'manual';

export interface DosingWeightOptions {
  basis: DosingWeightBasis;
  actualKg: number;
  sex?: Sex;
  heightCm?: number;
  manualKg?: number;
}

/**
 * Resolve the dosing weight, or null when the inputs needed for the chosen
 * basis are missing/invalid. Callers must withhold any answer on null rather
 * than fall back to a guessed weight.
 */
export function dosingWeightKg(opts: DosingWeightOptions): number | null {
  const { basis, actualKg, sex, heightCm, manualKg } = opts;
  if (basis === 'manual') {
    return manualKg !== undefined && manualKg > 0 ? manualKg : null;
  }
  if (!(actualKg > 0)) return null;
  if (basis === 'actual') return actualKg;
  if (!sex || !heightCm || heightCm <= 0) return null;
  switch (basis) {
    case 'lean':
      return leanBodyWeightKg(sex, actualKg, heightCm);
    case 'ideal':
      return idealBodyWeightKg(sex, heightCm);
    case 'adjusted':
      return adjustedBodyWeightKg(sex, actualKg, heightCm);
  }
}

/**
 * Default basis: actual weight when BMI < 30, lean weight when BMI >= 30
 * (with a warning in the UI). Without a height, actual weight.
 */
export function autoBasis(
  weightKg: number,
  heightCm?: number,
): DosingWeightBasis {
  if (!heightCm || heightCm <= 0 || !(weightKg > 0)) return 'actual';
  return bmi(weightKg, heightCm) >= 30 ? 'lean' : 'actual';
}
