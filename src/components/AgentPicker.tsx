import { useState } from 'react';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
  IonToggle,
} from '@ionic/react';
import {
  AGENTS,
  AGENT_BY_ID,
  PRIMARY_AGENT_IDS,
  SECONDARY_AGENT_IDS,
  type AgentId,
} from '../core/agents';
import {
  BREAST_MIX,
  componentLabel,
  formatStrength,
  singleAgentRecipe,
  type DoseComponent,
  type Recipe,
  type RecipeComponent,
} from '../core/calculator';

interface Props {
  onSelect: (recipe: Recipe) => void;
  showBreastMix?: boolean;
}

/**
 * Agent-first picker: tap an agent name to expand its common strengths.
 * Lidocaine expands into explicit plain / with-adrenaline rows, because that
 * choice changes its ceiling; no other agent offers an adrenaline option.
 */
export function AgentPicker({ onSelect, showBreastMix = true }: Props) {
  const [expanded, setExpanded] = useState<AgentId | 'more' | 'custom' | null>(
    null,
  );
  const [customStrength, setCustomStrength] = useState('');

  const pick = (component: DoseComponent) =>
    onSelect(singleAgentRecipe(component));

  const agentSection = (agentId: AgentId) => {
    const agent = AGENT_BY_ID[agentId];
    const open = expanded === agentId;
    return (
      <div key={agentId} className="agent-section">
        <IonButton
          expand="block"
          fill={open ? 'solid' : 'outline'}
          onClick={() => setExpanded(open ? null : agentId)}
        >
          {agent.name}
        </IonButton>
        {open && agentId !== 'lidocaine' && (
          <div className="strength-row">
            {agent.strengthsPct.map((pct) => (
              <IonButton
                key={pct}
                onClick={() => pick({ agentId, concentrationPct: pct })}
              >
                {formatStrength(pct)}%
              </IonButton>
            ))}
            <CustomStrength
              value={customStrength}
              onChange={setCustomStrength}
              onPick={(pct) => pick({ agentId, concentrationPct: pct })}
            />
          </div>
        )}
        {open && agentId === 'lidocaine' && (
          <div>
            <p className="picker-label">Plain (3 mg/kg, max 200 mg)</p>
            <div className="strength-row">
              {agent.strengthsPct.map((pct) => (
                <IonButton
                  key={`plain-${pct}`}
                  onClick={() =>
                    pick({ agentId, concentrationPct: pct, withAdrenaline: false })
                  }
                >
                  {formatStrength(pct)}%
                </IonButton>
              ))}
            </div>
            <p className="picker-label">With adrenaline (7 mg/kg, max 500 mg)</p>
            <div className="strength-row">
              {agent.strengthsPct.map((pct) => (
                <IonButton
                  key={`adr-${pct}`}
                  onClick={() =>
                    pick({ agentId, concentrationPct: pct, withAdrenaline: true })
                  }
                >
                  {formatStrength(pct)}%
                </IonButton>
              ))}
              <CustomStrength
                value={customStrength}
                onChange={setCustomStrength}
                onPick={(pct) =>
                  pick({ agentId, concentrationPct: pct, withAdrenaline: true })
                }
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {showBreastMix && (
        <IonCard
          button
          className="breast-card"
          onClick={() => onSelect(BREAST_MIX)}
        >
          <IonCardHeader>
            <IonCardTitle>Breast mix</IonCardTitle>
            <IonCardSubtitle>
              15 mL lidocaine 2% with adrenaline 1:200,000 + 15 mL bupivacaine
              0.25%
            </IonCardSubtitle>
          </IonCardHeader>
          <IonCardContent>One tap to the maximum volume.</IonCardContent>
        </IonCard>
      )}

      {PRIMARY_AGENT_IDS.map(agentSection)}

      <IonButton
        expand="block"
        fill="clear"
        onClick={() => setExpanded(expanded === 'more' ? null : 'more')}
      >
        More agents
      </IonButton>
      {expanded === 'more' && SECONDARY_AGENT_IDS.map(agentSection)}

      <IonButton
        expand="block"
        fill="clear"
        onClick={() => setExpanded(expanded === 'custom' ? null : 'custom')}
      >
        Custom mixture
      </IonButton>
      {expanded === 'custom' && <CustomMixtureBuilder onSelect={onSelect} />}
    </div>
  );
}

function CustomStrength({
  value,
  onChange,
  onPick,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (pct: number) => void;
}) {
  const pct = Number(value);
  return (
    <span className="custom-strength">
      <IonInput
        type="number"
        inputMode="decimal"
        placeholder="Other %"
        value={value}
        onIonInput={(e) => onChange(e.detail.value ?? '')}
      />
      <IonButton
        disabled={!(pct > 0)}
        onClick={() => pct > 0 && onPick(pct)}
      >
        Use
      </IonButton>
    </span>
  );
}

interface MixtureRow {
  agentId: AgentId;
  concentrationPct: number;
  withAdrenaline: boolean;
  recipeVolumeMl: number;
}

function CustomMixtureBuilder({ onSelect }: { onSelect: (r: Recipe) => void }) {
  const [rows, setRows] = useState<MixtureRow[]>([
    { agentId: 'lidocaine', concentrationPct: 1, withAdrenaline: true, recipeVolumeMl: 10 },
    { agentId: 'levobupivacaine', concentrationPct: 0.25, withAdrenaline: false, recipeVolumeMl: 10 },
  ]);

  const update = (i: number, patch: Partial<MixtureRow>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const valid = rows.every(
    (r) => r.concentrationPct > 0 && r.recipeVolumeMl > 0,
  );

  const use = () => {
    const components: RecipeComponent[] = rows.map((r) => ({
      agentId: r.agentId,
      concentrationPct: r.concentrationPct,
      withAdrenaline: r.agentId === 'lidocaine' ? r.withAdrenaline : undefined,
      recipeVolumeMl: r.recipeVolumeMl,
    }));
    onSelect({
      label: components.map((c) => componentLabel(c)).join(' + '),
      components,
    });
  };

  return (
    <div className="custom-mixture">
      <p className="picker-label">
        Enter the recipe proportions; the calculator scales the whole mixture
        to its maximum volume.
      </p>
      <IonList>
        {rows.map((row, i) => (
          <IonItem key={i} lines="full">
            <div className="mixture-row">
              <IonSelect interface="popover"
                label="Agent"
                value={row.agentId}
                onIonChange={(e) => update(i, { agentId: e.detail.value })}
              >
                {AGENTS.map((a) => (
                  <IonSelectOption key={a.id} value={a.id}>
                    {a.name}
                  </IonSelectOption>
                ))}
              </IonSelect>
              <IonInput
                label="Strength %"
                type="number"
                inputMode="decimal"
                value={row.concentrationPct}
                onIonInput={(e) =>
                  update(i, { concentrationPct: Number(e.detail.value) })
                }
              />
              <IonInput
                label="Recipe mL"
                type="number"
                inputMode="decimal"
                value={row.recipeVolumeMl}
                onIonInput={(e) =>
                  update(i, { recipeVolumeMl: Number(e.detail.value) })
                }
              />
              {row.agentId === 'lidocaine' && (
                <IonItem lines="none">
                  <IonLabel>With adrenaline</IonLabel>
                  <IonToggle
                    checked={row.withAdrenaline}
                    onIonChange={(e) =>
                      update(i, { withAdrenaline: e.detail.checked })
                    }
                  />
                </IonItem>
              )}
              {rows.length > 1 && (
                <IonButton
                  fill="clear"
                  color="danger"
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                >
                  Remove
                </IonButton>
              )}
            </div>
          </IonItem>
        ))}
      </IonList>
      <IonButton
        fill="outline"
        onClick={() =>
          setRows([
            ...rows,
            {
              agentId: 'bupivacaine',
              concentrationPct: 0.25,
              withAdrenaline: false,
              recipeVolumeMl: 10,
            },
          ])
        }
      >
        Add component
      </IonButton>
      <IonButton expand="block" disabled={!valid} onClick={use}>
        Use this mixture
      </IonButton>
    </div>
  );
}
