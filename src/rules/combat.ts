// Combattimento 2024: danni, PF temporanei, morte, condizioni, Incanalare Divinità.
// Le decisioni che spettano al DM (tipo di danno, critico, resistenze extra) arrivano come input esplicito.
import type { Character, SpellData } from '../types';
import { INCAPACITATING, type Derived } from './engine';
import { cloneState, withLog } from './rest';

export const DAMAGE_TYPES: { id: string; it: string }[] = [
  { id: 'acid', it: 'Acido' }, { id: 'bludgeoning', it: 'Contundenti' }, { id: 'cold', it: 'Freddo' }, { id: 'fire', it: 'Fuoco' },
  { id: 'force', it: 'Forza' }, { id: 'lightning', it: 'Fulmine' }, { id: 'necrotic', it: 'Necrotici' }, { id: 'piercing', it: 'Perforanti' },
  { id: 'poison', it: 'Veleno' }, { id: 'psychic', it: 'Psichici' }, { id: 'radiant', it: 'Radiosi' }, { id: 'slashing', it: 'Taglienti' },
  { id: 'thunder', it: 'Tuono' },
];
export const damageTypeLabel = (id?: string | null) => DAMAGE_TYPES.find((t) => t.id === id)?.it ?? 'non specificato';

/** «danni da veleno», «danni contundenti»: la forma usata dal manuale italiano. */
const DA = ['acid', 'cold', 'fire', 'force', 'lightning', 'poison', 'thunder'];
export const damagePhrase = (id: string) => `danni ${DA.includes(id) ? 'da ' : ''}${damageTypeLabel(id).toLowerCase()}`;

export interface DamageInput { amount: number; type?: string | null; critical?: boolean }
export interface DamageResult { next: Character; concentrationDc: number | null; died: boolean; applied: number; notes: string[] }

/** Danni 2024: immunità, poi resistenza (metà, per difetto), poi vulnerabilità (doppio); PF temporanei; 0 PF; danno massiccio. */
export function takeDamage(c: Character, d: Derived, input: DamageInput): DamageResult {
  const s = cloneState(c.state);
  const prevCurrent = s.hpCurrent;
  const notes: string[] = [];
  let dmg = Math.max(0, Math.floor(input.amount || 0));
  const t = input.type ?? null;
  if (t && d.defenses.immunities.includes(t)) { dmg = 0; notes.push(`immune ai ${damagePhrase(t)}`); }
  else {
    if (t && d.defenses.resistances.includes(t)) { dmg = Math.floor(dmg / 2); notes.push('resistenza: metà'); }
    if (t && d.defenses.vulnerabilities.includes(t)) { dmg *= 2; notes.push('vulnerabilità: doppio'); }
  }
  const applied = dmg;
  let died = false;
  const fromTemp = Math.min(s.hpTemp, dmg);
  s.hpTemp -= fromTemp;
  dmg -= fromTemp;
  if (fromTemp) notes.push(`${fromTemp} assorbiti dai PF temporanei`);
  // Concentrazione: TS Costituzione CD 10 o metà del danno subito, fino a 30.
  let concentrationDc = s.concentration && applied > 0 ? Math.min(30, Math.max(10, Math.floor(applied / 2))) : null;
  if (prevCurrent === 0 && dmg > 0 && !s.dead) {
    if (dmg >= d.hpMax) { died = true; notes.push('danno massiccio: morte istantanea'); }
    else {
      s.deathSaves = { ...s.deathSaves, fail: Math.min(3, s.deathSaves.fail + (input.critical ? 2 : 1)) };
      s.stable = false;
      notes.push(input.critical ? 'a 0 PF: due fallimenti (critico)' : 'a 0 PF: un fallimento');
      if (s.deathSaves.fail >= 3) died = true;
    }
  } else if (dmg > 0) {
    const remainder = dmg - s.hpCurrent;
    s.hpCurrent = Math.max(0, s.hpCurrent - dmg);
    if (s.hpCurrent === 0) {
      if (remainder >= d.hpMax) { died = true; notes.push('danno massiccio: morte istantanea'); }
      else {
        if (!s.conditions.includes('unconscious')) s.conditions = [...s.conditions, 'unconscious'];
        s.deathSaves = { success: 0, fail: 0 };
        s.stable = false;
        notes.push('a 0 PF: privo di sensi');
      }
    }
  }
  if (died) { s.dead = true; s.hpCurrent = 0; }
  if (s.hpCurrent===0 || died) s.duplicateActive=false;
  if ((s.hpCurrent === 0 || died) && s.concentration) { notes.push(`Concentrazione su ${s.concentration.name} interrotta`); s.concentration = null; concentrationDc = null; }
  const text = `${applied} ${t ? damagePhrase(t) : 'danni'}${input.critical ? ' (critico)' : ''}${notes.length ? `, ${notes.join(', ')}` : ''}. PF ${prevCurrent} → ${s.hpCurrent}.${concentrationDc ? ` Concentrazione: TS Costituzione CD ${concentrationDc}.` : ''}`;
  // Se sono cambiati solo i PF, l'annullamento ripristina solo i PF (non le azioni fatte dopo).
  const onlyHp = !died && s.hpCurrent > 0 && prevCurrent > 0 && s.concentration === c.state.concentration;
  const undo = onlyHp ? { t: 'hp' as const, prevCurrent, prevTemp: c.state.hpTemp } : { t: 'rest' as const, snapshot: cloneState(c.state) };
  return { next: withLog({ ...c, state: s }, { type: 'hp', text, undo }), concentrationDc, died, applied, notes };
}

export function heal(c: Character, d: Derived, amount: number): Character {
  if (c.state.dead) return c;
  const s = cloneState(c.state);
  const prev = s.hpCurrent;
  s.hpCurrent = Math.min(d.hpMax, s.hpCurrent + Math.max(0, Math.floor(amount)));
  if (prev === 0 && s.hpCurrent > 0) {
    s.deathSaves = { success: 0, fail: 0 };
    s.stable = false;
    s.conditions = s.conditions.filter((k) => k !== 'unconscious');
  }
  const undo = prev > 0 ? { t: 'hp' as const, prevCurrent: prev, prevTemp: c.state.hpTemp } : { t: 'rest' as const, snapshot: cloneState(c.state) };
  return withLog({ ...c, state: s }, { type: 'hp', text: `Guarigione +${Math.max(0, Math.floor(amount))}. PF ${prev} → ${s.hpCurrent}.`, undo });
}

export type TempHpOffer = { kind: 'applied'; next: Character } | { kind: 'choice'; current: number; offered: number };

/** I PF temporanei non si sommano: se ne hai già, scegli se tenerli o sostituirli. */
export function offerTempHp(c: Character, amount: number): TempHpOffer {
  const n = Math.max(0, Math.floor(amount));
  if (c.state.hpTemp > 0 && n > 0) return { kind: 'choice', current: c.state.hpTemp, offered: n };
  return { kind: 'applied', next: chooseTempHp(c, n, 'replace') };
}

export function chooseTempHp(c: Character, amount: number, choice: 'keep' | 'replace'): Character {
  const n = Math.max(0, Math.floor(amount));
  const prev = c.state.hpTemp;
  if (choice === 'keep') return withLog(c, { type: 'hp', text: `PF temporanei: mantieni ${prev} (rifiutati ${n}).` });
  return withLog({ ...c, state: { ...c.state, hpTemp: n } }, { type: 'hp', text: `PF temporanei: ${prev} → ${n}.`, undo: { t: 'hp', prevCurrent: c.state.hpCurrent, prevTemp: prev } });
}

/** Tiro salvezza contro morte: `natural` è il d20; l'indebolimento riduce il risultato. */
export function deathSave(c: Character, d: Derived, natural: number): Character {
  if (c.state.dead || c.state.hpCurrent > 0) return c;
  const s = cloneState(c.state);
  const total = natural - d.exhaustion.d20Penalty;
  let text: string;
  if (natural === 20) {
    s.hpCurrent = 1; s.deathSaves = { success: 0, fail: 0 }; s.stable = false;
    s.conditions = s.conditions.filter((k) => k !== 'unconscious');
    text = 'TS contro morte: 20 naturale, recuperi 1 PF.';
  } else if (natural === 1) {
    s.deathSaves = { ...s.deathSaves, fail: Math.min(3, s.deathSaves.fail + 2) };
    text = 'TS contro morte: 1 naturale, due fallimenti.';
  } else if (total >= 10) {
    s.deathSaves = { ...s.deathSaves, success: s.deathSaves.success + 1 };
    text = `TS contro morte: ${total}, successo.`;
  } else {
    s.deathSaves = { ...s.deathSaves, fail: s.deathSaves.fail + 1 };
    text = `TS contro morte: ${total}, fallimento.`;
  }
  if (s.deathSaves.fail >= 3) { s.dead = true; text += ' Tre fallimenti: il personaggio muore.'; }
  else if (s.deathSaves.success >= 3) { s.stable = true; s.deathSaves = { success: 0, fail: 0 }; text += ' Tre successi: sei stabile (a 0 PF).'; }
  return withLog({ ...c, state: s }, { type: 'hp', text, undo: { t: 'rest', snapshot: cloneState(c.state) } });
}

/** Attiva o rimuove una condizione. Le condizioni che includono Incapacitato interrompono la Concentrazione. */
export function setCondition(c: Character, id: string, on: boolean): Character {
  const has = c.state.conditions.includes(id);
  if (has === on) return c;
  const s = cloneState(c.state);
  s.conditions = on ? [...s.conditions, id] : s.conditions.filter((k) => k !== id);
  let extra = '';
  if (on && INCAPACITATING.includes(id)) s.duplicateActive=false;
  if (on && INCAPACITATING.includes(id) && s.concentration) { extra = ` Concentrazione su ${s.concentration.name} interrotta.`; s.concentration = null; }
  return withLog({ ...c, state: s }, { type: 'condition', text: `Condizione ${on ? 'attivata' : 'rimossa'}: ${id}.${extra}`, undo: { t: 'rest', snapshot: cloneState(c.state) } });
}

export function setExhaustion(c: Character, level: number): Character {
  const lv = Math.max(0, Math.min(6, Math.round(level)));
  const s = { ...cloneState(c.state), exhaustion: lv };
  if (lv >= 6) s.dead = true;
  return withLog({ ...c, state: s }, { type: 'condition', text: `Indebolimento: livello ${c.state.exhaustion} → ${lv}${lv >= 6 ? ' (morte)' : ''}.`, undo: { t: 'rest', snapshot: cloneState(c.state) } });
}

/** Scacciare non morti (Incanalare divinità). Bruciare i non morti (5º) è facoltativo: `searRolls` null = non usato. */
export function turnUndead(c: Character, d: Derived, opt: { searRolls: number[] | null }): { next: Character; searTotal: number | null } {
  const cd = d.resources.find((r) => r.key === 'channelDivinity');
  if (!cd || cd.used >= cd.max) throw new Error('Nessun uso di Incanalare divinità disponibile.');
  if (d.actionsBlocked) throw new Error(d.actionsBlocked);
  let searTotal: number | null = null;
  if (opt.searRolls) {
    if (d.level < 5) throw new Error('Bruciare i non morti si ottiene al 5º livello.');
    const n = Math.max(1, d.mods.wis);
    if (opt.searRolls.length !== n || opt.searRolls.some((r) => !(r >= 1 && r <= 8))) throw new Error(`Bruciare i non morti: servono ${n}d8.`);
    searTotal = opt.searRolls.reduce((a, b) => a + b, 0);
  }
  const s = cloneState(c.state);
  s.resources.channelDivinity = (s.resources.channelDivinity ?? 0) + 1;
  const text = `Scacciare non morti: TS Saggezza CD ${d.spellDc} per i non morti entro 9 m.${searTotal != null ? ` Bruciare i non morti: ${searTotal} danni radiosi a chi fallisce.` : ''}`;
  return { next: withLog({ ...c, state: s }, { type: 'feature', text, undo: { t: 'resource', key: 'channelDivinity', amount: 1 } }), searTotal };
}

export type VitalityResult = { kind: 'none' } | { kind: 'logged'; next: Character } | TempHpOffer;

/** Incantesimi Potenziati Migliorati: dopo un trucchetto da Chierico che infligge danni, PF temporanei a te o a un alleato entro 18 m. */
export function potentVitality(c: Character, d: Derived, s: SpellData, opt: { target: 'self' | 'ally'; allyName?: string }): VitalityResult {
  const amount = d.potentVitalityTempHp;
  if (!amount || s.level !== 0 || !s.classes.includes('cleric') || s.damage.length === 0) return { kind: 'none' };
  if (opt.target === 'ally') return { kind: 'logged', next: withLog(c, { type: 'feature', text: `Incantesimi potenti: ${amount} PF temporanei a ${opt.allyName?.trim() || 'un alleato'} entro 18 m.` }) };
  return offerTempHp(c, amount);
}

/** Scintilla Divina (Incanalare Divinità, 2°): 1d8, 2d8 al 7°, 3d8 al 13°, 4d8 al 18° (+ modificatore di Saggezza). */
export const divineSparkDice = (level: number) => (level >= 18 ? 4 : level >= 13 ? 3 : level >= 7 ? 2 : 1);

/** Ritorno in vita deciso dal DM (incantesimo o evento): esce dallo stato di morte con i PF indicati. */
export function revive(c: Character, opt: { hp: number }): Character {
  const s = cloneState(c.state);
  s.dead = false; s.stable = false;
  s.hpCurrent = Math.max(1, Math.floor(opt.hp));
  s.deathSaves = { success: 0, fail: 0 };
  s.conditions = s.conditions.filter((k) => k !== 'unconscious');
  if (s.exhaustion >= 6) s.exhaustion = 5;
  return withLog({ ...c, state: s }, { type: 'hp', text: `Riportato in vita con ${s.hpCurrent} PF (decisione del DM).`, undo: { t: 'rest', snapshot: cloneState(c.state) } });
}
