// Sezioni della scheda. Ogni valore arriva dal motore (derive, checks, combat): la UI non calcola regole.
import { useState } from 'react';
import { ABILITIES, type Ability } from '../../types';
import { CLERIC, COMBAT_ACTIONS, CONDITIONS, SKILLS, SUBCLASSES, abilityName, abilityShort, languageName, skillName, subclassById } from '../../data';
import { fmt, ftToM, subclassUnlockLevel } from '../../rules/engine';
import { heal, deathSave, divineSparkDice, revive, setCondition, setExhaustion, turnUndead } from '../../rules/combat';
import { castWishWithDivineIntervention } from '../../rules/spells';
import { miInstances } from '../../rules/magicInitiate';
import { withLog } from '../../rules/rest';
import { armorTrainingName } from '../../rules/names';

import { useStore } from '../../state/store';
import { FeatureCard, TraitCard } from '../shared';
import { MagicInitiateCard } from '../spells/MagicInitiate';
import { Modal, Panel, RichText, Stepper, useD20, useDamageRoll } from '../ui';
import { Icon, type IconName } from '../art/Icon';
import { hasIcon } from '../art/icons';
import { d as die } from '../../rules/dice';
import { ResourcePips, spendResource } from './actions';
import type { TabProps } from './types';

export const ABILITY_ICON: Record<Ability, IconName> = { str: 'forza', dex: 'destrezza', con: 'costituzione', int: 'intelligenza', wis: 'saggezza', cha: 'carisma' };

export function BlockedNotice({ reason }: { reason: string | null }) {
  return reason ? <div className="alert err" role="alert">{reason}</div> : null;
}

/* ---------------- Competenze ---------------- */
export function ProficienciesSection({ c, d, set }: TabProps) {
  const roll = useD20(c, d);
  const [edit, setEdit] = useState(false);
  const toggle = (key: 'extraSkillProfs' | 'expertise', id: string) => set((x) => {
    const arr = x.manual[key];
    return { ...x, manual: { ...x.manual, [key]: arr.includes(id) ? arr.filter((s) => s !== id) : [...arr, id] } };
  });
  const desc = Object.fromEntries(SKILLS.map((s) => [s.id, s.desc]));
  return (
    <div className="stack">
      <Panel title="Abilità" actions={<><span className="muted">Percezione passiva <strong className="mono">{d.passivePerception}</strong></span><button className={`btn small ${edit ? 'on' : ''}`} aria-pressed={edit} onClick={() => setEdit(!edit)}>Competenze da altre fonti</button></>}>
        {edit && <div className="alert info" style={{ marginBottom: 'var(--s3)' }}>Aggiungi competenze o maestrie concesse da privilegi, oggetti o dal DM. Classe e background sono già calcolati.</div>}
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th>Abilità</th><th>Car.</th><th>Competenza</th><th>Tiro</th><th className="hide-sm">Uso</th>{edit && <th>Altre fonti</th>}</tr></thead>
            <tbody>
              {d.skills.map((s) => (
                <tr key={s.id} className={s.proficient ? 'pro' : ''}>
                  <td><strong>{s.name}</strong>{s.notes.map((n) => <div key={n}><small className="muted">{n}</small></div>)}</td>
                  <td><span className="car-cell"><Icon name={ABILITY_ICON[s.ability]} size={18} />{abilityShort(s.ability)}</span></td>
                  <td>{s.expertise ? 'Maestria' : s.proficient ? 'Sì' : '—'}</td>
                  <td><button className="btn small mono" onClick={() => roll(s.name, { kind: 'check', ability: s.ability, skillId: s.id })}>{fmt(s.bonus)}<span className="sr-only"> {s.name}</span></button></td>
                  <td className="hide-sm"><small className="muted">{desc[s.id] ?? ''}</small></td>
                  {edit && <td><div className="row" style={{ gap: 4 }}>
                    <button className={`btn small ${c.manual.extraSkillProfs.includes(s.id) ? 'on' : ''}`} aria-pressed={c.manual.extraSkillProfs.includes(s.id)} onClick={() => toggle('extraSkillProfs', s.id)}>Competenza</button>
                    <button className={`btn small ${c.manual.expertise.includes(s.id) ? 'on' : ''}`} aria-pressed={c.manual.expertise.includes(s.id)} onClick={() => toggle('expertise', s.id)} disabled={!s.proficient}>Maestria</button>
                  </div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Armi, armature, strumenti e lingue">
        <dl>
          <dt>Tiri salvezza</dt><dd>{ABILITIES.filter((a) => d.saves[a].proficient).map(abilityName).join(', ')}</dd>
          <dt>Armature</dt><dd>{d.armorTraining.map(armorTrainingName).join(', ')}</dd>
          <dt>Armi</dt><dd>{d.weaponProfs.join(', ')}</dd>
          <dt>Strumenti</dt><dd>{d.tools.map(skillName).join(', ') || '—'}</dd>
          <dt>Lingue</dt><dd>{[...c.languages.map(languageName), c.extraLanguages].filter(Boolean).join(', ')}</dd>
          {c.manual.otherProficiencies && <><dt>Altro</dt><dd>{c.manual.otherProficiencies}</dd></>}
        </dl>
      </Panel>
    </div>
  );
}

/* ---------------- Combattimento ---------------- */
function DeathSaves({ success, fail }: { success: number; fail: number }) {
  const row = (n: number, label: string, icon: IconName, cls: string) => (
    <div className={`ts-morte ${cls}`}><span>{label}</span><span className="ts-segni" role="img" aria-label={`${n} ${label.toLowerCase()} su 3`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'on' : ''}><Icon name={icon} size={18} /></i>)}</span></div>
  );
  return <div className="row ts-morte-tutti">{row(success, 'Successi', 'spunta', 'ok')}{row(fail, 'Fallimenti', 'teschio', 'ko')}</div>;
}

export function ConditionsPanel({c,d,set}:TabProps){
  return (
      <Panel title="Condizioni" actions={<div className="row"><span className="muted">Indebolimento</span><Stepper value={c.state.exhaustion} min={0} max={6} label="Indebolimento" onChange={(v) => set((x) => setExhaustion(x, v))} /></div>}>
        <div className="condizioni">
          {CONDITIONS.filter((k) => !k.levels).map((k) => {
            const on = c.state.conditions.includes(k.id);
            return <button key={k.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set((x) => setCondition(x, k.id, !on))}>{hasIcon(k.id) && <Icon name={k.id} size={26} />}<span>{k.it}</span></button>;
          })}
        </div>
        {[...d.conditions, ...(c.state.exhaustion ? ['exhaustion'] : [])].map((id) => {
          const k = CONDITIONS.find((x) => x.id === id);
          return k ? <div key={id} className="alert warn cond-testo">{hasIcon(id) && <Icon name={id} size={28} />}<div><strong>{k.it}</strong>{id === 'exhaustion' ? ` (livello ${c.state.exhaustion}: −${d.exhaustion.d20Penalty} alle prove con d20, −${ftToM(5 * c.state.exhaustion)} di velocità)` : ''}<RichText text={k.text.it} /></div></div> : null;
        })}
      </Panel>
  );
}

/** A 0 PF o da morto: l'unica cosa che conta. */
export function DeathPanel({ c, d, set }: TabProps) {
  const { toast } = useStore();
  const ds = c.state.deathSaves;
  if (d.dead) return (
    <Panel title="Vithangor è morto" className="morte">
      <p>Se il DM lo riporta in vita, ad esempio con un incantesimo, registralo qui.</p>
      <button className="btn" onClick={() => set((x) => revive(x, { hp: 1 }))}>Riporta in vita con 1 PF</button>
    </Panel>
  );
  if (Math.min(c.state.hpCurrent, d.hpMax) > 0) return null;
  return (
    <Panel title="Tiri salvezza contro morte" className="morte">
      <DeathSaves success={ds.success} fail={ds.fail} />
      {c.state.stable ? <p>Sei stabile a 0 PF: non tiri più, ma resti privo di sensi finché non recuperi PF.</p> : (
        <button className="btn primary" onClick={() => {
          const n = die(20);
          const next = deathSave(c, d, n);
          set(() => next);
          const good = n === 20 || next.state.deathSaves.success > ds.success;
          toast(next.log[0]?.text ?? `d20: ${n}`, 'roll', { label: 'Tiro salvezza contro morte', total: n, dice: [{ sides: 20, value: n }], detail: next.log[0]?.text ?? '', peak: n === 20 ? 'alto' : good ? undefined : 'basso' });
        }}><Icon name="d20" size={18} />Tira il TS contro morte</button>
      )}
      <p className="muted"><small>10 o più: successo. 20 naturale: recuperi 1 PF. 1 naturale: due fallimenti. Tre successi: stabile. Tre fallimenti: morte.{d.exhaustion.level ? ` L'indebolimento toglie ${d.exhaustion.d20Penalty}.` : ''}</small></p>
    </Panel>
  );
}

/** Azione, azione bonus e reazione: che cosa puoi fare adesso, con la regola a un tocco. */
export function TurnPanel({ d }: Pick<TabProps, 'd'>) {
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<'azione' | 'bonus' | 'reazione'>('azione');
  const byAction = (k: RegExp) => d.features.filter((f) => f.action && k.test(f.action.it));
  const act = COMBAT_ACTIONS.find((a) => a.id === open);
  const feature = d.features.find((f) => f.id === open);
  const rows = tab === 'azione' ? byAction(/^Azione(?! bonus)/) : tab === 'bonus' ? byAction(/Azione bonus/i) : byAction(/Reazione/i);
  return (
    <Panel title="Il tuo turno" className="turno">
      <div className="tabs" role="group" aria-label="Tipo di azione">
        {([['azione', 'Azioni'], ['bonus', 'Azioni bonus'], ['reazione', 'Reazioni']] as const).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      <div className="azioni">
        {tab === 'azione' && COMBAT_ACTIONS.filter((a) => a.id !== 'opportunity-attacks').map((a) => <button key={a.id} onClick={() => setOpen(a.id)}>{hasIcon(a.icon) && <Icon name={a.icon} size={20} />}<span>{a.it}</span></button>)}
        {tab === 'reazione' && <button onClick={() => setOpen('opportunity-attacks')}><Icon name="opportunita" size={20} /><span>Attacco di opportunità</span></button>}
        {rows.map((f) => <button key={f.id} className="privilegio" onClick={() => setOpen(f.id)}><span>{f.name.it}</span></button>)}
      </div>
      <p className="muted"><small>{tab === 'azione' ? `Un'azione, il movimento (${ftToM(d.speedFt)}) e una reazione per round.` : tab === 'bonus' ? `Una per turno, solo se qualcosa te la concede: ${[...d.speciesTraits.filter((t) => /Azione bonus/i.test(t.action?.it ?? '')).map((t) => t.name.it), 'incantesimi con lancio azione bonus'].join(', ')}.` : 'Una per round. Anche gli incantesimi con tempo di lancio reazione.'}</small></p>
      <Modal open={!!act || !!feature} onClose={() => setOpen(null)} title={act?.it ?? feature?.name.it ?? ''} wide>{act ? <RichText text={act.text.it} /> : feature && <FeatureCard f={feature} />}</Modal>
    </Panel>
  );
}

/* ---------------- Risorse ---------------- */
function TurnUndeadDialog({ c, d, set, onClose }: TabProps & { onClose: () => void }) {
  const { toast } = useStore();
  const n = Math.max(1, d.mods.wis);
  const [sear, setSear] = useState(false);
  const [rolls, setRolls] = useState<number[]>([]);
  const go = () => {
    try {
      const r = turnUndead(c, d, { searRolls: sear ? rolls : null });
      set(() => r.next);
      if (r.searTotal != null) toast(`Scacciare non morti. Bruciare i non morti: **${r.searTotal}** danni radiosi.`, 'roll', { label: 'Bruciare i non morti', total: r.searTotal, dice: rolls.map((value) => ({ sides: 8, value })), detail: `${n}d8 danni radiosi a chi fallisce` });
      else toast('Scacciare non morti usato.', 'good');
      onClose();
    } catch (e) { toast((e as Error).message, 'bad'); }
  };
  return (
    <Modal open onClose={onClose} title="Scacciare non morti"
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary" disabled={sear && rolls.length !== n} onClick={go}>Usa Incanalare divinità</button></>}>
      <p>I non morti entro 9 metri fanno un tiro salvezza su Saggezza con CD {d.spellDc}. Chi fallisce è spaventato e incapacitato per 1 minuto.</p>
      {d.level >= 5 && (
        <div className="panel">
          <label className="check"><input type="checkbox" checked={sear} onChange={(e) => { setSear(e.target.checked); setRolls([]); }} /> Usa anche Bruciare i non morti ({n}d8 danni radiosi a chi fallisce)</label>
          {sear && <div className="row" style={{ marginTop: 'var(--s2)' }}>
            <button className="btn small" onClick={() => setRolls(Array.from({ length: n }, () => die(8)))}>Tira {n}d8</button>
            {rolls.length > 0 && <span className="mono">{rolls.join(' + ')} = {rolls.reduce((a, b) => a + b, 0)}</span>}
          </div>}
        </div>
      )}
    </Modal>
  );
}

function WishDialog({ c, d, set, onClose }: TabProps & { onClose: () => void }) {
  const { toast } = useStore();
  const [roll, setRoll] = useState<number | null>(null);
  return (
    <Modal open onClose={onClose} title="Intervento divino superiore: Desiderio"
      footer={<><button className="btn" onClick={onClose}>Annulla</button><button className="btn primary magic" disabled={roll == null} onClick={() => {
        const next = castWishWithDivineIntervention(c, d, roll!);
        if (!next) { toast('Intervento divino non è disponibile adesso.', 'bad'); return; }
        set(() => next); toast(`Desiderio lanciato. Intervento divino torna dopo ${roll} riposi lunghi.`, 'good'); onClose();
      }}>Lancia Desiderio</button></>}>
      <p>Scegli Desiderio con Intervento divino. Dopo, non potrai usare Intervento divino finché non completi 2d4 riposi lunghi.</p>
      <div className="row">
        <button className="btn" onClick={() => setRoll(die(4) + die(4))}>Tira 2d4</button>
        <label className="field" style={{ width: 160 }}><span>oppure il tuo tiro</span><input type="number" min={2} max={8} value={roll ?? ''} onChange={(e) => { const v = Number(e.target.value); setRoll(v >= 2 && v <= 8 ? v : null); }} /></label>
        {roll != null && <strong className="mono">{roll} riposi lunghi</strong>}
      </div>
    </Modal>
  );
}

export function HitDicePanel({ c, d, onRest }: Pick<TabProps, 'c' | 'd'> & { onRest: (k: 'short' | 'long') => void }) {
  return (
    <Panel title="Riposi e Dadi Vita" className="riposi">
      <p className="grande"><b>{d.hitDice.total - c.state.hitDiceSpent}</b><span>su {d.hitDice.total} Dadi Vita<br /><small>d{d.hitDice.die} {fmt(d.mods.con)} ciascuno</small></span></p>
      <div className="row"><button className="btn" onClick={() => onRest('short')} disabled={d.dead}>Riposo breve</button><button className="btn" onClick={() => onRest('long')} disabled={d.dead}>Riposo lungo</button></div>
    </Panel>
  );
}

/** Usa Incanalare divinità, rispettando gli usi rimasti e ciò che impedisce di agire. */
export function useChannel({ c, d, set }: TabProps) {
  const { toast } = useStore();
  const cd = d.resources.find((r) => r.key === 'channelDivinity');
  const canDuplicate = !!cd && d.level >= 3 && !c.state.duplicateActive && cd.used < cd.max && !d.actionsBlocked;
  return {
    cd, canDuplicate,
    spend: (what: string) => {
      if (!cd) return false;
      if (d.actionsBlocked) { toast(d.actionsBlocked, 'bad'); return false; }
      const next = spendResource(c, cd, `Incanalare divinità: ${what}`);
      if (!next) { toast('Nessun uso di Incanalare divinità rimasto. Recuperane uno con un riposo breve.', 'bad'); return false; }
      set(() => next);
      return true;
    },
    invoke: () => {
      if (!canDuplicate) return;
      set((x) => withLog({ ...x, state: { ...x.state, duplicateActive: true, resources: { ...x.state.resources, channelDivinity: cd.used + 1 } } }, { type: 'feature', text: 'Invocare duplicità: 1 minuto.', undo: { t: 'rest', snapshot: x.state } }));
    },
    finish: (self: boolean) => set((x) => {
      const ended = { ...x, state: { ...x.state, duplicateActive: false } };
      return withLog(self ? heal(ended, d, d.level) : ended, { type: 'feature', text: `Duplicato terminato.${d.level >= 17 && !self ? ` Puoi curare una creatura entro 1,5 m dalla copia di ${d.level} PF.` : ''}` });
    }),
  };
}

export function ChannelPanel(props: TabProps) {
  const { c, d, set } = props;
  const damage = useDamageRoll();
  const { cd, spend } = useChannel(props);
  const [turn, setTurn] = useState(false);
  if (!cd) return null;
  const n = divineSparkDice(d.level), off = cd.used >= cd.max || !!d.actionsBlocked;
  return (
    <Panel title="Incanalare divinità" className="incanalare" actions={<ResourcePips r={cd} set={set} />}>
      <p className="muted">{cd.max - cd.used} usi su {cd.max}. CD {d.spellDc}. Uno torna con il riposo breve, tutti con il lungo.</p>
      <div className="row">
        <button className="btn" disabled={off} onClick={() => { if (spend('Scintilla divina')) damage('Scintilla divina', `${n}d8+${d.mods.wis}`, 'PF o danni', `Cura, oppure danni necrotici o radiosi: TS Costituzione CD ${d.spellDc} dimezza`); }}>Scintilla divina ({n}d8{fmt(d.mods.wis)})</button>
        <button className="btn" disabled={off} onClick={() => setTurn(true)}>Scacciare non morti</button>
      </div>
      {turn && <TurnUndeadDialog c={c} d={d} set={set} onClose={() => setTurn(false)} />}
    </Panel>
  );
}

export function InterventionPanel({ c, d, set }: TabProps) {
  const [wish, setWish] = useState(false);
  const di = d.resources.find((r) => r.key === 'divineIntervention');
  if (!di) return null;
  return (
    <Panel title="Intervento divino" actions={<ResourcePips r={di} set={set} />}>
      <p className="muted">Per una magia preparata scegli «Lancia». Per le altre apri «Tutti» nel Grimorio e scegli «Intervento divino». Fino al 5º livello, senza slot né materiali. Torna con il riposo lungo.</p>
      {c.state.diLockRests > 0 && <div className="alert warn">Dopo Desiderio: mancano {c.state.diLockRests} riposi lunghi.</div>}
      {d.level >= 20 && <button className="btn magic" disabled={c.state.diLockRests > 0 || di.used >= di.max || !d.canCast.ok} onClick={() => setWish(true)}>Desiderio (Intervento divino superiore)</button>}
      {wish && <WishDialog c={c} d={d} set={set} onClose={() => setWish(false)} />}
    </Panel>
  );
}

export function OtherResources({ c, d, set }: TabProps) {
  const damage = useDamageRoll();
  const fate = d.resources.find((r) => r.key === 'fate');
  const others = d.resources.filter((r) => r.key !== 'channelDivinity' && r.key !== 'divineIntervention');
  if (!others.length) return null;
  return (
    <Panel title="Altre risorse">
      <div className="list">{others.map((r) => <div key={r.key} className="li"><span className="grow"><strong>{r.label}</strong>{r.note && <><br /><small className="muted">{r.note}</small></>}</span>
        {r.key === 'fate' && fate && <button className="btn small" disabled={!!fate.used} onClick={() => { const next = spendResource(c, fate, 'Dono del Fato'); if (next) { set(() => next); damage('Dono del Fato', '2d4', 'da aggiungere o sottrarre'); } }}>Tira 2d4</button>}
        <ResourcePips r={r} set={set} /></div>)}</div>
    </Panel>
  );
}

export function DomainFeatures({ c, d, set }: TabProps) {
  const subF = d.features.filter((f) => f.origin === 'subclass');
  const sc = subclassById(c.subclassId);
  return (
    <Panel title={sc ? `Privilegi del ${sc.name.it}` : 'Privilegi del Dominio'}>
      {subF.length ? <div className="list">{subF.map((f) => <FeatureCard key={f.id} f={f} c={c} set={set} compact />)}</div> : <p className="muted">I privilegi del Dominio arrivano al 3º livello.</p>}
    </Panel>
  );
}

/** Classe, specie, talenti e ciò che arriverà. */
export function FeaturesSection({ c, d, set }: TabProps) {
  const sc = subclassById(c.subclassId) ?? SUBCLASSES.find((s) => s.id === c.subclassId);
  const featF = d.features.filter((f) => f.origin === 'feat');
  const locked = [
    ...CLERIC.features.filter((f) => f.level > d.level).map((f) => ({ name: f.name.it, lvl: f.level })),
    ...(sc ? sc.features.filter((f) => subclassUnlockLevel(sc, f.level) > d.level).map((f) => ({ name: f.name.it, lvl: subclassUnlockLevel(sc, f.level) })) : []),
  ].sort((a, b) => a.lvl - b.lvl);
  return (
    <div className="colonne">
      <Panel title="Capacità di classe"><div className="list">{d.features.filter((f) => f.origin === 'class').map((f) => <FeatureCard key={f.id} f={f} c={c} set={set} compact />)}</div></Panel>
      <Panel title="Tratti della specie"><div className="list">{d.speciesTraits.map((t) => <TraitCard key={t.id} t={t} />)}</div></Panel>
      {featF.length > 0 && (
        <Panel title="Talenti">
          {miInstances(c).length > 0 && <div className="stack">{miInstances(c).map((i) => <MagicInitiateCard key={i.key} c={c} set={set} instKey={i.key} />)}</div>}
          <div className="list">{featF.map((f) => <FeatureCard key={f.id} f={f} compact />)}</div>
        </Panel>
      )}
      {c.background?.kind === 'custom' && c.background.custom.otherFeatures && <Panel title="Altre capacità del background"><RichText text={c.background.custom.otherFeatures} /></Panel>}
      {locked.length > 0 && <Panel title="Ai prossimi livelli"><div className="list">{locked.map((l) => <div key={l.name} className="li locked"><span className="grow">{l.name}</span><span className="muted">livello {l.lvl}</span></div>)}</div></Panel>}
    </div>
  );
}
