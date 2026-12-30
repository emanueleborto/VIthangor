import { useEffect, useState } from 'react';

/** Vero se il movimento va ridotto: scelta nelle impostazioni dell'app o preferenza del sistema. */
export function isStill(): boolean {
  return document.documentElement.dataset.motion === 'reduced' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

const KEY = 'vithangor:film';
const CHANGE = 'vithangor-film';
const paused = () => { try { return localStorage.getItem(KEY) === 'fermo'; } catch { return false; } };

/** Se i filmati di sfondo possono muoversi, e il comando per fermarli ovunque. */
export function useFilmPlaying() {
  const [state, set] = useState(() => ({ still: isStill(), paused: paused() }));
  useEffect(() => {
    const read = () => set((s) => ({ still: isStill(), paused: s.paused }));
    const change = (e: Event) => set({ still: isStill(), paused: (e as CustomEvent<boolean>).detail });
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const root = new MutationObserver(read);
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    media.addEventListener('change', read);
    window.addEventListener(CHANGE, change);
    return () => { root.disconnect(); media.removeEventListener('change', read); window.removeEventListener(CHANGE, change); };
  }, []);
  const toggle = () => {
    const next = !state.paused;
    try { localStorage.setItem(KEY, next ? 'fermo' : 'acceso'); } catch { /* vale per questa visita */ }
    window.dispatchEvent(new CustomEvent(CHANGE, { detail: next }));
  };
  return { playing: !state.still && !state.paused, still: state.still, toggle };
}
