// Dal libro aperto salgono luce, polvere d'inchiostro e linee che per un attimo formano il segno della magia scelta.
import { useEffect, useMemo, useRef } from 'react';
import { seeded, hash } from '../motion/motion';
import { useStage } from '../motion/stage';
import { motifPaths } from './motif';

const W = 1122, BOOK = { x: 752, y: 700 };
/** `school` e `seed` cambiano il segno disegnato sopra il tomo. */
export function StudyLight({ school, seed }: { school: string; seed: string }) {
  const dust = useRef<{ x: number; y: number; vx: number; vy: number; age: number; life: number; s: number }[]>([]);
  const r = useRef(seeded(2));
  const born = useRef(-1);
  const time = useRef(0);
  const paths = useMemo(() => motifPaths(school, seed).slice(0, 26).map((d) => new Path2D(d)), [school, seed]);
  const { ref, wake } = useStage(({ ctx, w, t, dt, still }) => {
    const k = w / W, rand = r.current;
    time.current = t;
    if (born.current < 0) born.current = t;
    ctx.save(); ctx.scale(k, k);
    const g = ctx.createRadialGradient(BOOK.x, BOOK.y - 6, 4, BOOK.x, BOOK.y - 60, 210), l = .5 + (still ? 0 : .12 * Math.sin(t * 1.7));
    g.addColorStop(0, `rgba(255,255,255,${l})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(BOOK.x - 130, BOOK.y - 6); ctx.lineTo(BOOK.x - 190, BOOK.y - 220); ctx.lineTo(BOOK.x + 210, BOOK.y - 220); ctx.lineTo(BOOK.x + 140, BOOK.y - 20); ctx.fill();
    // Il segno sospeso, nel bianco accanto alla piuma.
    const age = still ? 9 : t - born.current;
    ctx.save(); ctx.translate(960, 540 + (still ? 0 : Math.sin(t * .8) * 6)); ctx.scale(1.18, 1.18); ctx.translate(-100, -100);
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim(); ctx.lineWidth = 1.1;
    paths.forEach((p, i) => { const q = Math.min(1, Math.max(0, (age - i * .03) / .5)); if (q <= 0) return; ctx.globalAlpha = .8; ctx.setLineDash([900 * q, 1800]); ctx.stroke(p); });
    ctx.restore(); ctx.setLineDash([]);
    if (!still) {
      if (dust.current.length < 34 && rand() < .3) dust.current.push({ x: BOOK.x + (rand() - .4) * 200, y: BOOK.y - 20, vx: 8 + rand() * 34, vy: -24 - rand() * 46, age: 0, life: 2.5 + rand() * 2.5, s: 1 + rand() * 2.6 });
      dust.current = dust.current.filter((p) => (p.age += dt) < p.life);
      ctx.fillStyle = '#101010';
      for (const p of dust.current) { p.x += (p.vx + Math.sin(t * 1.4 + p.s * 9) * 18) * dt; p.y += p.vy * dt; ctx.globalAlpha = Math.min(1, p.age * 2) * (1 - p.age / p.life) * .8; ctx.fillRect(p.x, p.y, p.s, p.s); }
    }
    ctx.restore();
  }, { fps: 30 });
  useEffect(() => { born.current = time.current; wake(); }, [paths, wake]);
  return <canvas ref={ref} className="study-light" aria-hidden="true" data-seed={hash(seed) % 97} />;
}
