// Iniziato alla magia (talento d'origine 2024, SRD 5.2.1).
// Due trucchetti e un incantesimo di 1° livello dalla stessa lista (Chierico, Druido o Mago);
// caratteristica INT, SAG o CAR; incantesimo sempre preparato, 1 lancio senza slot per Riposo Lungo
// oppure con gli slot; ripetibile con una lista diversa ogni volta.
import type { Character, FeatData, MagicInitiateChoice, MiList, SpellData } from '../types';
import { FEATS, SPELLS, SPELL_BY_ID } from '../data';
import { backgroundOf, levelChoiceLevels } from './engine';

export const MI_LISTS: MiList[] = ['wizard', 'druid', 'cleric'];
export const MI_LIST_LABEL: Record<MiList, string> = { wizard: 'Mago', druid: 'Druido', cleric: 'Chierico' };
export const MI_FEAT_ID = 'magic-initiate';
/** Talenti d'origine ripetibili (SRD 5.2.1): gli altri si prendono una volta sola. */
const REPEATABLE = new Set([MI_FEAT_ID, 'skilled']);

export const emptyMiChoice = (list: MiList | null = null): MagicInitiateChoice => ({ list, ability: 'wis', cantrips: [], spell: null });

export interface MiInstance {
  /** 'background' oppure 'level-N'. */
  key: string;
  /** Da dove arriva il talento, per le etichette. */
  source: string;
  /** Lista imposta dal background (es. Accolito → Chierico), altrimenti null. */
  fixedList: MiList | null;
  choice: MagicInitiateChoice;
}

export const miListOf = (i: Pick<MiInstance, 'fixedList' | 'choice'>): MiList | null => i.fixedList ?? i.choice.list;
export const miLabel = (list: MiList | null) => `Iniziato alla magia – ${list ? MI_LIST_LABEL[list] : 'lista da scegliere'}`;
export const miResourceKey = (key: string) => `mi:${key}`;

/** Ogni Iniziato alla Magia del personaggio: dal background e dai talenti scelti ai livelli già raggiunti. */
export function miInstances(c: Character): MiInstance[] {
  const out: MiInstance[] = [];
  const bg = backgroundOf(c);
  if (bg?.featId === MI_FEAT_ID) {
    out.push({ key: 'background', source: `Background: ${bg.name}`, fixedList: (bg.featList as MiList | null) ?? null, choice: c.magicInitiate });
  }
  for (const lvl of levelChoiceLevels(c.level)) {
    const ch = c.levelChoices[String(lvl)];
    if (ch?.kind === 'feat' && ch.featId === MI_FEAT_ID) {
      out.push({ key: `level-${lvl}`, source: `Talento del ${lvl}º livello`, fixedList: null, choice: ch.magicInitiate ?? emptyMiChoice() });
    }
  }
  return out;
}

/** Trucchetti (livello 0) o incantesimi di 1° livello di una lista, in ordine alfabetico italiano. */
export function miPool(list: MiList, level: 0 | 1): SpellData[] {
  return SPELLS.filter((s) => s.level === level && s.classes.includes(list)).sort((a, b) => a.name.it.localeCompare(b.name.it, 'it'));
}

/** Errori di una configurazione; `takenLists` sono le liste già usate dalle altre istanze. */
export function validateMiChoice(choice: MagicInitiateChoice, fixedList: MiList | null, takenLists: MiList[]): string[] {
  const errors: string[] = [];
  const list = fixedList ?? choice.list;
  if (fixedList && choice.list && choice.list !== fixedList) errors.push(`Questo background concede Iniziato alla magia con la lista del ${MI_LIST_LABEL[fixedList].toLowerCase()}.`);
  if (!list) { errors.push('Scegli la lista di incantesimi.'); return errors; }
  if (takenLists.includes(list)) errors.push(`Hai già Iniziato alla magia con la lista del ${MI_LIST_LABEL[list].toLowerCase()}: scegli una lista diversa.`);
  const cantrips = choice.cantrips.filter(Boolean);
  if (cantrips.length !== 2 || new Set(cantrips).size !== 2) errors.push('Scegli esattamente 2 trucchetti.');
  for (const id of cantrips) {
    const s = SPELL_BY_ID.get(id);
    if (!s || s.level !== 0 || !s.classes.includes(list)) errors.push(`${s?.name.it ?? id} non è un trucchetto della lista del ${MI_LIST_LABEL[list].toLowerCase()}.`);
  }
  if (!choice.spell) errors.push('Scegli 1 incantesimo di 1º livello.');
  else {
    const s = SPELL_BY_ID.get(choice.spell);
    if (!s || s.level !== 1 || !s.classes.includes(list)) errors.push(`${s?.name.it ?? choice.spell} non è un incantesimo di 1º livello della lista del ${MI_LIST_LABEL[list].toLowerCase()}.`);
  }
  if (!['int', 'wis', 'cha'].includes(choice.ability)) errors.push('La caratteristica da incantatore deve essere Intelligenza, Saggezza o Carisma.');
  return errors;
}

/** Errori di tutte le istanze, ognuna confrontata con le liste delle altre. */
export function validateAllMi(c: Character): { key: string; errors: string[] }[] {
  const inst = miInstances(c);
  return inst.map((i, n) => ({
    key: i.key,
    errors: validateMiChoice(i.choice, i.fixedList, inst.filter((_, m) => m !== n).map(miListOf).filter((l): l is MiList => !!l)),
  }));
}

/** Liste ancora libere per una nuova istanza (o per riconfigurare `exceptKey`). */
export function freeMiLists(c: Character, exceptKey?: string): MiList[] {
  const used = miInstances(c).filter((i) => i.key !== exceptKey).map(miListOf);
  return MI_LISTS.filter((l) => !used.includes(l));
}

/** Scrive la configurazione dell'istanza `key` lasciando intatte le altre. */
export function setMiChoice(c: Character, key: string, choice: MagicInitiateChoice): Character {
  if (key === 'background') return { ...c, magicInitiate: { ...choice } };
  const lvl = key.replace('level-', '');
  const ch = c.levelChoices[lvl];
  if (ch?.kind !== 'feat' || ch.featId !== MI_FEAT_ID) return c;
  return { ...c, levelChoices: { ...c.levelChoices, [lvl]: { ...ch, magicInitiate: { ...choice } } } };
}

/** True se l'istanza ha già delle scelte che andrebbero perse cambiando talento o lista. */
export const miHasSelections = (choice: MagicInitiateChoice | undefined) => !!choice && (choice.cantrips.length > 0 || !!choice.spell);

/**
 * Talenti scegliibili a un livello di Aumento dei Punteggi (4, 8, 12, 16) o al 19°.
 * Regole 2024: «il talento Aumento dei Punteggi di Caratteristica o un altro talento per cui hai i requisiti».
 * I talenti d'origine non hanno requisiti; quelli non ripetibili non si riprendono.
 * Abile (Skilled) resta escluso ai livelli perché le sue scelte si gestiscono solo nel background.
 */
export function levelFeatOptions(c: Character, level: number): FeatData[] {
  const bg = backgroundOf(c);
  const taken = new Set<string>();
  if (bg?.featId) taken.add(bg.featId);
  for (const [lvl, ch] of Object.entries(c.levelChoices)) if (Number(lvl) !== level && ch.kind === 'feat') taken.add(ch.featId);
  const others = { ...c, levelChoices: Object.fromEntries(Object.entries(c.levelChoices).filter(([lvl]) => Number(lvl) !== level)) };
  return FEATS.filter((f) => {
    if (f.id === 'ability-score-improvement') return false;
    if (f.category === 'epic') return level >= 19;
    if (f.id === 'skilled') return false;
    if (f.id === MI_FEAT_ID) return freeMiLists({ ...others, level: Math.max(level, c.level) }).length > 0;
    if (f.category === 'origin' && !REPEATABLE.has(f.id) && taken.has(f.id)) return false;
    return true;
  });
}
