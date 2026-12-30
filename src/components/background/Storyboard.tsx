import { useCallback, useEffect, useRef, useState } from 'react';
import { filmAsset, plateAt, PLATES } from '../../film/scenes';

/** Le 14 tavole a matita: scegline una e il disegno diventa la sua scena del film. */
export function Storyboard() {
  const video = useRef<HTMLVideoElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<'matita' | 'film'>('matita');
  const [run, setRun] = useState(false);
  const [failed, setFailed] = useState(false);
  const until = useRef<number | null>(null);
  const timer = useRef(0);
  const raf = useRef(0);

  const stop = useCallback(() => { window.clearTimeout(timer.current); cancelAnimationFrame(raf.current); video.current?.pause(); setRun(false); }, []);
  useEffect(() => stop, [stop]);

  const watch = useCallback(function step() {
    const v = video.current;
    if (!v) return;
    if (until.current != null && v.currentTime >= until.current - .03) { v.pause(); setRun(false); return; }
    if (until.current == null) setI(plateAt(v.currentTime));
    raf.current = requestAnimationFrame(step);
  }, []);

  /** Mostra prima il disegno, poi lascia entrare il colore. */
  const play = (k: number, all = false) => {
    const v = video.current;
    if (!v) return;
    stop();
    setFailed(false); setI(k); setMode('matita');
    until.current = all ? null : PLATES[k].to;
    v.muted = true;
    const show = () => {
      timer.current = window.setTimeout(() => {
        setRun(true); setMode('film');
        v.play().then(() => { raf.current = requestAnimationFrame(watch); }).catch(() => setRun(false));
      }, 450);
    };
    v.addEventListener('seeked', show, { once: true });
    v.currentTime = PLATES[k].from + .001;
  };

  useEffect(() => {
    const el = strip.current?.children[i] as HTMLElement | undefined;
    const box = strip.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [i]);

  return (
    <section className="story" aria-labelledby="story-t">
      <div className="story-head">
        <h2 id="story-t">Dal disegno al film</h2>
        <p>Scegli una tavola: la matita prende colore.</p>
      </div>
      <div className="story-stage" data-mode={mode}>
        <video ref={video} muted playsInline preload="metadata" src={filmAsset('film-maschere.mp4')} onEnded={() => setRun(false)} onError={() => { setFailed(true); setMode('matita'); setRun(false); }} aria-hidden="true" tabIndex={-1} />
        <img src={filmAsset(`tavole/${i + 1}.webp`)} width={508} height={334} alt={`Tavola a matita: ${PLATES[i].title}`} />
      </div>
      <div className="story-bar">
        <p aria-live="polite"><b>{i + 1}</b> {failed ? 'Il filmato non si carica. Il disegno resta qui.' : PLATES[i].title}</p>
        <div className="row">
          <button className="btn" onClick={() => (run ? stop() : play(i))}>{run ? 'Ferma' : 'Colora la tavola'}</button>
          <button className="btn" onClick={() => play(0, true)}>Tutte in sequenza</button>
        </div>
      </div>
      <ol className="story-strip" ref={strip}>
        {PLATES.map((p, k) => (
          <li key={p.title}><button type="button" aria-current={k === i ? 'true' : undefined} aria-label={`Tavola ${k + 1}: ${p.title}`} onClick={() => play(k)}>
            <img src={filmAsset(`tavole/${k + 1}.webp`)} width={508} height={334} loading="lazy" alt="" />
          </button></li>
        ))}
      </ol>
    </section>
  );
}
