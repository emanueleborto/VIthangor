import type { Character, LevelChoice } from '../types';
import { derive, clampLevel, domainSpellIds, fmt } from '../rules/engine';
import { applyStartingEquipment } from '../rules/inventory';
import { vithangorTemplate } from './defaults';

const choices: Record<number, LevelChoice> = {
  4: {kind:'feat',featId:'war-caster',ability:'wis'},
  8: {kind:'asi',asi:{wis:2}},
  12: {kind:'feat',featId:'resilient-con',ability:'con'},
  16: {kind:'feat',featId:'skill-expert',ability:'con'},
  19: {kind:'feat',featId:'boon-of-fate',ability:'wis'},
};
/** Incantesimi aggiunti a ogni livello: la lista di Emanuele, ordinata per potenza. I motivi sono in docs/PROGRESSIONE.md. */
export const additions = [
  ['bless','healing-word','guiding-bolt','command'], ['detect-magic'], ['aid'],
  ['blindness-deafness'], ['spirit-guardians','revivify'], ['dispel-magic'],
  ['banishment'], ['death-ward'], ['summon-celestial','greater-restoration'],
  ['mass-cure-wounds'], ['heal'], [], ['conjure-celestial'], ['power-word-fortify'], ['holy-aura'], [],
  ['mass-heal'], ['sunburst'], ['heroes-feast'], ['fire-storm'],
];
/** Incantesimi che lasciano il posto a uno più forte: si possono cambiare dopo ogni riposo lungo. */
const retired: Record<string, number> = { 'guiding-bolt': 14 };
const preparedAt = (level: number) => additions.slice(0, level).flat().filter((id) => level < (retired[id] ?? 21));
const cantripList = ['guidance','sacred-flame','toll-the-dead','word-of-radiance','spare-the-dying','thaumaturgy'];
const cantripCount = (level: number) => 4+Number(level>=4)+Number(level>=10);
const miCantrips = ['mind-sliver','ray-of-frost'];

/** Liste consigliate fino allo schema 5: servono solo a riconoscere le schede mai personalizzate. */
const old = {
  additions: [
    ['bless','healing-word','cure-wounds','guiding-bolt'], ['detect-magic'], ['aid'],
    ['lesser-restoration'], ['spirit-guardians','revivify'], ['dispel-magic'],
    ['death-ward'], ['banishment'], ['greater-restoration','mass-cure-wounds'],
    ['commune'], ['heal'], [], ['divine-word'], [], ['holy-aura'], [],
    ['mass-heal'], ['word-of-recall'], ['sunburst'], ['freedom-of-movement'],
  ],
  cantrips: ['guidance','sacred-flame','toll-the-dead','word-of-radiance','light','thaumaturgy'],
  mi: ['mage-hand','minor-illusion'],
};
const same = (a: string[], b: string[]) => a.length === b.length && b.every((id) => a.includes(id));

/** v6: passa alle liste nuove solo dove la scheda aveva ancora quelle consigliate; le scelte fatte a mano restano. */
export function adoptSpellList(c: Character): Character {
  if (c.id !== 'vithangor') return c;
  const n = cantripCount(c.level), mi = c.magicInitiate;
  return {
    ...c,
    prepared: same(c.prepared, old.additions.slice(0, c.level).flat()) ? preparedAt(c.level) : c.prepared,
    cantrips: same(c.cantrips, old.cantrips.slice(0, n)) ? cantripList.slice(0, n) : c.cantrips,
    magicInitiate: mi.list === 'wizard' && same(mi.cantrips, old.mi) ? { ...mi, cantrips: [...miCantrips] } : mi,
  };
}

export const milestones = [
  'Sapiente, Taumaturgo e Iniziato alla Magia. Scudo, Scheggia mentale e Raggio di gelo usano Saggezza.',
  'Scintilla divina e Scacciare non morti.',
  'Dominio dell’Inganno. Benedizione dell’Ingannatore e duplicato.',
  'Incantatore da Guerra · SAG 18. Vantaggio per mantenere la concentrazione. Salvare i morenti.',
  'Punire non morti. Due dadi per i trucchetti offensivi.',
  'Scambia posizione con il duplicato quando lo crei o lo muovi.',
  'Incantesimi potenti. Aggiungi SAG ai danni dei trucchetti da chierico.',
  'Saggezza 20. Bonus ai danni dei trucchetti +5.',
  'Ultimi due incantesimi di dominio e primo slot di 5°. Evoca spirito celestiale richiede un reliquiario da 500 mo.',
  'Intervento divino e Taumaturgia.',
  'Tre dadi per i trucchetti offensivi.',
  'Resiliente · COS 17. Competenza nei tiri salvezza su Costituzione.',
  'Scintilla divina sale a 3d8 + 5.',
  'Dopo un trucchetto da chierico che infligge danni puoi assegnare 10 PF temporanei. Parola del potere fortificare prende il posto di Dardo tracciante.',
  'Primo slot di 8° e Aura sacra, che richiede un reliquiario da 1.000 mo.',
  'Esperto in Abilità · COS 18. Competenza e maestria in Inganno. PF ricalcolati per tutti i livelli.',
  'Duplicato migliorato. Quattro dadi per i trucchetti offensivi.',
  'Quattro usi di Incanalare divinità. Scintilla divina sale a 4d8 + 5.',
  'Dono del Fato · SAG 21. Modifica un test di d20 di ±2d4. Banchetto degli eroi consuma una ciotola da 1.000 mo.',
  'Intervento divino superiore. Desiderio comporta un recupero di 2d4 riposi lunghi.',
];

export function optimized(level = 1): Character {
  level = clampLevel(level);
  const c = applyStartingEquipment({
    ...vithangorTemplate(), id:'vithangor', completed:true, level,
    subclassId:level>=3?'trickery-2024':null, divineOrder:'thaumaturge',
    blessedStrikes:level>=7?'potent-spellcasting':null,
    classSkills:['insight','persuasion'], languages:['common','dwarvish','elvish'],
    background:{kind:'srd',id:'sage'}, backgroundAsi:{wis:2,con:1},
    pointBuy:{str:8,dex:14,con:15,int:8,wis:15,cha:10},
    magicInitiate:{list:'wizard',ability:'wis',cantrips:[...miCantrips],spell:'shield'},
    levelChoices:Object.fromEntries(Object.entries(choices).filter(([l])=>+l<=level)),
    cantrips:cantripList.slice(0,cantripCount(level)),
    prepared:preparedAt(level),
    equipment:{classOption:'A',backgroundOption:'A',applied:false},
  });
  c.state.hpCurrent=derive(c).hpMax;
  return c;
}

export function changeLevel(c:Character, level:number):Character {
  const b=optimized(level);
  const next={...c,level:b.level,levelChoices:b.levelChoices,subclassId:b.subclassId,
    blessedStrikes:b.blessedStrikes,cantrips:b.cantrips,prepared:b.prepared};
  const d=derive(next);
  const hpCurrent=c.state.hpCurrent===0?0:Math.min(d.hpMax,Math.max(1,c.state.hpCurrent+d.hpMax-derive(c).hpMax));
  return {...next,state:{...c.state,hpCurrent,duplicateActive:b.level>=3 && c.state.duplicateActive,hitDiceSpent:Math.min(c.state.hitDiceSpent,b.level),
    slotsExpended:c.state.slotsExpended.map((v,i)=>Math.min(v,d.slotsMax[i]??0))}};
}

/** Livello della scheda nuova, quando sul dispositivo non c'è ancora un salvataggio. */
export const START_LEVEL = 3;

/** Completa l'aspetto e la divinità nelle schede già salvate: riempie solo i campi vuoti, il resto non si tocca. */
export function fillBlanks(c: Character): Character {
  const t = vithangorTemplate(), keep = (mine: string, base: string) => (mine.trim() ? mine : base);
  const noxis = c.deity.name === t.deity.name;
  return {
    ...c, age: keep(c.age, t.age), height: keep(c.height, t.height), weight: keep(c.weight, t.weight), appearance: keep(c.appearance, t.appearance),
    deity: noxis ? { ...c.deity, symbol: keep(c.deity.symbol, t.deity.symbol), alignment: keep(c.deity.alignment, t.deity.alignment) } : c.deity,
  };
}

/** Che cosa cambia passando a un altro livello: privilegi nuovi, magie nuove e numeri diversi. */
export function whatChanges(c: Character, level: number) {
  const next = changeLevel(c, level), a = derive(c), b = derive(next);
  const had = new Set(a.features.map((f) => f.id)), known = new Set([...c.prepared, ...c.cantrips, ...domainSpellIds(c).map((s) => s.id)]);
  const uses = (d: typeof a, key: string) => d.resources.find((r) => r.key === key)?.max ?? 0;
  const numbers: { label: string; from: string; to: string }[] = [];
  const put = (label: string, x: number, y: number, show: (n: number) => string = String) => { if (x !== y) numbers.push({ label, from: show(x), to: show(y) }); };
  put('Punti ferita', a.hpMax, b.hpMax);
  put('Classe armatura', a.ac, b.ac);
  put('Competenza', a.pb, b.pb, fmt);
  put('Saggezza', a.scores.wis.total, b.scores.wis.total);
  put('Costituzione', a.scores.con.total, b.scores.con.total);
  put('CD magia', a.spellDc, b.spellDc);
  put('Attacco magico', a.spellAttack, b.spellAttack, fmt);
  put('Salvezza su Costituzione', a.saves.con.bonus, b.saves.con.bonus, fmt);
  put('Incanalare divinità', uses(a, 'channelDivinity'), uses(b, 'channelDivinity'));
  for (let i = 0; i < 9; i++) put(`Slot di ${i + 1}º`, a.slotsMax[i] ?? 0, b.slotsMax[i] ?? 0);
  return {
    features: b.features.filter((f) => !had.has(f.id)).sort((x, y) => x.unlockLevel - y.unlockLevel),
    spells: level > c.level ? [...new Set([...next.cantrips, ...next.prepared, ...domainSpellIds(next).map((s) => s.id)])].filter((id) => !known.has(id)) : [],
    leaving: [...c.prepared, ...c.cantrips].filter((id) => !next.prepared.includes(id) && !next.cantrips.includes(id)),
    numbers,
  };
}
