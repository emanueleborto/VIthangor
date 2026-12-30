// Le finestre delle azioni di gioco: danni, cure, PF temporanei, riposi, dado libero, concentrazione.
import { useState } from 'react';
import type { Character } from '../../types';
import { useStore } from '../../state/store';
import { fmt } from '../../rules/engine';
import { applyLongRest, applyShortRest, longRestPlan, shortRestPlan, withLog } from '../../rules/rest';
import { chooseTempHp, DAMAGE_TYPES, heal, offerTempHp, takeDamage } from '../../rules/combat';
import { d as die } from '../../rules/dice';
import { Modal, Stepper, useD20, useDamageRoll } from '../ui';
import { Icon } from '../art/Icon';
import { hasIcon } from '../art/icons';
import { Die } from '../dice/Die';
import type { SetFn, TabProps } from './types';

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

export function HpDialog({ c, d, set, kind, onClose }: TabProps & { kind: 'damage' | 'heal' | 'temp'; onClose: () => void }) {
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
      else if (r.next.state.hpCurrent === 0 && c.state.hpCurrent > 0) toast('A 0 PF: sei privo di sensi. Tira i tiri salvezza contro morte in Gioco.', 'bad');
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

export function RestDialog({ kind, c, d, set, onClose }: TabProps & { kind: 'short' | 'long'; onClose: () => void }) {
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


/** Un tiro qualsiasi, senza conseguenze sulla scheda. */
export function DiceDialog({ c, d, onClose }: TabProps & { onClose: () => void }) {
  const { rollMode, setRollMode } = useStore();
  const d20 = useD20(c, d);
  const free = useDamageRoll();
  const [n, setN] = useState(1);
  const [mod, setMod] = useState(0);
  return (
    <Modal open onClose={onClose} title="Tiro di dado">
      <div className="stack">
        <div className="dice-form"><div><span className="lbl">Quanti dadi</span><Stepper value={n} min={1} max={20} onChange={setN} label="numero di dadi" /></div><div><span className="lbl">Modificatore</span><Stepper value={mod} min={-20} max={30} onChange={setMod} label="modificatore" /></div></div>
        <div className="dice-grid">{[4, 6, 8, 10, 12, 20, 100].map((s) => (
          <button key={s} onClick={() => free(`${n}d${s}${mod ? fmt(mod) : ''}`, `${n}d${s}${mod ? fmt(mod) : ''}`, 'totale')}>{hasIcon(`d${s}`) ? <Icon name={`d${s}` as 'd20'} size={30} /> : null}<b>d{s}</b></button>
        ))}</div>
        <div className="field"><span>Prova con d20 e indebolimento, se c'è</span>
          <div className="row"><div className="seg" role="group" aria-label="Vantaggio o svantaggio">{([['dis', 'Svantaggio'], ['normal', 'Normale'], ['adv', 'Vantaggio']] as const).map(([m, t]) => <button key={m} aria-pressed={rollMode === m} onClick={() => setRollMode(m)}>{t}</button>)}</div>
            <button className="btn primary" onClick={() => d20('Prova', { kind: 'check', ability: 'wis', bonus: mod })}>Tira d20 {fmt(mod)}</button></div></div>
      </div>
    </Modal>
  );
}

export function ConcentrationDialog({ c, d, set, onClose }: TabProps & { onClose: () => void }) {
  const roll = useD20(c, d);
  const k = c.state.concentration;
  return (
    <Modal open onClose={onClose} title="Concentrazione" footer={k ? <>
      <button className="btn danger" onClick={() => { set((x) => withLog({ ...x, state: { ...x.state, concentration: null } }, { type: 'spell', text: `Concentrazione su ${x.state.concentration?.name} terminata.` })); onClose(); }}>Interrompi</button>
      <button className="btn primary" onClick={() => roll('Concentrazione', { kind: 'save', ability: 'con', concentration: true })}>Tira il TS {fmt(d.saves.con.bonus)}</button></> : undefined}>
      {k ? <><p className="conc-nome">{k.name}</p><p className="muted">Quando subisci danni la CD è 10, oppure metà del danno se è più alta.{d.features.some((f) => f.id === 'feat-war-caster') ? ' Hai vantaggio grazie a Incantatore da Guerra.' : ''}</p></>
        : <p>Non stai mantenendo nessuna magia. Quando ne lanci una che richiede concentrazione, compare qui.</p>}
    </Modal>
  );
}
