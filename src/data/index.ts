// Punto unico di accesso ai database locali versionati (src/data/**.json)
import spellsDb from './spells/spells.json';
import extraSpellsDb from './spells/spells-5.5-extra.json';
import clericDb from './rules/cleric.json';
import subclassDb from './rules/subclasses.json';
import speciesDb from './rules/species.json';
import backgroundDb from './rules/backgrounds.json';
import featDb from './rules/feats.json';
import equipmentDb from './rules/equipment.json';
import coreDb from './rules/core.json';
import type {
  Ability, BackgroundData, CatalogItem, FeatData, FeatureData, Loc, SpeciesData, SpellData, SubclassData,
} from '../types';

export const DATA_VERSION = '2026.12.4';

/** SRD 5.2.1 (testo completo) + incantesimi 5.5 di altri manuali (solo dati, testo da incollare). */
export const SPELLS: SpellData[] = [
  ...(spellsDb.spells as SpellData[]),
  ...(extraSpellsDb.spells as unknown as SpellData[]),
].sort((a, b) => a.level - b.level || a.name.it.localeCompare(b.name.it, 'it'));
export const SPELL_BY_ID = new Map(SPELLS.map((s) => [s.id, s]));

export interface ClassData {
  id: string;
  source: string;
  name: Loc;
  hitDie: number;
  fixedHpPerLevel: number;
  primaryAbility: Ability;
  savingThrows: Ability[];
  skillChoices: { count: number; options: string[] };
  weaponProficiencies: string[];
  armorTraining: string[];
  startingEquipment: Record<'A' | 'B', { label: Loc; items: string[]; gp: number }>;
  spellcasting: { ability: Ability; list: string; changePrepared: string };
  progression: {
    proficiencyBonus: number[];
    channelDivinity: number[];
    cantrips: number[];
    preparedSpells: number[];
    spellSlots: number[][];
    featuresByLevel: string[][];
  };
  features: FeatureData[];
}

export const CLERIC = clericDb as unknown as ClassData;
export const CLASSES: ClassData[] = [CLERIC];
export const SUBCLASSES = subclassDb.subclasses as unknown as SubclassData[];
export const SPECIES = speciesDb.species as unknown as SpeciesData[];
export const BACKGROUNDS = backgroundDb.backgrounds as unknown as BackgroundData[];
export const FEATS = featDb.feats as unknown as FeatData[];
export const CATALOG = equipmentDb.items as unknown as CatalogItem[];
export const CATALOG_BY_ID = new Map(CATALOG.map((i) => [i.id, i]));

export const ABILITY_INFO = coreDb.abilities as { id: Ability; it: string; short: string; en: string }[];
export const SKILLS = coreDb.skills as { id: string; ability: Ability; it: string; en: string; desc: string }[];
export const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
export const CONDITIONS = coreDb.conditions as { id: string; it: string; en: string; levels?: boolean; text: Loc }[];
export const LANGUAGES = coreDb.languages as { standard: { id: string; it: string; en: string }[]; rare: { id: string; it: string; en: string }[] };
export const DAMAGE_TYPES = coreDb.damageTypes as Record<string, string>;
export const SCHOOLS = coreDb.schools as Record<string, string>;
export const ALIGNMENTS = coreDb.alignments as string[];

export const abilityName = (a: Ability) => ABILITY_INFO.find((x) => x.id === a)!.it;
export const abilityShort = (a: Ability) => ABILITY_INFO.find((x) => x.id === a)!.short;
export const skillName = (id: string) => SKILL_BY_ID.get(id)?.it ?? CATALOG_BY_ID.get(id)?.name.it ?? id;
export const featById = (id: string) => FEATS.find((f) => f.id === id);
export const subclassById = (id: string | null) => SUBCLASSES.find((s) => s.id === id) ?? null;
export const backgroundById = (id: string) => BACKGROUNDS.find((b) => b.id === id) ?? null;
export const speciesById = (id: string) => SPECIES.find((s) => s.id === id) ?? SPECIES[0];
export const languageName = (id: string) =>
  [...LANGUAGES.standard, ...LANGUAGES.rare].find((l) => l.id === id)?.it ?? id;
/** Le dodici azioni del combattimento e l'attacco di opportunità, dal glossario dell'SRD. */
export const COMBAT_ACTIONS = coreDb.actions as { id: string; icon: string; it: string; text: Loc }[];
