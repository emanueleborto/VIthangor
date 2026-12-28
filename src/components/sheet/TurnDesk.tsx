import { useState } from 'react';
import { abilityShort, SPELL_BY_ID, DAMAGE_TYPES, abilityName } from '../../data';
import { fmt, spellNumbers } from '../../rules/engine';
import { undoLog, withLog } from '../../rules/rest';
import type { SpellData } from '../../types';
import { Modal, Panel, Icon, useD20, useDamageRoll } from '../ui';
import { AbilitiesSection, CombatSection, ConditionsPanel, ProficienciesSection, ResourcesSection } from './sections';
import { CastDialog } from './SpellsTab';
import { LogTab } from './TabsB';
import { ResourcePips, SlotPips } from './actions';
import type { TabProps } from './Sheet';

const tools = {
  status:['Condizioni','attenzione'],combat:['Combattimento','combattimento'],
  resources:['Risorse e privilegi','incanalare'], checks:['Caratteristiche','caratteristiche'],
  skills:['Competenze','competenze'],log:['Registro','registro'],
} as const;
type Tool=keyof typeof tools;
type SpellEntry={s:SpellData;mi?:string};

function Prepared(props:TabProps){
  const {c,d}=props;
  const [query,search]=useState('');
  const [cast,open]=useState<SpellEntry|null>(null);
  const [tier,filter]=useState(-1);
  const ready:SpellEntry[]=[];
  function add(id:string,mi?:string){
    const s=SPELL_BY_ID.get(id)??c.customSpells.find(x=>x.id===id);
    if(s&&!ready.some(x=>x.s.id===id))ready.push({s,mi});
  }
  for(const m of d.magicInitiate)if(m.spell)add(m.spell,m.key);
  for(const id of [...c.prepared,...c.cantrips,...d.alwaysPrepared.map(x=>x.id),...d.magicInitiate.flatMap(m=>m.cantrips)])add(id);
  const spells=ready.filter(({s})=>(tier===-1||(tier===0?s.level===0:s.level>0)) && (s.name.it+' '+s.name.en).toLowerCase().includes(query.trim().toLowerCase()));
  return <Panel className="ready" title="Magie pronte" icon="magia" actions={<span className="mono">CD {d.spellDc} · {fmt(d.spellAttack)}</span>}>
    <div className="desk-slots">{d.slotsMax.map((n,i)=>n>0&&<div key={i}><b>{i+1}°</b><SlotPips {...props} level={i+1}/></div>)}</div>
    <div className="search-magic">
      <input type="search" aria-label="Cerca tra le magie pronte" placeholder="Cerca magia…" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Tipo di magia" value={tier} onChange={e=>filter(Number(e.target.value))}><option value={-1}>Tutte ({ready.length})</option><option value={0}>Trucchetti</option><option value={1}>Incantesimi</option></select>
    </div>
    <div className="ready-scroll">
      {!spells.length&&<p>Nessun risultato. <button className="link" onClick={()=>{search('');filter(-1);}}>Mostra tutto</button></p>}
      {spells.map(entry=>{
        const {s,mi}=entry;
        const n=spellNumbers(s,s.level,d.level,d.mods.wis,!mi&&d.potentSpellcasting);
        const free=mi&&d.magicInitiate.some(m=>m.key===mi&&!m.freeUsed);
        const action=s.castingTime.it.split(',')[0];
        return <button className="ready-row" key={s.id} onClick={()=>open(entry)} aria-label={'Lancia '+s.name.it}>
          <span className="rank">{s.level?s.level+'°':'T'}</span>
          <span><strong>{s.name.it}</strong>{s.concentration&&<Icon name="concentrazione" size={14}/>}
          <small>{[action,s.saves.length?'TS '+s.saves.map(abilityShort).join('/'):null,s.ritual?'Rituale':null].filter(Boolean).join(' · ')}</small></span>
          <span className="value">{free?'Gratuito':n.healing??n.damage[0]?.text??(s.id==='heal'?'70 PF':s.id==='mass-heal'?'700 PF':s.range.it.replace(' metri',' m'))}</span>
          <Icon name="magia" size={17}/>
        </button>;
      })}
    </div>
    {cast&&<CastDialog {...props} s={cast.s} miKey={cast.mi} onClose={()=>open(null)}/>}
  </Panel>;
}

export function TurnDesk({onRest,...props}:TabProps & {onRest:(kind:'short'|'long')=>void}){
  const {c,d,set}=props;
  const [tool,show]=useState<Tool|null>(null);
  const roll=useD20(c,d);
  const damage=useDamageRoll();
  const last=c.log[0];
  const channel=d.resources.find(r=>r.key==='channelDivinity');
  const skillOrder=['perception','insight','stealth','deception','persuasion','religion'];
  const skills=[...d.skills].sort((a,b)=>(skillOrder.indexOf(a.id)+19)%19-(skillOrder.indexOf(b.id)+19)%19);
  const [all,expand]=useState(false);
  return <>
    {c.state.hpCurrent<=0&&<CombatSection {...props} emergency/>}
    <div className="desk-commands">
      {(['combat','status','resources','log'] as const).map(k=><button className="btn small" key={k} onClick={()=>show(k)}>
        <Icon name={tools[k][1]} size={18}/>{tools[k][0]}{k==='status'&&d.conditions.length>0?' · '+d.conditions.length:''}</button>)}
    </div>
    <div className="turn-grid">
      <div className="turn-left">
        <Panel title="Attacchi" icon="attacco">
          {d.attacks.map(a=><div key={a.key} className="strike">
            <span><strong>{a.name}</strong><small>{DAMAGE_TYPES[a.damageType]??a.damageType}</small></span>
            <button className="btn small" disabled={!!d.actionsBlocked} onClick={()=>roll(a.name,{kind:'attack',ability:a.ability,bonus:a.bonus})}>Attacca {fmt(a.bonus)}</button>
            <button className="btn small mono" disabled={!!d.actionsBlocked} onClick={()=>damage(a.name,a.damage,'danni')}>{a.damage}</button>
          </div>)}
          <div className="strike"><span><strong>Incantesimo</strong><small>CD {d.spellDc}</small></span>
            <button className="btn small magic" disabled={!d.canCast.ok} onClick={()=>roll('Attacco con incantesimo',{kind:'attack',ability:'wis',bonus:d.spellAttack})}>Attacca {fmt(d.spellAttack)}</button>
          </div>
        </Panel>
        <Panel title="Abilità" icon="d20" actions={<button className="link" aria-expanded={all} onClick={()=>expand(!all)}>{all?'Frequenti':'Tutte le 18'}</button>}>
          <div className="prove">{skills.slice(0,all?skills.length:6).map(s=>
            <button key={s.id} className={s.proficient?'pro':''} title={abilityName(s.ability)} onClick={()=>roll(s.name,{kind:'check',ability:s.ability,skillId:s.id})}>
              <span>{s.name}</span><b>{fmt(s.bonus)}</b>
            </button>)}</div>
          <div className="skill-links"><button className="link" onClick={()=>show('checks')}>Caratteristiche e TS</button><button className="link" onClick={()=>show('skills')}>Competenze</button></div>
        </Panel>
        <Panel title="Risorse" icon="riposi" actions={<button className="link" onClick={()=>show('resources')}>Usa privilegi</button>}>
          {channel&&<div className="row"><span className="grow">Incanalare divinità</span><ResourcePips r={channel} set={set}/></div>}
          <div className="row"><span className="grow">Dadi Vita · {d.hitDice.total-c.state.hitDiceSpent}/{d.hitDice.total}</span>
          <button className="btn small" aria-pressed={c.state.inspiration} onClick={()=>set(x=>withLog({...x,state:{...x.state,inspiration:!x.state.inspiration}},{type:'resource',text:x.state.inspiration?'Ispirazione usata':'Ispirazione ottenuta'}))}>Ispirazione {c.state.inspiration?'◆':'◇'}</button></div>
        </Panel>
      </div>
      <Prepared {...props}/>
    </div>
    <div className="last-event"><Icon name="registro" size={19}/><span className="grow">{last?(last.undone?'Annullato · ':'')+last.text:'Le azioni della sessione saranno registrate qui.'}</span>
      {last?.undo&&!last.undone&&<button className="link" onClick={()=>set(x=>undoLog(x,last.id))}>Annulla</button>}</div>
    {tool&&<Modal open wide title={tools[tool][0]} onClose={()=>show(null)}>
      {tool==='checks'&&<AbilitiesSection {...props}/>}
      {tool==='skills'&&<ProficienciesSection {...props}/>}
      {tool==='status'&&<ConditionsPanel {...props}/>}
      {tool==='combat'&&<CombatSection {...props}/>}
      {tool==='resources'&&<ResourcesSection {...props} onRest={onRest}/>}
      {tool==='log'&&<LogTab {...props}/>}
    </Modal>}
  </>;
}
