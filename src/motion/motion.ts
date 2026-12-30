import { useEffect, useState } from 'react';

/** Vero se il movimento va ridotto: scelta nelle impostazioni dell'app o preferenza del sistema. */
export function isStill(): boolean {
  return document.documentElement.dataset.motion === 'reduced' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Vero quando la finestra è almeno larga `px`. */
export function useWide(px: number) {
  const q = `(min-width: ${px}px)`;
  const [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q), read = () => set(m.matches);
    read();
    m.addEventListener('change', read);
    return () => m.removeEventListener('change', read);
  }, [q]);
  return on;
}

/** Numeri casuali ripetibili: lo stesso seme dà sempre lo stesso disegno. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const easeIO = (t: number) => { const x = clamp(t); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
