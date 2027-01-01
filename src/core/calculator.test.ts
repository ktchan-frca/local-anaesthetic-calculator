import { describe, expect, it } from 'vitest';
import {
  BREAST_MIX,
  breakdown,
  ceilingMg,
  dilution,
  formatStrength,
  maxRecipeVolume,
  singleAgentRecipe,
  type PatientContext,
} from './calculator';
import {
  adjustedBodyWeightKg,
  autoBasis,
  dosingWeightKg,
  idealBodyWeightKg,
  leanBodyWeightKg,
} from './weights';

const adult70: PatientContext = { mode: 'adult', dosingWeightKg: 70 };
const adult60: PatientContext = { mode: 'adult', dosingWeightKg: 60 };

describe('ceilings', () => {
  it('lidocaine plain is capped at 200 mg, with adrenaline weight-based', () => {
    expect(
      ceilingMg({ agentId: 'lidocaine', concentrationPct: 1 }, adult70),
    ).toBe(200);
    expect(
      ceilingMg(
        { agentId: 'lidocaine', concentrationPct: 1, withAdrenaline: true },
        adult70,
      ),
    ).toBe(490);
  });

  it('adrenaline does not change other agents ceilings', () => {
    const plain = ceilingMg(
      { agentId: 'bupivacaine', concentrationPct: 0.25 },
      adult70,
    );
    const withAdr = ceilingMg(
      { agentId: 'bupivacaine', concentrationPct: 0.25, withAdrenaline: true },
      adult70,
    );
    expect(plain).toBe(140);
    expect(withAdr).toBe(plain);
  });

  it('prilocaine keeps the conservative 6 mg/kg, cap 400 mg', () => {
    expect(
      ceilingMg({ agentId: 'prilocaine', concentrationPct: 1 }, adult70),
    ).toBe(400);
  });

  it('paediatric ropivacaine is 2.5 mg/kg, halved under 6 months', () => {
    const child: PatientContext = { mode: 'paediatric', dosingWeightKg: 20 };
    expect(
      ceilingMg({ agentId: 'ropivacaine', concentrationPct: 0.2 }, child),
    ).toBe(50);
    expect(
      ceilingMg(
        { agentId: 'ropivacaine', concentrationPct: 0.2 },
        { ...child, under6Months: true },
      ),
    ).toBe(25);
  });

  it('custom agent without ceilings cannot be evaluated', () => {
    expect(
      ceilingMg({ agentId: 'custom', concentrationPct: 1 }, adult70),
    ).toBeNull();
  });
});

describe('breast mix (20 mL bupivacaine 0.25% + 10 mL lidocaine 2% + adrenaline)', () => {
  it('70 kg, nothing given: give up to 39 mL', () => {
    const result = maxRecipeVolume(BREAST_MIX, [], adult70);
    expect(result?.wholeMl).toBe(39);
    expect(result?.exactMl).toBeCloseTo(39.2, 1);
    expect(result?.recipeFraction).toBeCloseTo(0.765, 2);
  });

  it('60 kg: 33 mL, full 30 mL recipe within ceiling', () => {
    const result = maxRecipeVolume(BREAST_MIX, [], adult60);
    expect(result?.wholeMl).toBe(33);
    expect(result?.exactMl).toBeCloseTo(33.6, 1);
    expect(result?.recipeFraction).toBeCloseTo(0.893, 2);
  });

  it('70 kg after 20 mL levobupivacaine 0.25% block: 25 mL', () => {
    const result = maxRecipeVolume(
      BREAST_MIX,
      [{ agentId: 'levobupivacaine', concentrationPct: 0.25, volumeMl: 20 }],
      adult70,
    );
    expect(result?.wholeMl).toBe(25);
    expect(result?.exactMl).toBeCloseTo(25.2, 1);
    expect(result?.alreadyFraction).toBeCloseTo(0.357, 2);
  });

  it('dilution: wanting 40 mL at 70 kg is 39.2 mL mixture + 0.8 mL saline', () => {
    const result = maxRecipeVolume(BREAST_MIX, [], adult70);
    const d = dilution(40, result!.exactMl);
    expect(d?.mixtureMl).toBeCloseTo(39.2, 1);
    expect(d?.salineMl).toBeCloseTo(0.8, 1);
  });
});

describe('single agents at 70 kg', () => {
  it.each([
    ['levobupivacaine', 0.25, 56],
    ['levobupivacaine', 0.5, 28],
    ['levobupivacaine', 0.125, 112],
    ['levobupivacaine', 0.1, 140],
    ['ropivacaine', 0.75, 28],
    ['prilocaine', 1, 40],
  ] as const)('%s %s%% -> %i mL', (agentId, pct, expected) => {
    const result = maxRecipeVolume(
      singleAgentRecipe({ agentId, concentrationPct: pct }),
      [],
      adult70,
    );
    expect(result?.wholeMl).toBe(expected);
  });

  it('lidocaine 1% plain 20 mL vs with adrenaline 49 mL', () => {
    expect(
      maxRecipeVolume(
        singleAgentRecipe({ agentId: 'lidocaine', concentrationPct: 1 }),
        [],
        adult70,
      )?.wholeMl,
    ).toBe(20);
    expect(
      maxRecipeVolume(
        singleAgentRecipe({
          agentId: 'lidocaine',
          concentrationPct: 1,
          withAdrenaline: true,
        }),
        [],
        adult70,
      )?.wholeMl,
    ).toBe(49);
  });

  it('planned check: 30 mL levobupivacaine 0.25% is 53.6% of ceiling', () => {
    const check = breakdown(
      [{ agentId: 'levobupivacaine', concentrationPct: 0.25, volumeMl: 30 }],
      adult70,
    );
    expect(check?.rows[0].doseMg).toBe(75);
    expect(check?.rows[0].ceilingMg).toBe(140);
    expect(check?.totalFraction).toBeCloseTo(0.536, 2);
  });

  it('margin and already-given combine: 80% margin after a block', () => {
    const result = maxRecipeVolume(
      singleAgentRecipe({ agentId: 'lidocaine', concentrationPct: 1 }),
      [{ agentId: 'levobupivacaine', concentrationPct: 0.25, volumeMl: 20 }],
      adult70,
      0.8,
    );
    // Remaining fraction 0.8 - 0.357 = 0.443 of 200 mg ceiling = 88.6 mg
    // of lidocaine 1% (10 mg/mL) = 8.86 mL.
    expect(result?.exactMl).toBeCloseTo(8.86, 2);
  });

  it('exhausted allowance gives zero, never negative', () => {
    const result = maxRecipeVolume(
      BREAST_MIX,
      [{ agentId: 'levobupivacaine', concentrationPct: 0.5, volumeMl: 40 }],
      adult70,
    );
    expect(result?.exactMl).toBe(0);
    expect(result?.wholeMl).toBe(0);
  });
});

describe('paediatric', () => {
  it('20 kg ropivacaine 0.2%: max 25 mL; 10 mL is 40% of ceiling', () => {
    const child: PatientContext = { mode: 'paediatric', dosingWeightKg: 20 };
    const result = maxRecipeVolume(
      singleAgentRecipe({ agentId: 'ropivacaine', concentrationPct: 0.2 }),
      [],
      child,
    );
    expect(result?.wholeMl).toBe(25);
    const check = breakdown(
      [{ agentId: 'ropivacaine', concentrationPct: 0.2, volumeMl: 10 }],
      child,
    );
    expect(check?.totalFraction).toBeCloseTo(0.4, 2);
  });
});

describe('rounding safety', () => {
  it('whole-mL answer never exceeds the ceiling, across weights and agents', () => {
    const agents = [
      'levobupivacaine',
      'bupivacaine',
      'ropivacaine',
      'lidocaine',
      'prilocaine',
    ] as const;
    for (const weight of [3, 7.5, 20, 45, 63, 70, 92, 120]) {
      for (const agentId of agents) {
        for (const pct of [0.1, 0.125, 0.25, 0.5, 1, 2]) {
          const patient: PatientContext = {
            mode: weight < 40 ? 'paediatric' : 'adult',
            dosingWeightKg: weight,
          };
          const result = maxRecipeVolume(
            singleAgentRecipe({ agentId, concentrationPct: pct }),
            [],
            patient,
          );
          expect(result).not.toBeNull();
          const check = breakdown(
            [{ agentId, concentrationPct: pct, volumeMl: result!.wholeMl }],
            patient,
          );
          expect(check!.totalFraction).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    }
  });

  it('formats 0.125% without rounding to 0.13%', () => {
    expect(formatStrength(0.125)).toBe('0.125');
    expect(formatStrength(0.25)).toBe('0.25');
    expect(formatStrength(2)).toBe('2');
  });
});

describe('dosing weight', () => {
  it('IBW: male 170 cm = 65.9 kg, female 160 cm = 52.4 kg', () => {
    expect(idealBodyWeightKg('male', 170)).toBeCloseTo(65.9, 1);
    expect(idealBodyWeightKg('female', 160)).toBeCloseTo(52.4, 1);
  });

  it('LBW and adjusted weight are below actual weight in obesity', () => {
    const lbw = leanBodyWeightKg('male', 120, 170);
    const adj = adjustedBodyWeightKg('male', 120, 170);
    expect(lbw).toBeLessThan(120);
    expect(adj).toBeGreaterThan(idealBodyWeightKg('male', 170));
    expect(adj).toBeLessThan(120);
  });

  it('auto basis switches to lean at BMI >= 30', () => {
    expect(autoBasis(70, 170)).toBe('actual');
    expect(autoBasis(120, 170)).toBe('lean');
    expect(autoBasis(120)).toBe('actual');
  });

  it('missing inputs withhold the dosing weight', () => {
    expect(dosingWeightKg({ basis: 'lean', actualKg: 120 })).toBeNull();
    expect(dosingWeightKg({ basis: 'manual', actualKg: 70 })).toBeNull();
    expect(dosingWeightKg({ basis: 'actual', actualKg: 0 })).toBeNull();
  });
});
