// Motore di calcolo: tutte le statistiche derivate del personaggio.
// Nessun dato è "inventato" qui: tabelle e valori arrivano da src/data.
import {
  ABILITIES, type Ability, type Character, type FeatureData, type InventoryItem, type MiList, type SpellData, type SubclassData, type TraitData,
} from '../types';
import {
  BACKGROUNDS, CLERIC, featById, SKILLS, SPELL_BY_ID, speciesById, subclassById,
} from '../data';
import { miInstances, miLabel, miListOf, miResourceKey } from './magicInitiate';

export const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUY_BUDGET = 27;
export const ASI_LEVELS = [4, 8, 12, 16];
export const EPIC_BOON_LEVEL = 19;

export const mod = (score: number) => Math.floor((score - 10) / 2);
export const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const ftToM = (ft: number) => `${(ft * 0.3).toLocaleString('it-IT', { maximumFractionDigits: 1 })} m`;
export const lbToKg = (lb: number) => `${(lb / 2).toLocaleString('it-IT', { maximumFractionDigits: 1 })} kg`;
export const clampLevel = (l: number) => Math.min(20, Math.max(1, Math.round(l || 1)));

export function pointBuyUsed(pb: Record<Ability, number>): number {
  return ABILITIES.reduce((sum, a) => sum + (POINT_BUY_COST[pb[a]] ?? 99), 0);
}

export function backgroundOf(c: Character) {
  if (!c.background) return null;
  if (c.background.kind === 'srd') {
    const bg = BACKGROUNDS.find((b) => b.id === (c.background as { id: string }).id);
    if (!bg) return null;
    return {
      kind: 'srd' as const, name: bg.name.it, abilityOptions: bg.abilityOptions, skills: bg.skills, featId: bg.feat.id,
      featList: bg.feat.list ?? null, tools: bg.tools.map((t) => t.id), toolChoice: bg.toolChoice, data: bg,
    };
  }
  const cb = c.background.custom;
  return {
    kind: 'custom' as const, name: cb.name || 'Background personalizzato', abilityOptions: cb.abilityOptions, skills: cb.skills,
    featId: cb.featId, featList: null as string | null, tools: [] as string[], toolChoice: null, data: null,
  };
}

/** Validazione degli incrementi del background 2024: +2/+1 oppure +1/+1/+1 sulle tre caratteristiche indicate. */
export function validateBackgroundAsi(asi: Partial<Record<Ability, number>>, options: Ability[]): string | null {
  const entries = ABILITIES.map((a) => [a, asi[a] ?? 0] as const).filter(([, v]) => v !== 0);
  if (entries.some(([a]) => !options.includes(a))) return 'Puoi aumentare solo le tre caratteristiche indicate dal background.';
  const vals = entries.map(([, v]) => v).sort();
  const ok = (vals.length === 2 && vals[0] === 1 && vals[1] === 2) || (vals.length === 3 && vals.every((v) => v === 1));
  return ok ? null : 'Distribuisci +2 a una caratteristica e +1 a un\'altra, oppure +1 a tutte e tre.';
}

export function levelChoiceLevels(level: number): number[] {
  return [...ASI_LEVELS, EPIC_BOON_LEVEL].filter((l) => l <= level);
}

export interface ScoreBreakdown { base: number; background: number; feats: number; total: number }

export function abilityScores(c: Character): Record<Ability, ScoreBreakdown> {
  const out = {} as Record<Ability, ScoreBreakdown>;
  const epic: Partial<Record<Ability, number>> = {};
  const featBonus: Partial<Record<Ability, number>> = {};
  for (const lvl of levelChoiceLevels(c.level)) {
    const ch = c.levelChoices[String(lvl)];
    if (!ch) continue;
    if (ch.kind === 'asi') {
      for (const a of ABILITIES) featBonus[a] = (featBonus[a] ?? 0) + (ch.asi[a] ?? 0);
    } else if (ch.ability) {
      const f = featById(ch.featId);
      if (f?.effects.max === 30) epic[ch.ability] = (epic[ch.ability] ?? 0) + 1;
      else if (f?.effects.asiOne) featBonus[ch.ability] = (featBonus[ch.ability] ?? 0) + 1;
    }
  }
  for (const a of ABILITIES) {
    const base = c.pointBuy[a];
    const background = c.backgroundAsi[a] ?? 0;
    const feats = featBonus[a] ?? 0;
    let total = Math.min(20, base + background + feats);
    total = Math.min(30, total + (epic[a] ?? 0));
    out[a] = { base, background, feats: feats + (epic[a] ?? 0), total };
  }
  return out;
}

/** Livelli (dal 2°) il cui tiro del Dado Vita manca o non è valido: nessuna media implicita (2024: tiro o valore fisso, a scelta del giocatore). */
export function missingHpRolls(c: Character): number[] {
  if (c.hpMethod !== 'rolled') return [];
  const out: number[] = [];
  for (let lvl = 2; lvl <= c.level; lvl++) {
    const r = c.hpRolls[lvl - 2];
    if (!(Number.isInteger(r) && r >= 1 && r <= CLERIC.hitDie)) out.push(lvl);
  }
  return out;
}

export function hitPointMax(c: Character, conMod: number): number {
  const species = speciesById(c.speciesId);
  const missing = new Set(missingHpRolls(c));
  let hp = Math.max(1, CLERIC.hitDie + conMod);
  for (let lvl = 2; lvl <= c.level; lvl++) {
    if (missing.has(lvl)) continue; // il tiro manca: quel livello non aggiunge PF finché non viene inserito
    const roll = c.hpMethod === 'rolled' ? c.hpRolls[lvl - 2] : CLERIC.fixedHpPerLevel;
    hp += Math.max(1, roll + conMod);
  }
  hp += species.hpPerLevel * c.level;
  return hp + (c.manual.hpMaxBonus || 0);
}

export interface ActiveFeature extends FeatureData {
  origin: 'class' | 'subclass' | 'species' | 'feat';
  unlockLevel: number;
  srd: boolean;
  sourceLabel: string;
}

export function activeSubclass(c: Character): SubclassData | null {
  if (c.level < 3) return null;
  return subclassById(c.subclassId);
}

export function subclassUnlockLevel(_sc: SubclassData, featureLevel: number) {
  return Math.max(featureLevel, 3);
}

export function domainSpellIds(c: Character): { id: string; level: number }[] {
  const sc = activeSubclass(c);
  if (!sc) return [];
  const out: { id: string; level: number }[] = [];
  for (const [lvl, ids] of Object.entries(sc.domainSpells)) {
    const unlock = subclassUnlockLevel(sc, Number(lvl));
    if (unlock <= c.level) ids.forEach((id) => out.push({ id, level: unlock }));
  }
  return out;
}

export interface Resource { key: string; label: string; max: number; used: number; recovery: 'short1' | 'long'; note?: string }

export interface Attack {
  key: string; name: string; bonus: number; damage: string; damageType: string; notes: string[]; proficient: boolean; ability: Ability;
}

export interface Derived {
  level: number;
  pb: number;
  scores: Record<Ability, ScoreBreakdown>;
  mods: Record<Ability, number>;
  saves: Record<Ability, { bonus: number; proficient: boolean }>;
  skills: { id: string; name: string; ability: Ability; bonus: number; proficient: boolean; expertise: boolean; extra: number; notes: string[] }[];
  passivePerception: number;
  hpMax: number;
  hitDice: { total: number; die: number };
  ac: number;
  acNotes: string[];
  initiative: number;
  speedFt: number;
  speedNotes: string[];
  darkvisionFt: number;
  resistances: string[];
  spellDc: number;
  spellAttack: number;
  slotsMax: number[];
  maxSpellLevel: number;
  cantripsMax: number;
  preparedMax: number;
  channelDivinityMax: number;
  resources: Resource[];
  features: ActiveFeature[];
  speciesTraits: TraitData[];
  armorTraining: string[];
  weaponProfs: string[];
  tools: string[];
  warnings: string[];
  attacks: Attack[];
  carriedLb: number;
  capacityLb: number;
  alwaysPrepared: { id: string; source: string }[];
  magicInitiate: DerivedMi[];
  divineStrikeDice: string | null;
  potentSpellcasting: boolean;
  /** Incantesimi Potenziati Migliorati (14°): PF temporanei offerti dopo un trucchetto da Chierico che infligge danni. */
  potentVitalityTempHp: number | null;
  /** Tiri del Dado Vita mancanti: i PF massimi non sono definitivi. */
  hpIncomplete: boolean;
  exhaustion: { level: number; d20Penalty: number; dead: boolean };
  /** Capacità di carico 2024 (Piccola/Media): trasporto Forza×15, trascinamento/sollevamento/spinta Forza×30. */
  capacity: { carryLb: number; dragLb: number };
  armorUntrained: boolean;
  shieldUntrained: boolean;
  /** Condizioni attive, comprese quelle implicate (es. Privo di Sensi → Incapacitato). */
  conditions: string[];
  incapacitated: boolean;
  /** Motivo per cui azioni, Azioni Bonus e reazioni non sono possibili (null = possibili). */
  actionsBlocked: string | null;
  canCast: { ok: boolean; reason: string | null };
  defenses: { resistances: string[]; vulnerabilities: string[]; immunities: string[] };
  dead: boolean;
}

/** Condizioni 2024 che includono Incapacitato. */
export const INCAPACITATING = ['incapacitated', 'unconscious', 'paralyzed', 'petrified', 'stunned'];

/** Un Iniziato alla Magia attivo, con CD e attacco calcolati sulla sua caratteristica. */
export interface DerivedMi {
  key: string;
  source: string;
  list: MiList | null;
  label: string;
  ability: 'int' | 'wis' | 'cha';
  dc: number;
  attack: number;
  mod: number;
  cantrips: string[];
  spell: string | null;
  resourceKey: string;
  freeUsed: boolean;
}

const CLASS_SKILL_SOURCES = (c: Character) => new Set(c.classSkills);

export function derive(c: Character): Derived {
  const level = clampLevel(c.level);
  const prog = CLERIC.progression;
  const pb = prog.proficiencyBonus[level - 1];
  const scores = abilityScores(c);
  const mods = Object.fromEntries(ABILITIES.map((a) => [a, mod(scores[a].total)])) as Record<Ability, number>;
  const species = speciesById(c.speciesId);
  const bg = backgroundOf(c);
  const warnings: string[] = [];

  // Talenti
  const feats: string[] = [];
  if (bg?.featId) feats.push(bg.featId);
  for (const lvl of levelChoiceLevels(level)) {
    const ch = c.levelChoices[String(lvl)];
    if (ch?.kind === 'feat') feats.push(ch.featId);
  }

  // Tiri salvezza
  const saves = Object.fromEntries(ABILITIES.map((a) => {
    const proficient = CLERIC.savingThrows.includes(a) || (a==='con' && feats.includes('resilient-con'));
    return [a, { proficient, bonus: mods[a] + (proficient ? pb : 0) }];
  })) as Derived['saves'];

  // Abilità
  const profSkills = CLASS_SKILL_SOURCES(c);
  bg?.skills.forEach((s) => profSkills.add(s));
  c.skilledChoices.forEach((s) => profSkills.add(s));
  c.manual.extraSkillProfs.forEach((s) => profSkills.add(s));
  const expertise = new Set(c.manual.expertise);
  if (feats.includes('skill-expert')) { profSkills.add('deception'); expertise.add('deception'); }
  const thaumBonus = c.divineOrder === 'thaumaturge' ? Math.max(1, mods.wis) : 0;

  // Armatura indossata
  const equippedArmor = c.inventory.find((i) => i.equipped && i.armor && i.armor.type !== 'shield');
  const equippedShield = c.inventory.find((i) => i.equipped && i.armor?.type === 'shield');
  const armorTraining = [...CLERIC.armorTraining];
  if (c.divineOrder === 'protector') armorTraining.push('heavy');

  const skills = SKILLS.map((s) => {
    const proficient = profSkills.has(s.id);
    const exp = proficient && expertise.has(s.id);
    const extra = s.id === 'arcana' || s.id === 'religion' ? thaumBonus : 0;
    const notes: string[] = [];
    if (extra) notes.push(`Taumaturgo +${extra}`);
    if (s.id === 'stealth' && equippedArmor?.armor?.stealthDis) notes.push('Svantaggio (armatura)');
    return {
      id: s.id, name: s.it, ability: s.ability, proficient, expertise: exp, extra, notes,
      bonus: mods[s.ability] + (proficient ? pb : 0) + (exp ? pb : 0) + extra,
    };
  });
  const perception = skills.find((s) => s.id === 'perception')!;

  // CA
  const acNotes: string[] = [];
  let ac = 10 + mods.dex;
  if (equippedArmor?.armor) {
    const a = equippedArmor.armor;
    ac = a.base + (a.dex ? (a.maxDex != null ? Math.min(mods.dex, a.maxDex) : mods.dex) : 0);
    acNotes.push(equippedArmor.name);
    if (!armorTraining.includes(a.type)) warnings.push(`Non hai l'addestramento per ${equippedArmor.name}: svantaggio alle prove con d20 con Forza o Destrezza e non puoi lanciare incantesimi.`);
  } else acNotes.push('Senza armatura (10 + DES)');
  const shieldUntrained = !!equippedShield && !armorTraining.includes('shield');
  if (equippedShield && !shieldUntrained) {
    ac += equippedShield.armor!.base;
    acNotes.push('Scudo +2');
  } else if (equippedShield) {
    acNotes.push('Scudo senza addestramento: nessun bonus alla CA');
    warnings.push(`Non hai l'addestramento per ${equippedShield.name}: non aggiunge nulla alla CA.`);
  }
  if (c.manual.acBonus) { ac += c.manual.acBonus; acNotes.push(`Bonus manuale ${fmt(c.manual.acBonus)}`); }
  const armorsOn = c.inventory.filter((i) => i.equipped && i.armor && i.armor.type !== 'shield').length;
  if (armorsOn > 1) warnings.push('Hai più di un\'armatura equipaggiata: viene usata solo la prima.');

  // Velocità
  const speedNotes: string[] = [];
  let speedFt = species.speedFt;
  if (equippedArmor?.armor?.strReq && scores.str.total < equippedArmor.armor.strReq) {
    speedFt -= 10; speedNotes.push(`Forza inferiore a ${equippedArmor.armor.strReq}: −3 m`);
  }
  if (c.state.exhaustion > 0) { speedFt -= 5 * c.state.exhaustion; speedNotes.push(`Indebolimento ${c.state.exhaustion}: −${ftToM(5 * c.state.exhaustion)}`); }
  if (c.manual.speedBonusFt) { speedFt += c.manual.speedBonusFt; speedNotes.push(`Bonus manuale ${ftToM(c.manual.speedBonusFt)}`); }
  speedFt = Math.max(0, speedFt);

  const initiative = mods.dex + (feats.includes('alert') ? pb : 0) + (c.manual.initiativeBonus || 0);

  // Incantesimi
  const slotsMax = prog.spellSlots[level - 1];
  const maxSpellLevel = slotsMax.length;
  const cantripsMax = prog.cantrips[level - 1] + (c.divineOrder === 'thaumaturge' ? 1 : 0);
  const preparedMax = prog.preparedSpells[level - 1];
  const channelDivinityMax = prog.channelDivinity[level - 1];

  const alwaysPrepared: { id: string; source: string }[] = domainSpellIds(c).map((d) => ({ id: d.id, source: 'Dominio' }));
  // Iniziato alla Magia: incantesimi separati da quelli del Chierico, con la propria caratteristica.
  const magicInitiate: DerivedMi[] = miInstances({ ...c, level }).map((i) => {
    const list = miListOf(i);
    const mod = mods[i.choice.ability];
    const rk = miResourceKey(i.key);
    return {
      key: i.key, source: i.source, list, label: miLabel(list), ability: i.choice.ability,
      dc: 8 + pb + mod, attack: pb + mod, mod,
      cantrips: i.choice.cantrips.filter(Boolean), spell: i.choice.spell,
      resourceKey: rk, freeUsed: (c.state.resources[rk] ?? 0) >= 1,
    };
  });

  // Capacità attive
  const features: ActiveFeature[] = CLERIC.features
    .filter((f) => f.level <= level)
    .map((f) => ({ ...f, origin: 'class' as const, unlockLevel: f.level, srd: true, sourceLabel: 'Chierico · SRD 5.2.1' }));
  const sc = activeSubclass(c);
  if (sc) {
    for (const f of sc.features) {
      const unlock = subclassUnlockLevel(sc, f.level);
      if (unlock <= level) features.push({ ...f, origin: 'subclass', unlockLevel: unlock, srd: sc.srd, sourceLabel: sc.source });
    }
  } else if (level >= 3 && !c.subclassId) warnings.push('Scegli una sottoclasse (Dominio): al 3º livello è obbligatoria.');
  for (const fid of feats) {
    const f = featById(fid);
    const unlocked = levelChoiceLevels(level).find(l => {
      const ch=c.levelChoices[l];
      return ch?.kind==='feat' && ch.featId===fid;
    }) ?? 1;
    if (f) features.push({ id: `feat-${f.id}`, level: unlocked, name: f.name, text: f.text, origin: 'feat', unlockLevel: unlocked, srd: f.source.startsWith('SRD'), sourceLabel: `Talento · ${f.source}` });
  }

  // Risorse
  const resources: Resource[] = [];
  if (feats.includes('boon-of-fate')) resources.push({key:'fate',label:'Dono del Fato',max:1,used:c.state.resources.fate??0,recovery:'short1',note:'±2d4 dopo un test di d20 entro 18 m. Recupero con iniziativa o riposo.'});
  if (channelDivinityMax > 0) resources.push({ key: 'channelDivinity', label: 'Incanalare divinità', max: channelDivinityMax, used: c.state.resources.channelDivinity ?? 0, recovery: 'short1', note: '1 uso con riposo breve, tutti con riposo lungo' });
  if (level >= 10) resources.push({ key: 'divineIntervention', label: 'Intervento divino', max: 1, used: c.state.resources.divineIntervention ?? 0, recovery: 'long' });
  resources.push({ key: 'stonecunning', label: 'Esperto minatore', max: pb, used: c.state.resources.stonecunning ?? 0, recovery: 'long', note: 'Percezione tellurica 18 m per 10 minuti' });
  for (const m of magicInitiate) {
    if (m.spell) resources.push({ key: m.resourceKey, label: `${m.label}: lancio gratuito`, max: 1, used: c.state.resources[m.resourceKey] ?? 0, recovery: 'long', note: spellLabel(m.spell) });
  }

  // Competenze
  const weaponProfs = ['Armi semplici'];
  if (c.divineOrder === 'protector') weaponProfs.push('Armi da guerra');
  const tools = [...(bg?.tools ?? [])];
  if (c.backgroundToolChoice) tools.push(c.backgroundToolChoice);
  c.skilledChoices.filter((s) => !SKILLS.some((k) => k.id === s)).forEach((t) => tools.push(t));

  // Attacchi
  const divineStrikeDice = c.blessedStrikes === 'divine-strike' && level >= 7 ? (level >= 14 ? '2d8' : '1d8') : null;
  const potentSpellcasting = c.blessedStrikes === 'potent-spellcasting' && level >= 7;
  const attacks: Attack[] = c.inventory.filter((i) => i.equipped && i.weapon).map((i) => weaponAttack(i, mods, pb, c, divineStrikeDice));
  if (equippedArmor?.armor && !armorTraining.includes(equippedArmor.armor.type)) attacks.forEach((a) => a.notes.push('Svantaggio (armatura senza addestramento)'));

  // Peso
  const coinsCount = c.coins.cp + c.coins.sp + c.coins.ep + c.coins.gp + c.coins.pp;
  const carriedLb = c.inventory.reduce((s, i) => s + i.qty * i.weightLb, 0) + coinsCount / 50;
  const capacityLb = scores.str.total * 15;
  const capacity = { carryLb: capacityLb, dragLb: scores.str.total * 30 };
  if (carriedLb > capacityLb) warnings.push(`Trasporti ${Math.round(carriedLb)} lb, oltre la tua capacità di trasporto (${capacityLb} lb). Le regole 2024 non prevedono una riduzione automatica: decide il DM. La Velocità scende a 1,5 m solo mentre trascini, sollevi o spingi più di ${capacityLb} lb.`);

  // Condizioni, Indebolimento, morte
  const conditions = [...new Set([...c.state.conditions, ...(c.state.conditions.some((k) => INCAPACITATING.includes(k) && k !== 'incapacitated') ? ['incapacitated'] : [])])];
  const incapacitated = conditions.includes('incapacitated');
  const exLevel = Math.max(0, Math.min(6, c.state.exhaustion || 0));
  const dead = !!c.state.dead || exLevel >= 6;
  const armorUntrained = !!equippedArmor?.armor && !armorTraining.includes(equippedArmor.armor.type);
  const actionsBlocked = dead ? 'Il personaggio è morto.' : incapacitated ? 'Sei incapacitato: niente azioni, azioni bonus o reazioni.' : null;
  const castBlock = actionsBlocked ?? (armorUntrained ? `Indossi ${equippedArmor!.name} senza addestramento: non puoi lanciare incantesimi.` : null);
  const potentVitalityTempHp = potentSpellcasting && level >= 14 && mods.wis > 0 ? 2 * mods.wis : null;

  return {
    level, pb, scores, mods, saves, skills,
    passivePerception: 10 + perception.bonus,
    hpMax: hitPointMax({ ...c, level }, mods.con),
    hitDice: { total: level, die: CLERIC.hitDie },
    ac, acNotes, initiative, speedFt, speedNotes,
    darkvisionFt: species.darkvisionFt,
    resistances: species.resistances,
    spellDc: 8 + pb + mods.wis,
    spellAttack: pb + mods.wis,
    slotsMax, maxSpellLevel, cantripsMax, preparedMax, channelDivinityMax,
    resources, features,
    speciesTraits: species.traits,
    armorTraining, weaponProfs, tools, warnings, attacks, carriedLb, capacityLb, alwaysPrepared,
    magicInitiate,
    divineStrikeDice, potentSpellcasting, potentVitalityTempHp,
    hpIncomplete: missingHpRolls({ ...c, level }).length > 0,
    exhaustion: { level: exLevel, d20Penalty: 2 * exLevel, dead: exLevel >= 6 },
    capacity, armorUntrained, shieldUntrained, conditions, incapacitated, actionsBlocked,
    canCast: { ok: !castBlock, reason: castBlock },
    defenses: {
      resistances: [...new Set([...species.resistances, ...(c.manual.resistances ?? [])])],
      vulnerabilities: [...new Set(c.manual.vulnerabilities ?? [])],
      immunities: [...new Set(c.manual.immunities ?? [])],
    },
    dead,
  };
}

function weaponAttack(i: InventoryItem, mods: Record<Ability, number>, pb: number, c: Character, divineStrike: string | null): Attack {
  const w = i.weapon!;
  let ability: Ability = w.kind === 'ranged' ? 'dex' : 'str';
  if (w.finesse && mods.dex > mods.str) ability = 'dex';
  const proficient = w.type === 'simple' || c.divineOrder === 'protector';
  const m = mods[ability];
  const notes: string[] = [];
  if (w.versatile) notes.push(`Versatile: ${w.versatile}${m ? fmt(m) : ''} a due mani`);
  if (divineStrike) notes.push(`Colpo divino: +${divineStrike} necrotici o radiosi (1 volta per turno)`);
  if (!proficient) notes.push('Nessuna competenza: non aggiungi il bonus di competenza');
  return {
    key: i.uid, name: i.name, ability, proficient, notes,
    bonus: m + (proficient ? pb : 0),
    damage: `${w.damage}${m ? fmt(m) : ''}`,
    damageType: w.damageType,
  };
}

export function spellLabel(id: string | null, custom: SpellData[] = []): string {
  if (!id) return '—';
  if (id.startsWith('manual:')) return id.slice(7);
  const s = SPELL_BY_ID.get(id) ?? custom.find((x) => x.id === id);
  return s ? s.name.it : id;
}

/** Danni/guarigione di un incantesimo al livello di slot scelto (o del personaggio, per i trucchetti). */
export function spellNumbers(spell: SpellData, slotLevel: number, charLevel: number, wisMod: number, potent: boolean) {
  const scaleDice = (dice: string, extraFromUpcast: number, upDie: number | null): string => {
    const m = /^(\d+)d(\d+)$/.exec(dice);
    if (!m) return dice;
    let count = Number(m[1]);
    const die = Number(m[2]);
    if (spell.level === 0 && spell.cantripScaling) count += spell.cantripScaling.filter((l) => charLevel >= l).length;
    if (extraFromUpcast > 0 && upDie === die) return `${count + extraFromUpcast}d${die}`;
    if (extraFromUpcast > 0 && upDie) return `${count}d${die} + ${extraFromUpcast}d${upDie}`;
    return `${count}d${die}`;
  };
  const extra = spell.upcast && slotLevel > spell.upcast.base ? spell.upcast.dice * (slotLevel - spell.upcast.base) : 0;
  const upDie = spell.upcast?.die ?? null;
  const damage = spell.damage.map((d) => {
    let s = scaleDice(d.dice, extra, upDie);
    const add = (d.addMod ? wisMod : 0) + (potent && spell.level === 0 && spell.classes.includes('cleric') ? wisMod : 0);
    if (add) s += ` ${fmt(add)}`;
    return { text: s, type: d.type };
  });
  let healing: string | null = null;
  if (spell.healing) {
    healing = scaleDice(spell.healing.dice, extra, upDie);
    if (spell.healing.addMod && wisMod) healing += ` ${fmt(wisMod)}`;
  }
  return { damage, healing };
}

export function isSpellAvailableToPrepare(spell: SpellData, maxLevel: number) {
  return spell.level >= 1 && spell.level <= maxLevel && spell.classes.includes('cleric');
}
