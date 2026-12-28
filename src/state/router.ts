// Navigazione a hash: funziona su GitHub Pages, sopravvive al refresh e usa la cronologia del browser (tasto Indietro).
import { useEffect, useState } from 'react';
import type { Character } from '../types';

export const SECTIONS = [
  { id: 'panoramica', label: 'Panoramica' },
  { id: 'caratteristiche', label: 'Caratteristiche' },
  { id: 'competenze', label: 'Competenze' },
  { id: 'combattimento', label: 'Combattimento' },
  { id: 'magia', label: 'Magia' },
  { id: 'inventario', label: 'Inventario' },
  { id: 'risorse', label: 'Risorse' },
  { id: 'storia', label: 'Storia' },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

export type Route =
  | { name: 'home' }
  | { name: 'archive' }
  | { name: 'settings' }
  | { name: 'builder'; id: string; step: number }
  | { name: 'sheet'; id: string; section: SectionId };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'archivio') return { name: 'archive' };
  if (parts[0] === 'impostazioni') return { name: 'settings' };
  if (parts[0] === 'p' && parts[1]) {
    if (parts[2] === 'builder') {
      const step = Number(parts[3]);
      return { name: 'builder', id: parts[1], step: Number.isInteger(step) && step >= 0 ? step : 0 };
    }
    if (parts[2] === 'scheda') {
      const section = (SECTIONS.find((s) => s.id === parts[3])?.id ?? 'panoramica') as SectionId;
      return { name: 'sheet', id: parts[1], section };
    }
  }
  return { name: 'home' };
}

export function formatRoute(r: Route): string {
  switch (r.name) {
    case 'home': return '#/';
    case 'archive': return '#/archivio';
    case 'settings': return '#/impostazioni';
    case 'builder': return `#/p/${encodeURIComponent(r.id)}/builder/${r.step}`;
    case 'sheet': return `#/p/${encodeURIComponent(r.id)}/scheda/${r.section}`;
  }
}

/** Corregge un percorso non valido: personaggio inesistente → archivio; scheda di un personaggio incompleto → Builder. */
export function guardRoute(r: Route, characters: Character[], playable: (c: Character) => boolean): Route {
  if (r.name !== 'builder' && r.name !== 'sheet') return r;
  const c = characters.find((x) => x.id === r.id);
  if (!c) return { name: 'archive' };
  if (r.name === 'sheet' && !playable(c)) return { name: 'builder', id: c.id, step: c.builderStep };
  return r;
}

/** Destinazione di CONTINUA. */
export function continueRoute(c: Character, playable: (c: Character) => boolean): Route {
  return playable(c) ? { name: 'sheet', id: c.id, section: 'panoramica' } : { name: 'builder', id: c.id, step: c.builderStep };
}

const currentHash = () => (typeof window === 'undefined' ? '' : window.location.hash);

export function navigate(r: Route, opt: { replace?: boolean } = {}) {
  const h = formatRoute(r);
  if (h === currentHash()) return;
  if (opt.replace) window.history.replaceState(null, '', h);
  else window.history.pushState(null, '', h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(currentHash()));
  useEffect(() => {
    const on = () => setRoute(parseRoute(currentHash()));
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('popstate', on); };
  }, []);
  return route;
}
