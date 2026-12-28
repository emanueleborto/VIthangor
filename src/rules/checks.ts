// prove con d20 (regole 2024): un solo punto di calcolo per prove, tiri salvezza, tiri per colpire e iniziativa.
// Ogni tiro della UI passa da qui: Indebolimento, armatura senza addestramento, Incapacitato, Avvelenato e Resilienza Nanica
// sono applicati dal motore, non dai componenti.
import type { Ability, Character } from '../types';
import type { Derived } from './engine';

export type D20Kind = 'check' | 'save' | 'attack' | 'initiative' | 'deathSave';
export type D20Mode = 'normal' | 'adv' | 'dis';

export interface D20Request {
  kind: D20Kind;
  ability?: Ability;
  /** Abilità (id), per le prove: serve per lo svantaggio a Furtività dovuto all'armatura. */
  skillId?: string;
  /** Tiro salvezza per evitare o terminare la condizione Avvelenato (Resilienza Nanica). */
  vsPoisoned?: boolean;
  concentration?: boolean;
  /** Vantaggio o Svantaggio dichiarato dal giocatore o dal DM. */
  userMode?: D20Mode;
  /** Bonus già calcolato da chi chiama (es. bonus d'attacco di un'arma o di un incantesimo). */
  bonus?: number;
}

export interface D20Plan {
  kind: D20Kind;
  /** Bonus senza Indebolimento. */
  bonus: number;
  /** Malus dell'indebolimento (2 × livello). */
  penalty: number;
  /** Bonus effettivo = bonus − penalty. */
  modifier: number;
  mode: D20Mode;
  advantages: string[];
  disadvantages: string[];
  /** Se non null, il tiro non si può fare (es. personaggio morto). */
  blocked: string | null;
}

function baseBonus(d: Derived, req: D20Request): number {
  if (req.bonus != null) return req.bonus;
  const a = req.ability ?? 'dex';
  switch (req.kind) {
    case 'save': return d.saves[a].bonus;
    case 'initiative': return d.initiative;
    case 'deathSave': return 0;
    case 'check': {
      const sk = req.skillId ? d.skills.find((s) => s.id === req.skillId) : undefined;
      return sk ? sk.bonus : d.mods[a];
    }
    case 'attack': return d.mods[a] + d.pb;
  }
}

export function d20Test(_c: Character, d: Derived, req: D20Request): D20Plan {
  const adv: string[] = [];
  const dis: string[] = [];
  if (req.concentration && req.kind==='save' && req.ability==='con' && d.features.some(f=>f.id==='feat-war-caster')) adv.push('Incantatore da Guerra');
  if (req.userMode === 'adv') adv.push('Dichiarato');
  if (req.userMode === 'dis') dis.push('Dichiarato');
  const ability = req.kind === 'initiative' ? 'dex' : req.ability;
  // Armatura senza addestramento: svantaggio a ogni prova con d20 con Forza o Destrezza (l'iniziativa è una prova di Destrezza).
  if (d.armorUntrained && (ability === 'str' || ability === 'dex') && req.kind !== 'deathSave') dis.push('Armatura senza addestramento');
  if (req.kind === 'check' && req.skillId === 'stealth' && d.skills.find((s) => s.id === 'stealth')?.notes.some((n) => /armatura/i.test(n))) dis.push('Armatura (Furtività)');
  if (req.kind === 'initiative' && d.incapacitated) dis.push('Incapacitato');
  // Avvelenato: Svantaggio ai tiri per colpire e alle prove di caratteristica (iniziativa compresa).
  if (d.conditions.includes('poisoned') && (req.kind === 'attack' || req.kind === 'check' || req.kind === 'initiative')) dis.push('Avvelenato');
  if (req.kind === 'save' && req.vsPoisoned && d.resistances.includes('poison')) adv.push('Resilienza nanica');
  const mode: D20Mode = adv.length && dis.length ? 'normal' : adv.length ? 'adv' : dis.length ? 'dis' : 'normal';
  const bonus = baseBonus(d, req);
  const penalty = d.exhaustion.d20Penalty;
  return {
    kind: req.kind, bonus, penalty, modifier: bonus - penalty, mode, advantages: adv, disadvantages: dis,
    blocked: d.dead ? 'Il personaggio è morto: nessun tiro possibile.' : null,
  };
}

export interface D20Result { natural: number; other: number | null; total: number; mode: D20Mode; text: string }

/** Applica i dadi (due d20 tirati da chi chiama) al piano. */
export function rollD20Test(plan: D20Plan, dice: [number, number]): D20Result {
  const [a, b] = dice;
  const natural = plan.mode === 'adv' ? Math.max(a, b) : plan.mode === 'dis' ? Math.min(a, b) : a;
  const total = natural + plan.modifier;
  const sign = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);
  const parts = [`d20 ${natural}`, sign(plan.bonus)];
  if (plan.penalty) parts.push(`− ${plan.penalty} indebolimento`);
  const modeText = plan.mode === 'normal' ? '' : `, ${plan.mode === 'adv' ? 'vantaggio' : 'svantaggio'} (${a}, ${b})`;
  return { natural, other: plan.mode === 'normal' ? null : (natural === a ? b : a), total, mode: plan.mode, text: `${parts.join(' ')}${modeText}` };
}
