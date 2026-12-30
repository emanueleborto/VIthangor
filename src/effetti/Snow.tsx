// Neve a più profondità e vento nella direzione del mantello (da destra verso sinistra).
import { useRef } from 'react';
import { seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

interface Flake { x: number; y: number; z: number; a: number }
interface Gust { y: number; x: number; len: number; bend: number; v: number }

export function SnowField({ density = 1, wind = true }: { density?: number; wind?: boolean }) {
  const flakes = useRef<Flake[]>([]);
  const gusts = useRef<Gust[]>([]);
  const r = useRef(seeded(17));
  const { ref } = useStage(({ ctx, w, h, t, dt, still }) => {
    const rand = r.current, want = Math.round(Math.min(190, (w * h) / 7200) * density);
    while (flakes.current.length < want) flakes.current.push({ x: rand(), y: rand(), z: rand() ** 1.8, a: rand() * 6.28 });
    if (flakes.current.length > want) flakes.current.length = want;
    const blow = 1 + .5 * Math.sin(t * .23) + .25 * Math.sin(t * .71);
    ctx.lineCap = 'round';
    for (const f of flakes.current) {
      const v = 26 + f.z * 150;
      if (!still) { f.x -= ((v * 1.05 * blow) / w) * dt; f.y += ((v * .62 + Math.sin(t + f.a) * 7) / h) * dt; }
      if (f.x < -.03) { f.x += 1.06; f.y = rand(); } if (f.y > 1.03) { f.y -= 1.06; f.x = rand() * 1.1; }
      const x = f.x * w, y = f.y * h, s = 1 + f.z * 2.9, l = s * (1.3 + f.z * 2.6) * blow;
      // Un bordo scuro sottile tiene leggibile il fiocco sia sul cielo bianco sia sulla roccia.
      ctx.globalAlpha = .30 + f.z * .32; ctx.strokeStyle = '#686868'; ctx.lineWidth = s + .9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y - l * .55); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = s; ctx.stroke();
    }
    if (wind && !still) {
      if (gusts.current.length < 5 && rand() < .02) gusts.current.push({ x: w * 1.05, y: h * (.05 + rand() * .7), len: w * (.18 + rand() * .3), bend: 14 + rand() * 40, v: w * (.16 + rand() * .18) });
      ctx.strokeStyle = '#686868'; ctx.lineWidth = .8;
      gusts.current = gusts.current.filter((g) => (g.x -= g.v * dt) > -g.len);
      for (const g of gusts.current) for (let j = 0; j < 3; j++) {
        ctx.globalAlpha = .34 * Math.min(1, (g.x + g.len) / (w * .3)) * Math.min(1, (w * 1.05 - g.x) / (w * .2));
        ctx.beginPath(); ctx.moveTo(g.x, g.y + j * 7);
        ctx.bezierCurveTo(g.x + g.len * .3, g.y - g.bend + j * 5, g.x + g.len * .6, g.y + g.bend + j * 9, g.x + g.len * (1 - j * .1), g.y - g.bend * .4 + j * 4); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }, { fps: 40 });
  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}
