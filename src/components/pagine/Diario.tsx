import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SCROLL } from '../../state/defaults';
import { to } from '../../state/router';
import { Art, InkReveal } from '../../art/Art';
import { AnimatedHourglass } from '../../effetti/Hourglass';
import { SnowField } from '../../effetti/Snow';
import { motifPaths } from '../../effetti/motif';
import { Scene } from '../../film/Scene';
import type { SceneId } from '../../film/scenes';
import { isStill } from '../../motion/motion';
import { FilmShelf } from '../background/FilmDialog';
import { Storyboard } from '../background/Storyboard';
import { NotesTab, StoryTab } from '../sheet/TabsB';
import { Modal } from '../ui';
import { Rise, type PageProps } from './parts';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** Ogni capitolo ha il suo disegno e, se lo chiedi, la sua scena del film. */
const PLATES: { art: ReactNode; cls: string; film?: [SceneId, string] }[] = [
  { cls: 'cap-ferro', art: <InkReveal name="equipment-mace-shield" sizes="(max-width: 760px) 120vw, 60vw" />, film: ['tempio', 'il passo di Gliecia'] },
  { cls: 'cap-clessidra', art: <AnimatedHourglass sizes="(max-width: 760px) 60vw, 28vw" />, film: ['clessidra', 'la clessidra'] },
  { cls: 'cap-tre', art: <InkReveal name="vithangor-turnaround" sizes="100vw" />, film: ['volti', 'tutti i volti'] },
  { cls: 'cap-via', art: <InkReveal name="gliecia-gates-vithangor" sizes="50vw" />, film: ['ombra', 'l’ombra con il cappello'] },
  { cls: 'cap-occhio', art: <InkReveal name="vithangor-hero" sizes="(max-width: 760px) 200vw, 110vw" /> },
];

function NarrativeChapter({ i, title, paragraphs }: { i: number; title: string; paragraphs: string[] }) {
  const p = PLATES[i % PLATES.length];
  return (
    <section className={`capitolo ${p.cls}`} data-capitolo={i} aria-labelledby={`cap-${i}`}>
      <div className="cap-disegno" aria-hidden="true">{p.art}</div>
      <div className="cap-testo">
        <span className="cap-n" aria-hidden="true">{ROMAN[i]}</span>
        <h2 id={`cap-${i}`}>{title}</h2>
        {paragraphs.map((t, k) => <p key={k}>{t}</p>)}
        {p.film && <Scene scene={p.film[0]} title={p.film[1]} />}
      </div>
    </section>
  );
}

/** Le porte di Gliecia: personaggio e fortezza su due piani, neve e vento. */
function Gates({ name }: { name: string }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0;
    const move = () => { raf = 0; const r = box.current?.getBoundingClientRect(); if (r && r.bottom > 0 && !isStill()) box.current!.style.setProperty('--y', String(Math.min(1, Math.max(0, -r.top / r.height)))); };
    const on = () => { raf ||= requestAnimationFrame(move); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);
  return (
    <section className="porte" ref={box} aria-labelledby="diario-t">
      <div className="porte-scena">
        <InkReveal name="gliecia-gates" eager sizes="(max-width: 760px) 230vw, 110vw" alt="Vithangor di spalle, nella neve, davanti al ponte e alle porte monumentali di Gliecia" className="monti" />
        <Art name="gliecia-gates-vithangor" eager sizes="(max-width: 760px) 80vw, 36vw" className="viandante" />
      </div>
      <SnowField />
      <div className="porte-testo">
        <p className="porte-n" aria-hidden="true">05</p>
        <h1 id="diario-t"><Rise>Gliecia</Rise></h1>
        <p>{SCROLL.tagline}</p>
        <p className="sr-only">Diario di {name}</p>
      </div>
      <svg className="nube" viewBox="0 0 1600 260" preserveAspectRatio="none" aria-hidden="true"><path className="nube-bianco" d="M0 260V150C90 96 170 150 250 118S420 30 540 92s180 34 270-6 190-52 300 8 170 60 260 18 150-34 230 6V260Z" /><path className="nube-tratto" d="M0 150C90 96 170 150 250 118S420 30 540 92s180 34 270-6 190-52 300 8 170 60 260 18 150-34 230 6M60 190c120-40 190 12 300-20s200-50 320-10M760 170c140-50 240-20 330 6s220 34 330-14M330 90c40-30 100-30 150-6M1000 70c60-26 120-20 170 10" /></svg>
    </section>
  );
}

function Noxis({ c }: Pick<PageProps, 'c'>) {
  const n = c.deity;
  return (
    <section className="noxis" id="noxis" aria-labelledby="nox-t">
      <svg className="noxis-segno" viewBox="0 0 200 200" aria-hidden="true">{motifPaths('conjuration', 'noxis').concat(motifPaths('necromancy', 'noxis')).map((d, i) => <path key={i} d={d} />)}</svg>
      <div className="noxis-cl"><AnimatedHourglass sizes="(max-width: 760px) 50vw, 24vw" /></div>
      <div className="noxis-testo">
        <h2 id="nox-t">{n.name || 'La divinità'}</h2>
        {n.title && <p className="noxis-titolo">{n.title}</p>}
        {n.philosophy && <blockquote>{n.philosophy}</blockquote>}
        {n.description && <p>{n.description}</p>}
        {n.relationship && <p>{n.relationship}</p>}
        {n.domains && <p className="noxis-domini"><small>Domini</small>{n.domains}</p>}
      </div>
    </section>
  );
}

export function Diario(props: PageProps) {
  const { c } = props;
  const [edit, setEdit] = useState(false);
  const [now, setNow] = useState(-1);
  const line = useRef<HTMLDivElement>(null);
  const own = c.backstory.trim().startsWith(SCROLL.tagline);
  const chapters = SCROLL.chapters as { title: string; paragraphs: string[] }[];
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    let raf = 0;
    const read = () => { raf = 0; const r = el.getBoundingClientRect(), q = Math.min(1, Math.max(0, (innerHeight * .5 - r.top) / r.height)); el.style.setProperty('--q', String(q)); let k = -1; el.querySelectorAll<HTMLElement>('[data-capitolo]').forEach((x, i) => { if (x.getBoundingClientRect().top < innerHeight * .55) k = i; }); setNow(k); };
    const on = () => { raf ||= requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);
  const voci: [string, string][] = [['Personalità', c.personality], ['Ideali', c.ideals], ['Legami', c.bonds], ['Difetti', c.flaws], ['Aspetto', c.appearance]];
  return (
    <main className="diario">
      <Gates name={c.name} />
      <figure className="porte-panello"><InkReveal name="gliecia-gates" sizes="260vw" alt="Le porte monumentali di Gliecia, tra due volti di pietra" /></figure>
      <nav className="parti diario-parti" aria-label="Parti del Diario"><a href={to('diario', 'storia')}>Storia</a><a href={to('diario', 'filmati')}>Filmati</a><a href={to('diario', 'identita')}>Identità</a><a href={to('diario', 'note')}>Note</a></nav>
      <div className="racconto" id="storia" ref={line}>
        <div className="avanzamento" aria-hidden="true"><i /><ol>{(own ? chapters : []).map((_, i) => <li key={i} className={i <= now ? 'letto' : ''}>{ROMAN[i]}</li>)}</ol></div>
        {own ? chapters.map((ch, i) => <NarrativeChapter key={ch.title} i={i} {...ch} />)
          : <section className="capitolo cap-libero"><div className="cap-testo"><h2>La sua storia</h2>{c.backstory.trim() ? c.backstory.split(/\n+/).map((t, i) => <p key={i}>{t}</p>) : <p className="muted">Ancora da scrivere. Puoi farlo da «Modifica identità».</p>}</div></section>}
      </div>
      <blockquote className="citazione">{SCROLL.quote}</blockquote>
      <Noxis c={c} />
      <div className="pagina">
        <section id="filmati" className="filmati" aria-labelledby="film-t"><div className="sez-testa"><h2 id="film-t">Filmati</h2><p>Partono solo quando li scegli. L'audio è tuo da accendere.</p></div><FilmShelf /><Storyboard /></section>
        <section id="identita" className="identita" aria-labelledby="id-t">
          <div className="sez-testa"><h2 id="id-t">Identità</h2><button className="btn" onClick={() => setEdit(true)}>Modifica identità</button></div>
          <dl>{voci.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v?.trim() || <span className="muted">Da scrivere</span>}</dd></div>)}</dl>
        </section>
        <section id="note" aria-label="Note della campagna"><NotesTab {...props} /></section>
      </div>
      {edit && <Modal open wide title="Modifica identità" onClose={() => setEdit(false)} footer={<button className="btn primary" onClick={() => setEdit(false)}>Fatto</button>}><StoryTab {...props} /></Modal>}
    </main>
  );
}
