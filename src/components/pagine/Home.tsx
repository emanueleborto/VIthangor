import { useEffect, useRef, useState } from 'react';
import { subclassById, speciesById } from '../../data';
import { SCROLL } from '../../state/defaults';
import { to, type SectionId } from '../../state/router';
import type { ArtName } from '../../art/art';
import { Art, InkReveal, WarpLayer } from '../../art/Art';
import { isStill } from '../../motion/motion';
import type { PageProps } from './parts';

const INDEX: { id: SectionId; title: string; text: string; art: ArtName; via?: string }[] = [
  { id: 'personaggio', title: 'Personaggio', text: 'Tavola di studio, caratteristiche, competenze, progressione', art: 'vithangor-turnaround' },
  { id: 'gioco', title: 'Gioco', text: 'Punti ferita, attacchi, turno, magie pronte', art: 'vithangor-combat', via: '16%' },
  { id: 'strategie', title: 'Strategie', text: 'Le combo migliori per il tuo livello, turno per turno', art: 'clessidra' },
  { id: 'grimorio', title: 'Grimorio', text: 'Preparazione, slot, Dominio dell’Inganno, duplicato', art: 'vithangor-reading' },
  { id: 'inventario', title: 'Inventario', text: 'Mazza, scudo, reliquie, monete e peso', art: 'equipment-mace-shield', via: '7%' },
  { id: 'diario', title: 'Diario', text: 'Gliecia, Noxis, filmati e note della campagna', art: 'gliecia-gates-vithangor' },
];

/** L'apertura si vede una volta per visita: dopo, la pagina è già disegnata. */
let introSeen = false;

export function Home({ c, d }: Pick<PageProps, 'c' | 'd'>) {
  const [intro, setIntro] = useState(() => !introSeen && !isStill());
  const portrait = useRef<HTMLDivElement>(null);
  const sc = subclassById(c.subclassId);
  useEffect(() => {
    introSeen = true;
    if (!intro) return;
    const end = () => setIntro(false);
    const t = window.setTimeout(end, 1500);
    window.addEventListener('pointerdown', end); window.addEventListener('keydown', end); window.addEventListener('wheel', end, { passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener('pointerdown', end); window.removeEventListener('keydown', end); window.removeEventListener('wheel', end); };
  }, [intro]);
  // Parallasse: al massimo 7 pixel, solo con un puntatore vero.
  const drift = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || isStill() || !portrait.current) return;
    portrait.current.style.setProperty('--px', `${((e.clientX / innerWidth) - .5) * -14}px`);
    portrait.current.style.setProperty('--py', `${((e.clientY / innerHeight) - .5) * -8}px`);
  };
  return (
    <main className={`home ${intro ? 'intro' : ''}`}>
      <section className="hero" aria-labelledby="nome" onPointerMove={drift}>
        <i className="riga riga-a" aria-hidden="true" /><i className="riga riga-b" aria-hidden="true" />
        <div className="hero-art" ref={portrait}>
          <InkReveal key={intro ? 'i' : 'f'} name="vithangor-hero" skip={!intro} delay={150} eager sizes="(max-width: 760px) 190vw, (orientation: portrait) 180vw, 90vw" alt="Primo piano di Vithangor: il cappello con la piuma, il bavero alzato e un solo occhio che guarda di lato">
            <WarpLayer name="vithangor-hero-piuma" axis="x" anchor={0} amp={3.4} speed={.9} wave={.012} className="piuma" />
            <WarpLayer name="vithangor-hero-vapore" axis="x" anchor={1} amp={11} speed={.8} wave={.022} className="vapore" />
          </InkReveal>
        </div>
        <h1 id="nome" className="hero-nome"><span className="rise"><span>Vithangor</span></span><span className="rise cognome"><span>Moskaar</span></span></h1>
        <div className="hero-dati">
          <p className="hero-chi">{speciesById(c.speciesId).name.it.replace(/ \(.*/, '')} di Gliecia<br />Chierico{sc && d.level >= 3 ? <> del {sc.name.it}</> : ''}<br />Discepolo di {c.deity.name}</p>
          <dl className="hero-num">
            <div><dt>Livello</dt><dd>{d.level}</dd></div>
            <div><dt>Punti ferita</dt><dd>{Math.min(c.state.hpCurrent, d.hpMax)}<small>/{d.hpMax}</small></dd></div>
            <div><dt>Classe armatura</dt><dd>{d.ac}</dd></div>
          </dl>
          <a className="btn primary big" href={to('gioco')}>Entra in Gioco</a>
        </div>
      </section>

      <section className="due" aria-labelledby="due-t">
        <div className="due-testo">
          <h2 id="due-t">Uno sta fermo.<br /><span className="eco" data-t="L’altro no.">L’altro no.</span></h2>
          <p>Quello a sinistra controlla ogni gesto. Quello a destra è fatto degli stessi tratti, solo più sinceri.</p>
          <a href={to('grimorio', 'dominio')}>Apri il Dominio dell’Inganno</a>
        </div>
        {/* Ferma: due disegni sovrapposti, nessuna tela. */}
        <div className="duplicate" style={{ aspectRatio: '1536 / 1024' }}>
          <Art name="vithangor-duplicate-reale" alt="Vithangor immobile e, accanto, la sua copia fatta di scarabocchi che indica lontano" sizes="(max-width: 760px) 106vw, 92vw" />
          <Art name="vithangor-duplicate-copia" sizes="(max-width: 760px) 106vw, 92vw" />
        </div>
      </section>

      <nav className="indice" aria-label="Le sei sezioni">
        {INDEX.map((x, i) => (
          <a key={x.id} href={to(x.id)}>
            <small>0{i + 1}</small><strong>{x.title}</strong><span>{x.text}</span>
            <i className="ritaglio" style={{ '--via': x.via } as React.CSSProperties}>
              <Art name={x.art} sizes="(max-width: 760px) 60vw, 24vw" />
            </i>
          </a>
        ))}
      </nav>
      <blockquote className="citazione">{SCROLL.quote}</blockquote>
    </main>
  );
}
