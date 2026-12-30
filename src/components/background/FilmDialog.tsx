import { useState } from 'react';
import { filmAsset } from '../../film/scenes';
import { Modal } from '../ui';

const FILMS = {
  gliecia: { title: 'Il passo di Gliecia', poster: 'tempio' },
  maschere: { title: 'Sotto le maschere', poster: 'occhio' },
} as const;
export type FilmName = keyof typeof FILMS;

/** I due filmati interi, con l'audio. */
export function FilmDialog({ film, onSelect, onClose }: { film: FilmName; onSelect: (f: FilmName) => void; onClose: () => void }) {
  const [failed, fail] = useState(false);
  const f = FILMS[film];
  return (
    <Modal open wide title={f.title} onClose={onClose}>
      <div className="cinema">
        {failed
          ? <p className="alert err">Il filmato non si carica. Controlla la connessione e <button className="link" onClick={() => fail(false)}>riprova</button>.</p>
          : <video key={film} controls playsInline autoPlay src={filmAsset(`film-${film}.mp4`)} poster={filmAsset(`${f.poster}.webp`)} aria-label={f.title} onError={() => fail(true)} />}
        <div className="seg" role="group" aria-label="Scegli il filmato">
          {(Object.keys(FILMS) as FilmName[]).map((k) => <button key={k} aria-pressed={k === film} onClick={() => { fail(false); onSelect(k); }}>{FILMS[k].title}</button>)}
        </div>
      </div>
    </Modal>
  );
}

/** Le due copertine del Diario. */
export function FilmShelf() {
  const [film, open] = useState<FilmName | null>(null);
  return (
    <div className="shelf">
      {(Object.keys(FILMS) as FilmName[]).map((k) => (
        <button key={k} type="button" onClick={() => open(k)}><img src={filmAsset(`${FILMS[k].poster}.webp`)} alt="" loading="lazy" /><span>Guarda «{FILMS[k].title}»</span></button>
      ))}
      {film && <FilmDialog film={film} onSelect={open} onClose={() => open(null)} />}
    </div>
  );
}
