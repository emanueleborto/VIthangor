import { ABILITIES, type Ability } from '../../types';
import { abilityName, abilityShort, speciesById, subclassById } from '../../data';
import { backgroundOf, fmt, ftToM } from '../../rules/engine';
import { milestones } from '../../state/vithangor';
import { ProgressionTable } from '../shared';
import { useAction } from '../Actions';
import { useD20 } from '../ui';
import { ProficienciesSection } from '../sheet/sections';
import { Backup } from '../settings/Backup';
import { Privilegi } from './Privilegi';
import { CharacterStudy } from './CharacterStudy';
import { Head, Num, type PageProps } from './parts';

function Abilities({ c, d }: PageProps) {
  const roll = useD20(c, d);
  return (
    <section className="car-tavola" id="caratteristiche" aria-labelledby="car-t">
      <div className="sez-testa"><h2 id="car-t">Caratteristiche</h2><p>Tocca un numero per tirare. Il punto rosso segna la competenza.</p></div>
      <div className="car-griglia">
        {ABILITIES.map((a: Ability) => {
          const s = d.scores[a], from = [`base ${s.base}`, s.background ? `background +${s.background}` : '', s.feats ? `talenti +${s.feats}` : ''].filter(Boolean).join(', ');
          return (
            <section key={a} className="car" aria-labelledby={`ab-${a}`}>
              <h3 id={`ab-${a}`}>{abilityName(a)}</h3>
              <button className="car-num" aria-label={`Prova di ${abilityName(a)} ${fmt(d.mods[a])}`} onClick={() => roll(`Prova di ${abilityName(a)}`, { kind: 'check', ability: a })}><Num v={fmt(d.mods[a])} /></button>
              <p className="car-da"><b>{s.total}</b><span>{from}</span></p>
              <ul>
                <li><button className={d.saves[a].proficient ? 'pro' : ''} onClick={() => roll(`Tiro salvezza su ${abilityName(a)}`, { kind: 'save', ability: a })}><span>Tiro salvezza<span className="sr-only"> su {abilityName(a)}{d.saves[a].proficient ? ', con competenza' : ''}</span></span><b>{fmt(d.saves[a].bonus)}</b></button></li>
                {d.skills.filter((k) => k.ability === a).map((k) => <li key={k.id}><button className={k.proficient ? 'pro' : ''} onClick={() => roll(k.name, { kind: 'check', ability: k.ability, skillId: k.id })}><span>{k.name}</span><b>{fmt(k.bonus)}</b></button></li>)}
                {a === 'con' && d.resistances.includes('poison') && <li><button onClick={() => roll('TS Costituzione contro avvelenato', { kind: 'save', ability: 'con', vsPoisoned: true })}><span>Contro avvelenato, con vantaggio</span><b>{fmt(d.saves.con.bonus)}</b></button></li>}
              </ul>
              {(a === 'str' || a === 'dex') && d.armorUntrained && <p className="avviso">Svantaggio: armatura senza addestramento</p>}
            </section>
          );
        })}
      </div>
    </section>
  );
}

export function Personaggio(props: PageProps) {
  const { c, d } = props;
  const act = useAction();
  const sc = subclassById(c.subclassId);
  return (
    <main className="pagina personaggio">
      <Head n="01" title="Personaggio">
        <dl className="scheda-breve">
          <div><dt>Specie</dt><dd>{speciesById(c.speciesId).name.it}</dd></div>
          <div><dt>Classe</dt><dd>Chierico</dd></div>
          <div><dt>Dominio</dt><dd>{sc && d.level >= 3 ? sc.name.it.replace(/^Dominio /, '').replace(/^dell'i/i, "dell'I") : 'dal 3º livello'}</dd></div>
          <div><dt>Divinità</dt><dd>{c.deity.name || '—'}</dd></div>
          <div><dt>Background</dt><dd>{backgroundOf(c)?.name ?? '—'}</dd></div>
          <div><dt>Movimento</dt><dd>{ftToM(d.speedFt)}</dd></div>
        </dl>
        <div className="livello"><span>Livello</span><b><Num v={d.level} /></b><button className="btn sali" onClick={() => act('livello')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 11.4l1.9 1.8 4.7-4.6V21h2.8V8.6l4.7 4.6 1.9-1.8Z" /></svg>{d.level < 20 ? 'Aumenta livello' : 'Rivedi il livello'}</button></div>
      </Head>
      <Privilegi {...props} />
      <CharacterStudy />
      <Abilities {...props} />
      <section id="competenze" aria-labelledby="comp-t"><ProficienciesSection {...props} /></section>
      <section id="progressione" className="progressione" aria-labelledby="pro-t">
        <div className="sez-testa"><h2 id="pro-t">Progressione</h2><p>{milestones[d.level - 1]}</p></div>
        <ol className="venti" aria-label="Livelli da 1 a 20">{milestones.map((m, i) => <li key={i} className={i + 1 === d.level ? 'ora' : i + 1 < d.level ? 'fatto' : ''} title={m} aria-current={i + 1 === d.level ? 'step' : undefined}>{i + 1}</li>)}</ol>
        <details className="tabella-livelli"><summary>Tabella del chierico dal 1º al 20º livello</summary><ProgressionTable c={c} /></details>
      </section>
      <Backup />
      <p className="sr-only">Abbreviazioni: {ABILITIES.map((a) => `${abilityShort(a)} ${abilityName(a)}`).join(', ')}</p>
    </main>
  );
}
