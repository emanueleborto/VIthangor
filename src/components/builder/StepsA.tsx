import { useMemo } from 'react';
import { ALIGNMENTS, CLERIC, SKILL_BY_ID, SUBCLASSES, abilityName , speciesById } from '../../data';
import { clampLevel, derive, fmt, ftToM } from '../../rules/engine';
import { Field, Panel, RichText, SourceBadge, Stepper, Voci } from '../ui';
import { d as die } from '../../rules/dice';
import { FeatureCard, ProgressionTable, TraitCard } from '../shared';
import type { StepProps } from './Builder';

export function Summary({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <div className="summary-box" style={{ marginTop: 14 }}>
      <h4>Riepilogo delle scelte</h4>
      <dl>{rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v || <span className="muted">—</span>}</dd></div>)}</dl>
    </div>
  );
}

export function StepInfo({ c, set }: StepProps) {
  return (
    <div className="stack">
      <div className="grid g2">
        <Field label="Nome del personaggio"><input type="text" value={c.name} onChange={(e) => set((x) => ({ ...x, name: e.target.value }))} /></Field>
        <Field label="Allineamento">
          <select value={c.alignment} onChange={(e) => set((x) => ({ ...x, alignment: e.target.value }))}>
            {!ALIGNMENTS.includes(c.alignment) && <option value={c.alignment}>{c.alignment || '—'}</option>}
            {ALIGNMENTS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </Field>
      </div>
      <div className="row">
        <div>
          <div className="muted" style={{ fontSize: '.9rem' }}>Livello</div>
          <Stepper value={c.level} min={1} max={20} label="livello" onChange={(v) => set((x) => {
            const nx = { ...x, level: clampLevel(v) };
            if (!x.completed) return nx;
            // salendo/scendendo di livello i PF attuali seguono la variazione del massimo
            const delta = derive(nx).hpMax - derive(x).hpMax;
            return { ...nx, state: { ...nx.state, hpCurrent: Math.max(0, Math.min(derive(nx).hpMax, x.state.hpCurrent + delta)) } };
          })} />
        </div>
        <div className="alert info" style={{ flex: 1 }}>
          Il livello sblocca automaticamente capacità, slot e incantesimi preparabili. Nelle regole 2024 il <strong>Dominio</strong> si sceglie al <strong>3º livello</strong>: ai livelli 1–2 i suoi privilegi non sono utilizzabili.
        </div>
      </div>
      <div className="grid g3">
        <Field label="Età"><input type="text" value={c.age} onChange={(e) => set((x) => ({ ...x, age: e.target.value }))} /></Field>
        <Field label="Altezza"><input type="text" value={c.height} onChange={(e) => set((x) => ({ ...x, height: e.target.value }))} /></Field>
        <Field label="Peso"><input type="text" value={c.weight} onChange={(e) => set((x) => ({ ...x, weight: e.target.value }))} /></Field>
      </div>
      <Summary rows={[['Nome', c.name], ['Livello', c.level], ['Allineamento', c.alignment], ['Divinità', c.deity.name], ['Età, altezza, peso', [c.age, c.height, c.weight].filter(Boolean).join(', ')]]} />
    </div>
  );
}

export function StepSpecies({ c }: StepProps) {
  const sp = speciesById(c.speciesId);
  return (
    <div className="stack">
      <div className="option on">
        <div className="row"><h3>{sp.name.it}</h3><SourceBadge source={sp.source} /></div>
        <div className="muted"><Voci v={[sp.creatureType.it, `Taglia ${sp.size.it}`, `Velocità ${ftToM(sp.speedFt)}`, `Scurovisione ${ftToM(sp.darkvisionFt)}`]} /></div>
      </div>
      <h3>Tratti</h3>
      <div className="list">{sp.traits.map((t) => <TraitCard key={t.id} t={t} />)}</div>
      <div className="alert info"><strong>Lingue:</strong> {sp.languages.it}</div>
      <Summary rows={[['Specie', sp.name.it], ['Velocità', ftToM(sp.speedFt)], ['Scurovisione', ftToM(sp.darkvisionFt)], ['Resistenze', 'Veleno'], ['PF extra', '+1 per livello']]} />
    </div>
  );
}

export function StepClass({ c, set }: StepProps) {
  const d = useMemo(() => derive(c), [c]);
  const toggleSkill = (id: string) => set((x) => {
    const has = x.classSkills.includes(id);
    if (has) return { ...x, classSkills: x.classSkills.filter((s) => s !== id) };
    if (x.classSkills.length >= CLERIC.skillChoices.count) return x;
    return { ...x, classSkills: [...x.classSkills, id] };
  });
  const order = CLERIC.features.find((f) => f.id === 'divine-order')!;
  const strikes = CLERIC.features.find((f) => f.id === 'blessed-strikes')!;
  return (
    <div className="stack">
      <div className="option on">
        <div className="row"><h3>{CLERIC.name.it}</h3><SourceBadge source={CLERIC.source} /><span className="badge">Regole 2024</span></div>
        <div className="muted">Lancia incantesimi con la Saggezza, li prepara ogni giorno e può cambiarli dopo un riposo lungo.</div>
      </div>
      <div className="grid g3">
        <div className="stat"><span className="lbl">Dado Vita</span><span className="val">d{CLERIC.hitDie}</span><span className="sub">PF 1º liv.: 8 + COS</span></div>
        <div className="stat"><span className="lbl">Tiri salvezza</span><span className="val" style={{ fontSize: '1.1rem' }}>SAG, CAR</span></div>
        <div className="stat"><span className="lbl">Caratt. primaria</span><span className="val" style={{ fontSize: '1.1rem' }}>{abilityName('wis')}</span></div>
      </div>
      <div className="grid g2">
        <div><small>Armature</small><div>Leggere, medie e scudi{c.divineOrder === 'protector' ? ' + pesanti (Protettore)' : ''}</div></div>
        <div><small>Armi</small><div>Armi semplici{c.divineOrder === 'protector' ? ' + armi da guerra (Protettore)' : ''}</div></div>
      </div>

      <h3>Ordine divino (1º livello)</h3>
      <div className="grid g2">
        {order.choice!.options.map((o) => (
          <button key={o.id} aria-pressed={!!(c.divineOrder === o.id)} className={`option ${c.divineOrder === o.id ? 'on' : ''}`} onClick={() => set((x) => ({ ...x, divineOrder: o.id as 'protector' | 'thaumaturge' }))}>
            <h3>{o.name.it}</h3><RichText text={o.text.it} />
          </button>
        ))}
      </div>

      <h3>Abilità del chierico ({c.classSkills.length}/{CLERIC.skillChoices.count})</h3>
      <div className="grid g3">
        {CLERIC.skillChoices.options.map((id) => {
          const sk = SKILL_BY_ID.get(id)!;
          const on = c.classSkills.includes(id);
          return (
            <button key={id} aria-pressed={!!(on)} className={`option ${on ? 'on' : ''}`} onClick={() => toggleSkill(id)} disabled={!on && c.classSkills.length >= CLERIC.skillChoices.count}>
              <strong>{sk.it}</strong> <small>({abilityName(sk.ability)})</small><div className="muted" style={{ fontSize: '.85rem' }}>{sk.desc}</div>
            </button>
          );
        })}
      </div>

      <h3>Sottoclasse: Dominio {c.level < 3 && <span className="badge">si sblocca al 3º livello</span>}</h3>
      <div className="grid g3">
        {SUBCLASSES.map((s) => (
          <button key={s.id} aria-pressed={!!(c.subclassId === s.id)} className={`option ${c.subclassId === s.id ? 'on' : ''}`} onClick={() => set((x) => ({ ...x, subclassId: s.id }))}>
            <div className="row"><h3>{s.name.it}</h3></div>
            <small>{s.srd ? 'Regole 2024' : 'Manuale del Giocatore 2024'}</small>
          </button>
        ))}
      </div>
      {c.subclassId && (() => {
        const s = SUBCLASSES.find((x) => x.id === c.subclassId)!;
        return (
          <Panel title={<h3 style={{ margin: 0 }}>{s.name.it}</h3>} actions={<SourceBadge source={s.source} srd={s.srd} />}>
            <div className="list" style={{ marginTop: 10 }}>
              {s.features.map((f) => <FeatureCard key={f.id} f={{ ...f, srd: s.srd, sourceLabel: s.source, unlockLevel: Math.max(f.level, 3) }} c={c} set={set} compact />)}
            </div>
          </Panel>
        );
      })()}

      {c.level >= 7 && (
        <>
          <h3>Colpi benedetti (7º livello)</h3>
          <div className="grid g2">
            {strikes.choice!.options.map((o) => (
              <button key={o.id} aria-pressed={!!(c.blessedStrikes === o.id)} className={`option ${c.blessedStrikes === o.id ? 'on' : ''}`} onClick={() => set((x) => ({ ...x, blessedStrikes: o.id as 'divine-strike' | 'potent-spellcasting' }))}>
                <h3>{o.name.it}</h3><RichText text={o.text.it} />
              </button>
            ))}
          </div>
        </>
      )}

      <h3>Equipaggiamento iniziale</h3>
      <div className="grid g2">
        {(['A', 'B'] as const).map((k) => (
          <button key={k} aria-pressed={!!(c.equipment.classOption === k)} className={`option ${c.equipment.classOption === k ? 'on' : ''}`} onClick={() => set((x) => ({ ...x, equipment: { ...x.equipment, classOption: k } }))}>
            <h3>Opzione {k}</h3><div>{CLERIC.startingEquipment[k].label.it}</div>
          </button>
        ))}
      </div>

      <h3>Punti ferita</h3>
      <div className="row">
        <div className="seg">
          <button className={c.hpMethod === 'fixed' ? 'on' : ''} onClick={() => set((x) => ({ ...x, hpMethod: 'fixed' }))}>Valore fisso (5)</button>
          <button className={c.hpMethod === 'rolled' ? 'on' : ''} onClick={() => set((x) => ({ ...x, hpMethod: 'rolled' }))}>Tiro del d8</button>
        </div>
        <span className="muted">1º livello: 8 + COS ({fmt(d.mods.con)}). Ogni livello successivo: d8 o 5, + COS (minimo 1), + 1 se nano.</span>
      </div>
      {c.hpMethod === 'rolled' && c.level > 1 && (
        <div className="row">
          {Array.from({ length: c.level - 1 }, (_, i) => (
            <label key={i} className="field" style={{ width: 90 }}>Liv. {i + 2}
              <input type="number" min={1} max={8} value={c.hpRolls[i] ?? ''} onChange={(e) => set((x) => { const r = [...x.hpRolls]; r[i] = Number(e.target.value); return { ...x, hpRolls: r }; })} />
            </label>
          ))}
          <button className="btn small" onClick={() => set((x) => ({ ...x, hpRolls: Array.from({ length: x.level - 1 }, () => die(8)) }))}>Tira tutti</button>
        </div>
      )}
      <div className="alert ok">Punti ferita massimi calcolati: <strong>{d.hpMax}</strong></div>

      <details>
        <summary style={{ cursor: 'pointer' }}><strong>Tabella di progressione del chierico (1–20)</strong></summary>
        <div style={{ marginTop: 10 }}><ProgressionTable c={c} /></div>
      </details>

      <Summary rows={[
        ['Classe', `Chierico ${c.level}`],
        ['Ordine divino', c.divineOrder === 'protector' ? 'Protettore' : c.divineOrder === 'thaumaturge' ? 'Taumaturgo' : ''],
        ['Abilità', c.classSkills.map((s) => SKILL_BY_ID.get(s)?.it).join(', ')],
        ['Sottoclasse', SUBCLASSES.find((s) => s.id === c.subclassId)?.name.it ?? ''],
        ['Colpi benedetti', c.level >= 7 ? (c.blessedStrikes === 'divine-strike' ? 'Colpo divino' : c.blessedStrikes === 'potent-spellcasting' ? 'Incantesimi potenti' : '') : 'dal 7º livello'],
        ['Equipaggiamento', c.equipment.classOption ? `Opzione ${c.equipment.classOption}` : ''],
        ['PF massimi', d.hpMax],
      ]} />
    </div>
  );
}
