// INK DUPLICATION. Vithangor resta fermo; la copia nasce dai suoi stessi tratti e, quando finisce, vi ritorna.
import { useEffect, useRef, useState } from 'react';
import { ART, artUrl, loadArt, publicAsset } from '../art/art';
import { Art } from '../art/Art';
import { clamp, easeIO, isStill, seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

const W = 1536, H = 1024, CX = 1030, CY = 470;
/** Il mantello da cui si staccano i tratti: punti lungo il bordo destro della figura reale. */
const EDGE: [number, number][] = [[520, 262], [556, 330], [604, 400], [612, 480], [646, 545], [628, 620], [580, 690], [566, 760], [548, 850], [520, 915]];
const edgeAt = (y: number) => { let i = 0; while (i < EDGE.length - 2 && EDGE[i + 1][1] < y) i++; const [a, b] = [EDGE[i], EDGE[i + 1]], k = clamp((y - a[1]) / (b[1] - a[1])); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] as const; };

interface Stroke { p: number[]; ox: number; oy: number; wait: number; seed: number; stamped: boolean }
let shared: Promise<number[][]> | null = null;
const loadStrokes = () => (shared ??= fetch(publicAsset('illustrazioni/duplicato-tratti.json')).then((r) => { if (!r.ok) throw new Error('tratti'); return r.json(); }).catch((e) => { shared = null; throw e; }));

function prepare(raw: number[][]): Stroke[] {
  const r = seeded(3);
  return raw.map((p) => {
    const mx = p[4], my = p[5], [ex, ey] = edgeAt(270 + (my / H) * 620 + (r() - .5) * 90);
    return { p, ox: ex - 14 - r() * 26, oy: ey, wait: clamp(Math.hypot((mx - CX) / 560, (my - CY) / 470)) * .52 + r() * .10, seed: r() * 6.28, stamped: false };
  });
}
/** Filamenti che restano vivi quando la copia è formata. */
const FILAMENTS = (() => {
  const r = seeded(21);
  return Array.from({ length: 26 }, (_, i) => {
    const [x, y] = edgeAt(275 + (i / 26) * 560), a = r() * 6.28;
    return { x, y, ex: 700 + r() * 620, ey: 60 + r() * 800, c1: [640 + r() * 160, y - 180 + r() * 260], c2: [720 + r() * 380, 60 + r() * 640], a, s: .5 + r() * .8, red: i % 13 === 5 };
  });
})();

/** `on` decide se la copia c'è. Il movimento parte da solo a ogni cambio; `onSettled` avvisa quando è formata. */
export function DuplicateManifestation({ on, alt, onSettled, eager }: { on: boolean; alt: string; onSettled?: () => void; eager?: boolean }) {
  const strokes = useRef<Stroke[]>([]);
  const copy = useRef<HTMLImageElement | null>(null);
  const mask = useRef<HTMLCanvasElement | null>(null);
  const mix = useRef<HTMLCanvasElement | null>(null);
  const p = useRef(on ? 1 : 0);
  const settled = useRef(on);
  const [ready, setReady] = useState(false);
  const [failed, fail] = useState(false);

  const { ref, wake } = useStage(({ ctx, w, t, dt, still, pointer }) => {
    const im = copy.current, k = w / W;
    if (!im || !strokes.current.length) return false;
    const target = on ? 1 : 0;
    if (still) p.current = target;
    else p.current = target > p.current ? Math.min(1, p.current + dt / 2.7) : Math.max(0, p.current - dt / 1.7);
    const q = p.current, ink = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#101010';
    ctx.save(); ctx.scale(k, k); ctx.lineCap = 'round';

    if (q >= 1) ctx.drawImage(im, 0, 0, W, H);
    else if (q > 0) {
      const mk = mask.current!, mc = mk.getContext('2d')!, ox = mix.current!, oc = ox.getContext('2d')!, f = mk.width / W;
      // La maschera cresce sotto i tratti già arrivati: dall'interno verso l'esterno, con i bordi imperfetti.
      const reset = strokes.current.some((s) => s.stamped && q * 1.25 - s.wait < .28);
      if (reset) { mc.clearRect(0, 0, mk.width, mk.height); for (const s of strokes.current) s.stamped = false; }
      mc.strokeStyle = '#000'; mc.lineCap = 'round'; mc.lineWidth = 40 * f;
      mc.beginPath();
      for (const s of strokes.current) if (!s.stamped && q * 1.25 - s.wait >= .34) { s.stamped = true; mc.moveTo(s.p[0] * f, s.p[1] * f); for (let i = 2; i < s.p.length; i += 2) mc.lineTo(s.p[i] * f, s.p[i + 1] * f); }
      mc.stroke();
      oc.globalCompositeOperation = 'copy'; oc.drawImage(im, 0, 0, ox.width, ox.height);
      oc.globalCompositeOperation = 'destination-in'; oc.drawImage(mk, 0, 0, ox.width, ox.height);
      ctx.drawImage(ox, 0, 0, W, H);
      // I tratti in volo: escono dal mantello, si allungano, si posano.
      ctx.strokeStyle = ink; ctx.lineWidth = 1.7;
      const back = !on;
      for (let bucket = 0; bucket < 4; bucket++) {
        ctx.globalAlpha = [.35, .6, .85, .5][bucket];
        ctx.beginPath();
        for (const s of strokes.current) {
          const u = (q * 1.25 - s.wait) / .36;
          if (u <= .02 || u >= 1.25) continue;
          if (Math.min(3, Math.floor(u * 3.2)) !== bucket) continue;
          const e = easeIO(u), loose = 1 - e, sway = Math.sin(t * 5 + s.seed) * 46 * loose, spread = back ? 90 * Math.sin(u * 3.14) * Math.sin(s.seed * 3) : 0;
          for (let i = 0; i < s.p.length; i += 2) {
            const lag = clamp(e + (i / s.p.length - .5) * .22 * loose * 2), arch = Math.sin(lag * Math.PI) * (-70 + Math.sin(s.seed) * 90) * loose * 1.4;
            const x = s.ox + (s.p[i] - s.ox) * lag + sway * .3, y = s.oy + (s.p[i + 1] - s.oy) * lag + arch + sway + spread;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Alcuni filamenti non smettono di vibrare, e sentono il cursore.
    const live = clamp(q * 1.6);
    if (live > 0) {
      const px = pointer.x / k, py = pointer.y / k;
      for (const f of FILAMENTS) {
        const wob = still ? 0 : 1, sx = Math.sin(t * f.s * 1.7 + f.a) * 13 * wob, sy = Math.cos(t * f.s * 1.3 + f.a * 2) * 15 * wob;
        let [x2, y2] = [f.c2[0] + sx, f.c2[1] + sy];
        if (pointer.on) { const dx = px - x2, dy = py - y2, d = Math.hypot(dx, dy), g = Math.max(0, 1 - d / 330) * (f.a > 3 ? 90 : -90); x2 += (dx / (d || 1)) * g; y2 += (dy / (d || 1)) * g; }
        const L = 1500;
        ctx.setLineDash([L * live, L * 2]);
        ctx.strokeStyle = f.red ? '#c3223f' : ink; ctx.globalAlpha = f.red ? .9 : .5; ctx.lineWidth = f.red ? 1.6 : 1.1;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.bezierCurveTo(f.c1[0] + sx * .5, f.c1[1] + sy * .5, x2, y2, f.ex + sy, f.ey + sx); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (q === 1 && !settled.current) { settled.current = true; onSettled?.(); }
    if (q === 0) settled.current = false;
    return q > 0 || on;
  }, { fps: 45, pointer: true });

  useEffect(() => {
    let live = true;
    const small = window.innerWidth < 700;
    Promise.all([loadArt('vithangor-duplicate-copia', small), loadStrokes()]).then(([im, raw]) => {
      if (!live) return;
      copy.current = im; strokes.current = prepare(raw);
      for (const [r, f] of [[mask, .5], [mix, small ? .55 : 1]] as const) { const c = document.createElement('canvas'); c.width = W * f; c.height = H * f; r.current = c; }
      setReady(true); wake();
    }, () => live && fail(true));
    return () => { live = false; };
  }, [wake]);
  useEffect(() => { if (ready) wake(); }, [on, ready, wake]);

  return (
    <div className="duplicate" data-on={on} style={{ aspectRatio: `${W} / ${H}` }}>
      <Art name="vithangor-duplicate-reale" alt={alt} sizes="(max-width: 760px) 170vw, 66vw" eager={eager} />
      {failed ? on && <img className="art copy-still" src={artUrl('vithangor-duplicate-copia', true)} width={ART['vithangor-duplicate-copia'].w} height={H} alt="" /> : <canvas ref={ref} aria-hidden="true" />}
    </div>
  );
}

const LINES = [
  'Io avrei detto di no. Tu, invece, hai sorriso.',
  'Guardano me. Come sempre, del resto.',
  'Se chiedono, l’idea era tua.',
  'Quello vero è quello che parla meno.',
  'Hai mentito bene. Quasi quanto me.',
  'Tranquillo: uno dei due sa quello che fa.',
];
/** Una battuta ogni tanto, scritta di fianco. Compare poco dopo l'evocazione e poi di rado. */
export function Whisper({ on }: { on: boolean }) {
  const [line, say] = useState<string | null>(null);
  useEffect(() => {
    if (!on) { say(null); return; }
    let hide = 0;
    const speak = () => { say(LINES[Math.floor(Math.random() * LINES.length)]); hide = window.setTimeout(() => say(null), 6500); };
    const first = window.setTimeout(speak, isStill() ? 400 : 3400), again = window.setInterval(speak, 75_000);
    return () => { window.clearTimeout(first); window.clearTimeout(hide); window.clearInterval(again); };
  }, [on]);
  return <p className="whisper" aria-live="polite">{line && <span key={line}>{line}</span>}</p>;
}
