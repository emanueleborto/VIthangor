import { useMemo, useState } from 'react';
import type { Character } from '../../types';
import { derive } from '../../rules/engine';
import { SCROLL } from '../../state/defaults';
import { formatRoute, type SectionId } from '../../state/router';
import type { Drawing } from '../../ink/drawings';
import { Ink } from '../../ink/Ink';

const sheet = (section: SectionId) => formatRoute({ name: 'sheet', id: 'vithangor', section });

const DOORS: { section: SectionId; title: string; text: string; d: Drawing }[] = [
  { section: 'panoramica', title: 'Gioco', text: 'Tiri, attacchi, magie pronte e punti ferita.', d: 'carte' },
  { section: 'magia', title: 'Grimorio', text: 'Prepara gli incantesimi e controlla gli slot.', d: 'clessidra' },
  { section: 'inventario', title: 'Inventario', text: 'Equipaggiamento, monete e carico.', d: 'moneta' },
  { section: 'storia', title: 'Background', text: 'La storia, i filmati e le note di sessione.', d: 'occhio' },
];

/** I dettagli della figura, con la posizione in percentuale. */
const DETAILS = [
  { x: 47.7, y: 10.6, title: 'Il cappello', text: 'La piuma si vede da mezzo miglio. Tutti ricordano il cappello, quasi nessuno ricorda il suo viso.' },
  { x: 46.4, y: 23.5, title: 'La sciarpa', text: 'Lascia scoperti solo gli occhi. Il resto lo immagina chi guarda.' },
  { x: 64.5, y: 31.2, title: 'La clessidra', text: 'Il segno di Noxis, dio della fine dei cicli.' },
  { x: 66.3, y: 58.6, title: 'Il tomo', text: 'I testi del culto, studiati fino a parlarne con una sicurezza che convinceva chiunque.' },
];

export function Home({ c }: { c: Character }) {
  const d = useMemo(() => derive(c), [c]);
  const [i, select] = useState(0);
  const started = c.log.length > 0 || c.level > 1;
  return (
    <main className="home">
      <section className="hero" aria-labelledby="nome">
        <div className="hero-text">
          <h1 id="nome">Vithangor <em>Moskar</em></h1>
          <p className="hero-lead">Nano di Gliecia, chierico di Noxis. Ha un volto per ogni occasione e nessuno che chiami suo.</p>
          <a className="btn primary big" href={sheet('panoramica')}>{started ? 'Riprendi la partita' : 'Apri la scheda'}</a>
          <p className="hero-state">Livello {d.level}, {Math.min(c.state.hpCurrent, d.hpMax)} punti ferita su {d.hpMax}</p>
        </div>
        <div className="hero-figure">
          <Ink d="figura" alt="Vithangor in piedi, con il cappello piumato e il mantello, il volto coperto fino agli occhi" />
          {DETAILS.map((x, k) => <button key={x.title} type="button" className="spot" style={{ left: `${x.x}%`, top: `${x.y}%` }} aria-pressed={i === k} aria-label={x.title} onClick={() => select(k)} />)}
        </div>
        <div className="hero-detail" aria-live="polite"><strong>{DETAILS[i].title}</strong><p>{DETAILS[i].text}</p></div>
      </section>

      <nav className="doors" aria-label="Apri una sezione della scheda">
        {DOORS.map((x) => (
          <a key={x.section} className="door" href={sheet(x.section)}>
            <Ink d={x.d} lazy /><strong>{x.title}</strong><span>{x.text}</span>
          </a>
        ))}
      </nav>

      <section className="quote" aria-label="Citazione">
        <blockquote>{SCROLL.quote}</blockquote>
        <Ink d="ombra" lazy />
      </section>
    </main>
  );
}
