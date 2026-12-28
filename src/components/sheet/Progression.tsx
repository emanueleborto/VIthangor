import { useState } from 'react';
import { SPELL_BY_ID } from '../../data';
import { derive,domainSpellIds,fmt } from '../../rules/engine';
import { withLog } from '../../rules/rest';
import { additions,changeLevel,milestones,optimized } from '../../state/vithangor';
import { Modal } from '../ui';
import type { TabProps } from './Sheet';

export function Progression({c,set,onClose}:Pick<TabProps,'c'|'set'> & {onClose:()=>void}) {
  const [level,select]=useState(Math.min(20,c.level+1));
  const next=changeLevel(c,level);
  const d=derive(next);
  const spells=[...additions[level-1],...domainSpellIds(next).filter(s=>s.level===level).map(s=>s.id)];
  const same=level===c.level;
  const custom=JSON.stringify(c.prepared)!==JSON.stringify(optimized(c.level).prepared);
  return <Modal open onClose={onClose} title="Progressione di Vithangor" footer={<>
    <button className="btn" onClick={onClose}>Annulla</button>
    <button className="btn primary" disabled={same&&!custom} onClick={()=>{
      set(()=>withLog(next,{type:'note',text:'Progressione ottimizzata · livello '+level}));
      onClose();
    }}>{same?'Ripristina preparazione':'Applica livello '+level}</button>
  </>}>
    <div className="stack">
      <label className="field">Livello attuale {c.level} · Anteprima
        <select value={level} onChange={e=>select(Number(e.target.value))}>
          {milestones.map((_,i)=><option value={i+1} key={i}>Livello {i+1}</option>)}
        </select>
      </label>
      <strong>PF {next.state.hpCurrent}/{d.hpMax} · CA {d.ac} · CD {d.spellDc} · Attacco magico {fmt(d.spellAttack)}</strong>
      <div>SAG {d.scores.wis.total} · COS {d.scores.con.total} · TS COS {fmt(d.saves.con.bonus)} · Inganno {fmt(d.skills.find(s=>s.id==='deception')!.bonus)}</div>
      <p>{milestones[level-1]}</p>
      {spells.length>0 && <div><strong>Nuove magie del livello {level}</strong><p>{spells.map(id=>SPELL_BY_ID.get(id)?.name.it).join(' · ')}</p></div>}
      <details><summary>Preparazione consigliata · {next.prepared.length} incantesimi</summary><p>{next.prepared.map(id=>SPELL_BY_ID.get(id)?.name.it).join(' · ')}</p></details>
      <small>Applica tutte le scelte fino al livello selezionato. Conserva inventario, note e risorse spese. Non effettua un riposo.</small>
      {custom && <div className="alert warn">La lista personalizzata verrà sostituita da quella consigliata.</div>}
      {level<c.level && <div className="alert warn">Scendendo di livello perdi gli slot e i Dadi Vita in eccesso. Esporta prima una copia JSON.</div>}
    </div>
  </Modal>;
}
