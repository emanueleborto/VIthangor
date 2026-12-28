// Scheda di gioco. Tre zone: la colonna delle sezioni, il palco con la figura e le statistiche vitali, il contenuto.
// Sotto i 1180 px il palco si riduce alle statistiche (la figura resta in Panoramica); sul telefono le sezioni vanno in basso.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { derive, fmt, ftToM, type Derived } from '../../rules/engine';
import { applyLongRest, applyShortRest, longRestPlan, shortRestPlan, withLog } from '../../rules/rest';
import { chooseTempHp, DAMAGE_TYPES, heal, offerTempHp, takeDamage } from '../../rules/combat';
import { CONDITIONS, speciesById, subclassById } from '../../data';
import { MASKS, type Character } from '../../types';
import { SECTIONS, formatRoute, type SectionId } from '../../state/router';
import { Modal, useD20, useExport } from '../ui';
import { d as die } from '../../rules/dice';
import { Icon, Relic, type IconName, type RelicName } from '../art/Icon';
import { hasIcon } from '../art/icons';
import { Die } from '../dice/Die';
import { Scene } from '../figure/Scene';
import { MASK_IMG, MASK_INFO, BUST } from '../portrait/Portrait';
import { Progression } from './Progression';
import { CombatSection, AbilitiesSection, OverviewSection, ProficienciesSection, ResourcesSection, StorySection } from './sections';
import { SpellsTab } from './SpellsTab';
import { InventoryEditor } from './Inventory';

export type SetFn = (fn: (c: Character) => Character) => void;
export interface TabProps { c: Character; d: Derived; set: SetFn }

const SECTION_INFO: Record<SectionId, { icon: IconName; relic: RelicName | null; help: string }> = {
  panoramica: { icon: 'panoramica', relic: null, help: 'Quello che serve in un turno: prove, attacchi, risorse.' },
  caratteristiche: { icon: 'caratteristiche', relic: 'dado', help: 'Prove, tiri salvezza e abilità collegate. Tocca un valore per tirare.' },
  competenze: { icon: 'competenze', relic: 'chiavi', help: 'Abilità, armi, armature, strumenti e lingue.' },
  combattimento: { icon: 'combattimento', relic: 'armi', help: 'Attacchi e danni, azioni del turno, condizioni.' },
  magia: { icon: 'magia', relic: 'amuleto', help: 'Slot, trucchetti e incantesimi preparati. Apri un incantesimo per leggerlo, lancialo per spendere lo slot.' },
  inventario: { icon: 'equipaggiamento', relic: 'zaino', help: 'Equipaggiamento, monete e peso trasportato.' },
  risorse: { icon: 'riposi', relic: 'fuoco', help: 'Riposi, Dadi Vita, Incanalare divinità e privilegi.' },
  storia: { icon: 'storia', relic: 'tomo', help: 'Aspetto, personalità, divinità e note.' },
};
const PRIMARY: SectionId[] = ['panoramica', 'combattimento', 'magia', 'risorse'];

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
  if(dc!==null) return <Modal open onClose={onClose} title={'Concentrazione · CD '+dc}>
    <p>{c.state.concentration?.name} · TS Costituzione {fmt(d.saves.con.bonus)}{d.level>=4?' con vantaggio':''}</p>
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

function Vitals({ c, d, set, onRest }: TabProps & { onRest: (k: 'short' | 'long') => void }) {
  const roll = useD20(c, d);
  const [hp, setHp] = useState<'damage' | 'heal' | 'temp' | null>(null);
  const cur = Math.min(c.state.hpCurrent, d.hpMax);
  const last = useRef(cur);
  const [delta, setDelta] = useState<{ n: number; k: number } | null>(null);
  useEffect(() => { if (cur !== last.current) { setDelta({ n: cur - last.current, k: Date.now() }); last.current = cur; } }, [cur]);
  const flags = [
    ...d.conditions.map((id) => ({ id, icon: id, text: CONDITIONS.find((k) => k.id === id)?.it ?? id, tone: 'warn' })),
    ...(d.exhaustion.level ? [{ id: 'ex', icon: 'exhaustion', text: `Indebolimento ${d.exhaustion.level} (−${d.exhaustion.d20Penalty} ai d20)`, tone: 'warn' }] : []),
    ...(c.state.stable && cur === 0 ? [{ id: 'st', icon: 'spunta', text: 'Stabile', tone: 'info' }] : []),
  ];
  return (
    <section className="vitals" aria-label="Statistiche vitali">
      {d.dead && <div className="alert err dead-banner"><strong>Il personaggio è morto.</strong> Le azioni sono bloccate. Se il DM lo riporta in vita, usa «Riporta in vita» in Combattimento.</div>}
      <div className="hp-card">
        <div className="hp-top">
          <Icon name="pf" size={26} className="hp-ico" />
          <span className="hp-num" aria-label={`Punti ferita ${cur} su ${d.hpMax}`}>{cur}<small>/{d.hpMax}</small></span>
          {delta && <span key={delta.k} className={`hp-delta ${delta.n < 0 ? 'giu' : 'su'}`} aria-hidden="true">{delta.n > 0 ? `+${delta.n}` : `−${-delta.n}`}</span>}
          {c.state.hpTemp > 0 && <span className="badge info"><Icon name="temporanei" size={14} />+{c.state.hpTemp} temporanei</span>}
          {d.hpIncomplete && <span className="badge warn" title="Manca il tiro del Dado Vita di un livello">PF da completare</span>}
        </div>
        <HpBar cur={cur} max={d.hpMax} temp={c.state.hpTemp} />
        <div className="hp-actions">
          <button className="btn small danger" onClick={() => setHp('damage')} disabled={d.dead}><Icon name="dannosubito" size={17} />Danni</button>
          <button className="btn small heal" onClick={() => setHp('heal')} disabled={d.dead}><Icon name="guarigione" size={17} />Cura</button>
          <button className="btn small temp" onClick={() => setHp('temp')} disabled={d.dead}><Icon name="temporanei" size={17} />PF temp.</button>
        </div>
      </div>
      <div className="vital-plates">
        <div className="stat"><Icon name="ca" size={20} /><span className="lbl">CA</span><span className="val">{d.ac}</span><span className="sub" title={d.acNotes.join(', ')}>{d.acNotes[0]?.replace(/ \(.*\)$/, '')}</span></div>
        <button className="stat clickable" onClick={() => {
          if(roll('Iniziativa',{kind:'initiative'}) && c.state.resources.fate)
            set(x=>withLog({...x,state:{...x.state,resources:{...x.state.resources,fate:0}}},{type:'resource',text:'Iniziativa · Dono del Fato recuperato.'}));
        }}>
          <Icon name="iniziativa" size={20} /><span className="lbl">Iniziativa</span><span className="val">{fmt(d.initiative)}</span><span className="sub">tocca per tirare</span>
        </button>
        <div className="stat"><Icon name="velocita" size={20} /><span className="lbl">Velocità</span><span className="val">{ftToM(d.speedFt)}</span><span className="sub">per turno</span></div>
        <div className="stat pb-cell"><Icon name="cd" size={20} /><span className="lbl">CD magia</span><span className="val">{d.spellDc}</span><span className="sub">competenza {fmt(d.pb)}</span></div>
      </div>
      <div className="rest-cell">
        <button className="btn small" onClick={() => onRest('short')} disabled={d.dead}><Icon name="riposobreve" size={18} />Riposo breve</button>
        <button className="btn small" onClick={() => onRest('long')} disabled={d.dead}><Icon name="riposolungo" size={18} />Riposo lungo</button>
      </div>
      {(c.state.duplicateActive || flags.length > 0 || c.state.concentration || c.state.inspiration) && (
        <div className="vital-flags">
          {c.state.duplicateActive && <a className="badge magic" href="#/p/vithangor/scheda/risorse">Duplicato attivo</a>}
          {c.state.concentration && (
            <span className="badge magic"><Icon name="concentrazione" size={14} />Concentrazione: {c.state.concentration.name}
              <button className="badge-x" onClick={() => set((x) => withLog({ ...x, state: { ...x.state, concentration: null } }, { type: 'spell', text: `Concentrazione su ${x.state.concentration?.name} terminata.` }))} aria-label="Termina la concentrazione"><Icon name="chiudi" size={12} /></button>
            </span>
          )}
          {c.state.inspiration && <span className="badge gold"><Icon name="ispirazione" size={14} />Ispirazione eroica</span>}
          {flags.map((f) => <span key={f.id} className={`badge ${f.tone}`}>{hasIcon(f.icon) && <Icon name={f.icon} size={14} />}{f.text}</span>)}
        </div>
      )}
      {hp && <HpDialog c={c} d={d} set={set} kind={hp} onClose={() => setHp(null)} />}
    </section>
  );
}

/** Le quattro maschere della storia di Vithangor, e il volto. Cambiano solo l'aspetto. */
export function MaskPicker({ c, set }: { c: Character; set: SetFn }) {
  if (c.portrait.mode === 'upload' && c.portrait.upload) return null;
  return (
    <div className="maschere" role="group" aria-label="Maschera indossata">
      {MASKS.map((m) => (
        <button key={m} type="button" className={c.portrait.mask === m ? 'on' : ''} aria-pressed={c.portrait.mask === m} title={`${MASK_INFO[m].name}: ${MASK_INFO[m].role}`}
          onClick={() => set((x) => ({ ...x, portrait: { ...x.portrait, mask: m } }))}>
          <img src={m === 'volto' ? BUST.volto : MASK_IMG[m]} alt="" className={m === 'volto' ? 'busto' : ''} draggable={false} />
          <span className="sr-only">{MASK_INFO[m].name}</span>
        </button>
      ))}
    </div>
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
    <Modal open onClose={onClose} title={kind === 'short' ? 'Riposo breve (1 ora)' : 'Riposo lungo (8 ore)'} art={kind === 'short' ? 'fuoco' : 'zaino'}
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
  const { active, update } = useStore();
  const c = active!;
  const d = useMemo(() => derive(c), [c]);
  const [rest, setRest] = useState<'short' | 'long' | null>(null);
  const [levelUp, setLevelUp] = useState(false);
  const [more, setMore] = useState(false);
  const ex = useExport();
  const sc = subclassById(c.subclassId);
  const props: TabProps = { c, d, set: update };
  const href = (s: SectionId) => formatRoute({ name: 'sheet', id: c.id, section: s });
  const label = SECTIONS.find((s) => s.id === section)!.label;
  const info = SECTION_INFO[section];
  return (
    <div className={`sheet-layout in-${section}`}>
      <aside className="sidebar" aria-label="Sezioni della scheda">
        <nav className="side-nav">
          {SECTIONS.map((s) => <a key={s.id} href={href(s.id)} aria-current={s.id === section ? 'page' : undefined}><Icon name={SECTION_INFO[s.id].icon} size={26} /><span>{s.label}</span></a>)}
        </nav>
        <div className="side-actions">
          <button onClick={() => setLevelUp(true)}><Icon name="livello" size={20} /><span>Progressione</span></button>
          <button onClick={() => ex.exportJson(c)}><Icon name="scarica" size={20} /><span>JSON<span className="sr-only">: esporta il personaggio</span></span></button>
          <button onClick={ex.print}><Icon name="stampa" size={20} /><span>Stampa</span></button>
        </div>
      </aside>

      <div className="palco">
        <Scene c={c} d={d} className="scena-palco">
          <MaskPicker c={c} set={update} />
          <div className="side-id">
            <span className="name">{c.name}</span>
            <span className="cls">Chierico {d.level}{sc && d.level >= 3 ? `, ${sc.name.it}` : ''}. {speciesById(c.speciesId).name.it}.</span>
            <button className="btn small sali-mobile" onClick={() => setLevelUp(true)}><Icon name="livello" size={16} />Progressione</button>
          </div>
        </Scene>
        <Vitals {...props} onRest={setRest} />
      </div>

      <main className="sheet-main">
        <div className={`section-head ${info.relic ? 'con-oggetto' : ''}`}>
          <div className="grow">
            <h1>{label}</h1>
            <p>{info.help}</p>
          </div>
          {info.relic && <Relic key={section} name={info.relic} size={132} />}
        </div>
        {d.warnings.length > 0 && section === 'panoramica' && (
          <div className="alert warn" style={{ marginBottom: 'var(--s4)' }}><ul style={{ margin: 0 }}>{d.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>
        )}
        {section === 'panoramica' && <OverviewSection {...props} onRest={setRest} />}
        {section === 'caratteristiche' && <AbilitiesSection {...props} />}
        {section === 'competenze' && <ProficienciesSection {...props} />}
        {section === 'combattimento' && <CombatSection {...props} />}
        {section === 'magia' && <SpellsTab {...props} />}
        {section === 'inventario' && <InventoryEditor c={c} set={update} />}
        {section === 'risorse' && <ResourcesSection {...props} onRest={setRest} />}
        {section === 'storia' && <StorySection {...props} />}
      </main>

      <nav className="bottom-nav no-print" aria-label="Sezioni principali">
        {PRIMARY.map((s) => <a key={s} href={href(s)} aria-current={s === section ? 'page' : undefined}><Icon name={SECTION_INFO[s].icon} size={24} />{s === 'combattimento' ? 'Combatti' : SECTIONS.find((x) => x.id === s)!.label}</a>)}
        <button aria-expanded={more} aria-current={!PRIMARY.includes(section) ? 'page' : undefined} onClick={() => setMore(!more)}><Icon name={more ? 'chiudi' : 'altro'} size={24} />Altro</button>
      </nav>
      {more && (
        <nav className="more-menu" aria-label="Altre sezioni" onClick={() => setMore(false)}>
          {SECTIONS.filter((s) => !PRIMARY.includes(s.id)).map((s) => <a key={s.id} href={href(s.id)} aria-current={s.id === section ? 'page' : undefined}><Icon name={SECTION_INFO[s.id].icon} size={24} />{s.label}</a>)}
          <button onClick={() => ex.exportJson(c)}><Icon name="scarica" size={24} />Esporta JSON</button>
        </nav>
      )}

      {rest && <RestDialog kind={rest} {...props} onClose={() => setRest(null)} />}
      {levelUp && <Progression c={c} set={update} onClose={() => setLevelUp(false)} />}
    </div>
  );
}
