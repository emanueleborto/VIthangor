import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ART, artSet, artUrl, loadArt, type ArtName } from './art';
import { isStill, seeded, hash } from '../motion/motion';
import { useStage } from '../motion/stage';

interface ArtProps { name: ArtName; alt?: string; sizes?: string; className?: string; eager?: boolean; style?: CSSProperties }
/** Un'illustrazione con dimensioni note, così la pagina non salta quando arriva. */
export function Art({ name, alt = '', sizes = '100vw', className = '', eager, style }: ArtProps) {
  const a = ART[name];
  return <img className={`art ${className}`} src={artUrl(name)} srcSet={artSet(name)} sizes={artSet(name) ? sizes : undefined} width={a.w} height={a.h} alt={alt}
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" draggable={false} style={style} />;
}

/** Le setole di una pennellata: fasci di linee irregolari che attraversano il riquadro. */
function bristles(seed: number, w: number, h: number, bands: number) {
  const r = seeded(seed), out: { d: string; sw: number; delay: number; len: number }[] = [];
  for (let b = 0; b < bands; b++) {
    const y0 = (h / bands) * (b + .5), flip = b % 2;
    for (let k = 0; k < 7; k++) {
      const y = y0 + (k - 3) * (h / bands / 5.4), drift = (r() - .5) * h * .10, x0 = -w * .06 - r() * w * .05, x1 = w * 1.06;
      const p = [[x0, y - h * .05], [w * .33, y + drift], [w * .66, y - drift * .6], [x1, y + h * .05]].map(([x, q]) => [flip ? w - x : x, q]);
      out.push({ d: `M${p[0].map(Math.round)}C${p[1].map(Math.round)} ${p[2].map(Math.round)} ${p[3].map(Math.round)}`, sw: (h / bands) * (.32 + r() * .22), delay: b * .055 + r() * .12, len: .45 + r() * .3 });
    }
  }
  return out;
}

/** A. Ink reveal: il disegno emerge sotto una pennellata irregolare, una volta sola, quando entra nello schermo. */
export function InkReveal({ name, alt, sizes, className = '', eager, delay = 0, skip, children }: ArtProps & { delay?: number; skip?: boolean; children?: ReactNode }) {
  const { w, h } = ART[name];
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [state, set] = useState<'attesa' | 'scorre' | 'fatto'>(() => (skip || isStill() ? 'fatto' : 'attesa'));
  const lines = useMemo(() => bristles(hash(name), w, h, 5), [name, w, h]);
  const small = typeof window !== 'undefined' && window.innerWidth < 700;
  useEffect(() => {
    if (state !== 'attesa' || !box.current) return;
    let live = true;
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      // Se l'immagine tarda o manca non si resta davanti a un foglio vuoto.
      const go = () => { if (live) set('scorre'); };
      const late = window.setTimeout(go, 1500);
      loadArt(name, small).then(go, go).finally(() => window.clearTimeout(late));
    }, { threshold: .08 });
    o.observe(box.current);
    return () => { live = false; o.disconnect(); };
  }, [state, name, small]);
  useEffect(() => {
    if (state !== 'scorre') return;
    let live = true;
    const done = () => { if (live) set('fatto'); };
    // Il segno resta finché l'immagine vera non è pronta, altrimenti ci sarebbe un istante vuoto.
    const t = window.setTimeout(() => { (box.current?.querySelector('img')?.decode() ?? Promise.resolve()).then(done, done); }, 1000 + delay);
    return () => { live = false; window.clearTimeout(t); };
  }, [state, delay]);
  return (
    <div ref={box} className={`reveal ${className}`} data-reveal={state} style={{ aspectRatio: `${w} / ${h}` }}>
      <Art name={name} alt={alt} sizes={sizes} eager={eager} />
      {state === 'scorre' && (
        <svg className="reveal-ink" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
            <g fill="none" stroke="#fff" strokeLinecap="butt">{lines.map((l, i) => <path key={i} d={l.d} pathLength={1} strokeWidth={l.sw} style={{ animationDelay: `${delay + l.delay * 1000}ms`, animationDuration: `${l.len * 1000}ms` }} />)}</g>
          </mask>
          <image href={artUrl(name, small)} width={w} height={h} mask={`url(#${id})`} />
        </svg>
      )}
      {children}
    </div>
  );
}

/** Un livello che si piega appena: ogni striscia si sposta di più quanto è lontana dal punto fermo. Il resto del disegno non si muove. */
export function WarpLayer({ name, axis, anchor, amp, speed = 1, wave = .02, className = '' }: { name: ArtName; axis: 'x' | 'y'; anchor: 0 | 1; amp: number; speed?: number; wave?: number; className?: string }) {
  const img = useRef<HTMLImageElement | null>(null);
  const { w: W, h: H } = ART[name];
  const { ref, wake } = useStage(({ ctx, w, h, t, still }) => {
    const im = img.current;
    if (!im) return false;
    const n = axis === 'x' ? W : H, step = 5, k = w / W, a = still ? 0 : amp;
    for (let i = 0; i < n; i += step) {
      const q = Math.abs(i / n - anchor) ** 1.6;
      const s = a * q * (Math.sin(i * wave - t * speed) + .45 * Math.sin(i * wave * 2.3 + t * speed * .7));
      if (axis === 'x') ctx.drawImage(im, i, 0, step, H, i * k, s * k, step * k + .4, h);
      else ctx.drawImage(im, 0, i, W, step, s * k, i * (h / H), w, step * (h / H) + .4);
    }
  }, { fps: 30 });
  useEffect(() => { let live = true; loadArt(name).then((i) => { if (live) { img.current = i; wake(); } }, () => { /* il disegno resta senza questo livello */ }); return () => { live = false; }; }, [name, wake]);
  return <canvas ref={ref} className={`warp ${className}`} aria-hidden="true" />;
}
