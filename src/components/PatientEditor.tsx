import {
  IonButton,
  IonInput,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonToggle,
} from '@ionic/react';
import type { AgeBand, PatientMode } from '../core/calculator';
import { bmi, type DosingWeightBasis, type Sex } from '../core/weights';

export interface PatientState {
  mode: PatientMode;
  ageBand: AgeBand;
  weight: string;
  sex: Sex;
  height: string;
  basis: DosingWeightBasis;
  manualWeight: string;
  under6: boolean;
}

const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: 'under6mo', label: 'Under 6 months' },
  { id: '6to12mo', label: '6-12 months' },
  { id: '1to12y', label: '1-12 years' },
  { id: 'over12y', label: 'Over 12 years' },
];

/**
 * Patient characteristics editor, shared by the quick flow weight step and
 * the Check tab so both always calculate for the same patient.
 */
export function PatientEditor({
  value,
  onChange,
  effectiveBasis,
  dosingKg,
  showMode = false,
  showObese,
  onToggleObese,
}: {
  value: PatientState;
  onChange: (patch: Partial<PatientState>) => void;
  effectiveBasis: DosingWeightBasis;
  dosingKg: number | null;
  showMode?: boolean;
  showObese: boolean;
  onToggleObese: () => void;
}) {
  const weightKg = Number(value.weight);
  const heightCm = Number(value.height) || undefined;

  return (
    <div>
      {showMode && (
        <IonSegment
          value={value.mode}
          onIonChange={(e) => onChange({ mode: e.detail.value as PatientMode })}
        >
          <IonSegmentButton value="adult">
            <IonLabel>Adult</IonLabel>
          </IonSegmentButton>
          <IonSegmentButton value="paediatric">
            <IonLabel>Child</IonLabel>
          </IonSegmentButton>
        </IonSegment>
      )}

      {value.mode === 'paediatric' && (
        <>
          <div className="strength-row">
            {AGE_BANDS.map((band) => (
              <IonButton
                key={band.id}
                fill={value.ageBand === band.id ? 'solid' : 'outline'}
                onClick={() =>
                  onChange({ ageBand: band.id, under6: band.id === 'under6mo' })
                }
              >
                {band.label}
              </IonButton>
            ))}
          </div>
          <IonItem lines="none">
            <IonLabel>Under 6 months: halve ceilings</IonLabel>
            <IonToggle
              checked={value.under6}
              onIonChange={(e) => onChange({ under6: e.detail.checked })}
            />
          </IonItem>
        </>
      )}

      <IonItem>
        <IonInput className="field-input"
          label="Weight (kg)"
          labelPlacement="stacked"
          type="number"
          inputMode="decimal"
          value={value.weight}
          onIonInput={(e) => onChange({ weight: e.detail.value ?? '' })}
        />
      </IonItem>

      {value.mode === 'adult' && (
        <>
          <IonButton fill="clear" onClick={onToggleObese}>
            Obese, or use ideal/lean weight?
          </IonButton>
          {showObese && (
            <div>
              <div className="strength-row">
                {(['male', 'female'] as Sex[]).map((s) => (
                  <IonButton
                    key={s}
                    fill={value.sex === s ? 'solid' : 'outline'}
                    onClick={() => onChange({ sex: s })}
                  >
                    {s === 'male' ? 'Male' : 'Female'}
                  </IonButton>
                ))}
              </div>
              <IonItem>
                <IonInput className="field-input"
                  label="Height (cm)"
                  labelPlacement="stacked"
                  type="number"
                  inputMode="decimal"
                  value={value.height}
                  onIonInput={(e) => onChange({ height: e.detail.value ?? '' })}
                />
              </IonItem>
              {heightCm && weightKg > 0 && (
                <p className="hint">
                  BMI {bmi(weightKg, heightCm).toFixed(1)}
                  {bmi(weightKg, heightCm) >= 30 &&
                    ' — lean weight used by default'}
                </p>
              )}
              <IonSelect interface="popover"
                label="Dosing weight basis"
                value={effectiveBasis}
                onIonChange={(e) => onChange({ basis: e.detail.value })}
              >
                <IonSelectOption value="actual">Actual weight</IonSelectOption>
                <IonSelectOption value="lean">Lean body weight</IonSelectOption>
                <IonSelectOption value="ideal">Ideal body weight</IonSelectOption>
                <IonSelectOption value="adjusted">Adjusted weight</IonSelectOption>
                <IonSelectOption value="manual">Manual</IonSelectOption>
              </IonSelect>
              {effectiveBasis === 'manual' && (
                <IonItem>
                  <IonInput className="field-input"
                    label="Dosing weight (kg)"
                    labelPlacement="stacked"
                    type="number"
                    inputMode="decimal"
                    value={value.manualWeight}
                    onIonInput={(e) =>
                      onChange({ manualWeight: e.detail.value ?? '' })
                    }
                  />
                </IonItem>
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

      {dosingKg !== null ? (
        <p className="dosing-weight">
          Dosing weight <strong>{dosingKg.toFixed(1)} kg</strong>
        </p>
      ) : (
        <p className="hint">Enter a weight to calculate.</p>
      )}
    </div>
  );
}
