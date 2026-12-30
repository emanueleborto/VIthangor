import { useEffect, useRef, useState } from 'react';
import { filmAsset, SCENES, type SceneId } from './scenes';
import { useFilmPlaying } from './motion';

/** Una scena muta in ciclo. Si muove solo quando è sullo schermo; da ferma mostra il suo fotogramma migliore. */
export function Clip({ scene }: { scene: SceneId }) {
  const { playing } = useFilmPlaying();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '80px' });
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const poster = filmAsset(`${scene}.webp`);
  const style = { objectPosition: SCENES[scene].at };
  // React non scrive l'attributo muted: senza, alcuni browser bloccano l'avvio.
  const start = (v: HTMLVideoElement | null) => { if (v) { v.muted = true; void v.play().catch(() => { /* resta il fotogramma */ }); } };
  return <div className="clip" ref={box} aria-hidden="true">
    {playing && seen
      ? <video ref={start} style={style} poster={poster} src={filmAsset(`${scene}.mp4`)} muted playsInline autoPlay loop tabIndex={-1} />
      : <img src={poster} alt="" style={style} draggable={false} />}
  </div>;
}

export function FilmToggle() {
  const { playing, still, toggle } = useFilmPlaying();
  if (still) return null;
  return <button type="button" className="film-toggle" onClick={toggle} aria-label={playing ? 'Ferma i filmati' : 'Riprendi i filmati'} title={playing ? 'Ferma i filmati' : 'Riprendi i filmati'}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}</svg>
  </button>;
}
