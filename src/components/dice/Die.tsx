// Un dado vero su canvas 2D: rotola e si ferma sulla faccia uscita. Il risultato arriva già deciso dal motore dei tiri.
import { useEffect, useRef } from 'react';
import geometry from './dice.json';
import { isStill } from '../../film/motion';

type V3 = [number, number, number];
interface Solid { v: number[][]; f: number[][]; n: number[] }
const SOLIDS = geometry as unknown as Record<string, Solid>;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
type M3 = [V3, V3, V3];
const apply = (m: M3, p: V3): V3 => [dot(m[0], p), dot(m[1], p), dot(m[2], p)];
const mul = (a: M3, b: M3): M3 => {
  const c: V3[] = [0, 1, 2].map((i) => [b[0][i], b[1][i], b[2][i]] as V3);
  return a.map((r) => [dot(r, c[0]), dot(r, c[1]), dot(r, c[2])]) as M3;
};
function spin(axis: V3, a: number): M3 {
  const [x, y, z] = unit(axis), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]];
}
const centre = (s: Solid, f: number): V3 => { const p = s.f[f].map((i) => s.v[i] as V3); return [0, 1, 2].map((k) => p.reduce((t, q) => t + q[k], 0) / p.length) as V3; };
/** Verso «alto» della faccia: dal centro verso un vertice. */
const faceUp = (s: Solid, f: number): V3 => { const c = centre(s, f), p = s.v[s.f[f][0]]; return unit([p[0] - c[0], p[1] - c[1], p[2] - c[2]]); };

/** Orientamento finale: la faccia uscita guarda chi gioca, con il numero dritto. */
function rest(s: Solid, value: number): M3 {
  const f = Math.max(0, s.n.indexOf(value)), n = unit(centre(s, f)), u = faceUp(s, f), r = cross(u, n);
  const toViewer: M3 = [r, u, n];
  return mul(spin([1, 0, 0], .20), mul(spin([0, 1, 0], -.16), toViewer));
}

const SKIN = {
  normale: { face: [250, 250, 250], edge: '#0b0b0b', ink: '#0b0b0b' },
  alto: { face: [236, 178, 46], edge: '#0b0b0b', ink: '#0b0b0b' },
  basso: { face: [200, 24, 48], edge: '#ffffff', ink: '#ffffff' },
  spento: { face: [70, 70, 70], edge: '#8c8c8c', ink: '#c4c4c4' },
} as const;
export type DieSkin = keyof typeof SKIN;

function paint(ctx: CanvasRenderingContext2D, size: number, s: Solid, m: M3, skin: DieSkin, dx: number, dy: number, k: number, sides: number) {
  const { face, edge, ink } = SKIN[skin], R = size * .43 * k, cx = size / 2 + dx, cy = size / 2 + dy;
  const v = s.v.map((p) => apply(m, p as V3)), L = unit([-.55, .75, .75]);
  const P = (p: V3) => { const z = 3.6 / (3.6 - p[2]); return [cx + p[0] * R * z, cy - p[1] * R * z] as const; };
  s.f.forEach((f, i) => {
    const c = apply(m, centre(s, i)), n = unit(c);
    if (n[2] <= .02) return;
    const g = .42 + .85 * Math.max(0, dot(n, L)) + .10 * n[1];
    ctx.beginPath();
    f.forEach((q, j) => { const [x, y] = P(v[q]); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath();
    ctx.fillStyle = `rgb(${face.map((q) => Math.min(255, Math.round(q * g))).join(',')})`;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * .014); ctx.lineJoin = 'miter'; ctx.strokeStyle = edge; ctx.globalAlpha = .45 + .55 * n[2]; ctx.stroke(); ctx.globalAlpha = 1;
    if (n[2] < .22) return;
    const u = apply(m, faceUp(s, i)), r = unit(cross(u, n)), [ox, oy] = P(c);
    ctx.save();
    ctx.transform(r[0], -r[1], -u[0], u[1], ox, oy);
    const px = R * ({ 4: .62, 6: .98, 8: .60, 10: .50, 12: .50, 20: .40 }[sides] ?? .4);
    ctx.font = `600 ${px}px "Schibsted Grotesk Variable", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = ink; ctx.globalAlpha = Math.min(1, .25 + n[2]);
    const t = String(s.n[i]);
    ctx.fillText(t, 0, px * .06);
    if ((t === '6' || t === '9') && sides > 8) ctx.fillRect(-px * .16, px * .40, px * .32, px * .055);
    ctx.restore();
  });
}

export function Die({ sides, value, size = 76, skin = 'normale', delay = 0, still }: { sides: number; value: number; size?: number; skin?: DieSkin; delay?: number; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext('2d'), s = SOLIDS[sides];
    if (!cv || !ctx || !s) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    const end = rest(s, value), axis = unit([.5 + Math.random() * .5, -.8 + Math.random() * .4, (Math.random() - .5) * .8]), turns = 7 + Math.random() * 3;
    const frame = (t: number) => {
      const q = Math.min(1, Math.max(0, t)), e = 1 - (1 - q) ** 3;
      const hop = Math.abs(Math.cos(q * Math.PI * 2.5)) * (1 - q) ** 1.6;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
      paint(ctx, size, s, mul(spin(axis, turns * (1 - e)), end), q >= .92 ? skin : skin === 'spento' ? 'spento' : 'normale', (1 - e) * size * .10, -hop * size * .12, 1 - .10 * hop, sides);
    };
    if (still ?? isStill()) { frame(1); return; }
    let raf = 0; const t0 = performance.now() + delay;
    const loop = (now: number) => { const t = (now - t0) / 820; frame(t); if (t < 1) raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sides, value, size, skin, delay, still]);
  return <canvas ref={ref} className="die" style={{ width: size, height: size }} aria-hidden="true" />;
}
