// Modelli TypeScript del Character Builder D&D 5.5 (regole 2024)

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export interface Loc { it: string; en: string }

// ---------- Dati di regole ----------
export interface SpellData {
  id: string;
  level: number;
  school: string;
  name: Loc;
  castingTime: Loc;
  ritual: boolean;
  range: Loc;
  components: string[];
  material: Loc | null;
  duration: Loc;
  concentration: boolean;
  saves: Ability[];
  attack: 'melee' | 'ranged' | null;
  damage: { dice: string; type: string; addMod?: boolean }[];
  healing: { dice: string; addMod: boolean } | null;
  upcast: { dice: number; die: number; base: number } | null;
  cantripScaling: number[] | null;
  classes: string[];
  description: Loc;
  source: string;
  homebrew?: boolean;
  manual?: boolean;
  /** Manuale 5.5 da cui proviene un incantesimo fuori SRD. */
  book?: string;
  /** Il testo non è incluso: il giocatore lo incolla dal proprio manuale. */
  textRequired?: boolean;
  /** Campi non verificati pubblicamente: la scheda li segnala. */
  unverified?: string[];
}

export interface FeatureData {
  id: string;
  level: number;
  name: Loc;
  text?: Loc;
  summary?: Loc;
  action?: Loc;
  uses?: Loc;
  recovery?: Loc;
  limits?: Loc;
  resource?: string;
  source?: string;
  choice?: { key: string; options: { id: string; name: Loc; text: Loc }[] };
}

export interface SubclassData {
  id: string;
  classId: string;
  rules: '2024';
  srd: boolean;
  source: string;
  name: Loc;
  note: Loc;
  domainSpells: Record<string, string[]>;
  features: FeatureData[];
}

export interface TraitData {
  id: string;
  name: Loc;
  text: Loc;
  effect?: Loc;
  action?: Loc;
  uses?: Loc;
  recovery?: Loc;
  conditions?: Loc;
  resource?: string;
}

export interface SpeciesData {
  id: string;
  rules: '2024';
  source: string;
  name: Loc;
  speedFt: number;
  darkvisionFt: number;
  hpPerLevel: number;
  resistances: string[];
  traits: TraitData[];
  creatureType: Loc;
  size: Loc;
  languages: Loc;
}

export interface EquipmentRef { id: string; qty?: number; note?: string }

export interface BackgroundData {
  id: string;
  source: string;
  rules: string;
  name: Loc;
  description: Loc;
  abilityOptions: Ability[];
  feat: { id: string; list?: string; label: Loc };
  skills: string[];
  tools: { id: string }[];
  toolChoice: string[] | null;
  equipment: Record<'A' | 'B', { label: Loc; items: EquipmentRef[]; gp: number }>;
  equipmentEn?: string;
}

export interface FeatData {
  id: string;
  category: 'origin' | 'general' | 'epic';
  source: string;
  prerequisite?: { level?: number; anyOf?: Partial<Record<Ability, number>>; spellcasting?: boolean };
  name: Loc;
  text: Loc;
  effects: { initiativePb?: boolean; magicInitiate?: boolean; skilledChoices?: number; asi?: string; asiOne?: Ability[]; max?: number };
}

export interface WeaponProps {
  type: 'simple' | 'martial';
  kind: 'melee' | 'ranged';
  damage: string;
  damageType: string;
  finesse: boolean;
  versatile: string | null;
  properties: Loc;
  mastery: Loc;
}

export interface ArmorProps {
  type: 'light' | 'medium' | 'heavy' | 'shield';
  base: number;
  dex: boolean;
  maxDex: number | null;
  strReq: number;
  stealthDis: boolean;
}

export interface CatalogItem {
  id: string;
  category: 'weapon' | 'armor' | 'shield' | 'gear' | 'magic';
  name: Loc;
  weightLb: number;
  costGp: number;
  tool?: boolean;
  description?: Loc;
  weapon?: WeaponProps;
  armor?: ArmorProps;
}

// ---------- Personaggio ----------
export type ItemCategory = 'weapon' | 'armor' | 'shield' | 'gear' | 'magic' | 'personal';

export interface InventoryItem {
  uid: string;
  refId?: string;
  name: string;
  qty: number;
  weightLb: number;
  valueGp: number;
  category: ItemCategory;
  description: string;
  properties: string;
  equipped: boolean;
  weapon?: WeaponProps;
  armor?: ArmorProps;
  homebrew?: boolean;
  fromStart?: boolean;
}

export interface Coins { cp: number; sp: number; ep: number; gp: number; pp: number }

export interface Deity {
  name: string;
  title: string;
  symbol: string;
  domains: string;
  philosophy: string;
  alignment: string;
  description: string;
  relationship: string;
  homebrewRules: string;
  homebrew: boolean;
}

export interface CustomBackground {
  name: string;
  description: string;
  abilityOptions: Ability[];
  skills: string[];
  tools: string;
  featId: string;
  equipment: string;
  gp: number;
  otherFeatures: string;
}

export type BackgroundSel =
  | { kind: 'srd'; id: string }
  | { kind: 'custom'; custom: CustomBackground }
  | null;

export type LevelChoice =
  | { kind: 'asi'; asi: Partial<Record<Ability, number>> }
  | { kind: 'feat'; featId: string; ability?: Ability; magicInitiate?: MagicInitiateChoice };

/** Liste di incantesimi ammesse da Iniziato alla Magia (2024). */
export type MiList = 'cleric' | 'druid' | 'wizard';

export interface MagicInitiateChoice {
  /** Lista scelta; per i background che la fissano (Accolito, Saggio) vale quella del background. */
  list: MiList | null;
  ability: 'int' | 'wis' | 'cha';
  cantrips: string[];
  spell: string | null;
}

export type LogUndo =
  | { t: 'slot'; level: number }
  | { t: 'resource'; key: string; amount: number }
  | { t: 'hp'; prevCurrent: number; prevTemp: number }
  | { t: 'rest'; snapshot: PlayState };

export interface LogEntry {
  id: string;
  ts: number;
  type: 'spell' | 'slot' | 'rest' | 'feature' | 'hp' | 'resource' | 'condition' | 'note';
  text: string;
  undo?: LogUndo;
  undone?: boolean;
}

export interface PlayState {
  hpCurrent: number;
  hpTemp: number;
  hitDiceSpent: number;
  slotsExpended: number[]; // indice 0 = 1º livello
  resources: Record<string, number>; // usi spesi
  conditions: string[];
  exhaustion: number;
  concentration: { spellId: string; name: string; since: number } | null;
  inspiration: boolean;
  deathSaves: { success: number; fail: number };
  /** Stabile a 0 PF dopo 3 successi (2024: Stable). */
  stable: boolean;
  /** Morto: 3 fallimenti, danno massiccio o Indebolimento 6. */
  dead: boolean;
  /** Intervento Divino Superiore: Riposi Lunghi ancora necessari dopo Desiderio (2d4). */
  diLockRests: number;
  duplicateActive?: boolean;
}

export interface CustomSpell extends SpellData { manual: true }

/** Ritratto: illustrazione predefinita o immagine caricata (data URL ridotta). */
/** Le maschere della storia di Vithangor: il volto scoperto e i quattro ruoli che sa interpretare. */
export const MASKS = ['volto', 'anziano', 'mercante', 'guerriero', 'devoto'] as const;
export type MaskId = (typeof MASKS)[number];
export interface CharacterPortrait { mode: 'illustrated' | 'upload'; upload: string | null; mask: MaskId }

export interface Character {
  schemaVersion: number;
  id: string;
  createdAt: number;
  updatedAt: number;
  completed: boolean;
  builderStep: number;

  name: string;
  level: number;
  alignment: string;
  age: string;
  height: string;
  weight: string;
  appearance: string;
  portrait: CharacterPortrait;
  personality: string;
  ideals: string;
  bonds: string;
  flaws: string;
  backstory: string;
  notes: string;
  languages: string[];
  extraLanguages: string;

  speciesId: string;

  classId: string;
  subclassId: string | null;
  divineOrder: 'protector' | 'thaumaturge' | null;
  blessedStrikes: 'divine-strike' | 'potent-spellcasting' | null;
  classSkills: string[];
  hpMethod: 'fixed' | 'rolled';
  hpRolls: number[]; // tiri del Dado Vita per i livelli 2..20

  background: BackgroundSel;
  backgroundAsi: Partial<Record<Ability, number>>;
  backgroundToolChoice: string | null;
  magicInitiate: MagicInitiateChoice;
  skilledChoices: string[];

  pointBuy: Record<Ability, number>;
  levelChoices: Record<string, LevelChoice>;

  cantrips: string[];
  prepared: string[];
  customSpells: CustomSpell[];

  equipment: { classOption: 'A' | 'B' | null; backgroundOption: 'A' | 'B' | null; applied: boolean; startGp?: number };
  inventory: InventoryItem[];
  coins: Coins;

  deity: Deity;
  customTexts: Record<string, string>;
  manual: { hpMaxBonus: number; acBonus: number; speedBonusFt: number; initiativeBonus: number; extraSkillProfs: string[]; expertise: string[]; otherProficiencies: string; resistances: string[]; vulnerabilities: string[]; immunities: string[] };

  state: PlayState;
  log: LogEntry[];
}

export interface Library {
  schemaVersion: number;
  activeId: string | null;
  view: 'manager' | 'builder' | 'sheet';
  characters: Character[];
}
