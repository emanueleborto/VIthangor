// Il palco: una tela 2D che disegna solo quando serve. Si ferma fuori dallo schermo, a scheda nascosta,
// dopo un periodo senza interazioni e quando le animazioni sono ridotte (in quel caso resta un disegno fermo).
import { useCallback, useEffect, useRef } from 'react';
import { isStill } from './motion';

export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number; h: number;
  /** Secondi dall'avvio e dall'ultimo fotogramma. */
  t: number; dt: number;
  still: boolean;
  pointer: { x: number; y: number; on: boolean };
}
/** Restituire false significa: ho finito, risvegliami quando cambia qualcosa. */
export type Draw = (f: Frame) => boolean | void;

const IDLE = 40_000;
let lastInput = 0;
const sleepers = new Set<() => void>();
if (typeof window !== 'undefined') {
  const stir = () => { const slept = performance.now() - lastInput > IDLE; lastInput = performance.now(); if (slept) sleepers.forEach((f) => f()); };
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart']) window.addEventListener(e, stir, { passive: true, capture: true });
}

export function useStage(draw: Draw, { fps = 60, pointer = false, hint = false }: { fps?: number; pointer?: boolean; hint?: boolean } = {}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  useEffect(() => { fn.current = draw; });
  const start = useRef(() => { /* finché la tela non c'è */ });
  const wake = useCallback(() => start.current(), []);

  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext('2d', { willReadFrequently: hint });
    if (!cv || !ctx) return;
    let raf = 0, last = 0, t = 0, w = 0, h = 0, dpr = 1, seen = false;
    const ptr = { x: 0, y: 0, on: false };
    const frame = (now: number) => {
      raf = 0;
      if (!seen || document.hidden || !w || !h) return;
      const still = isStill();
      if (!still && now - last < 1000 / fps - 3) { raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
      last = now; t += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const more = fn.current({ ctx, w, h, t, dt, still, pointer: ptr });
      if (more !== false && !still && now - lastInput < IDLE) raf = requestAnimationFrame(frame);
    };
    start.current = () => { if (!raf && seen && !document.hidden) { last = performance.now() - 16; raf = requestAnimationFrame(frame); } };
    lastInput ||= performance.now();
    const size = new ResizeObserver(() => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      start.current();
    });
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; start.current(); }, { rootMargin: '40px' });
    size.observe(cv); view.observe(cv);
    const visible = () => start.current();
    const move = (e: PointerEvent) => {
      if (!seen) return;
      const r = cv.getBoundingClientRect();
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top;
      ptr.on = e.pointerType !== 'touch' && ptr.x > -40 && ptr.y > -40 && ptr.x < r.width + 40 && ptr.y < r.height + 40;
      if (ptr.on) start.current();
    };
    const wakeUp = () => start.current();
    sleepers.add(wakeUp);
    document.addEventListener('visibilitychange', visible);
    if (pointer) window.addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); sleepers.delete(wakeUp);
      document.removeEventListener('visibilitychange', visible); window.removeEventListener('pointermove', move);
      start.current = () => { /* smontata */ };
    };
  }, [fps, pointer, hint]);
  return { ref, wake };
}
