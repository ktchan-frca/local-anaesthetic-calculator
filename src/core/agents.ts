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
export const CLINICAL_DATA_VERSION = '2027-01-01.2';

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
    note: 'SmPC maximum single dose 150 mg; 2 mg/kg is the conventional scaling. Paediatric ilioinguinal/iliohypogastric maximum 1.25 mg/kg per side.',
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
    note: 'Adult 3 mg/kg / 225 mg is a conservative conventional ceiling, not a UK SmPC-stated maximum.',
  },
  {
    id: 'lidocaine',
    name: 'Lidocaine',
    strengthsPct: [0.5, 1, 2],
    adult: { mgPerKg: 3, capMg: 200 },
    adultWithAdrenaline: { mgPerKg: 7, capMg: 500 },
    paediatric: { mgPerKg: 3, capMg: 200 },
    paediatricWithAdrenaline: { mgPerKg: 7, capMg: 500 },
    note: 'Plain 3 mg/kg / 200 mg is conservative: the UK SmPC allows up to 4.5 mg/kg / 300 mg in some tissues.',
  },
  {
    id: 'prilocaine',
    name: 'Prilocaine',
    strengthsPct: [0.5, 1, 2],
    adult: { mgPerKg: 6, capMg: 400 },
    paediatric: { mgPerKg: 5, capMg: 400 },
    note: 'Paediatric 5 mg/kg per BNFC. Avoid under 6 months: methaemoglobinaemia risk.',
  },
  {
    id: 'mepivacaine',
    name: 'Mepivacaine',
    strengthsPct: [1, 1.5, 2],
    adult: { mgPerKg: 4.4, capMg: 300 },
    paediatric: { mgPerKg: 3, capMg: 300 },
    note: 'UK dental SmPC limits (Scandonest); contraindicated under 4 years.',
  },
  {
    id: 'articaine',
    name: 'Articaine',
    strengthsPct: [4],
    adult: { mgPerKg: 7, capMg: 500 },
    paediatric: { mgPerKg: 7, capMg: 385 },
    note: 'UK/EU licence is dental articaine with adrenaline only; children over 4 years, cap 385 mg.',
  },
  {
    id: 'chloroprocaine',
    name: 'Chloroprocaine',
    strengthsPct: [1, 2, 3],
    adult: { mgPerKg: 11, capMg: 800 },
    paediatric: { mgPerKg: 11, capMg: 800 },
    note: 'Peripheral ceiling is from the US label; the UK product is intrathecal only. Not UK-licensed for block/infiltration.',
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
