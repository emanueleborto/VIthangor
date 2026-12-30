// La clessidra: la sabbia scende davvero, e a ogni riposo confermato si capovolge.
import { useEffect, useRef } from 'react';
import { ART, artUrl } from '../art/art';
import { Art } from '../art/Art';
import { isStill, seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

const W = ART.clessidra.w, NECK = { x: 250, y: 462 }, PILE = 596;
export function AnimatedHourglass({ turn = 0, alt = '', sizes = '(max-width: 760px) 50vw, 26vw' }: { turn?: number; alt?: string; sizes?: string }) {
  const body = useRef<HTMLDivElement>(null);
  const grains = useRef<{ y: number; x: number; v: number; s: number }[]>([]);
  const r = useRef(seeded(9));
  const rush = useRef(0);
  const { ref, wake } = useStage(({ ctx, w, dt, still }) => {
    const k = w / W, g = grains.current, rand = r.current;
    if (still) return false;
    rush.current = Math.max(0, rush.current - dt);
    const many = rush.current > 0 ? 46 : 16;
    if (g.length < many && rand() < .7) g.push({ x: (rand() - .5) * 5, y: NECK.y, v: 26 + rand() * 30, s: 1.4 + rand() * 1.7 });
    ctx.save(); ctx.scale(k, k);
    for (const p of g) {
      p.v += 210 * dt; p.y += p.v * dt;
      if (p.y > PILE) { p.x += (rand() - .5) * 60; ctx.globalAlpha = .9; ctx.fillStyle = '#fff'; ctx.fillRect(NECK.x + p.x - 4, PILE + Math.abs(p.x) * .5, 2.6, 2); p.y = NaN; continue; }
      const x = NECK.x + p.x + (p.y - NECK.y) * -.035;
      ctx.fillStyle = '#101010'; ctx.globalAlpha = .55; ctx.fillRect(x - p.s * .5 - .8, p.y - .8, p.s + 1.6, p.s * 1.9 + 1.6);
      ctx.fillStyle = '#fff'; ctx.globalAlpha = 1; ctx.fillRect(x - p.s * .5, p.y, p.s, p.s * 1.9);
    }
    grains.current = g.filter((p) => p.y === p.y);
    ctx.restore();
  }, { fps: 40 });
  const seen = useRef(turn);
  useEffect(() => {
    if (seen.current === turn) return;
    seen.current = turn;
    const el = body.current;
    rush.current = 3.5; wake();
    if (!el || isStill()) return;
    // Mezzo giro, poi il disegno torna diritto con la sabbia di nuovo in alto. Un tocco la interrompe.
    const a = el.animate([
      { transform: 'rotate(0)', opacity: 1, easing: 'cubic-bezier(.6,0,.2,1)' },
      { transform: 'rotate(186deg)', opacity: 1, offset: .74, easing: 'ease-out' },
      { transform: 'rotate(180deg)', opacity: 1, offset: .86 },
      { transform: 'rotate(180deg)', opacity: 0, offset: .93, easing: 'step-end' },
      { transform: 'rotate(360deg)', opacity: 0, offset: .931 },
      { transform: 'rotate(360deg)', opacity: 1 },
    ], { duration: 1300 });
    const stop = () => a.finish();
    window.addEventListener('pointerdown', stop, { once: true });
    a.onfinish = () => window.removeEventListener('pointerdown', stop);
    return () => { window.removeEventListener('pointerdown', stop); a.cancel(); };
  }, [turn, wake]);
  return (
    <div className="hourglass" ref={body} style={{ aspectRatio: `${W} / ${ART.clessidra.h}` }}>
      <Art name="clessidra" alt={alt} sizes={sizes} />
      <canvas ref={ref} aria-hidden="true" />
      <i className="glint" aria-hidden="true" style={{ maskImage: `url("${artUrl('clessidra', true)}")`, WebkitMaskImage: `url("${artUrl('clessidra', true)}")` }} />
    </div>
  );
}
