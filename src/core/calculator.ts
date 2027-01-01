import { AGENT_BY_ID, type AgentId, type Ceiling } from './agents';

export type PatientMode = 'adult' | 'paediatric';

export type AgeBand = 'under6mo' | '6to12mo' | '1to12y' | 'over12y';

/**
 * One local anaesthetic component: either a known agent or a custom agent
 * with user-supplied ceilings. `withAdrenaline` is only meaningful for
 * lidocaine and is ignored for every other agent.
 */
export interface DoseComponent {
  agentId: AgentId | 'custom';
  customName?: string;
  concentrationPct: number;
  withAdrenaline?: boolean;
  /** Overrides the default ceiling for this component. */
  ceilingOverride?: Ceiling;
}

export interface GivenDose extends DoseComponent {
  volumeMl: number;
}

/**
 * A fixed-proportion mixture (or single agent). `recipeVolumeMl` fixes the
 * proportions only: e.g. 20 mL + 10 mL means 2:1 parts, and the calculator
 * scales the whole recipe to the maximum allowable total volume.
 */
export interface RecipeComponent extends DoseComponent {
  recipeVolumeMl: number;
}

export interface Recipe {
  label: string;
  components: RecipeComponent[];
}

export interface PatientContext {
  mode: PatientMode;
  dosingWeightKg: number;
  /** Paediatric only: halve ceilings for infants under 6 months. */
  under6Months?: boolean;
}

export function componentName(c: DoseComponent): string {
  if (c.agentId === 'custom') return c.customName?.trim() || 'Custom agent';
  return AGENT_BY_ID[c.agentId].name;
}

/** e.g. "Levobupivacaine 0.125%", "Lidocaine 2% with adrenaline". */
export function componentLabel(c: DoseComponent): string {
  const adr =
    c.agentId === 'lidocaine' && c.withAdrenaline ? ' with adrenaline' : '';
  return `${componentName(c)} ${formatStrength(c.concentrationPct)}%${adr}`;
}

/** Strengths need up to 3 decimals (0.125%) without trailing-zero noise. */
export function formatStrength(pct: number): string {
  return String(Math.round(pct * 1000) / 1000);
}

/** mg in 1 mL of a percent solution: 1% = 10 mg/mL. */
export function mgPerMl(concentrationPct: number): number {
  return concentrationPct * 10;
}

export function defaultCeiling(
  c: DoseComponent,
  mode: PatientMode,
): Ceiling | null {
  if (c.agentId === 'custom') return c.ceilingOverride ?? null;
  const agent = AGENT_BY_ID[c.agentId];
  if (mode === 'adult') {
    return c.agentId === 'lidocaine' && c.withAdrenaline
      ? (agent.adultWithAdrenaline ?? agent.adult)
      : agent.adult;
  }
  return c.agentId === 'lidocaine' && c.withAdrenaline
    ? (agent.paediatricWithAdrenaline ?? agent.paediatric)
    : agent.paediatric;
}

/**
 * Ceiling dose in mg for one component: min(mg/kg x dosing weight, cap),
 * halved for infants under 6 months. Null when it cannot be determined
 * (custom agent without ceilings, invalid weight) — callers withhold the
 * answer rather than guess.
 */
export function ceilingMg(
  c: DoseComponent,
  patient: PatientContext,
): number | null {
  if (!(patient.dosingWeightKg > 0)) return null;
  const ceiling = c.ceilingOverride ?? defaultCeiling(c, patient.mode);
  if (!ceiling || !(ceiling.mgPerKg > 0) || !(ceiling.capMg > 0)) return null;
  let mg = Math.min(
    ceiling.mgPerKg * patient.dosingWeightKg,
    ceiling.capMg,
  );
  if (patient.mode === 'paediatric' && patient.under6Months) mg /= 2;
  return mg;
}

export interface DoseBreakdown {
  component: DoseComponent;
  volumeMl: number;
  doseMg: number;
  ceilingMg: number;
  /** Dose as a fraction of this component's own ceiling (1 = full ceiling). */
  fraction: number;
}

/**
 * Fractional-dose addition: each agent counts as a fraction of its own
 * ceiling and the fractions sum. 50% + 50% of two agents is a full dose.
 * Returns null if any component cannot be evaluated.
 */
export function breakdown(
  doses: GivenDose[],
  patient: PatientContext,
): { rows: DoseBreakdown[]; totalFraction: number } | null {
  const rows: DoseBreakdown[] = [];
  for (const dose of doses) {
    if (!(dose.concentrationPct > 0) || !(dose.volumeMl >= 0)) return null;
    const ceiling = ceilingMg(dose, patient);
    if (ceiling === null) return null;
    const doseMg = mgPerMl(dose.concentrationPct) * dose.volumeMl;
    rows.push({
      component: dose,
      volumeMl: dose.volumeMl,
      doseMg,
      ceilingMg: ceiling,
      fraction: doseMg / ceiling,
    });
  }
  return { rows, totalFraction: rows.reduce((sum, r) => sum + r.fraction, 0) };
}

export interface MaxVolumeResult {
  /** Exact maximum total volume in mL (before rounding down). */
  exactMl: number;
  /** Practical answer: whole mL, always rounded down. */
  wholeMl: number;
  /** Fraction of ceiling already used by prior doses. */
  alreadyFraction: number;
  /** Fraction of ceiling the full recipe volume would represent. */
  recipeFraction: number;
  recipeTotalMl: number;
  /** Per-component breakdown at the exact maximum volume. */
  rowsAtMax: DoseBreakdown[];
}

/**
 * Maximum volume of a fixed-proportion recipe that fits in the remaining
 * allowance: (margin - alreadyGivenFraction) of the combined ceiling.
 * Margin is a planning fraction of the ceiling (0.8 / 0.9 / 1).
 * Never returns a negative volume; an exhausted allowance gives 0.
 */
export function maxRecipeVolume(
  recipe: Recipe,
  alreadyGiven: GivenDose[],
  patient: PatientContext,
  margin = 1,
): MaxVolumeResult | null {
  if (recipe.components.length === 0 || !(margin > 0)) return null;
  const already = breakdown(alreadyGiven, patient);
  if (!already) return null;

  const recipeTotalMl = recipe.components.reduce(
    (sum, c) => sum + c.recipeVolumeMl,
    0,
  );
  if (!(recipeTotalMl > 0)) return null;

  const recipeDoses: GivenDose[] = recipe.components.map((c) => ({
    ...c,
    volumeMl: c.recipeVolumeMl,
  }));
  const recipeBreakdown = breakdown(recipeDoses, patient);
  if (!recipeBreakdown || !(recipeBreakdown.totalFraction > 0)) return null;

  const remainingFraction = Math.max(0, margin - already.totalFraction);
  const exactMl =
    (remainingFraction / recipeBreakdown.totalFraction) * recipeTotalMl;

  const scale = exactMl / recipeTotalMl;
  const atMax = breakdown(
    recipeDoses.map((d) => ({ ...d, volumeMl: d.volumeMl * scale })),
    patient,
  );
  if (!atMax) return null;

  return {
    exactMl,
    wholeMl: Math.floor(exactMl),
    alreadyFraction: already.totalFraction,
    recipeFraction: recipeBreakdown.totalFraction,
    recipeTotalMl,
    rowsAtMax: atMax.rows,
  };
}

/**
 * Dilution helper: the surgeon wants `wantedMl` of volume but only
 * `maxMixtureMl` of mixture fits — how much saline makes up the difference.
 */
export function dilution(
  wantedMl: number,
  maxMixtureMl: number,
): { mixtureMl: number; salineMl: number } | null {
  if (!(wantedMl > 0) || !(maxMixtureMl >= 0)) return null;
  const mixtureMl = Math.min(wantedMl, Math.floor(maxMixtureMl * 10) / 10);
  return { mixtureMl, salineMl: Math.max(0, wantedMl - mixtureMl) };
}

/** The locally fixed breast-surgery mixture: 20 mL + 10 mL, 30 mL recipe. */
export const BREAST_MIX: Recipe = {
  label: 'Breast mix',
  components: [
    { agentId: 'bupivacaine', concentrationPct: 0.25, recipeVolumeMl: 20 },
    {
      agentId: 'lidocaine',
      concentrationPct: 2,
      withAdrenaline: true,
      recipeVolumeMl: 10,
    },
  ],
};

export function singleAgentRecipe(component: DoseComponent): Recipe {
  return {
    label: componentLabel(component),
    components: [{ ...component, recipeVolumeMl: 1 }],
  };
}
