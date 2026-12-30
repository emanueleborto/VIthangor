import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { derive, fmt, ftToM, type Derived } from '../../rules/engine';
import { applyLongRest, applyShortRest, longRestPlan, shortRestPlan, withLog } from '../../rules/rest';
import { chooseTempHp, DAMAGE_TYPES, heal, offerTempHp, takeDamage } from '../../rules/combat';
import { CONDITIONS, subclassById } from '../../data';
import { type Character } from '../../types';
import { formatRoute, type SectionId } from '../../state/router';
import { Modal, useD20, useExport } from '../ui';
import { d as die } from '../../rules/dice';
import { Icon } from '../art/Icon';
import { hasIcon } from '../art/icons';
import { Die } from '../dice/Die';
import { Clip, FilmToggle } from '../../film/Film';
import { LivingInk } from '../../ink/Ink';
import { Progression } from './Progression';
import { CombatSection, AbilitiesSection, ProficienciesSection, ResourcesSection, StorySection } from './sections';
import { GameSection } from './Game';
import { SpellsTab } from './SpellsTab';
import { InventoryEditor } from './Inventory';

export type SetFn = (fn: (c: Character) => Character) => void;
export interface TabProps { c: Character; d: Derived; set: SetFn }

const SECTION_INFO: Record<SectionId, { title: string; help: string }> = {
  panoramica: { title: 'Gioco', help: '' },
  caratteristiche: { title: 'Caratteristiche', help: 'Tocca un valore per tirare la prova o il tiro salvezza.' },
  competenze: { title: 'Competenze', help: 'Abilità, armi, armature, strumenti e lingue.' },
  combattimento: { title: 'Combattimento', help: 'Attacchi e danni, azioni del turno, condizioni.' },
  magia: { title: 'Grimorio', help: 'Apri un incantesimo per leggerlo, lancialo per spendere lo slot.' },
  inventario: { title: 'Inventario', help: 'Equipaggiamento, monete e peso trasportato.' },
  risorse: { title: 'Risorse', help: 'Riposi, Dadi Vita, Incanalare divinità e privilegi.' },
  storia: { title: 'Background', help: 'La storia, la divinità, la personalità e le note di sessione.' },
};

/** Scelta sui PF temporanei: mai sommati, mai sostituiti senza consenso. */
export function TempHpChoice({ c, amount, set, onClose }: { c: Character; amount: number; set: SetFn; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="PF temporanei già presenti"
      footer={<>
        <button className="btn" onClick={() => { set((x) => chooseTempHp(x, amount, 'keep')); onClose(); }}>Mantieni {c.state.hpTemp}</button>
        <button className="btn primary" onClick={() => { set((x) => chooseTempHp(x, amount, 'replace')); onClose(); }}>Sostituisci con {amount}</button>
      </>}>
      <p>Hai già {c.state.hpTemp} PF temporanei e ne ricevi {amount}. I PF temporanei non si sommano: scegli quali tenere.</p>
    </Modal>
  );
}

function HpDialog({ c, d, set, kind, onClose }: TabProps & { kind: 'damage' | 'heal' | 'temp'; onClose: () => void }) {
  const { toast } = useStore();
  const roll = useD20(c,d);
  const [dc,setDc]=useState<number|null>(null);
  const [amt, setAmt] = useState('');
  const [type, setType] = useState('');
  const [crit, setCrit] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const n = Math.max(0, Math.floor(Number(amt) || 0));
  if(dc!==null) return <Modal open onClose={onClose} title={'Concentrazione, CD '+dc}>
    <p>{c.state.concentration?.name}: tiro salvezza su Costituzione {fmt(d.saves.con.bonus)}{d.level>=4?' con vantaggio':''}</p>
    <div className="row"><button className="btn primary" onClick={()=>roll('Concentrazione',{kind:'save',ability:'con',concentration:true})}>Tira il TS</button>
    <button className="btn" onClick={onClose}>Mantieni</button>
    <button className="btn danger" onClick={()=>{set(x=>withLog({...x,state:{...x.state,concentration:null}},{type:'spell',text:'Concentrazione persa.'}));onClose();}}>Interrompi</button></div>
  </Modal>;
  if (choice != null) return <TempHpChoice c={c} amount={choice} set={set} onClose={onClose} />;
  const apply = () => {
    if (kind === 'damage') {
      const r = takeDamage(c, d, { amount: n, type: type || null, critical: crit });
      set(() => r.next);
      if (r.died) toast('Il personaggio è morto.', 'bad');
      else if (r.concentrationDc) {setDc(r.concentrationDc);return;}
      else if (r.next.state.hpCurrent === 0 && c.state.hpCurrent > 0) toast('A 0 PF: sei privo di sensi. Tira i tiri salvezza contro morte in Combattimento.', 'bad');
      else toast(`Danni ricevuti: ${r.applied}${r.notes.length ? ` (${r.notes.join(', ')})` : ''}.`);
      onClose();
    } else if (kind === 'heal') {
      set((x) => heal(x, d, n)); toast(`Curati ${n} PF.`, 'good'); onClose();
    } else {
      const r = offerTempHp(c, n);
      if (r.kind === 'choice') setChoice(n);
      else { set(() => r.next); toast(`${n} PF temporanei.`, 'good'); onClose(); }
    }
  };
  const title = kind === 'damage' ? 'Ricevi danni' : kind === 'heal' ? 'Ricevi cure' : 'Ricevi PF temporanei';
  return (
    <Modal open onClose={onClose} title={title}
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className={`btn ${kind === 'damage' ? 'danger' : 'primary'}`} disabled={!n} onClick={apply}>{kind === 'damage' ? `Applica ${n || ''} danni` : kind === 'heal' ? `Cura ${n || ''} PF` : `Aggiungi ${n || ''} PF temporanei`}</button></>}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (n) apply(); }}>
        <label className="field"><span>Quantità</span><input type="number" inputMode="numeric" min={0} value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
        {kind === 'damage' && (
          <>
            <fieldset className="tipi-danno">
              <legend>Tipo di danno (lo dice il DM o l'effetto)</legend>
              {DAMAGE_TYPES.map((t) => {
                const def = d.defenses.resistances.includes(t.id) ? 'resistenza' : d.defenses.immunities.includes(t.id) ? 'immunità' : d.defenses.vulnerabilities.includes(t.id) ? 'vulnerabilità' : '';
                return (
                  <button key={t.id} type="button" className={`tipo ${type === t.id ? 'on' : ''}`} aria-pressed={type === t.id} onClick={() => setType(type === t.id ? '' : t.id)}>
                    {hasIcon(t.id) && <Icon name={t.id} size={22} />}<span>{t.it}</span>{def && <small>{def}</small>}
                  </button>
                );
              })}
            </fieldset>
            {c.state.hpCurrent === 0 && <label className="check"><input type="checkbox" checked={crit} onChange={(e) => setCrit(e.target.checked)} /> Colpo critico (a 0 PF conta due fallimenti)</label>}
            <p className="muted" style={{ margin: 0 }}>Prima si consumano i PF temporanei. Resistenze, vulnerabilità e immunità si applicano in base al tipo.</p>
          </>
        )}
        {kind === 'temp' && c.state.hpTemp > 0 && <p className="muted" style={{ margin: 0 }}>Ne hai già {c.state.hpTemp}: ti chiederò quali tenere.</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

/** Barra dei PF: il pezzo perso resta acceso un istante, poi si consuma. */
function HpBar({ cur, max, temp }: { cur: number; max: number; temp: number }) {
  const ratio = max ? cur / max : 0;
  const [trail, setTrail] = useState(ratio);
  useEffect(() => { const t = window.setTimeout(() => setTrail(ratio), ratio < trail ? 420 : 0); return () => window.clearTimeout(t); }, [ratio, trail]);
  return (
    <div className={`hp-bar ${ratio <= .25 ? 'low' : ratio <= .5 ? 'mid' : ''}`} role="presentation">
      <div style={{ width: `${ratio * 100}%` }} />
      <i className="trail" style={{ width: `${Math.max(trail, ratio) * 100}%` }} />
      {temp > 0 && <i className="temp" style={{ width: `${Math.min(100, (temp / Math.max(1, max)) * 100)}%` }} />}
      <i className="tacche" />
    </div>
  );
}

/** Punti ferita e azioni: sempre in vista, in ogni sezione. */
function Health({ c, d, set }: TabProps) {
  const [hp, setHp] = useState<'damage' | 'heal' | 'temp' | null>(null);
  const cur = Math.min(c.state.hpCurrent, d.hpMax);
  const last = useRef(cur);
  const [delta, setDelta] = useState<{ n: number; k: number } | null>(null);
  useEffect(() => { if (cur !== last.current) { setDelta({ n: cur - last.current, k: Date.now() }); last.current = cur; } }, [cur]);
  return (
    <div className="health" role="group" aria-label="Punti ferita">
      <div className="hp-top">
        <span className="hp-num"><span className="sr-only">Punti ferita: </span>{cur}<small> / {d.hpMax}</small></span>
        {c.state.hpTemp > 0 && <span className="hp-temp">+{c.state.hpTemp} temporanei</span>}
        {delta && <span key={delta.k} className={`hp-delta ${delta.n < 0 ? 'giu' : 'su'}`} aria-hidden="true">{delta.n > 0 ? `+${delta.n}` : `−${-delta.n}`}</span>}
        {d.hpIncomplete && <span className="badge warn" title="Manca il tiro del Dado Vita di un livello">PF da completare</span>}
      </div>
      <HpBar cur={cur} max={d.hpMax} temp={c.state.hpTemp} />
      <div className="hp-actions">
        <button className="btn danger" onClick={() => setHp('damage')} disabled={d.dead}><Icon name="dannosubito" size={18} />Danni</button>
        <button className="btn heal" onClick={() => setHp('heal')} disabled={d.dead}><Icon name="guarigione" size={18} />Cura</button>
        <button className="btn temp" onClick={() => setHp('temp')} disabled={d.dead}><Icon name="temporanei" size={18} />PF temp.</button>
      </div>
      {hp && <HpDialog c={c} d={d} set={set} kind={hp} onClose={() => setHp(null)} />}
    </div>
  );
}

/** Ciò che è attivo adesso. Vuoto quando non c'è nulla da ricordare. */
function ActiveEffects({ c, d, set }: TabProps) {
  const cur = Math.min(c.state.hpCurrent, d.hpMax);
  const flags = [
    ...d.conditions.map((id) => ({ id, icon: id, text: CONDITIONS.find((k) => k.id === id)?.it ?? id, tone: 'warn' })),
    ...(d.exhaustion.level ? [{ id: 'ex', icon: 'exhaustion', text: `Indebolimento ${d.exhaustion.level} (−${d.exhaustion.d20Penalty} ai d20)`, tone: 'warn' }] : []),
    ...(c.state.stable && cur === 0 ? [{ id: 'st', icon: 'spunta', text: 'Stabile', tone: 'ok' }] : []),
  ];
  if (!d.dead && !c.state.duplicateActive && !flags.length && !c.state.concentration && !c.state.inspiration) return null;
  return (
    <div className="effects">
      {d.dead && <div className="alert err"><strong>Vithangor è morto.</strong> Le azioni sono bloccate. Se il DM lo riporta in vita, usa «Riporta in vita» qui sotto o in Combattimento.</div>}
      {c.state.duplicateActive && <a className="badge magic" href={formatRoute({ name: 'sheet', id: 'vithangor', section: 'risorse' })}>Duplicato attivo</a>}
      {c.state.concentration && (
        <span className="badge magic"><Icon name="concentrazione" size={15} />Concentrazione: {c.state.concentration.name}
          <button className="badge-x" onClick={() => set((x) => withLog({ ...x, state: { ...x.state, concentration: null } }, { type: 'spell', text: `Concentrazione su ${x.state.concentration?.name} terminata.` }))} aria-label="Termina la concentrazione"><Icon name="chiudi" size={13} /></button>
        </span>
      )}
      {c.state.inspiration && <span className="badge gold"><Icon name="ispirazione" size={15} />Ispirazione eroica</span>}
      {flags.map((f) => <span key={f.id} className={`badge ${f.tone}`}>{hasIcon(f.icon) && <Icon name={f.icon} size={15} />}{f.text}</span>)}
    </div>
  );
}

function Numbers({ c, d, set }: TabProps) {
  const roll = useD20(c, d);
  return (
    <dl className="numbers">
      <div title={d.acNotes.join(', ')}><dt>Classe Armatura</dt><dd>{d.ac}</dd></div>
      <div><dt>Velocità</dt><dd>{ftToM(d.speedFt)}</dd></div>
      <div><dt>CD magia</dt><dd>{d.spellDc}</dd></div>
      <div><dt>Iniziativa</dt><dd><button className="btn" onClick={() => {
        if (roll('Iniziativa', { kind: 'initiative' }) && c.state.resources.fate)
          set((x) => withLog({ ...x, state: { ...x.state, resources: { ...x.state.resources, fate: 0 } } }, { type: 'resource', text: 'Iniziativa: Dono del Fato recuperato.' }));
      }}>Tira {fmt(d.initiative)}</button></dd></div>
    </dl>
  );
}

function RestDialog({ kind, c, d, set, onClose }: TabProps & { kind: 'short' | 'long'; onClose: () => void }) {
  const { toast } = useStore();
  const [rolls, setRolls] = useState<number[]>([]);
  const [manual, setManual] = useState('');
  const sp = shortRestPlan(c, d);
  const lp = longRestPlan(c, d);
  const can = kind === 'short' ? sp.canRest : lp.canRest;
  const healed = rolls.reduce((s, r) => s + Math.max(1, r + d.mods.con), 0);
  const addManual = () => { const v = Number(manual); if (Number.isInteger(v) && v >= 1 && v <= d.hitDice.die && rolls.length < sp.hdLeft) { setRolls([...rolls, v]); setManual(''); } };
  return (
    <Modal open onClose={onClose} title={kind === 'short' ? 'Riposo breve (1 ora)' : 'Riposo lungo (8 ore)'}
      footer={<>
        <button className="btn" onClick={onClose}>Annulla</button>
        <button className="btn primary" disabled={!can} onClick={() => {
          try {
            set((x) => (kind === 'short' ? applyShortRest(x, d, rolls) : applyLongRest(x, d)));
            toast(kind === 'short' ? `Riposo breve completato${healed ? `: +${healed} PF` : ''}.` : 'Riposo lungo completato.', 'good');
            onClose();
          } catch (e) { toast((e as Error).message, 'bad'); }
        }}>{kind === 'short' ? 'Completa il riposo breve' : 'Completa il riposo lungo'}</button>
      </>}>
      {!can && <div className="alert err" style={{ marginBottom: 'var(--s3)' }}>Per iniziare un riposo serve almeno 1 punto ferita.</div>}
      <p className="muted">Cosa succede:</p>
      <ul>{(kind === 'short' ? sp.items : lp.items).map((t) => <li key={t}>{t}</li>)}</ul>
      {kind === 'short' && sp.hdLeft > 0 && (
        <div className="panel">
          <h3>Spendi Dadi Vita ({rolls.length}/{sp.hdLeft})</h3>
          <div className="row">
            <button className="btn small" disabled={rolls.length >= sp.hdLeft} onClick={() => setRolls([...rolls, die(d.hitDice.die)])}>Tira 1d{d.hitDice.die}</button>
            <input type="number" min={1} max={d.hitDice.die} style={{ width: 90 }} value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addManual()} aria-label={`Risultato del tuo d${d.hitDice.die}`} placeholder={`1–${d.hitDice.die}`} />
            <button className="btn small" onClick={addManual} disabled={!manual}>Aggiungi il tuo tiro</button>
            <button className="btn small ghost" disabled={!rolls.length} onClick={() => setRolls(rolls.slice(0, -1))}>Togli l'ultimo</button>
          </div>
          {rolls.length > 0 && <div className="row dadi-vita"><span className="roll-dice" aria-hidden="true">{rolls.map((r, i) => <Die key={i} sides={d.hitDice.die} value={r} size={46} />)}</span><p className="mono" style={{ margin: 0 }}>{rolls.map((r) => `${r}${fmt(d.mods.con)}`).join(', ')} = +{healed} PF</p></div>}
        </div>
      )}
    </Modal>
  );
}

export function Sheet({ section }: { section: SectionId }) {
  const { active, update, setRollMode } = useStore();
  const c = active!;
  const d = useMemo(() => derive(c), [c]);
  const [rest, setRest] = useState<'short' | 'long' | null>(null);
  const [levelUp, setLevelUp] = useState(false);
  useEffect(() => { setRollMode('normal'); }, [section, setRollMode]);
  const ex = useExport();
  const sc = subclassById(c.subclassId);
  const props: TabProps = { c, d, set: update };
  const info = SECTION_INFO[section];
  const game = section === 'panoramica';
  return (
    <main className={`sheet in-${section}`}>
      <section className={`band ${game ? 'band-game' : 'band-slim'} ${section === 'storia' ? 'band-film' : ''}`} aria-label={game ? 'Vithangor adesso' : info.title}>
        {section === 'storia' ? <><Clip scene="ritratto" /><FilmToggle /></> : <LivingInk c={c} section={section} />}
        <div className="band-body">
          <div className="who">
            <h1>{game ? <>{c.name.split(' ')[0]} <em>{c.name.split(' ').slice(1).join(' ')}</em></> : info.title}</h1>
            <p>{game ? <>Chierico di livello {d.level}{sc && d.level >= 3 ? `, ${sc.name.it}` : ''}</> : info.help}</p>
            {game && <button className="btn on-film" onClick={() => setLevelUp(true)}><Icon name="livello" size={18} />{d.level < 20 ? 'Aumenta livello' : 'Rivedi il livello'}</button>}
          </div>
          <Health {...props} />
          {game && <Numbers {...props} />}
        </div>
      </section>

      <div className="work">
        <ActiveEffects {...props} />
        {game && d.warnings.length > 0 && <div className="alert warn"><ul>{d.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        {game && <GameSection {...props} onRest={setRest} />}
        {section === 'caratteristiche' && <AbilitiesSection {...props} />}
        {section === 'competenze' && <ProficienciesSection {...props} />}
        {section === 'combattimento' && <CombatSection {...props} />}
        {section === 'magia' && <SpellsTab {...props} />}
        {section === 'inventario' && <InventoryEditor c={c} set={update} />}
        {section === 'risorse' && <ResourcesSection {...props} onRest={setRest} />}
        {section === 'storia' && <StorySection {...props} />}
        {game && <div className="desk-tools">
          <button className="link" onClick={() => ex.exportJson(c)}>Esporta la scheda</button>
          <button className="link" onClick={ex.print}>Stampa la scheda</button>
        </div>}
      </div>

      {rest && <RestDialog kind={rest} {...props} onClose={() => setRest(null)} />}
      {levelUp && <Progression c={c} set={update} onClose={() => setLevelUp(false)} />}
    </main>
  );
}
