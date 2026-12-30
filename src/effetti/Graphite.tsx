// Tracce di grafite che seguono il cursore per un momento. Ferme quando il cursore è fermo.
import { useRef } from 'react';
import { seeded } from '../motion/motion';
import { useStage } from '../motion/stage';

export function GraphiteTrail() {
  const marks = useRef<{ x: number; y: number; dx: number; dy: number; age: number }[]>([]);
  const last = useRef({ x: -1, y: -1 });
  const r = useRef(seeded(4));
  const { ref } = useStage(({ ctx, dt, still, pointer }) => {
    if (still) return false;
    const l = last.current, rand = r.current;
    if (pointer.on && l.x >= 0) {
      const dx = pointer.x - l.x, dy = pointer.y - l.y, d = Math.hypot(dx, dy);
      if (d > 5) for (let i = 0; i < Math.min(3, d / 9); i++) { const o = (rand() - .5) * 22, u = rand(); marks.current.push({ x: l.x + dx * u - (dy / d) * o, y: l.y + dy * u + (dx / d) * o, dx: (dx / d) * (7 + rand() * 20), dy: (dy / d) * (7 + rand() * 20), age: 0 }); }
      if (d > 5) last.current = { x: pointer.x, y: pointer.y };
    } else last.current = pointer.on ? { x: pointer.x, y: pointer.y } : { x: -1, y: -1 };
    marks.current = marks.current.filter((m) => (m.age += dt) < .9).slice(-130);
    ctx.strokeStyle = '#686868'; ctx.lineWidth = .9;
    for (const m of marks.current) { ctx.globalAlpha = .55 * (1 - m.age / .9); ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + m.dx, m.y + m.dy); ctx.stroke(); }
    ctx.globalAlpha = 1;
    return marks.current.length > 0;
  }, { pointer: true });
  return <canvas ref={ref} className="graphite" aria-hidden="true" />;
}
