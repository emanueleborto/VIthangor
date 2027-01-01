import { useMemo, useState } from 'react';
import type { SpellData } from '../../types';
import { SCHOOLS, SPELLS, SPELL_BY_ID } from '../../data';
import { fmt, spellNumbers } from '../../rules/engine';
import { castOptions } from '../../rules/spells';
import { to } from '../../state/router';
import { InkReveal } from '../../art/Art';
import { SpellMotif } from '../../effetti/SpellMotif';
import { StudyLight } from '../../effetti/Study';
import { useWide } from '../../motion/motion';
import { Icon } from '../art/Icon';
import { levelLabel, SpellDetail, SpellMarks } from '../shared';
import { CastDialog, MagicInitiatePanel, SchoolMark, SpellFacts } from '../sheet/casting';
import { SlotPips } from '../sheet/actions';
import { SpellPreparation } from '../spells/SpellPreparation';
import { Modal } from '../ui';
import { Dominio } from './Dominio';
import { Head, type PageProps } from './parts';

export function Grimorio(props: PageProps) {
  const domain = props.part === 'dominio';
  return (
    <main className={`pagina grimorio ${domain ? 'in-dominio' : ''}`}>
      <Head n="04" title="Grimorio">
        <nav className="parti" aria-label="Parti del Grimorio"><a href={to('grimorio')} aria-current={domain ? undefined : 'page'}>Incantesimi</a><a href={to('grimorio', 'dominio')} aria-current={domain ? 'page' : undefined}>Dominio dell’Inganno</a></nav>
      </Head>
      {domain ? <Dominio {...props} /> : <SpellBook {...props} />}
    </main>
  );
}

function SpellBook({ c, d, set }: PageProps) {
  const wide = useWide(1100);
  const [mode, setMode] = useState<'mine' | 'all'>('mine');
  const [q, setQ] = useState('');
  const [lvl, setLvl] = useState('all');
  const [school, setSchool] = useState('all');
  const [conc, setConc] = useState('all');
  const [rit, setRit] = useState(false);
  const [time, setTime] = useState('all');
  const [view, setView] = useState<SpellData | null>(null);
  const [cast, setCast] = useState<{ s: SpellData; mi?: string } | null>(null);
  const [prep, setPrep] = useState(false);
  const [burst, flare] = useState(0);

  const always = useMemo(() => new Map(d.alwaysPrepared.map((a) => [a.id, a.source])), [d]);
  const mine = useMemo(() => {
    const m = new Map<string, { s: SpellData; tag: string }>();
    const put = (id: string, tag: string) => { const s = SPELL_BY_ID.get(id) ?? c.customSpells.find((x) => x.id === id); if (s) m.set(id, { s, tag }); };
    c.cantrips.forEach((id) => put(id, 'Conosciuto'));
    c.prepared.forEach((id) => put(id, 'Preparato'));
    d.alwaysPrepared.forEach((a) => put(a.id, `${a.source}, sempre preparato`));
    return m;
  }, [c, d]);
  const pool: SpellData[] = mode === 'mine' ? [...mine.values()].map((x) => x.s) : [...SPELLS.filter((s) => s.classes.includes('cleric') || always.has(s.id)), ...c.customSpells];
  const timeOk = (s: SpellData) => time === 'all' || (time === 'action' && s.castingTime.it === 'Azione') || (time === 'bonus' && s.castingTime.it === 'Azione bonus') || (time === 'long' && /minut|ora|ore/.test(s.castingTime.it));
  const list = pool.filter((s) =>
    (!q || `${s.name.it} ${s.name.en}`.toLowerCase().includes(q.toLowerCase())) && (lvl === 'all' || s.level === Number(lvl)) && (school === 'all' || s.school === school)
    && (conc === 'all' || (conc === 'yes') === s.concentration) && (!rit || s.ritual) && timeOk(s));
  const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => pool.some((s) => s.level === l));
  const extra = [school !== 'all', conc !== 'all', time !== 'all', rit].filter(Boolean).length;
  const pick = (s: SpellData) => { setView(s); flare(0); };

  return (
    <div className="libro">
      <div className="libro-elenco" id="incantesimi">
        <div className="magia-num">
          <dl>
          <div><dt>CD tiro salvezza</dt><dd>{d.spellDc}</dd></div>
          <div><dt>Attacco</dt><dd>{fmt(d.spellAttack)}</dd></div>
          <div><dt>Preparati</dt><dd>{c.prepared.length}<small>/{d.preparedMax}</small></dd></div>
          <div><dt>Trucchetti</dt><dd>{c.cantrips.length}<small>/{d.cantripsMax}</small></dd></div>
          </dl>
          <button className="btn" onClick={() => setPrep(true)}>Prepara incantesimi</button>
        </div>
        <div className="slot-riga">{d.slotsMax.map((n, i) => n > 0 && <div key={i}><span>{i + 1}º</span><SlotPips c={c} d={d} set={set} level={i + 1} /><small>{n - Math.min(n, c.state.slotsExpended[i] ?? 0)} su {n}</small></div>)}</div>

        <div className="cerca">
          <input type="search" placeholder="Cerca un incantesimo" aria-label="Cerca un incantesimo" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg"><button aria-pressed={mode === 'mine'} onClick={() => setMode('mine')}>Pronti</button><button aria-pressed={mode === 'all'} onClick={() => setMode('all')}>Tutti</button></div>
          <div className="livelli" role="group" aria-label="Filtra per livello">
            <button aria-pressed={lvl === 'all'} onClick={() => setLvl('all')}>Tutti</button>
            {levels.map((l) => <button key={l} aria-pressed={lvl === String(l)} aria-label={l === 0 ? 'Trucchetti' : levelLabel(l)} onClick={() => setLvl(lvl === String(l) ? 'all' : String(l))}>{l === 0 ? 'Trucchetti' : `${l}º`}</button>)}
          </div>
          <details className="altri-filtri"><summary>Altri filtri{extra ? ` (${extra})` : ''}</summary><div className="row">
            <select aria-label="Filtra per scuola" value={school} onChange={(e) => setSchool(e.target.value)}><option value="all">Ogni scuola</option>{Object.entries(SCHOOLS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select aria-label="Filtra per concentrazione" value={conc} onChange={(e) => setConc(e.target.value)}><option value="all">Con o senza concentrazione</option><option value="yes">Solo concentrazione</option><option value="no">Senza concentrazione</option></select>
            <select aria-label="Filtra per tempo di lancio" value={time} onChange={(e) => setTime(e.target.value)}><option value="all">Ogni tempo di lancio</option><option value="action">Azione</option><option value="bonus">Azione bonus</option><option value="long">1 minuto o più</option></select>
            <label className="check"><input type="checkbox" checked={rit} onChange={(e) => setRit(e.target.checked)} /> Solo rituali</label>
          </div></details>
        </div>

        {levels.map((l) => {
          const items = list.filter((s) => s.level === l).sort((a, b) => a.name.it.localeCompare(b.name.it));
          if (!items.length) return null;
          return (
            <section key={l} className="grado-gruppo" aria-label={l === 0 ? 'Trucchetti' : levelLabel(l)}>
              <h2>{l === 0 ? 'Trucchetti' : levelLabel(l)}{l > 0 && !d.slotsMax[l - 1] && <small> nessuno slot</small>}</h2>
              {items.map((s) => {
                const own = mine.get(s.id), n = spellNumbers(s, s.level, d.level, d.mods.wis, d.potentSpellcasting);
                return (
                  <div key={s.id} className={`magia-riga ${view?.id === s.id ? 'scelta' : ''} ${own ? '' : 'altrui'}`}>
                    <SchoolMark s={s} />
                    <button type="button" className="magia-apri" aria-pressed={view?.id === s.id} onClick={() => pick(s)}>
                      <span className="magia-nome"><strong>{s.name.it}</strong><SpellMarks s={s} />{!own ? <em>Non preparato</em> : own.tag !== 'Conosciuto' && own.tag !== 'Preparato' ? <em>{own.tag}</em> : null}</span>
                      <SpellFacts s={s} n={n} dc={d.spellDc} atk={d.spellAttack} />
                    </button>
                    {!own && d.level >= 10 && castOptions(s, c, d).some((o) => o.mode.kind === 'di' && o.available) && <button className="btn small" onClick={() => setCast({ s })}>Intervento divino</button>}
                    {own && <button className="btn small cast" onClick={() => { pick(s); setCast({ s }); }}>Lancia<span className="sr-only"> {s.name.it}</span></button>}
                  </div>
                );
              })}
            </section>
          );
        })}
        {list.length === 0 && <p className="vuoto">Nessun incantesimo con questi filtri. <button className="link" onClick={() => { setQ(''); setLvl('all'); setSchool('all'); setConc('all'); setTime('all'); setRit(false); }}>Togli i filtri</button></p>}
        {d.magicInitiate.map((m) => <MagicInitiatePanel key={m.key} m={m} c={c} d={d} set={set} onCast={(sp) => setCast({ s: sp, mi: m.key })} />)}
      </div>

      <aside className={`libro-lato ${view && wide ? 'con-magia' : ''}`} aria-label={view && wide ? view.name.it : 'Vithangor studia'}>
        {view && wide ? (
          <article className="magia-foglio" key={view.id}>
            <button className="icon-btn chiudi" onClick={() => setView(null)} aria-label="Chiudi l'incantesimo"><Icon name="chiudi" size={18} /></button>
            <SpellMotif s={view} burst={burst} />
            <h2 className={view.school === 'illusion' ? 'eco' : ''} data-t={view.name.it}>{view.name.it}</h2>
            {mine.get(view.id) && <button className="btn primary" onClick={() => setCast({ s: view })}>Lancia {view.name.it}</button>}
            <SpellDetail s={view} d={d} c={c} set={set} />
          </article>
        ) : (
          <div className="lettura"><InkReveal name="vithangor-reading" eager sizes="(max-width: 760px) 100vw, 42vw" alt="Vithangor seduto su una pietra, con la mazza e lo scudo accanto, legge il tomo aperto"><StudyLight school={view?.school ?? 'divination'} seed={view?.id ?? c.deity.name} /></InkReveal></div>
        )}
      </aside>

      <Modal open={!!view && !wide} onClose={() => setView(null)} title={view?.name.it ?? ''} wide
        footer={view && mine.get(view.id) ? <button className="btn primary cast" onClick={() => { setCast({ s: view }); setView(null); }}>Lancia {view.name.it}</button> : undefined}>
        {view && <><div className="foglio-motivo"><SpellMotif s={view} /></div><SpellDetail s={view} d={d} c={c} set={set} /></>}
      </Modal>
      {cast && <CastDialog s={cast.s} miKey={cast.mi} c={c} d={d} set={set} onClose={() => setCast(null)} onCast={() => flare((n) => n + 1)} />}
      <Modal open={prep} onClose={() => setPrep(false)} title="Prepara gli incantesimi" wide><SpellPreparation c={c} set={set} /></Modal>
    </div>
  );
}
