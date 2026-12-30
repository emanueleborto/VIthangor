import { useCallback, useEffect, useRef, useState } from 'react';
import { filmAsset, clipRate, PLATES } from '../../film/scenes';

/** I tempi di una tavola: il disegno resta fermo, il colore sale piano, poi la scena si muove rallentata. */
const SKETCH = 1800, COLOUR = 1900, HOLD = 1300;

/** Le 14 tavole a matita: scegline una e il disegno diventa la sua scena del film. */
export function Storyboard() {
  const video = useRef<HTMLVideoElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<'matita' | 'film'>('matita');
  const [run, setRun] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Ogni avvio ha un numero: chi è rimasto indietro si accorge di non servire più. */
  const turn = useRef(0);

  const stop = useCallback(() => { turn.current++; video.current?.pause(); setRun(false); }, []);
  useEffect(() => stop, [stop]);

  const play = async (first: number, all = false) => {
    const v = video.current;
    if (!v) return;
    stop();
    const me = turn.current, live = () => turn.current === me;
    const wait = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));
    setFailed(false); setRun(true);
    v.muted = true;
    try {
      for (let k = first; k < (all ? PLATES.length : first + 1); k++) {
        const { from, to } = PLATES[k];
        setI(k); setMode('matita');
        const seen = wait(SKETCH);
        // Sotto il disegno il filmato si carica e si ferma sul primo fotogramma. Safari lo dipinge solo dopo un avvio.
        await v.play();
        if (!live()) return;
        v.pause();
        await new Promise<void>((ok) => { v.addEventListener('seeked', () => ok(), { once: true }); v.currentTime = from + .001; });
        await seen;
        if (!live()) return;
        setMode('film');
        await wait(COLOUR);
        if (!live()) return;
        v.playbackRate = clipRate(to - from);
        await v.play();
        await new Promise<void>((ok) => { const look = () => { if (!live() || v.ended || v.currentTime >= to - .04) ok(); else requestAnimationFrame(look); }; look(); });
        if (!live()) return;
        v.pause();
        if (all) { await wait(HOLD); if (!live()) return; }
      }
      setRun(false);
    } catch { if (live()) { setRun(false); setMode('matita'); setFailed(true); } }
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
        <video ref={video} muted playsInline preload="metadata" src={filmAsset('film-maschere.mp4')} onError={() => { stop(); setFailed(true); setMode('matita'); }} aria-hidden="true" tabIndex={-1} />
        <img src={filmAsset(`tavole/${i + 1}.webp`)} width={508} height={334} alt={`Tavola a matita: ${PLATES[i].title}`} />
      </div>
      <div className="story-bar">
        <p aria-live="polite"><b>{i + 1}</b> {failed ? 'Il filmato non si carica. Il disegno resta qui.' : PLATES[i].title}</p>
        <div className="row">
          <button className="btn" onClick={() => (run ? stop() : play(i))}>{run ? 'Ferma' : mode === 'film' ? 'Rivedi la tavola' : 'Colora la tavola'}</button>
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
