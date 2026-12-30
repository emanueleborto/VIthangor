// I bozzetti dello storyboard passati a inchiostro, e le regole che li legano al gioco.
import type { Character } from '../types';
import type { SectionId } from '../state/router';
import type { FilmEvent } from './events';

export const DRAWINGS = ['occhio', 'inchino', 'carte', 'moneta', 'corte', 'maschere', 'clessidra', 'ombra', 'spilla', 'mantello', 'cappello', 'duevolti', 'volti', 'volto', 'figura'] as const;
export type Drawing = typeof DRAWINGS[number];

/** Percorso di un disegno, valido sia nella build normale sia in quella servita dalla radice del ramo. */
export const inkAsset = (d: Drawing) => `${import.meta.env.MODE === 'branch' ? './public/' : import.meta.env.BASE_URL}inchiostro/${d}.webp`;

const SECTION_DRAWING: Partial<Record<SectionId, Drawing>> = { panoramica: 'carte', magia: 'clessidra', inventario: 'moneta', risorse: 'cappello', combattimento: 'ombra', caratteristiche: 'volto', competenze: 'corte' };

/** Il disegno di fondo racconta lo stato: a terra, sdoppiato, concentrato. Altrimenti è quello della sezione. */
export function backdrop(c: Character, section: SectionId): Drawing {
  if (c.state.dead || c.state.hpCurrent <= 0) return 'maschere';
  if (c.state.duplicateActive) return 'duevolti';
  if (c.state.concentration) return 'spilla';
  return SECTION_DRAWING[section] ?? 'occhio';
}

const EVENT_DRAWING: Record<FilmEvent, Drawing | null> = {
  danno: 'mantello', cura: 'volto', temporanei: null, lancio: 'clessidra', potere: 'ombra',
  livello: 'volto', 'riposo-breve': 'cappello', 'riposo-lungo': 'cappello', ispirazione: 'occhio',
};
/** Un solo momento per volta: vale il primo evento che ha un disegno. */
export const eventDrawing = (events: FilmEvent[]): Drawing | null => events.map((e) => EVENT_DRAWING[e]).find((s) => s != null) ?? null;

export interface RollNews { kind: string; skillId?: string; natural: number }
export function rollDrawing(r: RollNews): Drawing | null {
  if (r.natural === 20) return 'moneta';
  if (r.natural === 1) return 'volti';
  return r.skillId === 'deception' ? 'duevolti' : null;
}

export const ROLL_EVENT = 'vithangor-tiro';
export const announceRoll = (r: RollNews) => window.dispatchEvent(new CustomEvent<RollNews>(ROLL_EVENT, { detail: r }));
