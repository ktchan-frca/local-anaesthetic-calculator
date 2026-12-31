/**
 * Agent definitions and ceiling doses.
 *
 * Ceilings are UK conservative defaults for single-shot block / infiltration.
 * They are ceilings, not targets, and not a guarantee of safety: toxicity can
 * occur below them. Every ceiling is editable in the detailed-check view so a
 * different local policy can be applied to an individual calculation.
 *
 * The plain / with-adrenaline choice exists only for lidocaine, because
 * adrenaline does not change the ceiling dose of the other agents here.
 * Prilocaine deliberately keeps its conservative plain ceiling (6 mg/kg,
 * cap 400 mg) with no vasoconstrictor variant.
 *
 * Bump CLINICAL_DATA_VERSION whenever any value in this file changes, and
 * record the change in the README changelog.
 */
export const CLINICAL_DATA_VERSION = '2026-12-31.1';

export type AgentId =
  | 'levobupivacaine'
  | 'bupivacaine'
  | 'ropivacaine'
  | 'lidocaine'
  | 'prilocaine'
  | 'mepivacaine'
  | 'articaine'
  | 'chloroprocaine';

export interface Ceiling {
  /** Maximum dose in mg per kg of dosing weight. */
  mgPerKg: number;
  /** Absolute maximum dose in mg, regardless of weight. */
  capMg: number;
}

export interface AgentDef {
  id: AgentId;
  name: string;
  /** Common strengths in percent, offered as one-tap choices. */
  strengthsPct: number[];
  adult: Ceiling;
  /** Lidocaine only: ceiling when combined with adrenaline. */
  adultWithAdrenaline?: Ceiling;
  paediatric: Ceiling;
  /** Lidocaine only: paediatric ceiling when combined with adrenaline. */
  paediatricWithAdrenaline?: Ceiling;
  note?: string;
}

export const AGENTS: AgentDef[] = [
  {
    id: 'levobupivacaine',
    name: 'Levobupivacaine',
    strengthsPct: [0.125, 0.25, 0.5, 0.75],
    adult: { mgPerKg: 2, capMg: 150 },
    paediatric: { mgPerKg: 2, capMg: 150 },
  },
  {
    id: 'bupivacaine',
    name: 'Bupivacaine',
    strengthsPct: [0.125, 0.25, 0.5],
    adult: { mgPerKg: 2, capMg: 150 },
    paediatric: { mgPerKg: 2, capMg: 150 },
  },
  {
    id: 'ropivacaine',
    name: 'Ropivacaine',
    strengthsPct: [0.2, 0.5, 0.75, 1],
    adult: { mgPerKg: 3, capMg: 225 },
    // Conservative end of the SmPC 2.5-3.0 mg/kg range for a single
    // paediatric peripheral block.
    paediatric: { mgPerKg: 2.5, capMg: 225 },
  },
  {
    id: 'lidocaine',
    name: 'Lidocaine',
    strengthsPct: [0.5, 1, 2],
    adult: { mgPerKg: 3, capMg: 200 },
    adultWithAdrenaline: { mgPerKg: 7, capMg: 500 },
    paediatric: { mgPerKg: 3, capMg: 200 },
    paediatricWithAdrenaline: { mgPerKg: 7, capMg: 500 },
  },
  {
    id: 'prilocaine',
    name: 'Prilocaine',
    strengthsPct: [0.5, 1, 2],
    adult: { mgPerKg: 6, capMg: 400 },
    paediatric: { mgPerKg: 6, capMg: 400 },
    note: 'Methaemoglobinaemia caution, especially in infants.',
  },
  {
    id: 'mepivacaine',
    name: 'Mepivacaine',
    strengthsPct: [1, 1.5, 2],
    adult: { mgPerKg: 5, capMg: 400 },
    paediatric: { mgPerKg: 4.5, capMg: 400 },
  },
  {
    id: 'articaine',
    name: 'Articaine',
    strengthsPct: [4],
    adult: { mgPerKg: 7, capMg: 500 },
    paediatric: { mgPerKg: 7, capMg: 500 },
  },
  {
    id: 'chloroprocaine',
    name: 'Chloroprocaine',
    strengthsPct: [1, 2, 3],
    adult: { mgPerKg: 11, capMg: 800 },
    paediatric: { mgPerKg: 11, capMg: 800 },
  },
];

export const AGENT_BY_ID: Record<AgentId, AgentDef> = Object.fromEntries(
  AGENTS.map((a) => [a.id, a]),
) as Record<AgentId, AgentDef>;

/** Agents shown first in the quick picker; the rest sit under "More agents". */
export const PRIMARY_AGENT_IDS: AgentId[] = [
  'levobupivacaine',
  'bupivacaine',
  'ropivacaine',
  'lidocaine',
];

export const SECONDARY_AGENT_IDS: AgentId[] = AGENTS.map((a) => a.id).filter(
  (id) => !PRIMARY_AGENT_IDS.includes(id),
);
