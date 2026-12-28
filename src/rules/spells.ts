// Lancio degli incantesimi: modalità disponibili e consumo delle risorse (regole 2024).
import type { Character, LogEntry, SpellData } from '../types';
import { fmt, spellNumbers, type Derived } from './engine';
import { withLog } from './rest';

export type CastMode = { kind: 'cantrip' } | { kind: 'slot'; level: number } | { kind: 'ritual' } | { kind: 'mi'; key: string } | { kind: 'di' };
export interface CastOption { mode: CastMode; label: string; available: boolean; note?: string }
/** Da quale fonte si lancia: `mi` è la chiave di un Iniziato alla magia; assente = Chierico. */
export interface CastContext { mi?: string }

export function castOptions(s: SpellData, c: Character, d: Derived, ctx: CastContext = {}): CastOption[] {
  const mi = ctx.mi ? d.magicInitiate.find((m) => m.key === ctx.mi) : undefined;
  const opts0 = castOptionsRaw(s, c, d, mi);
  // Armatura senza addestramento, Incapacitato o morte: nessun lancio possibile (motore, non solo UI).
  return d.canCast.ok ? opts0 : opts0.map((o) => ({ ...o, available: false, note: d.canCast.reason ?? o.note }));
}

function castOptionsRaw(s: SpellData, c: Character, d: Derived, mi: Derived['magicInitiate'][number] | undefined): CastOption[] {
  if (s.level === 0) return [{ mode: { kind: 'cantrip' }, label: 'Trucchetto (nessuno slot)', available: true }];
  const opts: CastOption[] = [];
  // Iniziato alla Magia: un lancio senza slot per Riposo Lungo, distinto dagli slot.
  if (mi && mi.spell === s.id) opts.push({ mode: { kind: 'mi', key: mi.key }, label: 'Gratuito con Iniziato alla magia (1 per riposo lungo)', available: !mi.freeUsed, note: mi.freeUsed ? 'già usato, torna con un riposo lungo' : 'disponibile' });
  for (let l = s.level; l <= 9; l++) {
    const max = d.slotsMax[l - 1] ?? 0;
    if (!max) continue;
    const left = max - (c.state.slotsExpended[l - 1] ?? 0);
    opts.push({ mode: { kind: 'slot', level: l }, label: `Slot di ${l}º livello`, available: left > 0, note: `${left}/${max} disponibili` });
  }
  // Rituale: solo se l'incantesimo ha il tag rituale ed è preparato (il chiamante mostra il lancio solo per incantesimi preparati)
  if (s.ritual) opts.push({ mode: { kind: 'ritual' }, label: 'Come rituale (+10 minuti, nessuno slot)', available: true, note: 'non può essere lanciato a livello superiore' });
  const di = d.resources.find((r) => r.key === 'divineIntervention');
  if (di && !c.state.diLockRests && !mi && s.classes.includes('cleric') && s.level <= 5 && !/Reazione/i.test(s.castingTime.it)) {
    opts.push({ mode: { kind: 'di' }, label: 'Intervento divino (senza slot né componenti materiali)', available: di.used < di.max });
  }
  return opts;
}

/** Applica il lancio: consuma la risorsa, gestisce la concentrazione e registra l'evento. Restituisce null se non è possibile. */
export function castSpell(c: Character, d: Derived, s: SpellData, mode: CastMode, ctx: CastContext = {}): Character | null {
  const mi = ctx.mi ? d.magicInitiate.find((m) => m.key === ctx.mi) : undefined;
  const opt = castOptions(s, c, d, ctx).find((o) => JSON.stringify(o.mode) === JSON.stringify(mode));
  if (!opt?.available) return null;
  const st = { ...c.state, slotsExpended: [...c.state.slotsExpended], resources: { ...c.state.resources } };
  let how = '';
  let undo: LogEntry['undo'];
  if (mode.kind === 'slot') { st.slotsExpended[mode.level - 1] = (st.slotsExpended[mode.level - 1] ?? 0) + 1; how = `slot di ${mode.level}º livello`; undo = { t: 'slot', level: mode.level }; }
  else if (mode.kind === 'ritual') how = 'come rituale, nessuno slot';
  else if (mode.kind === 'cantrip') how = 'trucchetto';
  else if (mode.kind === 'mi') { const rk = `mi:${mode.key}`; st.resources[rk] = (st.resources[rk] ?? 0) + 1; how = 'lancio gratuito di Iniziato alla magia, senza slot'; undo = { t: 'resource', key: rk, amount: 1 }; }
  else { st.resources.divineIntervention = (st.resources.divineIntervention ?? 0) + 1; how = 'Intervento divino'; undo = { t: 'resource', key: 'divineIntervention', amount: 1 }; }
  let extra = '';
  if (s.concentration) {
    if (c.state.concentration) extra = ` Termina la concentrazione su ${c.state.concentration.name}.`;
    st.concentration = { spellId: s.id, name: s.name.it, since: Date.now() };
    extra += ' Concentrazione attiva.';
  }
  const slot = mode.kind === 'slot' ? mode.level : s.level;
  const nums = spellNumbers(s, slot, d.level, mi ? mi.mod : d.mods.wis, mi ? false : d.potentSpellcasting);
  const eff = [
    s.saves.length ? `TS CD ${mi ? mi.dc : d.spellDc}` : '',
    s.attack ? `attacco ${fmt(mi ? mi.attack : d.spellAttack)}` : '',
    nums.damage.map((x) => x.text).join(' + '),
    nums.healing ? `cura ${nums.healing}` : '',
  ].filter(Boolean).join(', ');
  return withLog({ ...c, state: st }, { type: 'spell', text: `${mi ? `[${mi.label}] ` : ''}Lancia ${s.name.it} (${how})${eff ? `: ${eff}` : ''}.${extra}`, undo });
}

/** Intervento Divino Superiore (20°): Desiderio con Intervento Divino; poi 2d4 Riposi Lunghi prima di poterlo riusare. */
export function castWishWithDivineIntervention(c: Character, d: Derived, roll2d4: number): Character | null {
  const di = d.resources.find((r) => r.key === 'divineIntervention');
  if (d.level < 20 || c.state.diLockRests > 0 || !di || di.used >= di.max || !d.canCast.ok) return null;
  if (!(Number.isInteger(roll2d4) && roll2d4 >= 2 && roll2d4 <= 8)) return null;
  const st = { ...c.state, resources: { ...c.state.resources, divineIntervention: (c.state.resources.divineIntervention ?? 0) + 1 }, diLockRests: roll2d4 };
  return withLog({ ...c, state: st }, { type: 'spell', text: `Intervento divino superiore: lanci Desiderio. Intervento divino tornerà dopo ${roll2d4} riposi lunghi.` });
}
