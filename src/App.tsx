import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IonApp,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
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
import { moonOutline } from 'ionicons/icons';
import { AgentPicker } from './components/AgentPicker';
import { PatientEditor, type PatientState } from './components/PatientEditor';
import { AGENTS, CLINICAL_DATA_VERSION } from './core/agents';
import {
  breakdown,
  componentLabel,
  defaultCeiling,
  dilution,
  maxRecipeVolume,
  type AgeBand,
  type DoseBreakdown,
  type GivenDose,
  type PatientContext,
  type PatientMode,
  type Recipe,
} from './core/calculator';
import {
  autoBasis,
  dosingWeightKg,
  type DosingWeightBasis,
  type Sex,
} from './core/weights';

type Tab = 'quick' | 'check' | 'about';
type Step = 1 | 2 | 3 | 4 | 5;

let rowId = 0;
interface DoseRow extends GivenDose {
  id: number;
}
const newRow = (dose: GivenDose): DoseRow => ({ ...dose, id: ++rowId });

export default function App() {
  const [tab, setTab] = useState<Tab>('quick');
  const contentRef = useRef<HTMLIonContentElement>(null);
  const changeTab = (t: Tab) => {
    setTab(t);
    contentRef.current?.scrollToTop(0);
  };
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

  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const darkOn = theme === 'dark' || (theme === 'auto' && systemDark);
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

  const [plannedMode, setPlannedMode] = useState<'rows' | 'recipe'>('rows');
  const [plannedRecipe, setPlannedRecipe] = useState<Recipe | null>(null);
  const [plannedRecipeVolume, setPlannedRecipeVolume] = useState('');
  const [planned, setPlanned] = useState<DoseRow[]>([
    newRow({ agentId: 'levobupivacaine', concentrationPct: 0.25, volumeMl: 0 }),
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

  const patientState: PatientState = {
    mode, ageBand, weight, sex, height, basis: effectiveBasis, manualWeight, under6,
  };
  const patchPatient = (patch: Partial<PatientState>) => {
    if (patch.mode !== undefined) setMode(patch.mode);
    if (patch.ageBand !== undefined) setAgeBand(patch.ageBand);
    if (patch.weight !== undefined) setWeight(patch.weight);
    if (patch.sex !== undefined) setSex(patch.sex);
    if (patch.height !== undefined) setHeight(patch.height);
    if (patch.basis !== undefined) { setBasis(patch.basis); setBasisTouched(true); }
    if (patch.manualWeight !== undefined) setManualWeight(patch.manualWeight);
    if (patch.under6 !== undefined) setUnder6(patch.under6);
  };

  const checkGiven = patient ? breakdown(alreadyGiven, patient) : null;
  const plannedRecipeTotal = plannedRecipe
    ? plannedRecipe.components.reduce((sum, c) => sum + c.recipeVolumeMl, 0)
    : 0;
  const plannedDoses: GivenDose[] =
    plannedMode === 'recipe'
      ? plannedRecipe && plannedRecipeTotal > 0
        ? plannedRecipe.components.map((c) => ({
            ...c,
            volumeMl:
              (c.recipeVolumeMl / plannedRecipeTotal) *
              Number(plannedRecipeVolume),
          }))
        : []
      : planned;
  const checkPlan = patient ? breakdown(plannedDoses, patient) : null;
  const checkTotal =
    checkGiven && checkPlan
      ? checkGiven.totalFraction + checkPlan.totalFraction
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


  return (
    <IonApp>
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <IonTitle>LA Calc</IonTitle>
            <IonButtons slot="end">
              <div className="theme-toggle">
                <IonIcon icon={moonOutline} aria-hidden="true" />
                <IonToggle
                  checked={darkOn}
                  aria-label="Dark mode"
                  onIonChange={(e) =>
                    setTheme(e.detail.checked ? 'dark' : 'light')
                  }
                />
              </div>
            </IonButtons>
          </IonToolbar>
          <IonToolbar>
            <IonSegment
              value={tab}
              onIonChange={(e) => changeTab(e.detail.value as Tab)}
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

        <IonContent ref={contentRef} className="ion-padding">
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
                  <PatientEditor
                    value={patientState}
                    onChange={patchPatient}
                    effectiveBasis={effectiveBasis}
                    dosingKg={dosingKg}
                    showObese={showObese}
                    onToggleObese={() => setShowObese(!showObese)}
                  />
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
                      fill={givenAnswered === true ? 'solid' : 'outline'}
                      onClick={() => {
                        setGivenAnswered(true);
                      }}
                    >
                      {givenAnswered === true ? '✓ YES' : 'YES'}
                    </IonButton>
                    <IonButton
                      expand="block"
                      fill={givenAnswered === false ? 'solid' : 'outline'}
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
                            newRow({ ...c, volumeMl: 0 }),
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
                        disabled={alreadyGiven.length === 0 || alreadyGiven.some((r) => !(r.volumeMl > 0))}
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
                    <IonChip onClick={() => editStep(2)}>✎ 
                      {mode === 'adult' ? 'Adult' : 'Child'} ·{' '}
                      {dosingKg?.toFixed(1)} kg
                    </IonChip>
                    <IonChip onClick={() => editStep(3)}>✎ 
                      {alreadyGiven.length === 0
                        ? 'Nothing given'
                        : alreadyGiven
                            .map((d) => `${componentLabel(d)} ${d.volumeMl} mL`)
                            .join(' + ')}
                    </IonChip>
                    <IonChip onClick={() => editStep(4)}>✎ {recipe?.label}</IonChip>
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
            <div className="column">
              {checkTotal !== null && (
                <div
                  className={`sticky-verdict ${
                    checkTotal > 1 ? 'over' : checkTotal >= 0.8 ? 'near' : 'within'
                  }`}
                >
                  <span>Total {(checkTotal * 100).toFixed(1)}% of ceiling</span>
                  <span>
                    {checkTotal > 1
                      ? 'Over ceiling'
                      : checkTotal >= 0.8
                        ? 'Close to ceiling'
                        : 'Within ceiling'}
                  </span>
                </div>
              )}
              <section className="panel">
                <h2>Check a planned volume</h2>
                <h3>Patient</h3>
                <PatientEditor
                  value={patientState}
                  onChange={patchPatient}
                  effectiveBasis={effectiveBasis}
                  dosingKg={dosingKg}
                  showMode
                  showObese={showObese}
                  onToggleObese={() => setShowObese(!showObese)}
                />
              </section>

              <section className="panel">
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
                        volumeMl: 0,
                      }),
                    ])
                  }
                >
                  Add already-given dose
                </IonButton>
              </section>

              <section className="panel">
                <h3>Planned — block or infiltration</h3>
                <p className="hint">
                  A first or only block, infiltration, or a further dose.
                  Enter individual doses, or check a volume of a fixed recipe
                  (including a custom mixture).
                </p>
                <IonSegment
                  value={plannedMode}
                  onIonChange={(e) =>
                    setPlannedMode(e.detail.value as 'rows' | 'recipe')
                  }
                >
                  <IonSegmentButton value="rows">
                    <IonLabel>Individual doses</IonLabel>
                  </IonSegmentButton>
                  <IonSegmentButton value="recipe">
                    <IonLabel>Recipe / mixture</IonLabel>
                  </IonSegmentButton>
                </IonSegment>

                {plannedMode === 'rows' ? (
                  <>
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
                          newRow({ agentId: 'lidocaine', concentrationPct: 1, volumeMl: 0 }),
                        ])
                      }
                    >
                      Add planned dose
                    </IonButton>
                  </>
                ) : (
                  <>
                    {plannedRecipe ? (
                      <>
                        <div className="chips">
                          <IonChip>{plannedRecipe.label}</IonChip>
                        </div>
                        <NumField
                          label="Planned volume of recipe (mL)"
                          value={plannedRecipeVolume}
                          onChange={setPlannedRecipeVolume}
                        />
                        <IonButton
                          fill="clear"
                          onClick={() => setPlannedRecipe(null)}
                        >
                          Choose a different recipe
                        </IonButton>
                      </>
                    ) : (
                      <AgentPicker onSelect={setPlannedRecipe} />
                    )}
                  </>
                )}
              </section>

              {patient &&
                (checkGiven && checkPlan ? (
                  <CeilingBar
                    alreadyFraction={checkGiven.totalFraction}
                    plannedFraction={checkPlan.totalFraction}
                    rows={[...checkGiven.rows, ...checkPlan.rows]}
                  />
                ) : (
                  <p className="warning">
                    Some rows cannot be evaluated — check strengths, volumes
                    and custom-agent ceilings.
                  </p>
                ))}
            </div>
          )}

          {tab === 'about' && <About theme={theme} onTheme={setTheme} />}
        </IonContent>
      </IonPage>
    </IonApp>
  );
}

function CeilingBar({
  alreadyFraction,
  plannedFraction,
  rows,
}: {
  alreadyFraction: number;
  plannedFraction: number;
  rows: DoseBreakdown[];
}) {
  const total = alreadyFraction + plannedFraction;
  const zone = total > 1 ? 'over' : total >= 0.8 ? 'near' : 'within';
  const scale = 1.2; // bar runs to 120% so overflow is visible
  const pct = (f: number) => `${Math.min(f / scale, 1) * 100}%`;
  return (
    <section className={`panel ceiling-card ${zone}`}>
      <p className="answer-label">Total dose</p>
      <p className="ceiling-pct">{(total * 100).toFixed(1)}%</p>
      <p className="answer-sub">of the combined ceiling</p>
      <div
        className="ceiling-bar"
        role="img"
        aria-label={`${(total * 100).toFixed(1)} percent of ceiling`}
      >
        <div
          className="ceiling-fill already"
          style={{ width: pct(alreadyFraction) }}
        />
        <div
          className="ceiling-fill planned"
          style={{
            left: pct(alreadyFraction),
            width: pct(Math.min(plannedFraction, scale - alreadyFraction)),
          }}
        />
        <div className="ceiling-marker" style={{ left: pct(1) }} />
      </div>
      <div className="ceiling-scale">
        <span>0%</span>
        <span className="ceiling-scale-100">Ceiling 100%</span>
        <span>120%{total > 1.2 ? ' →' : ''}</span>
      </div>
      <p className="ceiling-legend">
        <span className="swatch already" /> Already given{' '}
        {(alreadyFraction * 100).toFixed(1)}%
        {'   '}
        <span className={`swatch planned ${zone}`} /> Planned{' '}
        {(plannedFraction * 100).toFixed(1)}%
      </p>
      {total > 1 ? (
        <p className="warning">Over the combined ceiling.</p>
      ) : total >= 0.8 ? (
        <p className="near-warning">Close to the ceiling — plan with care.</p>
      ) : null}
      <details>
        <summary>Breakdown</summary>
        <IonList>
          {rows.map((row, i) => (
            <IonItem key={i}>
              <IonLabel>
                {componentLabel(row.component)}: {row.volumeMl.toFixed(1)} mL
                = {row.doseMg.toFixed(1)} mg of {row.ceilingMg.toFixed(0)} mg
                ceiling ({(row.fraction * 100).toFixed(1)}%)
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      </details>
    </section>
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
      <IonInput className="field-input"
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
                <IonSelect interface="popover"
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
                    <IonInput className="field-input"
                      label="Name"
                      value={row.customName ?? ''}
                      onIonInput={(e) =>
                        update(row.id, { customName: e.detail.value ?? '' })
                      }
                    />
                    <IonInput className="field-input"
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
                    <IonInput className="field-input"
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
            <IonInput className="field-input"
              label="Volume (mL)"
              type="number"
              inputMode="decimal"
              value={row.volumeMl || ''}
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

function About({
  theme,
  onTheme,
}: {
  theme: 'auto' | 'light' | 'dark';
  onTheme: (t: 'auto' | 'light' | 'dark') => void;
}) {
  return (
    <div className="column panel">
      <h2>About, ceilings and sources</h2>
      <h3>Appearance</h3>
      <IonSegment
        value={theme}
        onIonChange={(e) => onTheme(e.detail.value as 'auto' | 'light' | 'dark')}
      >
        <IonSegmentButton value="auto">
          <IonLabel>Auto</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="light">
          <IonLabel>Light</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="dark">
          <IonLabel>Dark</IonLabel>
        </IonSegmentButton>
      </IonSegment>
      <div className="callout">
        <strong>Read first.</strong> Ceilings are maximums, not targets and
        not a guarantee of safety. Not for neuraxial, Bier block, liposomal
        bupivacaine, infusions or topical dosing.
      </div>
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
      <h3>Ceilings (conservative defaults)</h3>
      <table className="ceilings-table">
        <thead>
          <tr><th>Agent</th><th>Adult</th><th>Cap</th><th>Paediatric</th></tr>
        </thead>
        <tbody>
          {AGENTS.map((a) => (
            <tr key={a.id}>
              <td>
                {a.name}
                {a.adultWithAdrenaline &&
                  ` (+adrenaline ${a.adultWithAdrenaline.mgPerKg} mg/kg, max ${a.adultWithAdrenaline.capMg} mg)`}
                {a.note ? <div className="hint">{a.note}</div> : null}
              </td>
              <td>{a.adult.mgPerKg} mg/kg</td>
              <td>{a.adult.capMg} mg</td>
              <td>{a.paediatric.mgPerKg} mg/kg (max {a.paediatric.capMg} mg)</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The plain/with-adrenaline choice applies to lidocaine only.
        Prilocaine keeps its conservative plain ceiling. Under 6 months
        ceilings are halved (Morton, BJA Education); typical paediatric
        long-acting block doses are about 0.5-1.5 mg/kg (ESRA/ASRA 2018),
        well below these ceilings. Adjusted weight (IBW + 0.4 x excess) is
        an optional conventional scalar, not validated specifically for
        local anaesthetic dosing.
      </p>
      <h3>Sources</h3>
      <ul className="sources">
        <li><a href="https://bnf.nice.org.uk/" target="_blank" rel="noreferrer">BNF</a> and <a href="https://bnfc.nice.org.uk/drugs/prilocaine-hydrochloride/" target="_blank" rel="noreferrer">BNFC (prilocaine)</a></li>
        <li>eMC SmPCs: <a href="https://www.medicines.org.uk/emc/product/15149/smpc" target="_blank" rel="noreferrer">lidocaine</a>, <a href="https://www.medicines.org.uk/emc/product/11612/smpc" target="_blank" rel="noreferrer">bupivacaine</a>, <a href="https://www.medicines.org.uk/emc/product/101731/smpc" target="_blank" rel="noreferrer">levobupivacaine</a>, <a href="https://www.medicines.org.uk/emc/product/15803/smpc" target="_blank" rel="noreferrer">ropivacaine</a>, <a href="https://www.medicines.org.uk/emc/product/15158/smpc" target="_blank" rel="noreferrer">chloroprocaine (UK, intrathecal)</a></li>
        <li><a href="https://www.ema.europa.eu/en/medicines/human/referrals/septanest-associated-names" target="_blank" rel="noreferrer">EMA articaine (dental) SmPC</a>; <a href="https://www.septodont.co.uk/wp-content/uploads/sites/12/2022/12/PI-Scandonest-3-percent-plain-UK.pdf" target="_blank" rel="noreferrer">UK mepivacaine SmPC</a>; <a href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=823a2335-05d0-4391-b612-316bfee9b1ea" target="_blank" rel="noreferrer">US chloroprocaine label</a></li>
        <li>Rosenberg et al., maximum dose recommendations are not evidence-based (PMID 15635516); Neal et al., ASRA LAST advisory 2018 (PMID 29356773) — ceilings are not a guarantee, count all sources, reduce for patient/site factors</li>
        <li><a href="https://www.bjaed.org/article/S1743-1816(17)30594-2/pdf" target="_blank" rel="noreferrer">Morton, BJA Education — paediatric dosing, ~50% reduction under 6 months</a>; Suresh et al., ESRA/ASRA paediatric regional 2018 (PMID 29319604); Guay 2009, prilocaine methaemoglobinaemia (PMID 19224791)</li>
        <li><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5029585/" target="_blank" rel="noreferrer">Association of Anaesthetists / SOBA — lean or adjusted weight in obesity</a>; Devine 1974 (IBW); Janmahasatian 2005 (LBW, PMID 16176118)</li>
      </ul>
      <p>
        Several mg/kg figures are conservative UK teaching conventions rather
        than verbatim SmPC maxima, as noted per agent. Check against the
        current SmPC/BNF and local policy before use. Clinical data version{' '}
        {CLINICAL_DATA_VERSION} (1 Jan 2027).
      </p>
    </div>
  );
}
