// Fiamma Sacra: la mano è un'immagine ferma, il fuoco è un livello a parte che si piega dal palmo in su.
import { useEffect, useRef } from 'react';
import { ART, loadArt } from '../art/art';
import { Art } from '../art/Art';
import { seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

const S = 1254, FX = 60, FW = ART['spell-sacred-flame-fuoco'].w, FH = ART['spell-sacred-flame-fuoco'].h, PALM = { x: 625, y: 728 };
interface Ash { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; a: number; red: boolean }

/** `burst` cambia a ogni lancio: per un istante la fiamma si allarga e prende il cremisi. */
export function SacredFlameEffect({ burst = 0, alt = '', eager }: { burst?: number; alt?: string; eager?: boolean }) {
  const img = useRef<HTMLImageElement | null>(null);
  const ash = useRef<Ash[]>([]);
  const rnd = useRef(seeded(5));
  const flare = useRef(0);
  const { ref, wake } = useStage(({ ctx, w, t, dt, still }) => {
    const im = img.current, k = w / S, r = rnd.current;
    if (!im) return false;
    flare.current = Math.max(0, flare.current - dt / 1.1);
    const f = still ? 0 : flare.current;
    ctx.save(); ctx.scale(k, k);
    // Il disegno, striscia per striscia: fermo sul palmo, libero in punta.
    const sx = im.naturalWidth / FW, sy = im.naturalHeight / FH, step = 5;
    for (let y = 0; y < FH; y += step) {
      const q = Math.max(0, (PALM.y - y) / PALM.y), a = still ? 0 : (15 + f * 26) * q ** 1.7;
      const dx = a * (Math.sin(y * .017 + t * 2.9) + .5 * Math.sin(y * .043 + t * 4.7));
      const grow = 1 + q * (f * .10 + (still ? 0 : .012 * Math.sin(t * 2.1)));
      ctx.drawImage(im, 0, y * sy, im.naturalWidth, step * sy, FX + dx + (PALM.x - FX) * (1 - grow), y - f * 34 * q, FW * grow, step + 1.2);
    }
    void sx;
    // Lingue d'inchiostro che si allungano e rientrano ai lati.
    if (!still) for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, ph = i * 1.9, len = (90 + 75 * Math.sin(t * 1.6 + ph) + f * 190), x = PALM.x + side * (150 + i * 46), y = 470 - i * 58, sway = Math.sin(t * 2.4 + ph) * 26;
      if (len < 24) continue;
      ctx.fillStyle = f > .15 && i < 4 ? '#c3223f' : '#101010'; ctx.globalAlpha = .82;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + side * 34 + sway, y - len * .5, x + side * 12 + sway * 1.6, y - len);
      ctx.quadraticCurveTo(x + side * 8 + sway * .6, y - len * .42, x - side * 13, y - 6); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Luce bianca nel palmo.
    const g = ctx.createRadialGradient(PALM.x, PALM.y, 0, PALM.x, PALM.y, 210 + f * 160), l = .55 + (still ? 0 : .15 * Math.sin(t * 3.3)) + f * .4;
    g.addColorStop(0, `rgba(255,255,255,${Math.min(1, l)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(PALM.x - 380, PALM.y - 380, 760, 760);
    // Cenere che sale e svanisce.
    if (!still) {
      const want = f > .05 ? 90 : 26;
      while (ash.current.length < want && (f > .05 || r() < .16)) ash.current.push({ x: PALM.x + (r() - .5) * 420, y: 600 - r() * 320, vx: (r() - .5) * 46, vy: -70 - r() * 120 - f * 210, r: 2 + r() * 6, life: 1.6 + r() * 2.2, age: 0, a: r() * 6, red: f > .3 && r() < .6 });
      ash.current = ash.current.filter((p) => (p.age += dt) < p.life);
      for (const p of ash.current) {
        p.x += (p.vx + Math.sin(t * 2 + p.a) * 26) * dt; p.y += p.vy * dt;
        ctx.globalAlpha = Math.min(1, p.age * 4) * (1 - p.age / p.life) ** 1.3;
        ctx.fillStyle = p.red ? '#991c32' : '#464646';
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + t); ctx.beginPath(); ctx.moveTo(0, -p.r * 1.7); ctx.lineTo(p.r * .6, 0); ctx.lineTo(0, p.r * 1.3); ctx.lineTo(-p.r * .5, 0); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }, { fps: 40 });
  useEffect(() => { let live = true; loadArt('spell-sacred-flame-fuoco', window.innerWidth < 700).then((i) => { if (live) { img.current = i; wake(); } }, () => { /* resta la mano */ }); return () => { live = false; }; }, [wake]);
  const seen = useRef(burst);
  useEffect(() => { if (seen.current !== burst) { seen.current = burst; flare.current = 1; wake(); } }, [burst, wake]);
  return (
    <div className="flame" style={{ aspectRatio: '1' }}>
      <canvas ref={ref} aria-hidden="true" />
      <Art name="spell-sacred-flame-mano" alt={alt} sizes="(max-width: 760px) 90vw, 42vw" eager={eager} />
    </div>
  );
}
