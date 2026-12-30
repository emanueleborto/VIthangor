// Gioco: prima ciò che si usa ogni turno (attacchi, magie), poi le risorse, sotto prove e condizioni.
// Tutto ciò che serve in un turno, senza cambiare pagina. Due modi: con l'illustrazione grande o compatto.
import { useState } from 'react';
import { ABILITIES, type SpellData } from '../../types';
import { abilityName, abilityShort, CONDITIONS, DAMAGE_TYPES, SPELL_BY_ID, subclassById } from '../../data';
import { fmt, ftToM, spellNumbers } from '../../rules/engine';
import { criticalDice } from '../../rules/dice';
import { undoLog, withLog } from '../../rules/rest';
import type { D20Mode } from '../../rules/checks';
import { to } from '../../state/router';
import { useStore } from '../../state/store';
import { useSettings } from '../../state/settings';
import { useAction } from '../Actions';
import { Panel, useD20, useDamageRoll, useExport } from '../ui';
import { BlockedNotice, ConditionsPanel, DeathPanel, HitDicePanel, OtherResources, ChannelPanel, TurnPanel } from '../sheet/sections';
import { CastDialog } from '../sheet/casting';
import { SlotPips } from '../sheet/actions';
import type { TabProps } from '../sheet/types';
import { Art, InkReveal } from '../../art/Art';
import { Num, type PageProps } from './parts';

type SpellEntry = { s: SpellData; mi?: string };
const MODES: [D20Mode, string][] = [['dis', 'Svantaggio'], ['normal', 'Normale'], ['adv', 'Vantaggio']];

function RollMode() {
  const { rollMode, setRollMode } = useStore();
  return <div className="roll-mode"><span id="prossimo">Prossimo d20</span><div className="seg" role="group" aria-labelledby="prossimo">{MODES.map(([m, t]) => <button key={m} aria-pressed={rollMode === m} onClick={() => setRollMode(m)}>{t}</button>)}</div></div>;
}

function Vitals({ c, d, set }: TabProps) {
  const act = useAction();
  const roll = useD20(c, d);
  const hp = Math.min(c.state.hpCurrent, d.hpMax), q = d.hpMax ? hp / d.hpMax : 0;
  return (
    <div className="vitali">
      <div className={`pf ${q <= .25 ? 'critico' : ''}`} role="group" aria-label="Punti ferita">
        <span className="lbl">Punti ferita</span>
        <p data-pf><b><Num v={hp} /></b><small>/{d.hpMax}</small>{c.state.hpTemp > 0 && <em>+{c.state.hpTemp} temporanei</em>}</p>
        <svg className="pf-tratto" viewBox="0 0 400 22" preserveAspectRatio="none" aria-hidden="true"><path className="fondo" d="M0 12Q90 8 200 12T400 11" /><path className="pieno" pathLength={1} d="M0 12Q90 8 200 12T400 11" style={{ strokeDasharray: `${q} 2` }} /></svg>
        {d.hpIncomplete && <span className="avviso">PF da completare: manca il tiro di un livello</span>}
        <div className="pf-azioni"><button className="btn danger" disabled={d.dead} onClick={() => act('danni')}>Ricevi danni</button><button className="btn" disabled={d.dead} onClick={() => act('cure')}>Ricevi cure</button><button className="btn" disabled={d.dead} onClick={() => act('temporanei')}>PF temporanei</button></div>
      </div>
      <dl className="quattro">
        <div data-ca title={d.acNotes.join(', ')}><dt>Classe armatura</dt><dd><Num v={d.ac} /></dd></div>
        <div><dt>Iniziativa</dt><dd><button aria-label={`Tira l'iniziativa ${fmt(d.initiative)}`} onClick={() => {
          if (roll('Iniziativa', { kind: 'initiative' }) && c.state.resources.fate)
            set((x) => withLog({ ...x, state: { ...x.state, resources: { ...x.state.resources, fate: 0 } } }, { type: 'resource', text: 'Iniziativa: Dono del Fato recuperato.' }));
        }}>{fmt(d.initiative)}</button></dd></div>
        <div><dt>Movimento</dt><dd>{ftToM(d.speedFt).replace(/ m.*/, '')}<small> m</small></dd></div>
        <div><dt>CD magia</dt><dd>{d.spellDc}</dd></div>
      </dl>
    </div>
  );
}

/** Ciò che è attivo adesso. */
function Active({ c, d, set }: TabProps) {
  const act = useAction();
  const conds = d.conditions.map((id) => CONDITIONS.find((k) => k.id === id)?.it ?? id);
  if (!c.state.concentration && !c.state.duplicateActive && !conds.length && !d.exhaustion.level && !c.state.inspiration && !(c.state.stable && c.state.hpCurrent === 0)) return null;
  return (
    <ul className="attivi" aria-label="Attivo adesso">
      {c.state.concentration && <li className="conc"><button onClick={() => act('concentrazione')}><small>Concentrazione</small>{c.state.concentration.name}</button></li>}
      {c.state.duplicateActive && <li className="eco" data-t="Duplicato"><a href={to('grimorio', 'dominio')}><small>Attivo</small>Duplicato</a></li>}
      {conds.length > 0 && <li><a href="#condizioni" onClick={(e) => { e.preventDefault(); document.getElementById('condizioni')?.scrollIntoView({ block: 'center' }); }}><small>Condizioni</small>{conds.join(', ')}</a></li>}
      {d.exhaustion.level > 0 && <li><span><small>Indebolimento {d.exhaustion.level}</small>−{d.exhaustion.d20Penalty} ai d20</span></li>}
      {c.state.stable && c.state.hpCurrent === 0 && <li><span><small>A 0 PF</small>Stabile</span></li>}
      {c.state.inspiration && <li><button onClick={() => set((x) => withLog({ ...x, state: { ...x.state, inspiration: false } }, { type: 'resource', text: 'Ispirazione usata' }))}><small>Tocca per usarla</small>Ispirazione eroica</button></li>}
    </ul>
  );
}

function Attacks({ c, d }: TabProps) {
  const roll = useD20(c, d);
  const damage = useDamageRoll();
  const [crit, setCrit] = useState<string | null>(null);
  const blocked = !!d.actionsBlocked;
  const rows = [...d.attacks.map((a) => ({ ...a, type: DAMAGE_TYPES[a.damageType] ?? a.damageType, dice: true })), { key: 'pugno', name: "Colpo senz'armi", ability: 'str' as const, bonus: d.mods.str + d.pb, damage: String(Math.max(0, 1 + d.mods.str)), type: 'Contundente', dice: false, notes: [] as string[] }];
  return (
    <Panel title="Attacchi" className="attacks">
      {rows.map((a) => {
        const dice = crit === a.key && a.dice ? criticalDice(a.damage) : a.damage;
        return (
          <div key={a.key} className={`strike ${a.dice ? '' : 'minore'}`}>
            <span><strong>{a.name}</strong><small>{[a.type.toLowerCase(), ...a.notes].join(', ')}</small></span>
            <button className="colpo" disabled={blocked} onClick={() => { const r = roll(a.name, { kind: 'attack', ability: a.ability, bonus: a.bonus }); setCrit(r?.natural === 20 ? a.key : null); }}><small>Attacca</small><b>{fmt(a.bonus)}</b><span className="sr-only"> con {a.name}</span></button>
            {a.dice ? <button className={`colpo danno ${crit === a.key ? 'crit' : ''}`} disabled={blocked} onClick={() => { damage(a.name, dice, crit === a.key ? 'danni critici' : 'danni'); setCrit(null); }}><small>{crit === a.key ? 'Critico' : 'Danni'}</small><b>{dice}</b></button> : <span className="colpo fisso"><small>Danni</small><b>{a.damage}</b></span>}
          </div>
        );
      })}
      {d.divineStrikeDice && <div className="strike"><span><strong>Colpo divino</strong><small>una volta per turno, dopo un colpo a segno</small></span><button className="colpo danno" disabled={blocked} onClick={() => damage('Colpo divino', d.divineStrikeDice!, 'danni radiosi o necrotici')}><small>Danni</small><b>{d.divineStrikeDice}</b></button></div>}
      {d.attacks.length === 0 && <p className="muted">Nessuna arma in uso. <a href={to('inventario', 'oggetti')}>Impugnane una dall'inventario</a>.</p>}
      <div className="strike">
        <span><strong>Incantesimo</strong><small>attacco o tiro salvezza</small></span>
        <button className="colpo" disabled={!d.canCast.ok} onClick={() => roll('Attacco con incantesimo', { kind: 'attack', ability: 'wis', bonus: d.spellAttack })}><small>Attacca</small><b>{fmt(d.spellAttack)}</b><span className="sr-only"> con incantesimo</span></button>
        <span className="colpo fisso"><small>CD</small><b>{d.spellDc}</b></span>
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
    <Panel className="ready" title="Magie pronte" actions={<a href={to('grimorio')}>Grimorio</a>}>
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
          const facts = [s.castingTime.it.split(',')[0], s.range.it.replace(' metri', ' m'), s.saves.length ? `TS ${s.saves.map(abilityShort).join('/')}` : null, s.concentration ? 'concentrazione' : null, s.ritual ? 'rituale' : null].filter(Boolean).join(', ');
          return (
            <button className="ready-row" key={s.id} onClick={() => open(entry)}>
              <i className={`grado ${s.concentration ? 'conc' : ''}`} aria-hidden="true">{s.level || 'T'}</i>
              <span><span className="sr-only">Lancia </span><strong>{s.name.it}</strong><small><span className="sr-only">{s.level ? `${s.level}º livello, ` : 'Trucchetto, '}</span>{facts}{free && <em>, lancio gratuito</em>}</small></span>
              <span className="value">{n.healing ?? n.damage[0]?.text ?? (s.id === 'heal' ? '70 PF' : s.id === 'mass-heal' ? '700 PF' : '')}</span>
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
    <Panel title="Prove" className="checks" actions={<a href={to('personaggio', 'caratteristiche')}>Scheda completa</a>}>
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
      <div className="abilita">
        <p className="abilita-testa"><span>{all ? 'Tutte le abilità' : 'Abilità frequenti'}</span><button className="link" aria-expanded={all} onClick={() => expand(!all)}>{all ? 'Solo le frequenti' : 'Tutte le 18 abilità'}</button></p>
        <div className={`prove ${all ? 'tutte' : ''}`}>
          {skills.map((s) => <button key={s.id} className={s.proficient ? 'pro' : ''} title={abilityName(s.ability)} onClick={() => roll(s.name, { kind: 'check', ability: s.ability, skillId: s.id })}><span>{s.name}</span><b>{fmt(s.bonus)}</b></button>)}
        </div>
      </div>
    </Panel>
  );
}

function Concentration({ c }: TabProps) {
  const act = useAction();
  const k = c.state.concentration;
  return <button className={`conc-riga ${k ? 'attiva' : ''}`} onClick={() => act('concentrazione')}><small>Concentrazione</small><strong>{k ? k.name : 'Nessuna magia'}</strong></button>;
}

function Inspiration({ c, set }: TabProps) {
  return <div className="reserve"><span>Ispirazione eroica</span><button className="btn small" aria-pressed={c.state.inspiration} onClick={() => set((x) => withLog({ ...x, state: { ...x.state, inspiration: !x.state.inspiration } }, { type: 'resource', text: x.state.inspiration ? 'Ispirazione usata' : 'Ispirazione ottenuta' }))}>{c.state.inspiration ? 'Usa' : 'Segna'}</button></div>;
}

export function Gioco({ c, d, set }: PageProps) {
  const p: TabProps = { c, d, set };
  const { settings, change } = useSettings();
  const act = useAction();
  const ex = useExport();
  const compact = settings.view === 'compatta';
  const last = c.log[0];
  const sc = subclassById(c.subclassId);
  const who = <div className="chi"><h1>Vithangor</h1><p>Chierico, livello {d.level}{sc && d.level >= 3 ? <><br />{sc.name.it}</> : ''}</p></div>;
  const modes = <div className="seg vista" role="group" aria-label="Aspetto di Gioco"><button aria-pressed={!compact} onClick={() => change({ view: 'illustrata' })}>Illustrata</button><button aria-pressed={compact} onClick={() => change({ view: 'compatta' })}>Compatta</button></div>;
  return (
    <main className={`pagina gioco ${compact ? 'compatta' : 'illustrata'}`}>
      {!compact && (
        <section className="scena-gioco" aria-label="Vithangor adesso">
          <div className="scena-disegno"><InkReveal name="vithangor-combat" eager sizes="(max-width: 760px) 150vw, 68vw" alt="Vithangor carica con la mazza alzata e lo scudo avanti, il ghiaccio si spezza sotto lo stivale" /></div>
          <div className="scena-dati">{modes}{who}<Vitals {...p} /></div>
        </section>
      )}
      <div className="stato-riga">
        <Active {...p} />
        <p className="ultimo" aria-live="polite">{last && <><span>{last.undone ? 'Annullato: ' : ''}{last.text}</span>{last.undo && !last.undone && <button className="link" onClick={() => set((x) => undoLog(x, last.id))}>Annulla</button>}</>}</p>
      </div>
      <BlockedNotice reason={d.dead || c.state.hpCurrent <= 0 ? null : d.actionsBlocked} />
      {d.warnings.length > 0 && <div className="alert warn"><ul>{d.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
      <DeathPanel {...p} />
      <div className="tavolo">
        {compact && <div className="col col-a"><div className="testa-compatta"><Art name="vithangor-combat" sizes="420px" />{who}</div>{modes}<Vitals {...p} /></div>}
        <div className="col col-b">
          <RollMode />
          <Attacks {...p} />
          <TurnPanel d={d} />
        </div>
        <div className="col col-c">
          <Concentration {...p} />
          <ReadySpells {...p} />
        </div>
        <div className="col col-r">
          <HitDicePanel c={c} d={d} onRest={(k) => act(k === 'short' ? 'breve' : 'lungo')} />
          <ChannelPanel {...p} />
          <OtherResources {...p} />
          <Inspiration {...p} />
        </div>
        <Checks {...p} />
        <div id="condizioni" className="col-e"><ConditionsPanel {...p} /></div>
      </div>
      <p className="strumenti"><button className="link" onClick={() => ex.exportJson(c)}>Esporta la scheda</button><button className="link" onClick={ex.print}>Stampa la scheda</button></p>
    </main>
  );
}
