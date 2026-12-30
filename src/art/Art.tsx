import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ART, artSet, artUrl, loadArt, type ArtName } from './art';
import { isStill, seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

interface ArtProps { name: ArtName; alt?: string; sizes?: string; className?: string; eager?: boolean; style?: CSSProperties; onAnimationEnd?: () => void }
/** Un'illustrazione con dimensioni note, così la pagina non salta quando arriva. */
export function Art({ name, alt = '', sizes = '100vw', className = '', eager, style, onAnimationEnd }: ArtProps) {
  const a = ART[name];
  return <img className={`art ${className}`} src={artUrl(name)} srcSet={artSet(name)} sizes={artSet(name) ? sizes : undefined} width={a.w} height={a.h} alt={alt}
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" draggable={false} style={style} onAnimationEnd={onAnimationEnd} />;
}

/** Il bordo di una pennellata: piena a sinistra, setole appuntite al centro, vuota a destra. Scorrendo scopre il disegno e alla fine lo copre tutto, senza buchi. */
const BRUSH = (() => {
  const r = seeded(12), rows = 64, h = 100 / rows;
  let d = '';
  for (let i = 0; i < rows; i++) {
    const y = i * h, slow = 18 * Math.sin(i * .16) + 9 * Math.sin(i * .57), tip = 164 + slow + (r() - .5) * 16, root = 112 + slow * .5;
    d += `M0 ${(y - .15).toFixed(2)}H${root.toFixed(1)}L${tip.toFixed(1)} ${(y + h / 2).toFixed(2)}L${root.toFixed(1)} ${(y + h + .15).toFixed(2)}H0Z`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 100' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`;
})();

/** A. Ink reveal: il disegno emerge sotto una pennellata irregolare, una volta sola, quando entra nello schermo. */
export function InkReveal({ name, alt, sizes, className = '', eager, delay = 0, skip, children }: ArtProps & { delay?: number; skip?: boolean; children?: ReactNode }) {
  const { w, h } = ART[name];
  const box = useRef<HTMLDivElement>(null);
  const [state, set] = useState<'attesa' | 'scorre' | 'fatto'>(() => (skip || isStill() ? 'fatto' : 'attesa'));
  useEffect(() => {
    if (state !== 'attesa' || !box.current) return;
    let live = true;
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      // Se l'immagine tarda o manca non si resta davanti a un foglio vuoto.
      const go = () => { if (live) set('scorre'); };
      const late = window.setTimeout(go, 4000);
      const im = box.current?.querySelector('img');
      (im ? im.decode() : Promise.resolve()).then(go, go).finally(() => window.clearTimeout(late));
    }, { threshold: .08 });
    o.observe(box.current);
    return () => { live = false; o.disconnect(); };
  }, [state, name]);
  return (
    <div ref={box} className={`reveal ${className}`} data-reveal={state} style={{ aspectRatio: `${w} / ${h}` }}>
      <Art name={name} alt={alt} sizes={sizes} eager={eager} style={state === 'scorre' ? { maskImage: BRUSH, WebkitMaskImage: BRUSH, animationDelay: `${delay}ms` } : undefined} onAnimationEnd={() => set('fatto')} />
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
