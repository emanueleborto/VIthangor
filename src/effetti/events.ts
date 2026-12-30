// Traduce i cambiamenti del personaggio in segni sulla scena. Solo scena: nessuna regola di gioco.
import type { Character } from '../types';

export type FilmEvent = 'danno' | 'cura' | 'temporanei' | 'lancio' | 'potere' | 'livello' | 'riposo-breve' | 'riposo-lungo' | 'ispirazione';

const fresh = (a: Character, b: Character) => {
  const known = new Set(a.log.map((e) => e.id));
  return b.log.filter((e) => !known.has(e.id));
};

export function filmEvents(a: Character, b: Character): FilmEvent[] {
  if (a === b || a.id !== b.id) return [];
  const news = fresh(a, b);
  const rest = news.find((e) => e.type === 'rest');
  if (rest) return [/^Riposo breve/.test(rest.text) ? 'riposo-breve' : 'riposo-lungo'];
  if (b.level > a.level) return ['livello'];
  const out: FilmEvent[] = [];
  const s = a.state, n = b.state;
  if (n.hpCurrent < s.hpCurrent || (n.hpCurrent === s.hpCurrent && n.hpTemp < s.hpTemp)) out.push('danno');
  else if (n.hpCurrent > s.hpCurrent) out.push('cura');
  else if (n.hpTemp > s.hpTemp) out.push('temporanei');
  if (news.some((e) => e.type === 'spell' && !/^Concentrazione su .* terminata/.test(e.text))) out.push('lancio');
  else if (news.some((e) => e.type === 'feature')) out.push('potere');
  if (n.inspiration && !s.inspiration) out.push('ispirazione');
  return out;
}

/** Un d20 appena tirato: serve solo a scegliere l'effetto, il risultato è già deciso e registrato altrove. */
export interface RollNews { kind: string; skillId?: string; natural: number }
export const ROLL_EVENT = 'vithangor-tiro';
export const announceRoll = (r: RollNews) => window.dispatchEvent(new CustomEvent<RollNews>(ROLL_EVENT, { detail: r }));
/** Un colpo d'inchiostro chiesto dalla scheda, per esempio scegliendo un'arma nell'armeria. */
export const IMPACT_EVENT = 'vithangor-impatto';
export const announceImpact = (x: number, y: number) => window.dispatchEvent(new CustomEvent(IMPACT_EVENT, { detail: { x, y } }));
