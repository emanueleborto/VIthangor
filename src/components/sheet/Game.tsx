// Gioco: tutto ciò che serve in un turno, senza cambiare pagina.
import { useState } from 'react';
import { ABILITIES, type SpellData } from '../../types';
import { abilityName, abilityShort, DAMAGE_TYPES, SPELL_BY_ID } from '../../data';
import { fmt, spellNumbers } from '../../rules/engine';
import { criticalDice } from '../../rules/dice';
import { undoLog, withLog } from '../../rules/rest';
import type { D20Mode } from '../../rules/checks';
import { formatRoute } from '../../state/router';
import { useStore } from '../../state/store';
import { Icon, Modal, Panel, useD20, useDamageRoll } from '../ui';
import { BlockedNotice, CombatSection, ConditionsPanel, ResourcesSection } from './sections';
import { CastDialog } from './SpellsTab';
import { LogTab } from './TabsB';
import { ResourcePips, SlotPips } from './actions';
import type { TabProps } from './Sheet';

const TOOLS = { status: 'Condizioni', combat: 'Combattimento', resources: 'Risorse', log: 'Registro' } as const;
type Tool = keyof typeof TOOLS;
type SpellEntry = { s: SpellData; mi?: string };
const MODES: [D20Mode, string][] = [['dis', 'Svantaggio'], ['normal', 'Normale'], ['adv', 'Vantaggio']];

function Attacks({ c, d }: TabProps) {
  const roll = useD20(c, d);
  const damage = useDamageRoll();
  const [crit, setCrit] = useState<string | null>(null);
  const blocked = !!d.actionsBlocked;
  return (
    <Panel title="Attacchi" className="attacks">
      {d.attacks.map((a) => {
        const dice = crit === a.key ? criticalDice(a.damage) : a.damage;
        return (
          <div key={a.key} className="strike">
            <span><strong>{a.name}</strong><small>{DAMAGE_TYPES[a.damageType] ?? a.damageType}</small></span>
            <button className="btn primary" disabled={blocked} onClick={() => { const r = roll(a.name, { kind: 'attack', ability: a.ability, bonus: a.bonus }); setCrit(r?.natural === 20 ? a.key : null); }}>Attacca {fmt(a.bonus)}</button>
            <button className={`btn ${crit === a.key ? 'crit' : ''}`} disabled={blocked} onClick={() => { damage(a.name, dice, crit === a.key ? 'danni critici' : 'danni'); setCrit(null); }}>{crit === a.key ? 'Critico' : 'Danni'} {dice}</button>
          </div>
        );
      })}
      {d.attacks.length === 0 && <p className="muted">Nessuna arma in uso. Impugnane una dall'inventario.</p>}
      <div className="strike">
        <span><strong>Incantesimo</strong><small>CD {d.spellDc}</small></span>
        <button className="btn magic" disabled={!d.canCast.ok} onClick={() => roll('Attacco con incantesimo', { kind: 'attack', ability: 'wis', bonus: d.spellAttack })}>Attacca {fmt(d.spellAttack)}</button>
      </div>
    </Panel>
  );
}

function ReadySpells(props: TabProps) {
  const { c, d } = props;
  const [query, search] = useState('');
  const [cast, open] = useState<SpellEntry | null>(null);
  const [whole, expand] = useState(false);
  const [tier, filter] = useState<'all' | 'cantrip' | 'spell'>('all');
  const ready: SpellEntry[] = [];
  const add = (id: string, mi?: string) => {
    const s = SPELL_BY_ID.get(id) ?? c.customSpells.find((x) => x.id === id);
    if (s && !ready.some((x) => x.s.id === id)) ready.push({ s, mi });
  };
  for (const m of d.magicInitiate) if (m.spell) add(m.spell, m.key);
  for (const id of [...c.prepared, ...c.cantrips, ...d.alwaysPrepared.map((x) => x.id), ...d.magicInitiate.flatMap((m) => m.cantrips)]) add(id);
  const q = query.trim().toLowerCase();
  const spells = ready.filter(({ s }) => (tier === 'all' || (tier === 'cantrip') === (s.level === 0)) && `${s.name.it} ${s.name.en}`.toLowerCase().includes(q));
  return (
    <Panel className="ready" title="Magie pronte">
      <div className="desk-slots">{d.slotsMax.map((n, i) => n > 0 && <div key={i}><span>{i + 1}º</span><SlotPips {...props} level={i + 1} /></div>)}</div>
      <div className="search-magic">
        <input type="search" aria-label="Cerca tra le magie pronte" placeholder="Cerca una magia" value={query} onChange={(e) => search(e.target.value)} />
        <div className="seg" role="group" aria-label="Tipo di magia">
          {([['all', 'Tutte'], ['cantrip', 'Trucchetti'], ['spell', 'Con slot']] as const).map(([k, t]) => <button key={k} aria-pressed={tier === k} onClick={() => filter(k)}>{t}</button>)}
        </div>
      </div>
      <div className={`ready-list ${whole || q ? '' : 'breve'}`} tabIndex={0} role="group" aria-label="Elenco delle magie pronte">
        {!spells.length && <p className="muted">Nessuna magia trovata. <button className="link" onClick={() => { search(''); filter('all'); }}>Mostra tutte</button></p>}
        {spells.map((entry) => {
          const { s, mi } = entry;
          const n = spellNumbers(s, s.level, d.level, d.mods.wis, !mi && d.potentSpellcasting);
          const free = mi && d.magicInitiate.some((m) => m.key === mi && !m.freeUsed);
          const facts = [s.level ? `${s.level}º livello` : 'Trucchetto', s.castingTime.it.split(',')[0], s.saves.length ? `TS ${s.saves.map(abilityShort).join('/')}` : null, s.concentration ? 'concentrazione' : null, s.ritual ? 'rituale' : null].filter(Boolean).join(', ');
          return (
            <button className="ready-row" key={s.id} onClick={() => open(entry)}>
              <Icon name={s.school as 'magia'} size={26} />
              <span><span className="sr-only">Lancia </span><strong>{s.name.it}</strong><small>{facts}</small></span>
              <span className={`value ${n.healing || /heal$/.test(s.id) ? 'cura' : n.damage[0] ? `dmg-${n.damage[0].type}` : ''}`}>{free ? 'Gratuito' : n.healing ?? n.damage[0]?.text ?? (s.id === 'heal' ? '70 PF' : s.id === 'mass-heal' ? '700 PF' : s.range.it.replace(' metri', ' m'))}</span>
            </button>
          );
        })}
      </div>
      {spells.length > 8 && !q && <button className="btn ready-more" aria-expanded={whole} onClick={() => expand(!whole)}>{whole ? 'Mostra solo le prime 8' : `Mostra tutte le ${spells.length} magie`}</button>}
      {cast && <CastDialog {...props} s={cast.s} miKey={cast.mi} onClose={() => open(null)} />}
    </Panel>
  );
}

const FREQUENT = ['deception', 'persuasion', 'insight', 'perception', 'stealth', 'religion'];

function Checks({ c, d }: TabProps) {
  const roll = useD20(c, d);
  const [all, expand] = useState(false);
  const skills = all ? d.skills : FREQUENT.map((id) => d.skills.find((s) => s.id === id)!).filter(Boolean);
  return (
    <Panel title="Prove" className="checks">
      <table className="abilities">
        <thead><tr><th scope="col">Caratteristica</th><th scope="col">Prova</th><th scope="col">Salvezza</th></tr></thead>
        <tbody>
          {ABILITIES.map((a) => (
            <tr key={a}>
              <th scope="row">{abilityName(a)} <small>{d.scores[a].total}</small></th>
              <td><button className="num-btn" aria-label={`Prova di ${abilityName(a)} ${fmt(d.mods[a])}`} onClick={() => roll(`Prova di ${abilityName(a)}`, { kind: 'check', ability: a })}>{fmt(d.mods[a])}</button></td>
              <td><button className={`num-btn ${d.saves[a].proficient ? 'pro' : ''}`} aria-label={`Tiro salvezza su ${abilityName(a)} ${fmt(d.saves[a].bonus)}${d.saves[a].proficient ? ', con competenza' : ''}`} onClick={() => roll(`Tiro salvezza su ${abilityName(a)}`, { kind: 'save', ability: a })}>{fmt(d.saves[a].bonus)}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="prove">
        {skills.map((s) => <button key={s.id} className={s.proficient ? 'pro' : ''} title={abilityName(s.ability)} onClick={() => roll(s.name, { kind: 'check', ability: s.ability, skillId: s.id })}><span>{s.name}</span><b>{fmt(s.bonus)}</b></button>)}
      </div>
      <div className="check-links">
        <button className="link" aria-expanded={all} onClick={() => expand(!all)}>{all ? 'Solo le frequenti' : 'Tutte le 18 abilità'}</button>
        <a href={formatRoute({ name: 'sheet', id: 'vithangor', section: 'caratteristiche' })}>Caratteristiche</a>
        <a href={formatRoute({ name: 'sheet', id: 'vithangor', section: 'competenze' })}>Competenze</a>
      </div>
    </Panel>
  );
}

export function GameSection({ onRest, ...props }: TabProps & { onRest: (kind: 'short' | 'long') => void }) {
  const { c, d, set } = props;
  const { rollMode, setRollMode } = useStore();
  const [tool, show] = useState<Tool | null>(null);
  const last = c.log[0];
  const channel = d.resources.find((r) => r.key === 'channelDivinity');
  return <>
    <BlockedNotice reason={d.dead || c.state.hpCurrent <= 0 ? null : d.actionsBlocked} />
    {c.state.hpCurrent <= 0 && <CombatSection {...props} emergency />}
    <div className="desk-bar">
      <div className="roll-mode"><span id="prossimo">Prossimo d20</span>
        <div className="seg" role="group" aria-labelledby="prossimo">{MODES.map(([m, t]) => <button key={m} aria-pressed={rollMode === m} onClick={() => setRollMode(m)}>{t}</button>)}</div>
      </div>
      <div className="desk-commands">
        {(['status', 'combat', 'resources', 'log'] as const).map((k) => <button className="btn" key={k} onClick={() => show(k)}>{TOOLS[k]}{k === 'status' && d.conditions.length > 0 ? ` (${d.conditions.length})` : ''}</button>)}
      </div>
    </div>
    <div className={`last-event ${last ? '' : 'vuoto'}`} aria-live="polite">
      <span>{last ? (last.undone ? 'Annullato: ' : '') + last.text : ''}</span>
      {last?.undo && !last.undone && <button className="btn small" onClick={() => set((x) => undoLog(x, last.id))}>Annulla</button>}
    </div>
    <div className="game-grid">
      <Attacks {...props} />
      <ReadySpells {...props} />
      <Checks {...props} />
      <Panel title="Risorse" className="reserves">
        {channel && <div className="reserve"><span>Incanalare divinità</span><ResourcePips r={channel} set={set} /></div>}
        <div className="reserve"><span>Dadi Vita</span><b>{d.hitDice.total - c.state.hitDiceSpent} su {d.hitDice.total}</b></div>
        <div className="reserve"><span>Ispirazione eroica</span>
          <button className={`btn small ${c.state.inspiration ? 'on' : ''}`} aria-pressed={c.state.inspiration} onClick={() => set((x) => withLog({ ...x, state: { ...x.state, inspiration: !x.state.inspiration } }, { type: 'resource', text: x.state.inspiration ? 'Ispirazione usata' : 'Ispirazione ottenuta' }))}>{c.state.inspiration ? 'Usa' : 'Segna'}</button></div>
        <div className="rests">
          <button className="btn" onClick={() => onRest('short')} disabled={d.dead}><Icon name="riposobreve" size={18} />Riposo breve</button>
          <button className="btn" onClick={() => onRest('long')} disabled={d.dead}><Icon name="riposolungo" size={18} />Riposo lungo</button>
        </div>
      </Panel>
    </div>
    {tool && <Modal open wide title={TOOLS[tool]} onClose={() => show(null)}>
      {tool === 'status' && <ConditionsPanel {...props} />}
      {tool === 'combat' && <CombatSection {...props} />}
      {tool === 'resources' && <ResourcesSection {...props} onRest={(k) => { show(null); onRest(k); }} />}
      {tool === 'log' && <LogTab {...props} />}
    </Modal>}
  </>;
}
