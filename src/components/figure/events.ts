// Traduce i cambiamenti del personaggio in reazioni della figura. Solo scena: nessuna regola di gioco.
import type { Character } from '../../types';
import type { FigureEvent, FigureState } from './engine';

const fresh = (a: Character, b: Character) => {
  const known = new Set(a.log.map((e) => e.id));
  return b.log.filter((e) => !known.has(e.id));
};

export function figureEvents(a: Character, b: Character): FigureEvent[] {
  if (a === b || a.id !== b.id) return [];
  const news = fresh(a, b);
  const rest = news.find((e) => e.type === 'rest');
  if (rest) return [/^Riposo breve/.test(rest.text) ? 'riposo-breve' : 'riposo-lungo'];
  if (b.level > a.level) return ['livello'];
  const out: FigureEvent[] = [];
  const s = a.state, n = b.state;
  if (n.hpCurrent < s.hpCurrent || (n.hpCurrent === s.hpCurrent && n.hpTemp < s.hpTemp)) out.push('danno');
  else if (n.hpCurrent > s.hpCurrent) out.push('cura');
  else if (n.hpTemp > s.hpTemp) out.push('temporanei');
  if (news.some((e) => e.type === 'spell' && !/^Concentrazione su .* terminata/.test(e.text))) out.push('lancio');
  else if (news.some((e) => e.type === 'feature')) out.push('potere');
  if (n.inspiration && !s.inspiration) out.push('ispirazione');
  return out;
}

export const duplicityStarted = (a: Character, b: Character) => a.id === b.id && fresh(a, b).some((e) => e.type === 'feature' && /Invocare duplicità/.test(e.text));

export function figureState(c: Character, d: { hpMax: number; dead: boolean }, double = false): FigureState {
  const cur = Math.min(c.state.hpCurrent, d.hpMax);
  return {
    hp: d.hpMax ? cur / d.hpMax : 0,
    temp: d.hpMax ? Math.min(1, c.state.hpTemp / d.hpMax) : 0,
    life: d.dead ? 'morto' : d.hpMax > 0 && cur <= 0 ? 'a-terra' : 'in-piedi',
    mask: c.portrait.mask,
    double,
    inspired: c.state.inspiration,
  };
}
