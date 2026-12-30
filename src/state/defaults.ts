import homebrew from '../data/homebrew/vithangor.json';
import type { Character, Deity, PlayState } from '../types';
import { uid } from '../rules/rest';

export const SCHEMA_VERSION = 5;

export const emptyState = (): PlayState => ({
  hpCurrent: 0,
  hpTemp: 0,
  hitDiceSpent: 0,
  slotsExpended: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  resources: {},
  conditions: [],
  exhaustion: 0,
  concentration: null,
  inspiration: false,
  deathSaves: { success: 0, fail: 0 },
  stable: false,
  dead: false,
  diLockRests: 0,
});

export const blankDeity = (): Deity => ({
  name: '', title: '', symbol: '', domains: '', philosophy: '', alignment: '', description: '', relationship: '', homebrewRules: '', homebrew: true,
});

export function newCharacter(): Character {
  const now = Date.now();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid(),
    createdAt: now,
    updatedAt: now,
    completed: false,
    builderStep: 0,
    name: 'Nuovo personaggio',
    level: 1,
    alignment: 'Neutrale',
    age: '', height: '', weight: '', appearance: '',
    portrait: { mode: 'illustrated', upload: null, mask: 'volto' }, personality: '', ideals: '', bonds: '', flaws: '', backstory: '', notes: '',
    languages: ['common'],
    extraLanguages: '',
    speciesId: 'dwarf-2024',
    classId: 'cleric',
    subclassId: null,
    divineOrder: null,
    blessedStrikes: null,
    classSkills: [],
    hpMethod: 'fixed',
    hpRolls: [],
    background: null,
    backgroundAsi: {},
    backgroundToolChoice: null,
    magicInitiate: { list: null, ability: 'wis', cantrips: [], spell: null },
    skilledChoices: [],
    pointBuy: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    levelChoices: {},
    cantrips: [],
    prepared: [],
    customSpells: [],
    equipment: { classOption: null, backgroundOption: null, applied: false },
    inventory: [],
    coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    deity: blankDeity(),
    customTexts: {},
    manual: { hpMaxBonus: 0, acBonus: 0, speedBonusFt: 0, initiativeBonus: 0, extraSkillProfs: [], expertise: [], otherProficiencies: '', resistances: [], vulnerabilities: [], immunities: [] },
    state: emptyState(),
    log: [],
  };
}

/** Personaggio di esempio: Vithangor Moskaar, nano di Gliecia, chierico del Dominio dell'Inganno devoto (forse) di Noxis. */
export function vithangorTemplate(): Character {
  const b = homebrew.vithangor;
  return {
    ...newCharacter(),
    name: b.name,
    level: b.level,
    alignment: b.alignment,
    classId: b.classId,
    subclassId: b.subclassId,
    speciesId: b.speciesId,
    age: b.age,
    height: b.height,
    weight: b.weight,
    appearance: b.appearance,
    personality: b.personality,
    ideals: b.ideals,
    bonds: b.bonds,
    flaws: b.flaws,
    backstory: b.backstory,
    languages: b.languages,
    deity: { ...blankDeity(), ...homebrew.noxis },
  };
}

/** Storia di Vithangor in capitoli (sezione Storia). */
export const SCROLL = homebrew.scroll;

export const noxisDefault = (): Deity => ({ ...blankDeity(), ...homebrew.noxis });
