// Sezioni della scheda. Ogni valore arriva dal motore (derive, checks, combat): la UI non calcola regole.
import { useState } from 'react';
import { ABILITIES, type Ability } from '../../types';
import { CLERIC, COMBAT_ACTIONS, CONDITIONS, DAMAGE_TYPES, SKILLS, SPELL_BY_ID, SUBCLASSES, abilityName, abilityShort, languageName, skillName, subclassById } from '../../data';
import { backgroundOf, fmt, ftToM, spellNumbers, subclassUnlockLevel } from '../../rules/engine';
import { heal, damagePhrase, deathSave, divineSparkDice, revive, setCondition, setExhaustion, turnUndead } from '../../rules/combat';
import { castWishWithDivineIntervention } from '../../rules/spells';
import { miInstances } from '../../rules/magicInitiate';
import { withLog } from '../../rules/rest';
import { armorTrainingName } from '../../rules/names';
import { SCROLL } from '../../state/defaults';
import { MASK_IMG, MASK_INFO } from '../portrait/Portrait';
import { useStore } from '../../state/store';
import { formatRoute } from '../../state/router';
import { FeatureCard, ProgressionTable, TraitCard } from '../shared';
import { MagicInitiateCard } from '../spells/MagicInitiate';
import { Modal, Panel, RichText, Stepper, useD20, useDamageRoll } from '../ui';
import { Icon, type IconName } from '../art/Icon';
import { hasIcon } from '../art/icons';
import { d as die } from '../../rules/dice';
import { ResourcePips, SlotBoard, spendResource } from './actions';
import { LogTab, NotesTab, StoryTab } from './TabsB';
import type { TabProps } from './Sheet';

const typeIt = (t: string) => (DAMAGE_TYPES[t] ?? t).toLowerCase();
/** «contundenti», «da veleno»: la frase del manuale senza la parola «danni». */
const typePl = (t: string) => damagePhrase(t).slice(6);
const ABILITY_ICON: Record<Ability, IconName> = { str: 'forza', dex: 'destrezza', con: 'costituzione', int: 'intelligenza', wis: 'saggezza', cha: 'carisma' };
const LOG_ICON: Record<string, IconName> = { spell: 'magia', slot: 'slot', rest: 'riposobreve', feature: 'incanalare', hp: 'pf', resource: 'dadovita', condition: 'attenzione', note: 'registro' };
const DmgIcon = ({ t, size = 18 }: { t: string; size?: number }) => (hasIcon(t) ? <Icon name={t} size={size} className={`dmg dmg-${t}`} /> : null);

function BlockedNotice({ reason }: { reason: string | null }) {
  return reason ? <div className="alert err" role="alert">{reason}</div> : null;
}

/* ---------------- Panoramica ---------------- */
export function OverviewSection({ c, d, set, onRest }: TabProps & { onRest: (k: 'short' | 'long') => void }) {
  const roll = useD20(c, d);
  const damage = useDamageRoll();
  const sc = subclassById(c.subclassId);
  const bg = backgroundOf(c);
  const cd = d.resources.find((r) => r.key === 'channelDivinity');
  const skill = (id: string) => d.skills.find((s) => s.id === id)!;
  const facts: [IconName, string, string][] = [
    ['classe', 'Dominio', sc ? `${sc.name.it}${d.level < 3 ? ' (dal 3º livello)' : ''}` : 'Inganno dal 3º livello'],
    ['background', 'Background', bg?.name ?? '—'],
    ['divinita', 'Divinità', c.deity.name ? `${c.deity.name}${c.deity.title ? `, ${c.deity.title}` : ''}` : '—'],
    ['transmutation', 'Allineamento', c.alignment],
    ['percezione', 'Sensi', `Scurovisione ${ftToM(d.darkvisionFt)}, Percezione passiva ${d.passivePerception}`],
    ['ca', 'Difese', [...d.defenses.resistances.map((t) => `resistenza: ${typeIt(t)}`), ...d.defenses.immunities.map((t) => `immunità: ${typeIt(t)}`), ...d.defenses.vulnerabilities.map((t) => `vulnerabilità: ${typeIt(t)}`)].join(', ') || '—'],
  ];
  return (
    <div className="stack">
      <BlockedNotice reason={d.actionsBlocked} />
      <div className="plates" role="group" aria-label="Caratteristiche">
        {ABILITIES.map((a) => (
          <div key={a} className="plate">
            <button className="plate-main" onClick={() => roll(`Prova di ${abilityName(a)}`, { kind: 'check', ability: a })}>
              <Icon name={ABILITY_ICON[a]} size={30} />
              <span className="plate-name">{abilityName(a)}</span>
              <span className="plate-mod">{fmt(d.mods[a])}</span>
              <span className="plate-score">{d.scores[a].total}<span className="sr-only"> di punteggio, tira la prova</span></span>
            </button>
            <button className={`plate-save ${d.saves[a].proficient ? 'pro' : ''}`} onClick={() => roll(`Tiro salvezza su ${abilityName(a)}`, { kind: 'save', ability: a })}>
              <span aria-hidden="true">TS</span><span className="sr-only">Tiro salvezza su {abilityName(a)}{d.saves[a].proficient ? ', con competenza' : ''}</span> <b>{fmt(d.saves[a].bonus)}</b>
            </button>
          </div>
        ))}
      </div>

      <div className="grid due">
        <Panel title="Attacchi" icon="attacco">
          <div className="righe">
            {d.attacks.map((a) => (
              <div key={a.key} className="riga">
                <DmgIcon t={a.damageType} size={22} />
                <span className="grow"><strong>{a.name}</strong><small>Danni {typePl(a.damageType)}{a.notes.length ? `. ${a.notes[0]}` : ''}</small></span>
                <button className="btn small" disabled={!!d.actionsBlocked} onClick={() => roll(`Attacco con ${a.name}`, { kind: 'attack', ability: a.ability, bonus: a.bonus })}>Attacca {fmt(a.bonus)}</button>
                <button className="btn small mono" disabled={!!d.actionsBlocked} onClick={() => damage(a.name, a.damage, damagePhrase(a.damageType))}>{a.damage}<span className="sr-only"> danni con {a.name}</span></button>
              </div>
            ))}
            <div className="riga">
              <Icon name="magia" size={22} className="viola" />
              <span className="grow"><strong>Attacco con incantesimo</strong><small>CD dei tiri salvezza {d.spellDc}</small></span>
              <button className="btn small magic" disabled={!d.canCast.ok} onClick={() => roll('Attacco con incantesimo', { kind: 'attack', ability: 'wis', bonus: d.spellAttack })}>Attacca {fmt(d.spellAttack)}</button>
            </div>
          </div>
        </Panel>
        <Panel title="Prove frequenti" icon="d20">
          <div className="prove">
            {['perception', 'insight', 'stealth', 'deception', 'persuasion', 'religion'].map((id) => (
              <button key={id} className={skill(id).proficient ? 'pro' : ''} onClick={() => roll(skill(id).name, { kind: 'check', ability: skill(id).ability, skillId: id })}>
                <span>{skill(id).name}</span><b>{fmt(skill(id).bonus)}</b>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Risorse principali" icon="slot">
        <div className="row solo-telefono" style={{ marginBottom: 'var(--s4)' }}>
          <button className="btn small grow" onClick={() => onRest('short')} disabled={d.dead}><Icon name="riposobreve" size={18} />Riposo breve</button>
          <button className="btn small grow" onClick={() => onRest('long')} disabled={d.dead}><Icon name="riposolungo" size={18} />Riposo lungo</button>
        </div>
        <SlotBoard c={c} d={d} set={set} />
        <div className="righe" style={{ marginTop: 'var(--s4)' }}>
          {cd && <div className="riga"><Icon name="incanalare" size={22} /><span className="grow"><strong>Incanalare divinità</strong><small>1 uso con il riposo breve, tutti con il lungo</small></span><ResourcePips r={cd} set={set} /></div>}
          <div className="riga"><Icon name="dadovita" size={22} /><span className="grow"><strong>Dadi Vita</strong><small>d{d.hitDice.die} {fmt(d.mods.con)} ciascuno, si spendono nel riposo breve</small></span><span className="mono grande">{d.hitDice.total - c.state.hitDiceSpent}/{d.hitDice.total}</span></div>
          <button className={`riga ispira ${c.state.inspiration ? 'on' : ''}`} onClick={() => set((x) => withLog({ ...x, state: { ...x.state, inspiration: !x.state.inspiration } }, { type: 'resource', text: x.state.inspiration ? 'Ispirazione eroica usata.' : 'Ispirazione eroica ottenuta.' }))} aria-pressed={c.state.inspiration}>
            <Icon name="ispirazione" size={22} /><span className="grow"><strong>Ispirazione eroica</strong><small>{c.state.inspiration ? 'Disponibile: tocca per usarla' : 'Tocca quando la ricevi'}</small></span>
          </button>
        </div>
      </Panel>

      <div className="grid due">
        <Panel title="Ultime azioni" icon="registro">
          {c.log.length === 0 ? <p className="muted">Nessuna azione registrata. Lanci, danni e riposi compariranno qui.</p> : (
            <ol className="cronaca">{c.log.slice(0, 5).map((l) => <li key={l.id}><Icon name={LOG_ICON[l.type] ?? 'registro'} size={18} /><span className="grow">{l.text}</span><time className="mono">{new Date(l.ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</time></li>)}</ol>
          )}
        </Panel>
        <Panel title="Identità" icon="identita">
          <dl className="fatti">{facts.map(([ic, k, v]) => <div key={k}><dt><Icon name={ic} size={18} />{k}</dt><dd>{v}</dd></div>)}</dl>
        </Panel>
      </div>
    </div>
  );
}

/* ---------------- Caratteristiche ---------------- */
export function AbilitiesSection({ c, d }: TabProps) {
  const roll = useD20(c, d);
  const dwarf = d.resistances.includes('poison');
  return (
    <div className="grid tre">
      {ABILITIES.map((a: Ability) => {
        const s = d.scores[a];
        const from = [`base ${s.base}`, s.background ? `background +${s.background}` : '', s.feats ? `talenti +${s.feats}` : ''].filter(Boolean).join(', ');
        return (
          <section key={a} className="panel carta-car" aria-labelledby={`ab-${a}`}>
            <header>
              <Icon name={ABILITY_ICON[a]} size={38} />
              <div className="grow"><h2 id={`ab-${a}`}>{abilityName(a)}</h2><small className="muted">{from}</small></div>
              <span className="punteggio mono"><span className="sr-only">Punteggio </span>{s.total}</span>
            </header>
            <div className="doppio">
              <button className="stat clickable" onClick={() => roll(`Prova di ${abilityName(a)}`, { kind: 'check', ability: a })}>
                <span className="lbl">Prova<span className="sr-only"> di {abilityName(a)}</span></span><span className="val">{fmt(d.mods[a])}</span>
              </button>
              <button className={`stat clickable ${d.saves[a].proficient ? 'pro' : ''}`} onClick={() => roll(`Tiro salvezza su ${abilityName(a)}`, { kind: 'save', ability: a })}>
                <span className="lbl">Tiro salvezza<span className="sr-only"> su {abilityName(a)}</span></span><span className="val">{fmt(d.saves[a].bonus)}</span>
              </button>
            </div>
            {d.skills.some((k) => k.ability === a) && (
              <div className="prove strette">
                {d.skills.filter((k) => k.ability === a).map((k) => (
                  <button key={k.id} className={k.proficient ? 'pro' : ''} onClick={() => roll(k.name, { kind: 'check', ability: k.ability, skillId: k.id })}><span>{k.name}</span><b>{fmt(k.bonus)}</b></button>
                ))}
              </div>
            )}
            {a === 'con' && dwarf && <button className="btn small" onClick={() => roll('TS Costituzione contro avvelenato', { kind: 'save', ability: 'con', vsPoisoned: true })}><Icon name="poisoned" size={16} />TS contro avvelenato (vantaggio)</button>}
            {(a === 'str' || a === 'dex') && d.armorUntrained && <p className="badge warn">Svantaggio: armatura senza addestramento</p>}
          </section>
        );
      })}
    </div>
  );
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
      <Panel title="Abilità" icon="d20" actions={<><span className="muted">Percezione passiva <strong className="mono">{d.passivePerception}</strong></span><button className={`btn small ${edit ? 'on' : ''}`} aria-pressed={edit} onClick={() => setEdit(!edit)}>Competenze da altre fonti</button></>}>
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
      <Panel title="Armi, armature, strumenti e lingue" icon="tool">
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

export function CombatSection({ c, d, set }: TabProps) {
  const roll = useD20(c, d);
  const damage = useDamageRoll();
  const { toast } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const cur = Math.min(c.state.hpCurrent, d.hpMax);
  const ds = c.state.deathSaves;
  const damageRoll = (label: string, expr: string, type: string) => damage(label, expr, damagePhrase(type));
  const cantrips = c.cantrips.map((id) => SPELL_BY_ID.get(id)).filter((s) => s && (s.damage.length || s.attack));
  const byAction = (k: RegExp) => d.features.filter((f) => f.action && k.test(f.action.it));
  const act = COMBAT_ACTIONS.find((a) => a.id === open);
  return (
    <div className="stack">
      <BlockedNotice reason={d.actionsBlocked} />
      {cur === 0 && !d.dead && (
        <Panel title="Tiri salvezza contro morte" icon="teschio" className="morte">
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
          <p className="muted" style={{ marginTop: 'var(--s3)' }}><small>10 o più: successo. 20 naturale: recuperi 1 PF. 1 naturale: due fallimenti. Tre successi: stabile. Tre fallimenti: morte.{d.exhaustion.level ? ` L'indebolimento toglie ${d.exhaustion.d20Penalty}.` : ''}</small></p>
        </Panel>
      )}
      {d.dead && (
        <Panel title="Personaggio morto" icon="teschio" className="morte">
          <p>Se il DM riporta in vita il personaggio (ad esempio con un incantesimo), registralo qui.</p>
          <button className="btn" onClick={() => set((x) => revive(x, { hp: 1 }))}>Riporta in vita con 1 PF</button>
        </Panel>
      )}
      <Panel title="Attacchi e danni" icon="attacco">
        <div className="scroll-x">
          <table className="tbl attacchi">
            <thead><tr><th>Attacco</th><th>Tiro per colpire</th><th>Danni</th><th>Note</th></tr></thead>
            <tbody>
              {d.attacks.map((a) => (
                <tr key={a.key}>
                  <td><strong>{a.name}</strong></td>
                  <td><button className="btn small mono" disabled={!!d.actionsBlocked} onClick={() => roll(`Attacco: ${a.name}`, { kind: 'attack', ability: a.ability, bonus: a.bonus })}>{fmt(a.bonus)}<span className="sr-only"> per colpire con {a.name}</span></button></td>
                  <td><span className="danno"><button className="btn small mono" disabled={!!d.actionsBlocked} onClick={() => damageRoll(a.name, a.damage, a.damageType)}>{a.damage}</button><DmgIcon t={a.damageType} />{typePl(a.damageType)}</span></td>
                  <td><small>{a.notes.join('. ')}</small>{d.divineStrikeDice && <button className="btn small" style={{ marginLeft: 6 }} onClick={() => damageRoll('Colpo divino', d.divineStrikeDice!, 'radiant')}>Colpo divino +{d.divineStrikeDice}</button>}</td>
                </tr>
              ))}
              {cantrips.map((s) => {
                const n = spellNumbers(s!, 0, d.level, d.mods.wis, d.potentSpellcasting);
                return (
                  <tr key={s!.id}>
                    <td><strong>{s!.name.it}</strong> <small className="muted">trucchetto</small></td>
                    <td>{s!.attack ? <button className="btn small mono" disabled={!d.canCast.ok} onClick={() => roll(s!.name.it, { kind: 'attack', ability: 'wis', bonus: d.spellAttack })}>{fmt(d.spellAttack)}<span className="sr-only"> per colpire con {s!.name.it}</span></button> : <span className="mono">TS {s!.saves.map((a) => abilityShort(a)).join('/')} CD {d.spellDc}</span>}</td>
                    <td>{n.damage.map((x, i) => <span key={i} className="danno"><button className="btn small mono" disabled={!d.canCast.ok} onClick={() => damageRoll(s!.name.it, x.text, x.type)}>{x.text}</button>{s!.id==='toll-the-dead' && <button className="btn small mono" disabled={!d.canCast.ok} onClick={()=>damageRoll(s!.name.it,x.text.replace('d8','d12'),x.type)}>Ferito · {x.text.replace('d8','d12')}</button>}<DmgIcon t={x.type} />{typePl(x.type)}</span>)}</td>
                    <td><small>{s!.range.it}{d.potentSpellcasting ? '. Incantesimi potenti' : ''}{d.potentVitalityTempHp ? `: dopo il lancio puoi dare ${d.potentVitalityTempHp} PF temporanei (Magia)` : ''}</small></td>
                  </tr>
                );
              })}
              <tr>
                <td><strong>Colpo senz'armi</strong></td>
                <td><button className="btn small mono" disabled={!!d.actionsBlocked} onClick={() => roll('Colpo senz\'armi', { kind: 'attack', ability: 'str', bonus: d.mods.str + d.pb })}>{fmt(d.mods.str + d.pb)}<span className="sr-only"> per colpire senz'armi</span></button></td>
                <td><span className="danno"><span className="mono">{Math.max(0, 1 + d.mods.str)}</span><DmgIcon t="bludgeoning" />contundenti</span></td><td><small>1 + modificatore di Forza</small></td>
              </tr>
            </tbody>
          </table>
        </div>
        {d.attacks.length === 0 && <p className="muted" style={{ marginTop: 'var(--s2)' }}>Nessuna arma equipaggiata. <a href={formatRoute({ name: 'sheet', id: c.id, section: 'inventario' })}>Scegline una dall'inventario</a>.</p>}
      </Panel>

      <Panel title="Il tuo turno" icon="combattimento">
        <p className="muted">Un'azione, un'azione bonus se qualcosa te la concede, il movimento ({ftToM(d.speedFt)}) e una reazione per round. Tocca un'azione per leggere la regola.</p>
        <div className="azioni">
          {COMBAT_ACTIONS.filter((a) => a.id !== 'opportunity-attacks').map((a) => <button key={a.id} onClick={() => setOpen(a.id)}>{hasIcon(a.icon) && <Icon name={a.icon} size={26} />}<span>{a.it}</span></button>)}
        </div>
        <div className="grid tre" style={{ marginTop: 'var(--s5)' }}>
          <div><h3>Privilegi con un'azione</h3><ul className="puliti">{byAction(/^Azione(?! bonus)/).map((f) => <li key={f.id}>{f.name.it}</li>)}</ul></div>
          <div><h3>Azioni bonus</h3><ul className="puliti">{byAction(/Azione bonus/i).map((f) => <li key={f.id}>{f.name.it}</li>)}{d.speciesTraits.filter((t) => /Azione bonus/i.test(t.action?.it ?? '')).map((t) => <li key={t.id}>{t.name.it}</li>)}<li>Incantesimi con tempo di lancio azione bonus</li></ul></div>
          <div><h3>Reazioni</h3><ul className="puliti"><li><button className="link" onClick={() => setOpen('opportunity-attacks')}>Attacco di opportunità</button></li>{byAction(/Reazione/i).map((f) => <li key={f.id}>{f.name.it}</li>)}<li>Incantesimi con tempo di lancio reazione</li></ul></div>
        </div>
      </Panel>

      <Panel title="Condizioni" icon="attenzione" actions={<div className="row"><span className="muted">Indebolimento</span><Stepper value={c.state.exhaustion} min={0} max={6} label="Indebolimento" onChange={(v) => set((x) => setExhaustion(x, v))} /></div>}>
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
      <Modal open={!!act} onClose={() => setOpen(null)} title={act?.it ?? ''} wide>{act && <RichText text={act.text.it} />}</Modal>
    </div>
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

export function ResourcesSection({ c, d, set, onRest }: TabProps & { onRest: (k: 'short' | 'long') => void }) {
  const { toast } = useStore();
  const damage = useDamageRoll();
  const [turn, setTurn] = useState(false);
  const [wish, setWish] = useState(false);
  const cd = d.resources.find((r) => r.key === 'channelDivinity');
  const di = d.resources.find((r) => r.key === 'divineIntervention');
  const sparkN = divineSparkDice(d.level);
  const spendCd = (what: string) => {
    if (!cd) return false;
    if (d.actionsBlocked) { toast(d.actionsBlocked, 'bad'); return false; }
    const next = spendResource(c, cd, `Incanalare divinità: ${what}`);
    if (!next) { toast('Nessun uso di Incanalare divinità rimasto. Recuperane uno con un riposo breve.', 'bad'); return false; }
    set(() => next);
    return true;
  };
  const finishDuplicate=(self:boolean)=>{
    set(x=>{
      const ended={...x,state:{...x.state,duplicateActive:false}};
      return withLog(self?heal(ended,d,d.level):ended,{type:'feature',text:'Duplicato terminato.'+(d.level>=17 && !self?' Puoi curare una creatura entro 1,5 m dalla copia di '+d.level+' PF.':'')});
    });
  };
  const classF = d.features.filter((f) => f.origin === 'class');
  const subF = d.features.filter((f) => f.origin === 'subclass');
  const featF = d.features.filter((f) => f.origin === 'feat');
  const sc = subclassById(c.subclassId) ?? SUBCLASSES.find((s) => s.id === c.subclassId);
  const locked = [
    ...CLERIC.features.filter((f) => f.level > d.level).map((f) => ({ name: f.name.it, lvl: f.level })),
    ...(sc ? sc.features.filter((f) => subclassUnlockLevel(sc, f.level) > d.level).map((f) => ({ name: f.name.it, lvl: subclassUnlockLevel(sc, f.level) })) : []),
  ].sort((a, b) => a.lvl - b.lvl);
  const fate=d.resources.find(r=>r.key==='fate');
  const others = d.resources.filter((r) => r.key !== 'channelDivinity' && r.key !== 'divineIntervention');
  return (
    <div className="stack">
      <div className="grid g2">
        <Panel title="Riposi e Dadi Vita" icon="riposobreve">
          <p><strong className="mono" style={{ fontSize: 'var(--step-3)' }}>{d.hitDice.total - c.state.hitDiceSpent}/{d.hitDice.total}</strong> Dadi Vita (d{d.hitDice.die} {fmt(d.mods.con)} ciascuno)</p>
          <p className="muted">Riposo breve: spendi Dadi Vita e recuperi 1 uso di Incanalare divinità. Riposo lungo: recuperi tutto e togli 1 livello di indebolimento.</p>
          <div className="row"><button className="btn" onClick={() => onRest('short')} disabled={d.dead}><Icon name="riposobreve" size={18} />Riposo breve</button><button className="btn" onClick={() => onRest('long')} disabled={d.dead}><Icon name="riposolungo" size={18} />Riposo lungo</button></div>
        </Panel>
        {cd && (
          <Panel title="Incanalare divinità" icon="incanalare" actions={<ResourcePips r={cd} set={set} />}>
            <p className="muted">{cd.max - cd.used} usi su {cd.max}. CD {d.spellDc}. Uno torna con il riposo breve, tutti con il lungo.</p>
            <BlockedNotice reason={d.actionsBlocked} />
            <div className="row">
              <button className="btn" disabled={cd.used >= cd.max || !!d.actionsBlocked} onClick={() => {
                if (!spendCd('Scintilla divina')) return;
                damage('Scintilla divina', `${sparkN}d8+${d.mods.wis}`, 'PF o danni', `Cura, oppure danni necrotici o radiosi: TS Costituzione CD ${d.spellDc} dimezza`);
              }}>Scintilla divina ({sparkN}d8{fmt(d.mods.wis)})</button>
              <button className="btn" disabled={cd.used >= cd.max || !!d.actionsBlocked} onClick={() => setTurn(true)}>Scacciare non morti</button>
              {d.level>=3 && !c.state.duplicateActive && <button className="btn" disabled={cd.used>=cd.max || !!d.actionsBlocked} onClick={()=>{
                set(x=>withLog({...x,state:{...x.state,duplicateActive:true,resources:{...x.state.resources,channelDivinity:cd.used+1}}},{type:'feature',text:'Invocare duplicità · 1 minuto',undo:{t:'rest',snapshot:x.state}}));
              }}>Invocare duplicità</button>}
              {c.state.duplicateActive && <div className="stack">
                <strong>Duplicato attivo · 1 minuto, senza concentrazione</strong>
                <span>Puoi lanciare dalla copia usando i tuoi sensi. Azione bonus per spostarla di 9 m entro 36 m da te.{d.level>=6?' Puoi scambiare posizione quando la crei o la muovi.':''}</span>
                {d.level>=17 && <span>Vantaggio per il gruppo contro bersagli entro 1,5 m dalla copia. Quando termina puoi curare te o una creatura entro 1,5 m dalla copia.</span>}
                <div className="row"><button className="btn small" onClick={()=>finishDuplicate(false)}>Termina duplicato</button>
                {d.level>=17 && <button className="btn small" onClick={()=>finishDuplicate(true)}>Termina e curami · {d.level} PF</button>}</div>
              </div>}
            </div>
          </Panel>
        )}
        {di && (
          <Panel title="Intervento divino" icon="classe" actions={<ResourcePips r={di} set={set} />}>
            <p className="muted">In Magia scegli «Lancia» per una magia preparata. Per le altre apri «Tutti i disponibili» e scegli «Intervento divino». Fino al 5º livello, senza slot né materiali. Torna con il riposo lungo.</p>
            {c.state.diLockRests > 0 && <div className="alert warn">Dopo Desiderio: mancano {c.state.diLockRests} riposi lunghi.</div>}
            {d.level >= 20 && <button className="btn magic" disabled={c.state.diLockRests > 0 || di.used >= di.max || !d.canCast.ok} onClick={() => setWish(true)}>Desiderio (Intervento divino superiore)</button>}
          </Panel>
        )}
        {others.length > 0 && (
          <Panel title="Altre risorse" icon="dadovita">
            <div className="list">{others.map((r) => <div key={r.key} className="li"><span className="grow"><strong>{r.label}</strong>{r.note && <><br /><small className="muted">{r.note}</small></>}</span>{r.key==='fate' && fate && <button className="btn small" disabled={!!fate.used} onClick={()=>{
              const next=spendResource(c,fate,'Dono del Fato');
              if(next){set(()=>next);damage('Dono del Fato','2d4','da aggiungere o sottrarre');}
            }}>Tira 2d4</button>}<ResourcePips r={r} set={set} /></div>)}</div>
          </Panel>
        )}
      </div>
      <Panel title="Capacità di classe" icon="classe"><div className="list">{classF.map((f) => <FeatureCard key={f.id} f={f} c={c} set={set} compact />)}</div></Panel>
      <Panel title={sc ? sc.name.it : 'Dominio'} icon="illusion">
        {subF.length ? <div className="list">{subF.map((f) => <FeatureCard key={f.id} f={f} c={c} set={set} compact />)}</div> : <p className="muted">{d.level < 3 ? 'I privilegi del Dominio arrivano al 3º livello.' : 'Nessun Dominio scelto.'}</p>}
      </Panel>
      <Panel title="Tratti della specie" icon="specie"><div className="list">{d.speciesTraits.map((t) => <TraitCard key={t.id} t={t} />)}</div></Panel>
      {featF.length > 0 && (
        <Panel title="Talenti" icon="competenza">
          {miInstances(c).length > 0 && <div className="stack" style={{ marginBottom: 'var(--s3)' }}>{miInstances(c).map((i) => <MagicInitiateCard key={i.key} c={c} set={set} instKey={i.key} />)}</div>}
          <div className="list">{featF.map((f) => <FeatureCard key={f.id} f={f} compact />)}</div>
        </Panel>
      )}
      {c.background?.kind === 'custom' && c.background.custom.otherFeatures && <Panel title="Altre capacità del background"><RichText text={c.background.custom.otherFeatures} /></Panel>}
      {locked.length > 0 && (
        <Panel title="Ai prossimi livelli" icon="livello">
          <div className="list">{locked.map((l) => <div key={l.name} className="li locked"><span className="grow">{l.name}</span><span className="badge">Livello {l.lvl}</span></div>)}</div>
        </Panel>
      )}
      <details className="panel"><summary>Progressione del chierico dal 1º al 20º livello</summary><div style={{ marginTop: 'var(--s3)' }}><ProgressionTable c={c} /></div></details>
      <LogTab c={c} d={d} set={set} />
      {turn && <TurnUndeadDialog c={c} d={d} set={set} onClose={() => setTurn(false)} />}
      {wish && <WishDialog c={c} d={d} set={set} onClose={() => setWish(false)} />}
    </div>
  );
}

/* ---------------- Storia ---------------- */
const VOLTI = { anziano: 'Con gli anziani', mercante: 'Con i mercanti', guerriero: 'Con i guerrieri', devoto: 'Con i religiosi' };

export function StorySection({ c, d, set }: TabProps) {
  const isVithangor = c.backstory.trim().startsWith(SCROLL.tagline);
  return (
    <div className="stack">
      {isVithangor && (
        <details className="panel narrative cronaca-lunga" open>
          <summary><span>Cronaca di {c.name}</span></summary>
          <p className="muted" style={{ fontStyle: 'italic', marginTop: 'var(--s3)' }}>{SCROLL.tagline}</p>
          <div className="cronaca-corpo">
            <div>
              {SCROLL.chapters.map((ch: { title: string; paragraphs: string[] }) => (
                <section key={ch.title}>
                  <h3>{ch.title}</h3>
                  {ch.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                </section>
              ))}
              <p style={{ fontStyle: 'italic' }}>{SCROLL.quote}</p>
            </div>
            <ul className="volti" aria-label="Le maschere di Vithangor">
              {(['anziano', 'mercante', 'guerriero', 'devoto'] as const).map((m) => (
                <li key={m}><img src={MASK_IMG[m]} alt="" loading="lazy" /><span><strong>{VOLTI[m]}</strong><small>{MASK_INFO[m].role}</small></span></li>
              ))}
            </ul>
          </div>
        </details>
      )}
      <StoryTab c={c} d={d} set={set} />
      <NotesTab c={c} d={d} set={set} />
    </div>
  );
}
