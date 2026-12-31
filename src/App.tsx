import { useEffect, useMemo, useState } from 'react';
import {
  IonApp,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import { AgentPicker } from './components/AgentPicker';
import { AGENTS, CLINICAL_DATA_VERSION } from './core/agents';
import {
  breakdown,
  componentLabel,
  defaultCeiling,
  dilution,
  maxRecipeVolume,
  type AgeBand,
  type GivenDose,
  type PatientContext,
  type PatientMode,
  type Recipe,
} from './core/calculator';
import {
  autoBasis,
  bmi,
  dosingWeightKg,
  type DosingWeightBasis,
  type Sex,
} from './core/weights';

type Tab = 'quick' | 'check' | 'about';
type Step = 1 | 2 | 3 | 4 | 5;

const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: 'under6mo', label: 'Under 6 months' },
  { id: '6to12mo', label: '6-12 months' },
  { id: '1to12y', label: '1-12 years' },
  { id: 'over12y', label: 'Over 12 years' },
];

let rowId = 0;
interface DoseRow extends GivenDose {
  id: number;
}
const newRow = (dose: GivenDose): DoseRow => ({ ...dose, id: ++rowId });

export default function App() {
  const [tab, setTab] = useState<Tab>('quick');
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>(() => {
    const saved = localStorage.getItem('la-theme');
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  });

  useEffect(() => {
    if (theme === 'auto') {
      delete document.documentElement.dataset.theme;
      localStorage.removeItem('la-theme');
    } else {
      document.documentElement.dataset.theme = theme;
      localStorage.setItem('la-theme', theme);
    }
  }, [theme]);

  const cycleTheme = () =>
    setTheme(theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto');
  const themeLabel =
    theme === 'auto' ? 'Theme: Auto' : theme === 'dark' ? 'Theme: Dark' : 'Theme: Light';
  const [step, setStep] = useState<Step>(1);
  const [returnToAnswer, setReturnToAnswer] = useState(false);

  const [mode, setMode] = useState<PatientMode>('adult');
  const [ageBand, setAgeBand] = useState<AgeBand>('1to12y');
  const [weight, setWeight] = useState('');
  const [sex, setSex] = useState<Sex>('male');
  const [height, setHeight] = useState('');
  const [basis, setBasis] = useState<DosingWeightBasis>('actual');
  const [basisTouched, setBasisTouched] = useState(false);
  const [manualWeight, setManualWeight] = useState('');
  const [showObese, setShowObese] = useState(false);
  const [under6, setUnder6] = useState(false);

  const [alreadyGiven, setAlreadyGiven] = useState<DoseRow[]>([]);
  const [givenAnswered, setGivenAnswered] = useState<boolean | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [margin, setMargin] = useState(1);
  const [wantedMl, setWantedMl] = useState('');
  const [copied, setCopied] = useState(false);

  const [planned, setPlanned] = useState<DoseRow[]>([
    newRow({ agentId: 'levobupivacaine', concentrationPct: 0.25, volumeMl: 20 }),
  ]);

  const weightKg = Number(weight);
  const heightCm = Number(height) || undefined;
  const effectiveBasis =
    mode === 'adult' && !basisTouched ? autoBasis(weightKg, heightCm) : basis;
  const dosingKg = dosingWeightKg({
    basis: mode === 'paediatric' && effectiveBasis !== 'manual' ? 'actual' : effectiveBasis,
    actualKg: weightKg,
    sex,
    heightCm,
    manualKg: Number(manualWeight) || undefined,
  });

  const patient: PatientContext | null =
    dosingKg !== null
      ? {
          mode,
          dosingWeightKg: dosingKg,
          under6Months: mode === 'paediatric' && under6,
        }
      : null;

  const result = useMemo(
    () =>
      patient && recipe
        ? maxRecipeVolume(recipe, alreadyGiven, patient, margin)
        : null,
    [patient, recipe, alreadyGiven, margin],
  );

  const goTo = (s: Step) => {
    setStep(s);
    setCopied(false);
  };
  const advance = (s: Step) => {
    if (returnToAnswer && recipe) {
      setReturnToAnswer(false);
      goTo(5);
    } else {
      goTo(s);
    }
  };
  const editStep = (s: Step) => {
    setReturnToAnswer(true);
    goTo(s);
  };
  const startAgain = () => {
    setStep(1);
    setWeight('');
    setHeight('');
    setManualWeight('');
    setBasisTouched(false);
    setAlreadyGiven([]);
    setGivenAnswered(null);
    setRecipe(null);
    setMargin(1);
    setWantedMl('');
    setReturnToAnswer(false);
  };

  const summaryText = () => {
    if (!patient || !recipe || !result) return '';
    const lines = [
      `Local anaesthetic calculator (${CLINICAL_DATA_VERSION})`,
      `${mode === 'adult' ? 'Adult' : 'Child'}, dosing weight ${patient.dosingWeightKg.toFixed(1)} kg, plan to ${Math.round(margin * 100)}% of ceiling`,
    ];
    if (alreadyGiven.length > 0) {
      lines.push(
        `Already given: ${alreadyGiven
          .map((d) => `${componentLabel(d)} ${d.volumeMl} mL`)
          .join('; ')} (${(result.alreadyFraction * 100).toFixed(1)}% of ceiling)`,
      );
    }
    lines.push(
      `${recipe.label}: give up to ${result.wholeMl} mL (exact ceiling ${result.exactMl.toFixed(1)} mL)`,
    );
    lines.push('Ceilings are not targets; check against SmPC/BNF and local policy.');
    return lines.join('\n');
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <IonApp>
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Local Anaesthetic Calculator</IonTitle>
            <IonButtons slot="end">
              <IonButton
                className="theme-button"
                fill="clear"
                onClick={cycleTheme}
                aria-label="Cycle colour theme: auto, dark, light"
              >
                {themeLabel}
              </IonButton>
            </IonButtons>
          </IonToolbar>
          <IonToolbar>
            <IonSegment
              value={tab}
              onIonChange={(e) => setTab(e.detail.value as Tab)}
            >
              <IonSegmentButton value="quick">
                <IonLabel>Quick answer</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="check">
                <IonLabel>Check</IonLabel>
              </IonSegmentButton>
              <IonSegmentButton value="about">
                <IonLabel>About</IonLabel>
              </IonSegmentButton>
            </IonSegment>
          </IonToolbar>
        </IonHeader>

        <IonContent className="ion-padding">
          {tab === 'quick' && (
            <div className="column">
              <div className="progress" aria-label={`Step ${step} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={n <= step ? 'dot on' : 'dot'} />
                ))}
              </div>
              {step > 1 && (
                <IonButton fill="clear" onClick={() => goTo((step - 1) as Step)}>
                  Back
                </IonButton>
              )}

              {step === 1 && (
                <section className="panel">
                  <h2>Adult or child?</h2>
                  <IonButton
                    expand="block"
                    onClick={() => {
                      setMode('adult');
                      advance(2);
                    }}
                  >
                    Adult
                  </IonButton>
                  <IonButton
                    expand="block"
                    onClick={() => {
                      setMode('paediatric');
                      advance(2);
                    }}
                  >
                    Child
                  </IonButton>
                </section>
              )}

              {step === 2 && (
                <section className="panel">
                  <h2>{mode === 'adult' ? 'Weight?' : 'Age and weight?'}</h2>
                  {mode === 'paediatric' && (
                    <>
                      <div className="strength-row">
                        {AGE_BANDS.map((band) => (
                          <IonButton
                            key={band.id}
                            fill={ageBand === band.id ? 'solid' : 'outline'}
                            onClick={() => {
                              setAgeBand(band.id);
                              setUnder6(band.id === 'under6mo');
                            }}
                          >
                            {band.label}
                          </IonButton>
                        ))}
                      </div>
                      <IonItem lines="none">
                        <IonLabel>Under 6 months: halve ceilings</IonLabel>
                        <IonToggle
                          checked={under6}
                          onIonChange={(e) => setUnder6(e.detail.checked)}
                        />
                      </IonItem>
                    </>
                  )}
                  <NumField
                    label="Weight (kg)"
                    value={weight}
                    onChange={setWeight}
                    autoFocus
                  />
                  {mode === 'adult' && (
                    <>
                      <IonButton
                        fill="clear"
                        onClick={() => setShowObese(!showObese)}
                      >
                        Obese, or use ideal/lean weight?
                      </IonButton>
                      {showObese && (
                        <div>
                          <div className="strength-row">
                            {(['male', 'female'] as Sex[]).map((s) => (
                              <IonButton
                                key={s}
                                fill={sex === s ? 'solid' : 'outline'}
                                onClick={() => setSex(s)}
                              >
                                {s === 'male' ? 'Male' : 'Female'}
                              </IonButton>
                            ))}
                          </div>
                          <NumField
                            label="Height (cm)"
                            value={height}
                            onChange={setHeight}
                          />
                          {heightCm && weightKg > 0 && (
                            <p className="hint">
                              BMI {bmi(weightKg, heightCm).toFixed(1)}
                              {bmi(weightKg, heightCm) >= 30 &&
                                ' — lean weight used by default'}
                            </p>
                          )}
                          <IonSelect
                            label="Dosing weight basis"
                            value={effectiveBasis}
                            onIonChange={(e) => {
                              setBasis(e.detail.value);
                              setBasisTouched(true);
                            }}
                          >
                            <IonSelectOption value="actual">Actual weight</IonSelectOption>
                            <IonSelectOption value="lean">Lean body weight</IonSelectOption>
                            <IonSelectOption value="ideal">Ideal body weight</IonSelectOption>
                            <IonSelectOption value="adjusted">Adjusted weight</IonSelectOption>
                            <IonSelectOption value="manual">Manual</IonSelectOption>
                          </IonSelect>
                          {effectiveBasis === 'manual' && (
                            <NumField
                              label="Dosing weight (kg)"
                              value={manualWeight}
                              onChange={setManualWeight}
                            />
                          )}
                          {heightCm !== undefined && heightCm < 152.4 && (
                            <p className="hint">
                              Ideal body weight is extrapolated below 152.4 cm.
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {dosingKg !== null && (
                    <p className="hint">
                      Dosing weight {dosingKg.toFixed(1)} kg
                    </p>
                  )}
                  <IonButton
                    expand="block"
                    disabled={dosingKg === null}
                    onClick={() => advance(3)}
                  >
                    Continue
                  </IonButton>
                </section>
              )}

              {step === 3 && (
                <section className="panel">
                  <h2>Pre-incision LA already given?</h2>
                  <div className="strength-row">
                    <IonButton
                      expand="block"
                      onClick={() => {
                        setGivenAnswered(true);
                      }}
                    >
                      YES
                    </IonButton>
                    <IonButton
                      expand="block"
                      onClick={() => {
                        setGivenAnswered(false);
                        setAlreadyGiven([]);
                        advance(4);
                      }}
                    >
                      NO
                    </IonButton>
                  </div>
                  {givenAnswered && (
                    <div>
                      <p className="hint">
                        Pick what was given, then enter the volume. Add another
                        component for a mixture block.
                      </p>
                      <AgentPicker
                        showBreastMix={false}
                        onSelect={(r) => {
                          const c = r.components[0];
                          setAlreadyGiven([
                            ...alreadyGiven,
                            newRow({ ...c, volumeMl: 20 }),
                          ]);
                        }}
                      />
                      <DoseRows
                        rows={alreadyGiven}
                        patient={patient}
                        onChange={setAlreadyGiven}
                      />
                      <IonButton
                        expand="block"
                        disabled={alreadyGiven.length === 0}
                        onClick={() => advance(4)}
                      >
                        Continue
                      </IonButton>
                    </div>
                  )}
                </section>
              )}

              {step === 4 && (
                <section className="panel">
                  <h2>What will be given?</h2>
                  <p className="hint">
                    A mixture recipe fixes the proportions; you will get the
                    maximum total volume of that mixture.
                  </p>
                  <AgentPicker
                    onSelect={(r) => {
                      setRecipe(r);
                      setReturnToAnswer(false);
                      goTo(5);
                    }}
                  />
                </section>
              )}

              {step === 5 && (
                <section className="panel">
                  <div className="chips">
                    <IonChip onClick={() => editStep(2)}>
                      {mode === 'adult' ? 'Adult' : 'Child'} ·{' '}
                      {dosingKg?.toFixed(1)} kg
                    </IonChip>
                    <IonChip onClick={() => editStep(3)}>
                      {alreadyGiven.length === 0
                        ? 'Nothing given'
                        : alreadyGiven
                            .map((d) => `${componentLabel(d)} ${d.volumeMl} mL`)
                            .join(' + ')}
                    </IonChip>
                    <IonChip onClick={() => editStep(4)}>{recipe?.label}</IonChip>
                  </div>

                  {result && recipe ? (
                    <>
                      <div className="answer-card">
                        <p className="answer-label">{recipe.label} — give up to</p>
                        <p className="answer">{result.wholeMl} mL</p>
                        <p className="answer-sub">
                          Exact ceiling {result.exactMl.toFixed(1)} mL
                          {result.alreadyFraction > 0 &&
                            ` · already given ${(result.alreadyFraction * 100).toFixed(1)}% of ceiling`}
                        </p>
                      </div>
                      {result.recipeFraction > 1 && (
                        <p className="warning">
                          The full {result.recipeTotalMl} mL recipe is{' '}
                          {(result.recipeFraction * 100).toFixed(1)}% of the
                          combined ceiling.
                        </p>
                      )}
                      <p className="picker-label">Plan to this % of ceiling</p>
                      <IonSegment
                        value={String(margin)}
                        onIonChange={(e) => setMargin(Number(e.detail.value))}
                      >
                        {[0.8, 0.9, 1].map((m) => (
                          <IonSegmentButton key={m} value={String(m)}>
                            <IonLabel>{Math.round(m * 100)}%</IonLabel>
                          </IonSegmentButton>
                        ))}
                      </IonSegment>

                      <details>
                        <summary>Working</summary>
                        <IonList>
                          {result.rowsAtMax.map((row, i) => (
                            <IonItem key={i}>
                              <IonLabel>
                                {componentLabel(row.component)}:{' '}
                                {row.volumeMl.toFixed(1)} mL ={' '}
                                {row.doseMg.toFixed(1)} mg of{' '}
                                {row.ceilingMg.toFixed(0)} mg ceiling (
                                {(row.fraction * 100).toFixed(1)}%)
                              </IonLabel>
                            </IonItem>
                          ))}
                        </IonList>
                      </details>

                      <NumField
                        label="Surgeon wants this volume (mL)"
                        value={wantedMl}
                        onChange={setWantedMl}
                      />
                      {Number(wantedMl) > 0 &&
                        (() => {
                          const d = dilution(Number(wantedMl), result.exactMl);
                          return d ? (
                            <p className="hint">
                              {d.salineMl > 0
                                ? `${d.mixtureMl.toFixed(1)} mL mixture + ${d.salineMl.toFixed(1)} mL saline`
                                : 'That volume fits without dilution.'}
                            </p>
                          ) : null;
                        })()}

                      <IonButton expand="block" fill="outline" onClick={copySummary}>
                        {copied ? 'Copied' : 'Copy summary'}
                      </IonButton>
                      <IonButton expand="block" fill="clear" onClick={startAgain}>
                        Start again
                      </IonButton>
                    </>
                  ) : (
                    <p className="warning">
                      Complete the earlier steps to see the maximum volume.
                    </p>
                  )}
                </section>
              )}
            </div>
          )}

          {tab === 'check' && (
            <div className="column panel">
              <h2>Check a planned volume</h2>
              <p className="hint">
                Uses the patient from the quick flow ({mode},{' '}
                {dosingKg ? `${dosingKg.toFixed(1)} kg dosing weight` : 'no weight yet'}
                ). Set adult/child and weight there first.
              </p>

              <h3>Already given</h3>
              <DoseRows
                rows={alreadyGiven}
                patient={patient}
                onChange={setAlreadyGiven}
                editable
              />
              <IonButton
                fill="outline"
                onClick={() =>
                  setAlreadyGiven([
                    ...alreadyGiven,
                    newRow({
                      agentId: 'levobupivacaine',
                      concentrationPct: 0.25,
                      volumeMl: 20,
                    }),
                  ])
                }
              >
                Add already-given dose
              </IonButton>

              <h3>Planned — block or infiltration</h3>
              <p className="hint">
                A first or only block, infiltration, or a further dose.
              </p>
              <DoseRows
                rows={planned}
                patient={patient}
                onChange={setPlanned}
                editable
              />
              <IonButton
                fill="outline"
                onClick={() =>
                  setPlanned([
                    ...planned,
                    newRow({ agentId: 'lidocaine', concentrationPct: 1, volumeMl: 10 }),
                  ])
                }
              >
                Add planned dose
              </IonButton>

              {patient &&
                (() => {
                  const given = breakdown(alreadyGiven, patient);
                  const plan = breakdown(planned, patient);
                  if (!given || !plan) {
                    return (
                      <p className="warning">
                        Some rows cannot be evaluated — check strengths,
                        volumes and custom-agent ceilings.
                      </p>
                    );
                  }
                  const total = given.totalFraction + plan.totalFraction;
                  return (
                    <div className="check-result">
                      <p>
                        Already given {(given.totalFraction * 100).toFixed(1)}%
                        {' · '}planned {(plan.totalFraction * 100).toFixed(1)}%
                        {' · '}
                        <strong>total {(total * 100).toFixed(1)}% of ceiling</strong>
                      </p>
                      {total > 1 && (
                        <p className="warning">Over the combined ceiling.</p>
                      )}
                    </div>
                  );
                })()}
            </div>
          )}

          {tab === 'about' && <About />}
        </IonContent>
      </IonPage>
    </IonApp>
  );
}

function NumField({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <IonItem>
      <IonInput
        label={label}
        labelPlacement="stacked"
        type="number"
        inputMode="decimal"
        value={value}
        autofocus={autoFocus}
        onIonInput={(e) => onChange(e.detail.value ?? '')}
      />
    </IonItem>
  );
}

function DoseRows({
  rows,
  patient,
  onChange,
  editable = false,
}: {
  rows: DoseRow[];
  patient: PatientContext | null;
  onChange: (rows: DoseRow[]) => void;
  editable?: boolean;
}) {
  const update = (id: number, patch: Partial<DoseRow>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const check = patient ? breakdown(rows, patient) : null;

  return (
    <IonList>
      {rows.map((row, i) => (
        <IonItem key={row.id} lines="full">
          <div className="dose-row">
            {editable ? (
              <>
                <IonSelect
                  label="Agent"
                  value={row.agentId}
                  onIonChange={(e) =>
                    update(row.id, {
                      agentId: e.detail.value,
                      withAdrenaline: undefined,
                      ceilingOverride: undefined,
                    })
                  }
                >
                  {AGENTS.map((a) => (
                    <IonSelectOption key={a.id} value={a.id}>
                      {a.name}
                    </IonSelectOption>
                  ))}
                  <IonSelectOption value="custom">Custom agent</IonSelectOption>
                </IonSelect>
                {row.agentId === 'custom' && (
                  <>
                    <IonInput
                      label="Name"
                      value={row.customName ?? ''}
                      onIonInput={(e) =>
                        update(row.id, { customName: e.detail.value ?? '' })
                      }
                    />
                    <IonInput
                      label="Ceiling mg/kg"
                      type="number"
                      inputMode="decimal"
                      value={row.ceilingOverride?.mgPerKg ?? ''}
                      onIonInput={(e) =>
                        update(row.id, {
                          ceilingOverride: {
                            mgPerKg: Number(e.detail.value),
                            capMg: row.ceilingOverride?.capMg ?? 0,
                          },
                        })
                      }
                    />
                    <IonInput
                      label="Cap mg"
                      type="number"
                      inputMode="decimal"
                      value={row.ceilingOverride?.capMg ?? ''}
                      onIonInput={(e) =>
                        update(row.id, {
                          ceilingOverride: {
                            mgPerKg: row.ceilingOverride?.mgPerKg ?? 0,
                            capMg: Number(e.detail.value),
                          },
                        })
                      }
                    />
                  </>
                )}
                <IonInput
                  label="Strength %"
                  type="number"
                  inputMode="decimal"
                  value={row.concentrationPct}
                  onIonInput={(e) =>
                    update(row.id, { concentrationPct: Number(e.detail.value) })
                  }
                />
                {row.agentId === 'lidocaine' && (
                  <IonItem lines="none">
                    <IonLabel>With adrenaline</IonLabel>
                    <IonToggle
                      checked={!!row.withAdrenaline}
                      onIonChange={(e) =>
                        update(row.id, { withAdrenaline: e.detail.checked })
                      }
                    />
                  </IonItem>
                )}
                {row.agentId !== 'custom' && patient && (
                  <p className="hint">
                    Ceiling{' '}
                    {defaultCeiling(row, patient.mode)?.mgPerKg} mg/kg, max{' '}
                    {defaultCeiling(row, patient.mode)?.capMg} mg (editable via
                    custom agent)
                  </p>
                )}
              </>
            ) : (
              <IonLabel>{componentLabel(row)}</IonLabel>
            )}
            <IonInput
              label="Volume (mL)"
              type="number"
              inputMode="decimal"
              value={row.volumeMl}
              onIonInput={(e) =>
                update(row.id, { volumeMl: Number(e.detail.value) })
              }
            />
            {check && (
              <p className="hint">
                {check.rows[i].doseMg.toFixed(1)} mg ={' '}
                {(check.rows[i].fraction * 100).toFixed(1)}% of ceiling
              </p>
            )}
            <IonButton
              fill="clear"
              color="danger"
              onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
            >
              Remove
            </IonButton>
          </div>
        </IonItem>
      ))}
      {check && rows.length > 1 && (
        <IonItem>
          <IonLabel>
            Running total {(check.totalFraction * 100).toFixed(1)}% of ceiling
          </IonLabel>
        </IonItem>
      )}
    </IonList>
  );
}

function About() {
  return (
    <div className="column panel">
      <h2>About, ceilings and sources</h2>
      <p>
        For single-shot block and wound infiltration. Ceilings are maximums,
        not targets and not a guarantee of safety — toxicity can occur below
        them. Count all local anaesthetic given: skin wheal, other blocks,
        surgeon infiltration, topical and IV lidocaine. Reduce further for
        frailty, hepatic/cardiac disease, pregnancy, interacting drugs and
        highly vascular sites.
      </p>
      <p>
        Not for neuraxial anaesthesia, IV regional (Bier) block, liposomal
        bupivacaine, infusions or topical dosing. No patient data is stored;
        entries reset on reload and the app works offline.
      </p>
      <h3>How mixtures are calculated</h3>
      <p>
        Fractional-dose addition: each agent counts as a percentage of its own
        ceiling and the percentages sum, so 50% + 50% of two agents is a full
        dose. A mixture recipe fixes the proportions, and the answer is the
        largest total volume of that mixture fitting the remaining allowance.
        Volumes are always rounded down.
      </p>
      <h3>Ceilings (UK conservative defaults)</h3>
      <IonList>
        {AGENTS.map((a) => (
          <IonItem key={a.id}>
            <IonLabel>
              {a.name}: adult {a.adult.mgPerKg} mg/kg (max {a.adult.capMg} mg)
              {a.adultWithAdrenaline &&
                `; with adrenaline ${a.adultWithAdrenaline.mgPerKg} mg/kg (max ${a.adultWithAdrenaline.capMg} mg)`}
              {a.paediatric.mgPerKg !== a.adult.mgPerKg &&
                `; paediatric ${a.paediatric.mgPerKg} mg/kg`}
              {a.note ? `. ${a.note}` : ''}
            </IonLabel>
          </IonItem>
        ))}
      </IonList>
      <p>
        The plain/with-adrenaline choice applies to lidocaine only, as
        adrenaline does not change the ceiling of the other agents here.
        Prilocaine keeps its conservative plain ceiling. Paediatric ceilings
        never exceed adult caps; under 6 months they are halved. Typical
        paediatric block doses are well below these ceilings (about
        0.5-1.5 mg/kg for long-acting agents).
      </p>
      <h3>Sources</h3>
      <p>
        Ceilings follow UK practice as described in the BNF and the individual
        product SmPCs; dosing weight uses Devine ideal body weight and
        Janmahasatian lean body weight. Check against the current SmPC/BNF and
        local policy before use. Clinical data version {CLINICAL_DATA_VERSION}
        .
      </p>
    </div>
  );
}
