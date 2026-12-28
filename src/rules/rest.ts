// Riposi secondo le regole 2024 (SRD 5.2.1, Rules Glossary: Short Rest / Long Rest)
import type { Character, LogEntry, PlayState } from '../types';
import type { Derived } from './engine';
import { fmt } from './engine';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function withLog(c: Character, e: Omit<LogEntry, 'id' | 'ts'>): Character {
  const entry: LogEntry = { id: uid(), ts: Date.now(), ...e };
  return { ...c, log: [entry, ...c.log].slice(0, 500) };
}

export function cloneState(s: PlayState): PlayState {
  return JSON.parse(JSON.stringify(s));
}

export function shortRestPlan(c: Character, d: Derived) {
  const items: string[] = [];
  const hdLeft = d.hitDice.total - c.state.hitDiceSpent;
  items.push(`Puoi spendere fino a ${hdLeft} Dadi Vita (d${d.hitDice.die} ${fmt(d.mods.con)} ciascuno, minimo 1 PF per dado).`);
  if (c.state.resources.fate) items.push('Recuperi il Dono del Fato.');
  const cd = d.resources.find((r) => r.key === 'channelDivinity');
  if (cd && cd.used > 0) items.push('Incanalare divinità: recuperi 1 uso speso.');
  else if (cd) items.push('Incanalare divinità: già al massimo.');
  items.push('Gli slot incantesimo del chierico non si recuperano con il riposo breve.');
  if (c.state.hpCurrent < 1) items.push('Attenzione: per iniziare un riposo breve devi avere almeno 1 punto ferita.');
  return { items, hdLeft, canRest: c.state.hpCurrent >= 1 };
}

function assertCanRest(c: Character) {
  if (c.state.dead) throw new Error('Il personaggio è morto: non può riposare.');
  if (c.state.hpCurrent < 1) throw new Error('Per iniziare un riposo serve almeno 1 punto ferita.');
}

export function applyShortRest(c: Character, d: Derived, rolls: number[]): Character {
  assertCanRest(c);
  const left = d.hitDice.total - c.state.hitDiceSpent;
  if (rolls.length > left) throw new Error(`Ti restano solo ${left} Dadi Vita.`);
  if (rolls.some((r) => !(Number.isInteger(r) && r >= 1 && r <= d.hitDice.die))) throw new Error(`Ogni Dado Vita va da 1 a ${d.hitDice.die}.`);
  const before = cloneState(c.state);
  const s = cloneState(c.state);
  if (s.duplicateActive) s.duplicateActive=false;
  if (s.resources.fate) s.resources.fate=0;
  const healed = rolls.reduce((sum, r) => sum + Math.max(1, r + d.mods.con), 0);
  s.hpCurrent = Math.min(d.hpMax, s.hpCurrent + healed);
  s.hitDiceSpent = Math.min(d.hitDice.total, s.hitDiceSpent + rolls.length);
  if ((s.resources.channelDivinity ?? 0) > 0) s.resources.channelDivinity -= 1;
  const text = `Riposo breve: ${rolls.length} Dadi Vita spesi${rolls.length ? ` (${rolls.join(', ')})` : ''}, +${healed} PF${(before.resources.channelDivinity ?? 0) > 0 ? ', +1 Incanalare divinità' : ''}.`;
  return withLog({ ...c, state: s }, { type: 'rest', text, undo: { t: 'rest', snapshot: before } });
}

export function longRestPlan(c: Character, d: Derived) {
  const items: string[] = [];
  items.push(`Punti ferita: ${c.state.hpCurrent} → ${d.hpMax} (tutti).`);
  items.push(`Dadi Vita: recuperi tutti quelli spesi (${c.state.hitDiceSpent} → 0 spesi).`);
  const spent = c.state.slotsExpended.slice(0, d.slotsMax.length).reduce((a, b) => a + b, 0);
  items.push(`Slot incantesimo: recuperi tutti gli slot spesi (${spent}).`);
  d.resources.forEach((r) => items.push(`${r.label}: ${r.max - r.used} → ${r.max}.`));
  if (c.state.hpTemp > 0) items.push(`Punti ferita temporanei: ${c.state.hpTemp} → 0 (terminano con il riposo lungo).`);
  if (c.state.exhaustion > 0) items.push(`Indebolimento: livello ${c.state.exhaustion} → ${c.state.exhaustion - 1}.`);
  items.push('Puoi cambiare la lista degli incantesimi preparati.');
  if (c.state.hpCurrent < 1) items.push('Attenzione: per iniziare un riposo lungo devi avere almeno 1 punto ferita.');
  return { items, canRest: c.state.hpCurrent >= 1 };
}

export function applyLongRest(c: Character, d: Derived): Character {
  assertCanRest(c);
  const before = cloneState(c.state);
  const s = cloneState(c.state);
  if (s.duplicateActive) s.duplicateActive=false;
  s.hpCurrent = d.hpMax;
  s.hpTemp = 0;
  s.hitDiceSpent = 0;
  s.slotsExpended = s.slotsExpended.map(() => 0);
  // Intervento Divino Superiore: dopo Desiderio, Intervento Divino torna solo al termine dei 2d4 Riposi Lunghi.
  const lock = Math.max(0, (s.diLockRests ?? 0) - 1);
  const diStillLocked = lock > 0;
  s.resources = diStillLocked ? { divineIntervention: 1 } : {};
  s.diLockRests = lock;
  s.exhaustion = Math.max(0, s.exhaustion - 1);
  s.deathSaves = { success: 0, fail: 0 };
  s.stable = false;
  const diText = (before.diLockRests ?? 0) > 0 ? (diStillLocked ? ` Intervento divino: ancora ${lock} riposi lunghi dopo Desiderio.` : ' Intervento divino di nuovo disponibile.') : '';
  return withLog({ ...c, state: s }, { type: 'rest', text: `Riposo lungo: PF, Dadi Vita, slot incantesimo e capacità ripristinati.${diText}`, undo: { t: 'rest', snapshot: before } });
}

/** Applica danni: prima i PF temporanei, poi i PF. Restituisce il promemoria di Concentrazione se serve. */
export function applyDamage(c: Character, amount: number): { next: Character; concentrationDc: number | null } {
  const s = cloneState(c.state);
  const prevCurrent = s.hpCurrent, prevTemp = s.hpTemp;
  let dmg = Math.max(0, Math.floor(amount));
  const fromTemp = Math.min(s.hpTemp, dmg);
  s.hpTemp -= fromTemp;
  dmg -= fromTemp;
  s.hpCurrent = Math.max(0, s.hpCurrent - dmg);
  const concentrationDc = c.state.concentration && amount > 0 ? Math.min(30, Math.max(10, Math.floor(amount / 2))) : null;
  let text = `Danni subiti: ${amount}${fromTemp ? ` (${fromTemp} assorbiti dai PF temporanei)` : ''}. PF ${prevCurrent} → ${s.hpCurrent}.`;
  if (concentrationDc) text += ` Concentrazione su ${c.state.concentration!.name}: TS Costituzione CD ${concentrationDc}.`;
  if (prevCurrent === 0 && amount > 0) text += ' A 0 PF: segna un fallimento al tiro salvezza contro morte (due se è un colpo critico).';
  return { next: withLog({ ...c, state: s }, { type: 'hp', text, undo: { t: 'hp', prevCurrent, prevTemp } }), concentrationDc };
}

export function applyHealing(c: Character, amount: number, hpMax: number): Character {
  const s = cloneState(c.state);
  const prevCurrent = s.hpCurrent, prevTemp = s.hpTemp;
  s.hpCurrent = Math.min(hpMax, s.hpCurrent + Math.max(0, Math.floor(amount)));
  if (prevCurrent === 0 && s.hpCurrent > 0) s.deathSaves = { success: 0, fail: 0 };
  return withLog({ ...c, state: s }, { type: 'hp', text: `Guarigione: +${amount}. PF ${prevCurrent} → ${s.hpCurrent}.`, undo: { t: 'hp', prevCurrent, prevTemp } });
}

export function setTempHp(c: Character, amount: number): Character {
  const s = cloneState(c.state);
  const prevCurrent = s.hpCurrent, prevTemp = s.hpTemp;
  // I PF temporanei non si sommano: si tiene il valore più alto (scelta più comune)
  s.hpTemp = Math.max(0, Math.floor(amount));
  return withLog({ ...c, state: s }, { type: 'hp', text: `PF temporanei: ${prevTemp} → ${s.hpTemp}.`, undo: { t: 'hp', prevCurrent, prevTemp } });
}

/** Annulla un'azione del registro ripristinando la risorsa. */
export function undoLog(c: Character, logId: string): Character {
  const e = c.log.find((l) => l.id === logId);
  if (!e?.undo || e.undone) return c;
  const s = cloneState(c.state);
  const u = e.undo;
  if (u.t === 'slot') s.slotsExpended[u.level - 1] = Math.max(0, (s.slotsExpended[u.level - 1] ?? 0) - 1);
  else if (u.t === 'resource') s.resources[u.key] = Math.max(0, (s.resources[u.key] ?? 0) - u.amount);
  else if (u.t === 'hp') { s.hpCurrent = u.prevCurrent; s.hpTemp = u.prevTemp; }
  const next = u.t === 'rest' ? cloneState(u.snapshot) : s;
  return { ...c, state: next, log: c.log.map((l) => (l.id === logId ? { ...l, undone: true } : l)) };
}
