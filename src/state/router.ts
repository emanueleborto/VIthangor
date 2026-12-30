// Navigazione a hash: funziona su GitHub Pages, sopravvive al refresh e usa la cronologia del browser (tasto Indietro).
import { useEffect, useState } from 'react';

/** Le cinque sezioni, con le parti interne raggiungibili con un indirizzo proprio. */
export const SECTIONS = [
  { id: 'personaggio', label: 'Personaggio', icon: 'panoramica', parts: ['studio', 'caratteristiche', 'competenze', 'progressione'] },
  { id: 'gioco', label: 'Gioco', icon: 'combattimento', parts: [] },
  { id: 'grimorio', label: 'Grimorio', icon: 'magia', parts: ['incantesimi', 'dominio'] },
  { id: 'inventario', label: 'Inventario', icon: 'equipaggiamento', parts: ['armeria', 'reliquie', 'oggetti', 'monete'] },
  { id: 'diario', label: 'Diario', icon: 'storia', parts: ['storia', 'filmati', 'identita', 'note'] },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

export type Route = { name: 'home' } | { name: 'settings' } | { name: 'sheet'; section: SectionId; part?: string };

/** Gli indirizzi delle versioni precedenti restano validi: #/p/vithangor/scheda/<sezione>. */
const OLD: Record<string, [SectionId, string?]> = {
  panoramica: ['gioco'], combattimento: ['gioco'], risorse: ['gioco'],
  caratteristiche: ['personaggio', 'caratteristiche'], competenze: ['personaggio', 'competenze'],
  magia: ['grimorio'], inventario: ['inventario'], storia: ['diario'],
};

const safe = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };

export function parseRoute(hash: string): Route {
  const [a, b, c, d] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safe);
  if (a === 'impostazioni') return { name: 'settings' };
  const section = SECTIONS.find((s) => s.id === a);
  if (section) return (section.parts as readonly string[]).includes(b) ? { name: 'sheet', section: section.id, part: b } : { name: 'sheet', section: section.id };
  if (a === 'p' && b && c === 'scheda') {
    const [id, part] = OLD[d] ?? ['gioco'];
    return part ? { name: 'sheet', section: id, part } : { name: 'sheet', section: id };
  }
  return { name: 'home' };
}

export function formatRoute(r: Route): string {
  if (r.name === 'home') return '#/';
  if (r.name === 'settings') return '#/impostazioni';
  return `#/${r.section}${r.part ? `/${r.part}` : ''}`;
}
export const to = (section: SectionId, part?: string) => formatRoute({ name: 'sheet', section, part });

const currentHash = () => (typeof window === 'undefined' ? '' : window.location.hash);

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(currentHash()));
  useEffect(() => {
    const on = () => {
      const r = parseRoute(currentHash());
      // Un vecchio indirizzo diventa quello nuovo senza aggiungere passi alla cronologia.
      if (/^#\/p\//.test(currentHash())) window.history.replaceState(null, '', formatRoute(r));
      setRoute(r);
    };
    on();
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('popstate', on); };
  }, []);
  return route;
}
