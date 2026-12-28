// «Sali di livello»: cosa cambia passando al livello successivo e quali scelte servono (Chierico 2024).
import type { Character, LevelChoice } from '../types';
import { CLERIC, SPELL_BY_ID } from '../data';
import { ASI_LEVELS, derive, domainSpellIds, EPIC_BOON_LEVEL, activeSubclass, subclassUnlockLevel } from './engine';
import { withLog } from './rest';

export type LevelUpNeed = 'asi' | 'epicBoon' | 'blessedStrikes' | 'subclass' | 'cantrip';

export interface LevelUpDiff {
  from: number;
  to: number;
  hpGainFixed: number;
  pbFrom: number;
  pbTo: number;
  newFeatures: { id: string; name: string; origin: 'class' | 'subclass' }[];
  newDomainSpells: string[];
  slotsFrom: number[];
  slotsTo: number[];
  cantripsGain: number;
  preparedGain: number;
  channelDivinityFrom: number;
  channelDivinityTo: number;
  needs: LevelUpNeed[];
}

export interface LevelUpChoices {
  hpRoll?: number;
  levelChoice?: LevelChoice;
  blessedStrikes?: 'divine-strike' | 'potent-spellcasting';
  subclassId?: string;
  newCantrips?: string[];
}

export function levelUpDiff(c: Character): LevelUpDiff | null {
  if (c.level >= 20) return null;
  const to = c.level + 1;
  const before = derive(c);
  const next: Character = { ...c, level: to, subclassId: c.subclassId };
  const after = derive(next);
  const p = CLERIC.progression;
  const newFeatures: LevelUpDiff['newFeatures'] = CLERIC.features
    .filter((f) => f.level === to && f.id !== 'cleric-subclass')
    .map((f) => ({ id: f.id, name: f.name.it, origin: 'class' as const }));
  const sc = activeSubclass(next);
  if (sc) sc.features.filter((f) => subclassUnlockLevel(sc, f.level) === to).forEach((f) => newFeatures.push({ id: f.id, name: f.name.it, origin: 'subclass' }));
  const had = new Set(domainSpellIds(c).map((x) => x.id));
  const newDomainSpells = domainSpellIds(next).map((x) => x.id).filter((id) => !had.has(id));
  const needs: LevelUpNeed[] = [];
  if (to === 3 && !c.subclassId) needs.push('subclass');
  if (ASI_LEVELS.includes(to)) needs.push('asi');
  if (to === EPIC_BOON_LEVEL) needs.push('epicBoon');
  if (to === 7 && !c.blessedStrikes) needs.push('blessedStrikes');
  const cantripsGain = p.cantrips[to - 1] - p.cantrips[c.level - 1];
  if (cantripsGain > 0) needs.push('cantrip');
  return {
    from: c.level, to,
    hpGainFixed: after.hpMax - before.hpMax,
    pbFrom: before.pb, pbTo: after.pb,
    newFeatures, newDomainSpells,
    slotsFrom: before.slotsMax, slotsTo: after.slotsMax,
    cantripsGain,
    preparedGain: after.preparedMax - before.preparedMax,
    channelDivinityFrom: before.channelDivinityMax, channelDivinityTo: after.channelDivinityMax,
    needs,
  };
}

export function applyLevelUp(c: Character, ch: LevelUpChoices): Character {
  const diff = levelUpDiff(c);
  if (!diff) throw new Error('Hai già raggiunto il 20º livello.');
  const to = diff.to;
  if (diff.needs.includes('subclass') && !ch.subclassId) throw new Error('Scegli il Dominio.');
  if ((diff.needs.includes('asi') || diff.needs.includes('epicBoon')) && !ch.levelChoice) throw new Error(`Al ${to}º livello scegli un Aumento dei punteggi o un talento.`);
  if (diff.needs.includes('blessedStrikes') && !ch.blessedStrikes) throw new Error('Scegli un\'opzione di Colpi benedetti.');
  const cantrips = ch.newCantrips ?? [];
  if (cantrips.length !== diff.cantripsGain) throw new Error(`Scegli ${diff.cantripsGain} trucchetti nuovi.`);
  if (cantrips.some((id) => SPELL_BY_ID.get(id)?.level !== 0 || c.cantrips.includes(id))) throw new Error('Trucchetto non valido o già conosciuto.');
  if (c.hpMethod === 'rolled' && ch.hpRoll === undefined) throw new Error(`Inserisci il tiro del Dado Vita (1–${CLERIC.hitDie}): hai scelto di tirare i PF.`);
  if (ch.hpRoll !== undefined && !(Number.isInteger(ch.hpRoll) && ch.hpRoll >= 1 && ch.hpRoll <= CLERIC.hitDie)) throw new Error(`Il tiro del Dado Vita va da 1 a ${CLERIC.hitDie}.`);

  const before = derive(c).hpMax;
  const hpRolls = [...c.hpRolls];
  if (c.hpMethod === 'rolled') hpRolls[to - 2] = ch.hpRoll!;
  const levelChoices = { ...c.levelChoices };
  if (ch.levelChoice) levelChoices[String(to)] = ch.levelChoice;
  const next: Character = {
    ...c,
    level: to,
    hpRolls,
    levelChoices,
    subclassId: ch.subclassId ?? c.subclassId,
    blessedStrikes: ch.blessedStrikes ?? c.blessedStrikes,
    cantrips: [...c.cantrips, ...cantrips],
  };
  const gain = derive(next).hpMax - before;
  next.state = { ...c.state, hpCurrent: Math.max(0, c.state.hpCurrent + gain) };
  return withLog(next, { type: 'note', text: `Sali di livello: ${diff.from} → ${to}. PF massimi +${gain}.` });
}
