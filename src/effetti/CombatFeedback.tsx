// Ciò che è successo davvero, detto con un segno: nulla qui decide o blocca il gioco.
import { useEffect, useRef, useState } from 'react';
import type { Character } from '../types';
import { derive } from '../rules/engine';
import { ease, isStill, seeded } from '../motion/motion';
import { useStage } from '../motion/stage';
import { filmEvents, IMPACT_EVENT, ROLL_EVENT, type RollNews } from './events';
import { AnimatedHourglass } from './Hourglass';

type Kind = 'attacco' | 'critico' | 'danno' | 'cura' | 'difesa' | 'lancio' | 'impatto';
interface Mark { kind: Kind; x: number; y: number; size: number; age: number; life: number; seed: number }
const LIFE: Record<Kind, number> = { attacco: .62, critico: 1.15, danno: 1.25, cura: 1.1, difesa: .7, lancio: .9, impatto: .55 };
const INK = () => getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#101010';
const RED = '#991c32', HOT = '#c3223f';

/** Dove sta sullo schermo il numero interessato; se non è visibile, il centro in basso. */
function spot(sel: string) {
  const seen = [...document.querySelectorAll<HTMLElement>(sel)].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.bottom > 130 && r.top < innerHeight).sort((a, b) => b.height - a.height)[0];
  if (seen) return { x: seen.left + Math.min(seen.width / 2, 110), y: seen.top + seen.height / 2, size: Math.min(240, Math.max(seen.width, seen.height)) };
  return { x: innerWidth / 2, y: innerHeight * .6, size: 120 };
}

/** Nell'Inventario si capovolge già la clessidra della pagina. */
const shown = (sel: string) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return !!r && r.bottom > 160 && r.top < innerHeight - 100; };

function paint(ctx: CanvasRenderingContext2D, m: Mark, w: number, h: number) {
  const q = m.age / m.life, r = seeded(m.seed), out = Math.max(0, 1 - Math.max(0, q - .55) / .45);
  ctx.save(); ctx.lineCap = 'butt';
  if (m.kind === 'attacco' || m.kind === 'critico') {
    // La traiettoria della mazza: dall'alto a sinistra in basso a destra.
    const go = ease(q * (m.kind === 'critico' ? 3 : 2.1)), k = m.size, big = m.kind === 'critico' ? 1.35 : 1;
    ctx.translate(m.x, m.y); ctx.rotate(.52);
    for (let i = 0; i < 34; i++) {
      const y = (i - 17) * k * .013 * big + (r() - .5) * 7, a = -k * (.62 + r() * .22), b = a + k * (1.15 + r() * .5) * Math.min(1, go * (1.02 + r() * .3)), wd = (2 + r() * 8) * big;
      ctx.strokeStyle = i % 11 === 4 || (m.kind === 'critico' && i % 4 === 1) ? HOT : INK(); ctx.globalAlpha = out * (.55 + r() * .4); ctx.lineWidth = wd * (1 - Math.abs(i - 17) / 24);
      ctx.beginPath(); ctx.moveTo(a, y - 30 + r() * 10); ctx.quadraticCurveTo((a + b) / 2, y + 26, b, y); ctx.stroke();
    }
    if (m.kind === 'critico') for (let i = 0; i < 60; i++) {
      const a = r() * 6.28, d = k * (.14 + r() * .6) * ease(q * 2.6), l = 12 + r() * 70; ctx.strokeStyle = i % 5 ? INK() : HOT; ctx.globalAlpha = out * .9; ctx.lineWidth = 1 + r() * 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(Math.cos(a) * (d + l), Math.sin(a) * (d + l)); ctx.stroke();
    }
  } else if (m.kind === 'danno') {
    // Una macchia che si allarga accanto ai punti ferita, con schizzi e una colatura.
    const R = Math.min(96, m.size * .42) * ease(q * 3.2); ctx.translate(m.x, m.y); ctx.fillStyle = RED; ctx.globalAlpha = out * .9; ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const a = (i / 160) * 6.283, n = 1 + .12 * Math.sin(a * 3 + m.seed) + .10 * Math.sin(a * 7 + m.seed * 2) + .34 * Math.max(0, Math.sin(a * 11 + m.seed)) ** 6; ctx.lineTo(Math.cos(a) * R * n, Math.sin(a) * R * n * .72); }
    ctx.fill();
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = R * (1.05 + r() * 1.3), s = (1 + r() * 8) * (1 - d / (R * 3 + 1)); ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * .8, Math.max(.4, s * 1.7), Math.max(.4, s), a, 0, 6.3); ctx.fill(); }
    for (let i = 0; i < 4; i++) { const x = (r() - .5) * R * 1.2, l = R * (.5 + r()) * ease(q * 1.6); ctx.fillRect(x, 0, 2 + r() * 3, l + R * .5); }
  } else if (m.kind === 'cura') {
    // Tratti sparsi che tornano a comporsi intorno al valore.
    const R = Math.min(130, m.size * .62), back = 1 - ease(q * 1.7); ctx.translate(m.x, m.y); ctx.strokeStyle = INK();
    for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283, far = 60 + r() * 150, turn = (r() - .5) * 2.4 * back, d = R + far * back, l = 9 + r() * 12; ctx.globalAlpha = out * (.4 + .6 * (1 - back)); ctx.lineWidth = 1.2 + r() * 2;
      const cx = Math.cos(a + turn * .4) * d, cy = Math.sin(a + turn * .4) * d * .72, t = a + 1.57 + turn; ctx.beginPath(); ctx.moveTo(cx - Math.cos(t) * l, cy - Math.sin(t) * l * .72); ctx.lineTo(cx + Math.cos(t) * l, cy + Math.sin(t) * l * .72); ctx.stroke(); }
  } else if (m.kind === 'difesa') {
    ctx.translate(m.x, m.y); ctx.strokeStyle = INK();
    for (let i = 0; i < 4; i++) { const R = (30 + i * 17 + 78 * ease(q * 1.5)) * (1 - i * .05); ctx.globalAlpha = out * (.9 - i * .2); ctx.lineWidth = 5 - i; ctx.setLineDash([R * (1.2 + r()), 6 + r() * 14]); ctx.beginPath(); ctx.arc(0, 0, R, r() * 6, r() * 6 + 6.2); ctx.stroke(); }
  } else {
    // Lancio e impatto: segni che scattano verso l'esterno da un punto.
    const n = m.kind === 'lancio' ? 40 : 26, R = m.kind === 'lancio' ? Math.min(w, h) * .2 : 74; ctx.translate(m.x, m.y);
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = R * (.25 + r() * .9) * ease(q * 2.2), l = (6 + r() * 34) * (1 - q); ctx.strokeStyle = i % 9 === 3 ? HOT : INK(); ctx.globalAlpha = out * .85; ctx.lineWidth = 1 + r() * 3.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.quadraticCurveTo(Math.cos(a + .1) * (d + l * .5), Math.sin(a + .1) * (d + l * .5), Math.cos(a) * (d + l), Math.sin(a) * (d + l)); ctx.stroke(); }
  }
  ctx.restore();
}

export function CombatFeedback({ c }: { c: Character }) {
  const marks = useRef<Mark[]>([]);
  const [crit, setCrit] = useState(0);
  const [rest, setRest] = useState<{ n: number; on: boolean }>({ n: 0, on: false });
  const { ref, wake } = useStage(({ ctx, w, h, dt }) => {
    marks.current = marks.current.filter((m) => (m.age += dt) < m.life);
    for (const m of marks.current) paint(ctx, m, w, h);
    return marks.current.length > 0;
  });
  const add = useRef((_k: Kind, _at: { x: number; y: number; size: number }) => { /* assegnata sotto */ });
  add.current = (kind, at) => { if (isStill()) return; marks.current = [...marks.current.slice(-4), { kind, ...at, age: 0, life: LIFE[kind], seed: Math.random() * 1e6 }]; wake(); };

  const last = useRef(c);
  useEffect(() => {
    const a = last.current; last.current = c;
    // Il passaggio di livello ha la sua animazione: qui niente segni sopra il testo.
    if (a === c || document.querySelector('.salita')) return;
    for (const e of filmEvents(a, c)) {
      if (e === 'danno') { const p = spot('[data-pf]'); add.current('danno', { ...p, x: Math.min(innerWidth - 60, p.x + p.size * 1.15), y: p.y - p.size * .1 }); }
      else if (e === 'cura') add.current('cura', spot('[data-pf]'));
      else if (e === 'temporanei') add.current('difesa', spot('[data-pf]'));
      else if (e === 'lancio' || e === 'potere' || e === 'livello') add.current('lancio', { x: innerWidth / 2, y: innerHeight * .42, size: 200 });
      else if (e.startsWith('riposo') && !shown('.rel-clessidra')) { setRest((r) => ({ n: r.n + 1, on: true })); }
    }
    if (a.inventory !== c.inventory && derive(c).ac > derive(a).ac) add.current('difesa', spot('[data-ca]'));
  }, [c]);
  useEffect(() => {
    const roll = (e: Event) => {
      const r = (e as CustomEvent<RollNews>).detail;
      if (r.kind !== 'attack') return;
      const s = document.querySelector('.scena-gioco')?.getBoundingClientRect(), vis = s && s.bottom > 160 && s.top < innerHeight - 120;
      const at = vis ? { x: s.left + s.width * .34, y: Math.min(innerHeight * .6, s.top + s.height * .5), size: Math.min(900, s.width * .62) } : { x: innerWidth / 2, y: innerHeight * .4, size: Math.min(760, innerWidth * .9) };
      if (r.natural === 20) { add.current('critico', at); setCrit((n) => n + 1); } else add.current('attacco', at);
    };
    const hit = (e: Event) => { const d = (e as CustomEvent<{ x: number; y: number }>).detail; add.current('impatto', { ...d, size: 80 }); };
    window.addEventListener(ROLL_EVENT, roll); window.addEventListener(IMPACT_EVENT, hit);
    return () => { window.removeEventListener(ROLL_EVENT, roll); window.removeEventListener(IMPACT_EVENT, hit); };
  }, []);
  useEffect(() => { if (!crit) return; const t = window.setTimeout(() => setCrit(0), 1250); return () => window.clearTimeout(t); }, [crit]);
  useEffect(() => { if (!rest.on) return; const t = window.setTimeout(() => setRest((r) => ({ ...r, on: false })), 2300); return () => window.clearTimeout(t); }, [rest]);
  // Prima si monta diritta, poi riceve il giro.
  const [turn, setTurn] = useState(0);
  useEffect(() => { if (rest.on) { const t = window.setTimeout(() => setTurn(rest.n), 120); return () => window.clearTimeout(t); } }, [rest]);
  return (
    <div className="feedback" aria-hidden="true">
      <canvas ref={ref} />
      {crit > 0 && <div className="crit-word" key={crit}><b>Critico</b><i>20</i></div>}
      {rest.on && <div className="rest-sign"><AnimatedHourglass turn={turn} sizes="180px" /></div>}
    </div>
  );
}
