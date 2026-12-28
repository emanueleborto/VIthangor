// Correzioni meccaniche D&D 2024 (Archivio delle Maschere). Ogni blocco nasce da un problema del report AUDIT.md.
import { describe, expect, it } from 'vitest';
import { vithangorTemplate } from '../state/defaults';
import { itemFromCatalog } from './inventory';
import { SPELL_BY_ID } from '../data';
import type { Character } from '../types';
import { derive } from './engine';
import { d20Test, rollD20Test } from './checks';
import {
  chooseTempHp, damagePhrase, deathSave, offerTempHp, setCondition, setExhaustion, takeDamage, turnUndead, potentVitality,
} from './combat';
import { applyLongRest, applyShortRest } from './rest';
import { castOptions, castSpell, castWishWithDivineIntervention } from './spells';
import { applyLevelUp } from './levelup';
import { isPlayable } from './validation';

const base = (over: Partial<Character> = {}): Character => {
  const c = {
    ...vithangorTemplate(),
    pointBuy: { str: 10, dex: 12, con: 14, int: 10, wis: 15, cha: 10 },
    divineOrder: 'protector' as const,
    classSkills: ['insight', 'persuasion'],
    ...over,
  };
  return { ...c, state: { ...c.state, hpCurrent: derive(c).hpMax, ...(over.state ?? {}) } };
};
const withState = (c: Character, s: Partial<Character['state']>): Character => ({ ...c, state: { ...c.state, ...s } });
const equip = (c: Character, id: string): Character => {
  const it = itemFromCatalog(id)!;
  return { ...c, inventory: [...c.inventory, { ...it, equipped: true }] };
};

describe('Modello di Vithangor (valori di riferimento del brief)', () => {
  const d = derive(vithangorTemplate());
  it('statistiche di base', () => {
    expect(d.level).toBe(3);
    expect(d.pb).toBe(2);
    expect(d.hpMax).toBe(18); // 8+5+5, Cos −1 ×3, Robustezza nanica +3
    expect(d.ac).toBe(9);
    expect(d.initiative).toBe(-1);
    expect(d.speedFt).toBe(30);
    expect(d.darkvisionFt).toBe(120);
    expect(d.spellDc).toBe(9);
    expect(d.spellAttack).toBe(1);
    expect(d.cantripsMax).toBe(3);
    expect(d.preparedMax).toBe(6);
    expect(d.slotsMax.slice(0, 2)).toEqual([4, 2]);
    expect(d.channelDivinityMax).toBe(2);
    expect(d.hitDice).toEqual({ total: 3, die: 8 });
    expect(d.capacity).toEqual({ carryLb: 120, dragLb: 240 });
  });
  it('il modello non è giocabile finché mancano le scelte obbligatorie', () => {
    expect(isPlayable(vithangorTemplate()).ok).toBe(false);
    expect(isPlayable(vithangorTemplate()).missing.length).toBeGreaterThan(0);
  });
});

describe('Indebolimento', () => {
  it('−2 per livello a prove, tiri per colpire e tiri salvezza; −5 piedi per livello', () => {
    const c = withState(base(), { exhaustion: 2 });
    const d = derive(c);
    expect(d.exhaustion.d20Penalty).toBe(4);
    expect(d.speedFt).toBe(20);
    for (const kind of ['check', 'save', 'attack', 'initiative'] as const) {
      const t = d20Test(c, d, { kind, ability: 'wis' });
      expect(t.penalty).toBe(4);
      expect(t.modifier).toBe(t.bonus - 4);
    }
    expect(rollD20Test(d20Test(c, d, { kind: 'save', ability: 'wis' }), [12, 3]).total).toBe(12 + d.saves.wis.bonus - 4);
  });
  it('non modifica la CD degli incantesimi', () => {
    expect(derive(withState(base(), { exhaustion: 3 })).spellDc).toBe(derive(base()).spellDc);
  });
  it('il 6º livello è la morte', () => {
    const c = setExhaustion(base(), 6);
    expect(c.state.dead).toBe(true);
    expect(derive(c).exhaustion.dead).toBe(true);
    expect(d20Test(c, derive(c), { kind: 'check', ability: 'str' }).blocked).toMatch(/mort/i);
  });
  it('il riposo lungo toglie un livello', () => {
    const c = withState(base(), { exhaustion: 3 });
    expect(applyLongRest(c, derive(c)).state.exhaustion).toBe(2);
  });
  it('si applica anche ai tiri salvezza contro morte', () => {
    const c = withState(base(), { hpCurrent: 0, exhaustion: 1 });
    const n = deathSave(c, derive(c), 11);
    expect(n.state.deathSaves).toEqual({ success: 0, fail: 1 }); // 11 − 2 = 9 < 10
  });
});

describe('Capacità di carico (2024)', () => {
  it('trasporto Forza×15, trascinamento/sollevamento/spinta Forza×30', () => {
    const d = derive(base({ pointBuy: { str: 14, dex: 12, con: 14, int: 10, wis: 15, cha: 10 } }));
    expect(d.capacity).toEqual({ carryLb: 210, dragLb: 420 });
  });
  it('superare il peso trasportabile non riduce da solo la Velocità', () => {
    const c = base({ inventory: [{ ...itemFromCatalog('plate-armor')!, qty: 3, equipped: false }] });
    const d = derive(c);
    expect(d.carriedLb).toBeGreaterThan(d.capacity.carryLb);
    expect(d.speedFt).toBe(30);
    expect(d.warnings.join(' ')).not.toMatch(/non può superare/);
    expect(d.speedNotes).toEqual([]);
  });
});

describe('Armatura senza addestramento', () => {
  const heavy = (order: 'protector' | 'thaumaturge') => equip(base({ divineOrder: order }), 'plate-armor');
  it('Svantaggio alle prove con d20 con Forza o Destrezza, iniziativa compresa', () => {
    const c = heavy('thaumaturge');
    const d = derive(c);
    expect(d.armorUntrained).toBe(true);
    expect(d20Test(c, d, { kind: 'save', ability: 'dex' }).mode).toBe('dis');
    expect(d20Test(c, d, { kind: 'attack', ability: 'str' }).mode).toBe('dis');
    expect(d20Test(c, d, { kind: 'initiative', ability: 'dex' }).mode).toBe('dis');
    expect(d20Test(c, d, { kind: 'save', ability: 'wis' }).mode).toBe('normal');
  });
  it('Vantaggio e svantaggio si annullano', () => {
    const c = heavy('thaumaturge');
    expect(d20Test(c, derive(c), { kind: 'check', ability: 'dex', userMode: 'adv' }).mode).toBe('normal');
  });
  it('impedisce di lanciare incantesimi', () => {
    const c = { ...heavy('thaumaturge'), cantrips: ['sacred-flame'] };
    const d = derive(c);
    expect(d.canCast.ok).toBe(false);
    expect(castOptions(SPELL_BY_ID.get('sacred-flame')!, c, d).every((o) => !o.available)).toBe(true);
    expect(castSpell(c, d, SPELL_BY_ID.get('sacred-flame')!, { kind: 'cantrip' })).toBeNull();
  });
  it('con l\'addestramento nessun malus', () => {
    const c = heavy('protector');
    expect(derive(c).armorUntrained).toBe(false);
    expect(derive(c).canCast.ok).toBe(true);
  });
});

describe('Incapacitato', () => {
  it('interrompe la concentrazione quando viene applicato', () => {
    const c = withState(base(), { concentration: { spellId: 'bless', name: 'Benedizione', since: 1 } });
    const n = setCondition(c, 'incapacitated', true);
    expect(n.state.concentration).toBeNull();
  });
  it('blocca azioni, azioni bonus, reazioni e lanci', () => {
    const c = setCondition({ ...base(), cantrips: ['sacred-flame'] }, 'incapacitated', true);
    const d = derive(c);
    expect(d.incapacitated).toBe(true);
    expect(d.actionsBlocked).toMatch(/incapacitato/i);
    expect(castSpell(c, d, SPELL_BY_ID.get('sacred-flame')!, { kind: 'cantrip' })).toBeNull();
  });
  it('Svantaggio all\'iniziativa', () => {
    const c = setCondition(base(), 'incapacitated', true);
    expect(d20Test(c, derive(c), { kind: 'initiative', ability: 'dex' }).mode).toBe('dis');
  });
  it('Privo di sensi, Paralizzato, stordito e Pietrificato includono incapacitato', () => {
    for (const k of ['unconscious', 'paralyzed', 'stunned', 'petrified']) expect(derive(setCondition(base(), k, true)).incapacitated).toBe(true);
  });
});

describe('Punti ferita temporanei', () => {
  it('senza PF temporanei si applicano subito', () => {
    const r = offerTempHp(base(), 7);
    expect(r.kind).toBe('applied');
    if (r.kind === 'applied') expect(r.next.state.hpTemp).toBe(7);
  });
  it('con PF temporanei esistenti chiede una scelta e non somma', () => {
    const c = withState(base(), { hpTemp: 5 });
    const r = offerTempHp(c, 8);
    expect(r.kind).toBe('choice');
    expect(chooseTempHp(c, 8, 'keep').state.hpTemp).toBe(5);
    expect(chooseTempHp(c, 8, 'replace').state.hpTemp).toBe(8);
  });
});

describe('Salita di livello con tiro del Dado Vita', () => {
  const rolled = () => ({ ...base({ level: 3, hpMethod: 'rolled' as const, hpRolls: [6, 4] }), subclassId: 'trickery-2024' });
  it('il tiro è obbligatorio', () => {
    expect(() => applyLevelUp(rolled(), { levelChoice: { kind: 'asi', asi: { wis: 1, con: 1 } }, newCantrips: ['light'] })).toThrow(/tiro/i);
  });
  it('accetta solo risultati da 1 a 8', () => {
    expect(() => applyLevelUp(rolled(), { hpRoll: 9, levelChoice: { kind: 'asi', asi: { wis: 1, con: 1 } }, newCantrips: ['light'] })).toThrow();
    expect(() => applyLevelUp(rolled(), { hpRoll: 0, levelChoice: { kind: 'asi', asi: { wis: 1, con: 1 } }, newCantrips: ['light'] })).toThrow();
    expect(applyLevelUp(rolled(), { hpRoll: 3, levelChoice: { kind: 'asi', asi: { wis: 1, con: 1 } }, newCantrips: ['light'] }).hpRolls[2]).toBe(3);
  });
  it('un tiro mancante non usa la media: PF incompleti', () => {
    const c = base({ hpMethod: 'rolled', hpRolls: [6] }); // livello 3: manca il tiro del 3º
    const d = derive(c);
    expect(d.hpIncomplete).toBe(true);
    expect(d.hpMax).toBe(8 + 2 + (6 + 2) + 3); // il 3º livello non aggiunge PF finché manca il tiro; Robustezza nanica invariata
  });
});

describe('Intervento divino superiore', () => {
  const lv20 = () => {
    const c = base({ level: 20, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting' });
    return c;
  };
  it('Desiderio blocca Intervento divino per 2d4 riposi lunghi', () => {
    const c = castWishWithDivineIntervention(lv20(), derive(lv20()), 3)!;
    expect(c.state.diLockRests).toBe(3);
    let x = c;
    for (let i = 0; i < 2; i++) {
      x = applyLongRest(x, derive(x));
      expect(derive(x).resources.find((r) => r.key === 'divineIntervention')!.used).toBe(1);
    }
    x = applyLongRest(x, derive(x));
    expect(x.state.diLockRests).toBe(0);
    expect(derive(x).resources.find((r) => r.key === 'divineIntervention')!.used).toBe(0);
  });
  it('accetta solo un risultato valido di 2d4', () => {
    expect(castWishWithDivineIntervention(lv20(), derive(lv20()), 1)).toBeNull();
    expect(castWishWithDivineIntervention(lv20(), derive(lv20()), 9)).toBeNull();
  });
  it('prima del 20º livello Desiderio non è disponibile', () => {
    const c = base({ level: 19, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting' });
    expect(castWishWithDivineIntervention(c, derive(c), 4)).toBeNull();
  });
});

describe('Incantesimi potenti migliorati (14º)', () => {
  it('PF temporanei pari al doppio del modificatore di Saggezza, a te o a un alleato entro 18 m', () => {
    const c = base({ level: 14, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting', state: { ...base().state, hpTemp: 0 } });
    const d = derive(c);
    expect(d.potentVitalityTempHp).toBe(2 * d.mods.wis);
    const self = potentVitality(c, d, SPELL_BY_ID.get('sacred-flame')!, { target: 'self' });
    expect(self.kind).toBe('applied');
    const ally = potentVitality(c, d, SPELL_BY_ID.get('sacred-flame')!, { target: 'ally', allyName: 'Thorin' });
    expect(ally.kind).toBe('logged');
  });
  it('non vale per trucchetti senza danni o prima del 14º', () => {
    const c13 = base({ level: 13, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting' });
    expect(derive(c13).potentVitalityTempHp).toBeNull();
    const c14 = base({ level: 14, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting' });
    expect(potentVitality(c14, derive(c14), SPELL_BY_ID.get('guidance')!, { target: 'self' }).kind).toBe('none');
  });
});

describe('Scacciare/Bruciare i non morti', () => {
  const c5 = () => base({ level: 5, subclassId: 'trickery-2024' });
  it('il danno di Bruciare i non morti è facoltativo', () => {
    const r = turnUndead(c5(), derive(c5()), { searRolls: null });
    expect(r.next.state.resources.channelDivinity).toBe(1);
    expect(r.searTotal).toBeNull();
  });
  it('se scelto usa d8 pari al modificatore di Saggezza (minimo 1)', () => {
    const d = derive(c5());
    const n = Math.max(1, d.mods.wis);
    const r = turnUndead(c5(), d, { searRolls: Array.from({ length: n }, () => 5) });
    expect(r.searTotal).toBe(5 * n);
    expect(() => turnUndead(c5(), d, { searRolls: [5, 5, 5, 5, 5, 5] })).toThrow();
  });
  it('senza usi di Incanalare divinità non si può', () => {
    const c = withState(c5(), { resources: { channelDivinity: 2 } });
    expect(() => turnUndead(c, derive(c), { searRolls: null })).toThrow();
  });
});

describe('Danni e morte', () => {
  it('il nano resiste al veleno', () => {
    const c = base();
    const r = takeDamage(c, derive(c), { amount: 9, type: 'poison' });
    expect(r.next.state.hpCurrent).toBe(c.state.hpCurrent - 4);
  });
  it('vulnerabilità e immunità decise dal DM', () => {
    const c = base({ manual: { ...base().manual, vulnerabilities: ['fire'], immunities: ['cold'] } });
    expect(takeDamage(c, derive(c), { amount: 5, type: 'fire' }).next.state.hpCurrent).toBe(c.state.hpCurrent - 10);
    expect(takeDamage(c, derive(c), { amount: 5, type: 'cold' }).next.state.hpCurrent).toBe(c.state.hpCurrent);
  });
  it('prima i PF temporanei, poi i PF', () => {
    const c = withState(base(), { hpTemp: 4 });
    const r = takeDamage(c, derive(c), { amount: 6 });
    expect(r.next.state.hpTemp).toBe(0);
    expect(r.next.state.hpCurrent).toBe(c.state.hpCurrent - 2);
  });
  it('a 0 PF: privo di sensi e fine della concentrazione', () => {
    const c = withState(base(), { concentration: { spellId: 'bless', name: 'Benedizione', since: 1 } });
    const r = takeDamage(c, derive(c), { amount: c.state.hpCurrent });
    expect(r.next.state.hpCurrent).toBe(0);
    expect(r.next.state.conditions).toContain('unconscious');
    expect(r.next.state.concentration).toBeNull();
  });
  it('danno massiccio: morte istantanea se il danno residuo raggiunge i PF massimi', () => {
    const c = base();
    const d = derive(c);
    const r = takeDamage(c, d, { amount: c.state.hpCurrent + d.hpMax });
    expect(r.died).toBe(true);
    expect(r.next.state.dead).toBe(true);
  });
  it('danni a 0 PF: un fallimento, due se critico; tre fallimenti = morte', () => {
    const c = withState(base(), { hpCurrent: 0, conditions: ['unconscious'] });
    const d = derive(c);
    const one = takeDamage(c, d, { amount: 3 }).next;
    expect(one.state.deathSaves.fail).toBe(1);
    const crit = takeDamage(one, d, { amount: 3, critical: true });
    expect(crit.next.state.deathSaves.fail).toBe(3);
    expect(crit.died).toBe(true);
  });
  it('Concentrazione: CD 10 o metà del danno, massimo 30', () => {
    const c = withState(base({ level: 20, subclassId: 'trickery-2024', blessedStrikes: 'potent-spellcasting' }), { concentration: { spellId: 'bless', name: 'Benedizione', since: 1 } });
    const d = derive(c);
    const full = withState(c, { hpCurrent: d.hpMax });
    expect(takeDamage(full, d, { amount: 6 }).concentrationDc).toBe(10);
    expect(takeDamage(full, d, { amount: 40 }).concentrationDc).toBe(20);
    expect(takeDamage(full, d, { amount: 90 }).concentrationDc).toBe(30);
  });
  it('Tiri salvezza contro morte: 20 naturale = 1 PF, 1 naturale = due fallimenti', () => {
    const c = withState(base(), { hpCurrent: 0, conditions: ['unconscious'], deathSaves: { success: 2, fail: 2 } });
    const d = derive(c);
    const twenty = deathSave(c, d, 20);
    expect(twenty.state.hpCurrent).toBe(1);
    expect(twenty.state.deathSaves).toEqual({ success: 0, fail: 0 });
    expect(twenty.state.conditions).not.toContain('unconscious');
    const one = deathSave(c, d, 1);
    expect(one.state.dead).toBe(true);
    const ok = deathSave(c, d, 10);
    expect(ok.state.deathSaves.success).toBe(0); // stabile: i conteggi si azzerano
    expect(ok.state.stable).toBe(true);
  });
});

describe('Resilienza nanica', () => {
  it('Vantaggio ai tiri salvezza per evitare o terminare avvelenato', () => {
    const c = base();
    expect(d20Test(c, derive(c), { kind: 'save', ability: 'con', vsPoisoned: true }).mode).toBe('adv');
    expect(d20Test(c, derive(c), { kind: 'save', ability: 'con' }).mode).toBe('normal');
  });
});

describe('Riposi (vincoli nel motore)', () => {
  it('servono almeno 1 PF per iniziare un riposo', () => {
    const c = withState(base(), { hpCurrent: 0 });
    expect(() => applyLongRest(c, derive(c))).toThrow(/1 punto ferita/);
    expect(() => applyShortRest(c, derive(c), [])).toThrow(/1 punto ferita/);
  });
  it('non si spendono più Dadi Vita di quelli rimasti', () => {
    const c = withState(base(), { hitDiceSpent: 2 });
    expect(() => applyShortRest(c, derive(c), [3, 4])).toThrow(/Dadi Vita/);
    expect(applyShortRest(c, derive(c), [3]).state.hitDiceSpent).toBe(3);
  });
  it('i dadi devono essere risultati validi del d8', () => {
    expect(() => applyShortRest(base(), derive(base()), [9])).toThrow();
  });
  it('Incanalare divinità: 1 uso con il riposo breve, tutti con il lungo', () => {
    const c = withState(base(), { resources: { channelDivinity: 2 } });
    expect(applyShortRest(c, derive(c), []).state.resources.channelDivinity).toBe(1);
    expect(applyLongRest(c, derive(c)).state.resources.channelDivinity ?? 0).toBe(0);
  });
});

describe('Scintilla divina e ritorno in vita', () => {
  it('dadi di Scintilla divina: 1d8, 2d8 al 7º, 3d8 al 13º, 4d8 al 18º', async () => {
    const { divineSparkDice } = await import('./combat');
    expect([2, 6, 7, 12, 13, 17, 18, 20].map(divineSparkDice)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('riportare in vita è una scelta esplicita: 1 PF, niente stato di morte', async () => {
    const { revive } = await import('./combat');
    const dead = setExhaustion(base(), 6);
    const back = revive(dead, { hp: 1 });
    expect(back.state.dead).toBe(false);
    expect(back.state.hpCurrent).toBe(1);
    expect(back.state.exhaustion).toBeLessThan(6);
    expect(back.state.deathSaves).toEqual({ success: 0, fail: 0 });
  });
});

describe('Annullare i danni', () => {
  it('annulla solo i PF, senza toccare azioni successive', async () => {
    const { undoLog } = await import('./rest');
    const c = withState(base(), { hpTemp: 2 });
    const hit = takeDamage(c, derive(c), { amount: 5 }).next;
    const later = { ...hit, state: { ...hit.state, slotsExpended: [1, 0, 0, 0, 0, 0, 0, 0, 0] } };
    const undone = undoLog(later, hit.log[0].id);
    expect(undone.state.hpCurrent).toBe(c.state.hpCurrent);
    expect(undone.state.hpTemp).toBe(2);
    expect(undone.state.slotsExpended[0]).toBe(1);
  });
});

describe('Tipi di danno nelle frasi', () => {
  it('usa la forma del manuale italiano: «danni da veleno», «danni contundenti»', () => {
    expect(damagePhrase('poison')).toBe('danni da veleno');
    expect(damagePhrase('force')).toBe('danni da forza');
    expect(damagePhrase('bludgeoning')).toBe('danni contundenti');
    expect(damagePhrase('radiant')).toBe('danni radiosi');
  });
});
