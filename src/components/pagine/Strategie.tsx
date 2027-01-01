// Strategie: le combinazioni migliori per il livello della scheda, scritte come turni da giocare. I testi sono in src/strategie.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SpellData } from '../../types';
import { SPELL_BY_ID } from '../../data';
import { derive, fmt } from '../../rules/engine';
import { changeLevel } from '../../state/vithangor';
import { daSapere, GRUPPI, manca, strategie, type Figura, type Gruppo, type Strategia } from '../../strategie/strategie';
import { Art } from '../../art/Art';
import { SacredFlameEffect } from '../../effetti/SacredFlame';
import { CastDialog } from '../sheet/casting';
import { SpellDetail } from '../shared';
import { Modal } from '../ui';
import { Head, type PageProps } from './parts';

function Disegno({ name }: { name: Figura }) {
  const sizes = '(max-width: 1100px) 92vw, 40vw';
  if (name === 'duplicato') return <div className="duplicate" style={{ aspectRatio: '1536 / 1024' }}><Art name="vithangor-duplicate-reale" eager sizes={sizes} alt="Vithangor immobile e, accanto, la sua copia scarabocchiata" /><Art name="vithangor-duplicate-copia" eager sizes={sizes} /></div>;
  if (name === 'fiamma') return <div className="fiamma-intera"><SacredFlameEffect eager alt="Una mano aperta regge una fiamma bianca e nera" /></div>;
  return <Art name={name} eager sizes={sizes} alt="Vithangor carica con la mazza alzata e lo scudo avanti" />;
}

function Piano({ s, onSpell }: { s: Strategia; onSpell: (id: string, di: boolean) => void }) {
  return (
    <ol className="piano">
      {s.mosse.map((m, i) => (
        <li key={i}>
          <span className="piano-turno">{s.mosse[i - 1]?.turno === m.turno ? <span className="sr-only">{m.turno}</span> : m.turno}</span>
          <div>
            <p className="piano-costo">{[m.costo === 'Gratis' ? 'Nessuna azione' : m.turno === 'Prima' ? 'Fuori dal combattimento' : m.costo, m.slot && `slot di ${m.slot}º`, m.canale && 'Incanalare divinità', m.via === 'intervento' && 'Intervento divino', m.via === 'iniziato' && 'un lancio gratuito al giorno'].filter(Boolean).join(', ')}</p>
            <p>{m.testo}</p>
            {m.magie && <div className="piano-magie">{m.magie.map((id) => <button key={id} className="btn small" onClick={() => onSpell(id, m.via === 'intervento')}>{SPELL_BY_ID.get(id)!.name.it}</button>)}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const Note = ({ s }: { s: Strategia }) => (
  <div className="strat-note">
    <section><h4>Che cosa ottieni</h4><p>{s.resa}</p></section>
    <section className="strat-attento"><h4>Dove va storta</h4><p>{s.attento}</p></section>
    {s.dm && <section><h4>Da chiedere al DM</h4><p>{s.dm}</p></section>}
  </div>
);

const Stato = ({ t }: { t: string }) => (t ? <span className={`strat-stato ${t === 'Pronta adesso' ? 'ok' : t.startsWith('Ti') ? 'no' : ''}`}>{t}</span> : null);

export function Strategie({ c, d, set }: PageProps) {
  const [pick, setPick] = useState<number | null>(null);
  const [view, setView] = useState<{ s: SpellData; di: boolean } | null>(null);
  const [cast, setCast] = useState<{ s: SpellData; mi?: string } | null>(null);
  const level = pick ?? d.level, mine = level === d.level;
  const at = useMemo(() => { if (mine) return { c, d }; const x = changeLevel(c, level); return { c: x, d: derive(x) }; }, [c, d, level, mine]);
  const list = useMemo(() => strategie(at.d), [at]);
  const [best, ...rest] = list;
  const ruler = useRef<HTMLDivElement>(null);
  // Sul telefono la fila dei livelli scorre: quello scelto resta in vista.
  useEffect(() => { const box = ruler.current, b = box?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (box && b) box.scrollLeft = b.offsetLeft - box.clientWidth / 2 + b.clientWidth / 2; }, [level]);

  const open = (id: string, di: boolean) => setView({ s: SPELL_BY_ID.get(id)!, di });
  const miKey = (id: string) => d.magicInitiate.find((m) => m.spell === id || m.cantrips.includes(id))?.key;
  const owned = (id: string) => c.cantrips.includes(id) || c.prepared.includes(id) || d.alwaysPrepared.some((a) => a.id === id) || !!miKey(id);
  const state = (s: Strategia) => { if (!mine) return s.nuova ? 'Nuova a questo livello' : ''; const m = manca(s, c, d); return m.length ? `Ti manca: ${m.join(', ')}` : 'Pronta adesso'; };

  return (
    <main className="pagina strategie">
      <Head n="03" title="Strategie"><p className="testata-nota">{mine ? 'Le combinazioni migliori per il tuo livello, un turno alla volta.' : `Così giocherai al ${level}º livello. La tua scheda resta al ${d.level}º.`}</p></Head>
      <div className="strat-livelli">
        <div className="livelli" ref={ruler} role="group" aria-label="Livello da consultare">
          {Array.from({ length: 20 }, (_, i) => i + 1).map((l) => <button key={l} aria-pressed={l === level} aria-label={`Livello ${l}${l === d.level ? ', il tuo' : ''}`} className={l === d.level ? 'tuo' : ''} onClick={() => setPick(l === d.level ? null : l)}>{l}</button>)}
        </div>
        {mine
          ? <p>CD {at.d.spellDc}, attacco {fmt(at.d.spellAttack)}, slot fino al {at.d.maxSpellLevel}º</p>
          : <button className="btn" onClick={() => setPick(null)}>Torna al {d.level}º</button>}
      </div>

      <section className="strat-prima" aria-labelledby="prima-t" key={level}>
        <div className="strat-testo">
          <p className="strat-quando">{best.quando}</p>
          <h2 id="prima-t">{best.nome}</h2>
          <Stato t={state(best)} />
          <Piano s={best} onSpell={open} />
        </div>
        <div className="strat-lato">{best.figura && <Disegno name={best.figura} />}<Note s={best} /></div>
      </section>

      <section aria-labelledby="regole-t" className="strat-regole">
        <div className="sez-testa"><h2 id="regole-t">Prima di ogni combo</h2></div>
        <dl>{daSapere(at.d).map((r) => <div key={r.titolo}><dt>{r.titolo}</dt><dd>{r.testo}</dd></div>)}</dl>
      </section>

      {(Object.keys(GRUPPI) as Gruppo[]).map((g) => {
        const items = rest.filter((s) => s.gruppo === g);
        return items.length > 0 && (
          <section key={g} className="strat-gruppo" aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`}>{GRUPPI[g]}</h2>
            <div>{items.map((s) => (
              <details className="voce" key={`${level}-${s.id}`}>
                <summary><span className="strat-nome"><strong>{s.nome}</strong><span>{s.quando}</span></span><Stato t={state(s)} /></summary>
                <div className="voce-testo"><Piano s={s} onSpell={open} /><Note s={s} /></div>
              </details>
            ))}</div>
          </section>
        );
      })}

      <Modal open={!!view} onClose={() => setView(null)} title={view?.s.name.it ?? ''} wide
        footer={view && mine && (owned(view.s.id) || (view.di && d.level >= 10)) ? <button className="btn primary cast" onClick={() => { setCast({ s: view.s, mi: miKey(view.s.id) }); setView(null); }}>Lancia {view.s.name.it}</button> : undefined}>
        {view && <SpellDetail s={view.s} d={at.d} c={c} set={set} />}
      </Modal>
      {cast && <CastDialog s={cast.s} miKey={cast.mi} c={c} d={d} set={set} onClose={() => setCast(null)} />}
    </main>
  );
}
