// La sala dell'Archivio: lo sfondo reso in 3D e, sul basamento, la figura viva con la stessa prospettiva.
import type { Character } from '../../types';
import sala from '../../assets/arte/sala.webp';
import salaPiccola from '../../assets/arte/sala-piccola.webp';
import basamento from '../../assets/arte/basamento.webp';
import { Figure } from './Figure';

/** Fiamme delle candele, in percentuale sull'immagine della sala. */
const FLAMES: [number, number, number][] = [[43.2, 74.6, 1], [40.7, 80, .7], [44.5, 78, .8], [22.1, 73.4, .9], [23, 77, .7], [88.6, 75.6, 1], [87.4, 79.6, .7], [91, 78.2, .85]];

export function Scene({ c, d, className = '', children }: { c?: Character; d?: { hpMax: number; dead: boolean }; className?: string; children?: React.ReactNode }) {
  const upload = c?.portrait.mode === 'upload' ? c.portrait.upload : null;
  return (
    <div className={`scena ${className}`}>
      <div className="scena-set">
        <img className="scena-sala" src={sala} srcSet={`${salaPiccola} 1240w, ${sala} 2240w`} sizes="(max-width: 700px) 1240px, 2240px" alt="" draggable={false} />
        {FLAMES.map(([x, y, s], i) => <i key={i} className="fiamma" style={{ left: `${x}%`, top: `${y}%`, scale: String(s), animationDelay: `${-i * .73}s` }} />)}
        {c && d && !upload && <Figure c={c} d={d} />}
        {(upload || !c) && <img className="scena-basamento" src={basamento} alt="" />}
        {upload && <figure className="scena-quadro"><img src={upload} alt={`Ritratto di ${c!.name}`} /></figure>}
      </div>
      {children}
    </div>
  );
}
