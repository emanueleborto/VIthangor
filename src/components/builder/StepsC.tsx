import { useMemo, useState } from 'react';
import type { Character, Deity } from '../../types';
import { CLERIC, LANGUAGES, SKILL_BY_ID, SPELL_BY_ID, abilityShort, languageName, speciesById, subclassById } from '../../data';
import { backgroundOf, derive, fmt, ftToM } from '../../rules/engine';
import { checkStep, STEPS } from '../../rules/validation';
import { applyStartingEquipment } from '../../rules/inventory';
import { useStore } from '../../state/store';
import { noxisDefault } from '../../state/defaults';
import { ConfirmDialog, Field, Icon } from '../ui';
import { SpellPreparation } from '../spells/SpellPreparation';
import { InventoryEditor } from '../sheet/Inventory';
import { Summary } from './StepsA';
import { navigate } from '../../state/router';
import type { StepProps } from './Builder';
import { ABILITIES } from '../../types';

export function StepSpells({ c, set }: StepProps) {
  const d = useMemo(() => derive(c), [c]);
  return (
    <div className="stack">
      <SpellPreparation c={c} set={set} />
      <Summary rows={[
        ['Trucchetti', c.cantrips.map((id) => SPELL_BY_ID.get(id)?.name.it ?? c.customSpells.find((s) => s.id === id)?.name.it ?? id).join(', ')],
        ['Preparati', c.prepared.map((id) => SPELL_BY_ID.get(id)?.name.it ?? c.customSpells.find((s) => s.id === id)?.name.it ?? id).join(', ')],
        ['Sempre preparati', d.alwaysPrepared.map((a) => SPELL_BY_ID.get(a.id)?.name.it ?? a.id).join(', ')],
        ['Incantesimi', `CD ${d.spellDc}, attacco ${fmt(d.spellAttack)}`],
        ['Slot', d.slotsMax.map((n, i) => `${n} di ${i + 1}º`).join(', ')],
      ]} />
    </div>
  );
}

export function StepEquipment({ c, set }: StepProps) {
  const bg = backgroundOf(c);
  const ready = !!c.equipment.classOption && (bg?.kind === 'custom' || !!c.equipment.backgroundOption);
  return (
    <div className="stack">
      <div className="grid g2">
        <div className="summary-box"><h4>Chierico</h4>{c.equipment.classOption ? CLERIC.startingEquipment[c.equipment.classOption].label.it : <span className="muted">Scegli A o B nel passaggio Classe</span>}</div>
        <div className="summary-box"><h4>Background</h4>{bg?.kind === 'srd' && c.equipment.backgroundOption ? bg.data!.equipment[c.equipment.backgroundOption].label.it : bg?.kind === 'custom' ? 'Equipaggiamento del background personalizzato' : <span className="muted">Scegli A o B nel passaggio Background</span>}</div>
      </div>
      <div className="row">
        <button className="btn primary" disabled={!ready} onClick={() => set((x) => applyStartingEquipment(x))}>
          {c.equipment.applied ? 'Riapplica equipaggiamento iniziale' : 'Aggiungi equipaggiamento iniziale all\'inventario'}
        </button>
        <small className="muted">Sostituisce solo gli oggetti iniziali aggiunti in precedenza; gli oggetti aggiunti a mano restano.</small>
      </div>
      <InventoryEditor c={c} set={set} />
    </div>
  );
}

export function DeityEditor({ deity, onChange }: { deity: Deity; onChange: (d: Deity) => void }) {
  const f = (k: keyof Deity, label: string, area = false) => (
    <Field label={label}>
      {area ? <textarea value={String(deity[k])} onChange={(e) => onChange({ ...deity, [k]: e.target.value })} />
        : <input type="text" value={String(deity[k])} onChange={(e) => onChange({ ...deity, [k]: e.target.value })} />}
    </Field>
  );
  return (
    <div className="stack">
      <div className="grid g2">{f('name', 'Nome')}{f('title', 'Titolo')}{f('symbol', 'Simbolo sacro')}{f('alignment', 'Allineamento')}</div>
      {f('domains', 'Domini')}
      {f('philosophy', 'Filosofia', true)}
      {f('description', 'Descrizione', true)}
      {f('relationship', 'Relazione con il personaggio', true)}
      <div className="panel">
        <div className="row"><h3 style={{ margin: 0 }}>Regole aggiuntive concordate con il DM</h3></div>
        <p className="muted">Lascia vuoto se la divinità è solo narrativa. Ciò che scrivi qui è un promemoria: l'app non lo applica automaticamente alle meccaniche.</p>
        <textarea value={deity.homebrewRules} onChange={(e) => onChange({ ...deity, homebrewRules: e.target.value })} placeholder="Es. (homebrew concordato con il DM) …" />
      </div>
    </div>
  );
}

export function StepDeity({ c, set }: StepProps) {
  const [ask, setAsk] = useState(false);
  const base = noxisDefault();
  const changed = (Object.keys(base) as (keyof Deity)[]).some((k) => c.deity[k] !== base[k]);
  return (
    <div className="stack">
      <div className="row between">
        <p className="muted" style={{ margin: 0 }}>La divinità è narrativa: non cambia le capacità del chierico. Il Dominio si sceglie nel passaggio Classe.</p>
        {changed && <button className="btn small" onClick={() => setAsk(true)}><Icon name="annulla" size={16} />Torna al testo di Noxis</button>}
      </div>
      <DeityEditor deity={c.deity} onChange={(deity) => set((x) => ({ ...x, deity }))} />
      <Summary rows={[['Divinità', c.deity.name], ['Titolo', c.deity.title], ['Domini', c.deity.domains], ['Regole aggiuntive', c.deity.homebrewRules ? 'Sì (promemoria)' : 'Nessuna']]} />
      <ConfirmDialog open={ask} title="Tornare al testo di Noxis?" confirmLabel="Sostituisci il testo" onCancel={() => setAsk(false)}
        onConfirm={() => { set((x) => ({ ...x, deity: noxisDefault() })); setAsk(false); }}>
        Tutti i campi di questa pagina tornano a quelli di Noxis. Quello che hai scritto si perde.
      </ConfirmDialog>
    </div>
  );
}

export function StoryFields({ c, set }: StepProps) {
  const f = (k: keyof Character, label: string, rows = 4) => (
    <Field label={label}><textarea rows={rows} value={String(c[k] ?? '')} onChange={(e) => set((x) => ({ ...x, [k]: e.target.value }))} /></Field>
  );
  return (
    <div className="stack">
      <div className="grid g2">{f('personality', 'Personalità')}{f('ideals', 'Ideali')}{f('bonds', 'Legami')}{f('flaws', 'Difetti')}</div>
      {f('backstory', 'Storia del personaggio', 14)}
    </div>
  );
}

export function LanguagePicker({ c, set }: StepProps) {
  const toggle = (id: string) => set((x) => ({ ...x, languages: x.languages.includes(id) ? x.languages.filter((l) => l !== id) : [...x.languages, id] }));
  const std = c.languages.filter((l) => l !== 'common' && LANGUAGES.standard.some((s) => s.id === l)).length;
  return (
    <div className="stack">
      <div className="alert info">{`Comune + due lingue standard a scelta (${std}/2). Le lingue rare si ottengono solo da privilegi specifici.`}</div>
      <div className="row">
        {LANGUAGES.standard.map((l) => (
          <button key={l.id} aria-pressed={!!(c.languages.includes(l.id))} className={`btn small ${c.languages.includes(l.id) ? 'on' : ''}`} disabled={l.id === 'common'} onClick={() => toggle(l.id)}>{l.it}</button>
        ))}
      </div>
      <details><summary className="muted" style={{ cursor: 'pointer' }}>Lingue rare (solo se un privilegio le concede)</summary>
        <div className="row" style={{ marginTop: 6 }}>{LANGUAGES.rare.map((l) => <button key={l.id} aria-pressed={!!(c.languages.includes(l.id))} className={`btn small ${c.languages.includes(l.id) ? 'on' : ''}`} onClick={() => toggle(l.id)}>{l.it}</button>)}</div>
      </details>
      <Field label="Altre lingue della tua ambientazione"><input type="text" value={c.extraLanguages} onChange={(e) => set((x) => ({ ...x, extraLanguages: e.target.value }))} /></Field>
    </div>
  );
}

export function StepStory({ c, set }: StepProps) {
  return (
    <div className="stack">
      <h3>Aspetto</h3>
      <textarea aria-label="Aspetto" value={c.appearance} onChange={e=>{const appearance=e.target.value;set(x=>({...x,appearance}));}} />
      <hr className="divider" />
      <h3>Lingue conosciute</h3>
      <LanguagePicker c={c} set={set} />
      <hr className="divider" />
      <StoryFields c={c} set={set} />
      <Summary rows={[['Lingue', [...c.languages.map(languageName), c.extraLanguages].filter(Boolean).join(', ')], ['Storia', c.backstory ? `${c.backstory.split(/\s+/).length} parole` : '']]} />
    </div>
  );
}

export function StepSummary({ c, set }: StepProps) {
  const { toast } = useStore();
  const d = useMemo(() => derive(c), [c]);
  const sc = subclassById(c.subclassId);
  const bg = backgroundOf(c);
  const problems = STEPS.slice(0, -1).map((s, i) => ({ s, r: checkStep(c, i), i }));
  const blocking = problems.filter((p) => p.r.errors.length);
  const finish = () => {
    set((x) => ({
      ...x,
      completed: true,
      state: x.completed && x.state.hpCurrent > 0 ? x.state : { ...x.state, hpCurrent: d.hpMax },
    }));
    navigate({ name: 'sheet', id: c.id, section: 'panoramica' });
    toast('Scheda pronta. Buona sessione!', 'good');
  };
  return (
    <div className="stack">
      <div className="grid g3">
        <div className="stat big"><span className="lbl">Punti ferita</span><span className="val">{d.hpMax}</span></div>
        <div className="stat big"><span className="lbl">Classe Armatura</span><span className="val">{d.ac}</span></div>
        <div className="stat big"><span className="lbl">CD incantesimi</span><span className="val">{d.spellDc}</span></div>
      </div>
      <div className="grid g6">{ABILITIES.map((a) => <div key={a} className="stat"><span className="lbl">{abilityShort(a)}</span><span className="val">{fmt(d.mods[a])}</span><span className="sub">{d.scores[a].total}</span></div>)}</div>
      <Summary rows={[
        ['Nome', c.name], ['Livello', `Chierico ${c.level}`], ['Sottoclasse', sc ? `${sc.name.it}` : c.level < 3 ? 'dal 3º livello' : ''],
        ['Specie', speciesById(c.speciesId).name.it], ['Background', bg?.name ?? ''], ['Divinità', c.deity.name],
        ['Allineamento', c.alignment], ['Abilità', [...new Set([...c.classSkills, ...(bg?.skills ?? []), ...c.skilledChoices])].map((s) => SKILL_BY_ID.get(s)?.it ?? s).join(', ')],
        ['Velocità', ftToM(d.speedFt)], ['Incantesimi', `${c.cantrips.length} trucchetti, ${c.prepared.length} su ${d.preparedMax} preparati, ${d.alwaysPrepared.length} sempre preparati`],
        ['Inventario', `${c.inventory.length} oggetti, ${c.coins.gp} mo`],
      ]} />
      {blocking.length > 0
        ? blocking.map(({ s, r, i }) => (
          <div key={s.id} className="alert err">
            <strong>{s.title}:</strong> {r.errors.join(' ')} <button className="btn small" onClick={() => navigate({ name: 'builder', id: c.id, step: i })}>Vai al passaggio</button>
          </div>
        ))
        : <div className="alert ok">Tutti i passaggi obbligatori sono completi.</div>}
      <div className="row">
        <button className="btn primary big" onClick={finish} disabled={blocking.length > 0}>Completa e apri la scheda</button>
        {blocking.length > 0 && <span className="muted">La scheda si apre quando tutti i passaggi obbligatori sono completi.</span>}
      </div>
    </div>
  );
}
