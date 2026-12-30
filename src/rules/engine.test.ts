import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, vithangorTemplate, newCharacter } from '../state/defaults';
import { parseImport } from '../state/storage';
import { SPELL_BY_ID } from '../data';
import type { Character } from '../types';
import {
  abilityScores, derive, domainSpellIds, mod, pointBuyUsed, spellNumbers, validateBackgroundAsi,
} from './engine';
import { applyDamage, applyLongRest, applyShortRest, undoLog } from './rest';
import { checkStep } from './validation';

function brokk(over: Partial<Character> = {}): Character {
  return {
    ...vithangorTemplate(),
    pointBuy: { str: 8, dex: 12, con: 14, int: 12, wis: 15, cha: 10 },
    divineOrder: 'protector',
    classSkills: ['insight', 'persuasion'],
    ...over,
  };
}

describe('Point Buy e modificatori', () => {
  it('usa i costi ufficiali', () => {
    expect(pointBuyUsed({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toBe(27);
    expect(pointBuyUsed({ str: 14, dex: 14, con: 14, int: 12, wis: 10, cha: 8 })).toBe(7 * 3 + 4 + 2);
    expect(pointBuyUsed({ str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 12 })).toBe(29);
  });
  it('calcola i modificatori', () => {
    expect([1, 8, 9, 10, 11, 12, 15, 20, 30].map(mod)).toEqual([-5, -1, -1, 0, 0, 1, 2, 5, 10]);
  });
  it('valida gli incrementi del background 2024', () => {
    const opts = ['int', 'wis', 'cha'] as const;
    expect(validateBackgroundAsi({ wis: 2, cha: 1 }, [...opts])).toBeNull();
    expect(validateBackgroundAsi({ int: 1, wis: 1, cha: 1 }, [...opts])).toBeNull();
    expect(validateBackgroundAsi({ wis: 3 }, [...opts])).not.toBeNull();
    expect(validateBackgroundAsi({ con: 2, wis: 1 }, [...opts])).not.toBeNull();
  });
  it('applica background e ASI di livello senza superare 20', () => {
    const c = brokk({ level: 8, backgroundAsi: { wis: 2, cha: 1 }, background: { kind: 'srd', id: 'acolyte' },
      levelChoices: { 4: { kind: 'asi', asi: { wis: 2 } }, 8: { kind: 'asi', asi: { wis: 1, con: 1 } } } });
    const s = abilityScores(c);
    expect(s.wis.total).toBe(20); // 15 + 2 + 2 + 1 = 20 (cap)
    expect(s.con.total).toBe(15);
  });
});

describe('Progressione del chierico 2024', () => {
  it('bonus di competenza, slot, trucchetti e preparati', () => {
    const lv = (level: number) => derive(brokk({ level }));
    expect([1, 4, 5, 9, 13, 17].map((l) => lv(l).pb)).toEqual([2, 2, 3, 4, 5, 6]);
    expect(lv(1).slotsMax).toEqual([2]);
    expect(lv(3).slotsMax).toEqual([4, 2]);
    expect(lv(5).slotsMax).toEqual([4, 3, 2]);
    expect(lv(20).slotsMax).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    expect([1, 3, 5, 10, 20].map((l) => lv(l).preparedMax)).toEqual([4, 6, 9, 15, 22]);
    expect([1, 4, 10].map((l) => lv(l).cantripsMax)).toEqual([3, 4, 5]);
    expect(derive(brokk({ level: 1, divineOrder: 'thaumaturge' })).cantripsMax).toBe(4);
    expect([1, 2, 6, 18].map((l) => lv(l).channelDivinityMax)).toEqual([0, 2, 3, 4]);
  });
  it('punti ferita: d8 + COS, fissi 5, +1 per livello del nano 2024', () => {
    expect(derive(brokk({ level: 1 })).hpMax).toBe(8 + 2 + 1);
    expect(derive(brokk({ level: 3 })).hpMax).toBe(8 + 2 + 2 * (5 + 2) + 3);
    expect(derive(brokk({ level: 3, hpMethod: 'rolled', hpRolls: [1, 8] })).hpMax).toBe(10 + 3 + 10 + 3);
  });
  it('sblocca capacità e sottoclasse solo al livello giusto', () => {
    const l2 = derive(brokk({ level: 2 }));
    expect(l2.features.some((f) => f.origin === 'subclass')).toBe(false);
    const l3 = derive(brokk({ level: 3 }));
    expect(l3.features.map((f) => f.id)).toContain('invoke-duplicity-2024');
    expect(l3.features.map((f) => f.id)).not.toContain('tricksters-transposition-2024');
    expect(derive(brokk({ level: 6 })).features.map((f) => f.id)).toContain('tricksters-transposition-2024');
  });
  it('incantesimi di dominio sempre preparati', () => {
    expect(domainSpellIds(brokk({ level: 3 })).map((d) => d.id)).toEqual(['charm-person', 'disguise-self', 'invisibility', 'pass-without-trace']);
    expect(domainSpellIds(brokk({ level: 5 }))).toHaveLength(6);
    expect(domainSpellIds(brokk({ level: 2 }))).toHaveLength(0);
  });
  it('validazione: abilità di classe e preparati', () => {
    expect(checkStep(brokk({ classSkills: ['insight'] }), 2).errors.length).toBeGreaterThan(0);
    const c = brokk({ cantrips: ['guidance', 'sacred-flame', 'thaumaturgy'], prepared: ['bless', 'cure-wounds', 'guiding-bolt', 'shield-of-faith', 'aid', 'healing-word', 'sanctuary'] });
    expect(checkStep(c, 5).errors.join()).toContain('al massimo 6');
    expect(checkStep({ ...c, prepared: ['spirit-guardians'] }, 5).errors.join()).toContain('livello 3');
  });
});

describe('Incantesimi e risorse', () => {
  it('scala danni e cure', () => {
    const cure = spellNumbers(SPELL_BY_ID.get('cure-wounds')!, 2, 3, 3, false);
    expect(cure.healing).toBe('4d8 +3');
    expect(spellNumbers(SPELL_BY_ID.get('guiding-bolt')!, 3, 5, 3, false).damage[0].text).toBe('6d6');
    expect(spellNumbers(SPELL_BY_ID.get('sacred-flame')!, 0, 5, 3, false).damage[0].text).toBe('2d8');
    expect(spellNumbers(SPELL_BY_ID.get('sacred-flame')!, 0, 17, 3, true).damage[0].text).toBe('4d8 +3');
    expect(spellNumbers(SPELL_BY_ID.get('spiritual-weapon')!, 4, 7, 4, false).damage[0].text).toBe('3d8 +4');
  });
  it('riposo breve recupera 1 Incanalare divinità, il lungo tutto', () => {
    let c = brokk({ level: 3 });
    const d = derive(c);
    c = { ...c, state: { ...c.state, hpCurrent: 10, hitDiceSpent: 0, slotsExpended: [3, 1, 0, 0, 0, 0, 0, 0, 0], resources: { channelDivinity: 2, stonecunning: 1 } } };
    const s = applyShortRest(c, d, [4]);
    expect(s.state.resources.channelDivinity).toBe(1);
    expect(s.state.hpCurrent).toBe(16);
    expect(s.state.hitDiceSpent).toBe(1);
    expect(s.state.slotsExpended[0]).toBe(3);
    const l = applyLongRest(s, d);
    expect(l.state.hpCurrent).toBe(d.hpMax);
    expect(l.state.slotsExpended.every((x) => x === 0)).toBe(true);
    expect(l.state.hitDiceSpent).toBe(0);
    expect(l.state.resources).toEqual({});
    const back = undoLog(l, l.log[0].id);
    expect(back.state.slotsExpended[0]).toBe(3);
  });
  it('i danni consumano prima i PF temporanei e ricordano la concentrazione', () => {
    const c = brokk();
    c.state = { ...c.state, hpCurrent: 20, hpTemp: 5, concentration: { spellId: 'bless', name: 'Benedizione', since: 0 } };
    const { next, concentrationDc } = applyDamage(c, 24);
    expect(next.state.hpTemp).toBe(0);
    expect(next.state.hpCurrent).toBe(1);
    expect(concentrationDc).toBe(12);
    expect(applyDamage(c, 3).concentrationDc).toBe(10);
  });
});

describe('Import/Export', () => {
  it('ripristina un personaggio esportato e migra i campi mancanti', () => {
    const c = brokk();
    const payload = JSON.stringify({ format: 'dnd55-character-builder', schemaVersion: 1, character: c });
    const back = parseImport(payload, [c.id]);
    expect(back.name).toBe('Vithangor Moskaar');
    expect(back.id).not.toBe(c.id);
    const partial = parseImport(JSON.stringify({ name: 'Vecchio', level: 2 }), []);
    expect(partial.state.slotsExpended).toHaveLength(9);
    expect(partial.pointBuy.wis).toBe(8);
    expect(() => parseImport('{"foo":1}', [])).toThrow();
    expect(newCharacter().schemaVersion).toBe(SCHEMA_VERSION);
  });
  it('migra un personaggio v1 con dati 2014', () => {
    const v1 = { ...brokk(), schemaVersion: 1, legacyVariantId: 'hill-dwarf-2014', applyLegacyAsi: true, legacyToolChoice: 'masons-tools', subclassId: 'trickery-2014' };
    const c = parseImport(JSON.stringify(v1), []);
    expect(c.subclassId).toBe('trickery-2024');
    expect('legacyVariantId' in c).toBe(false);
    expect('applyLegacyAsi' in c).toBe(false);
    expect(abilityScores(c).con.total).toBe(c.pointBuy.con + (c.backgroundAsi.con ?? 0));
    expect(c.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('Lancio degli incantesimi', () => {
  const ready = () => brokk({ level: 3, cantrips: ['sacred-flame', 'guidance', 'thaumaturgy'], prepared: ['bless', 'cure-wounds', 'detect-magic'] });
  it('consuma lo slot scelto e attiva la concentrazione', async () => {
    const { castSpell, castOptions } = await import('./spells');
    const c = ready();
    const d = derive(c);
    const bless = SPELL_BY_ID.get('bless')!;
    expect(castOptions(bless, c, d).map((o) => o.label)).toEqual(['Slot di 1º livello', 'Slot di 2º livello']);
    const a = castSpell(c, d, bless, { kind: 'slot', level: 2 })!;
    expect(a.state.slotsExpended.slice(0, 2)).toEqual([0, 1]);
    expect(a.state.concentration?.spellId).toBe('bless');
    expect(a.log[0].text).toContain('slot di 2º livello');
    const b = castSpell(a, d, SPELL_BY_ID.get('detect-magic')!, { kind: 'slot', level: 1 })!;
    expect(b.state.concentration?.spellId).toBe('detect-magic');
    expect(b.log[0].text).toContain('Termina la concentrazione su Benedizione');
  });
  it('trucchetti e rituali non consumano slot; senza slot il lancio è rifiutato', async () => {
    const { castSpell } = await import('./spells');
    const c = ready();
    const d = derive(c);
    expect(castSpell(c, d, SPELL_BY_ID.get('sacred-flame')!, { kind: 'cantrip' })!.state.slotsExpended[0]).toBe(0);
    expect(castSpell(c, d, SPELL_BY_ID.get('detect-magic')!, { kind: 'ritual' })!.state.slotsExpended[0]).toBe(0);
    expect(castSpell(c, d, SPELL_BY_ID.get('cure-wounds')!, { kind: 'ritual' })).toBeNull();
    const empty = { ...c, state: { ...c.state, slotsExpended: [4, 2, 0, 0, 0, 0, 0, 0, 0] } };
    expect(castSpell(empty, d, SPELL_BY_ID.get('cure-wounds')!, { kind: 'slot', level: 1 })).toBeNull();
    const cured = castSpell(c, d, SPELL_BY_ID.get('cure-wounds')!, { kind: 'slot', level: 2 })!;
    expect(cured.log[0].text).toContain('cura 4d8');
    expect(undoLog(cured, cured.log[0].id).state.slotsExpended[1]).toBe(0);
  });
  it('Iniziato alla magia (Accolito, lista del chierico): un lancio gratuito per riposo lungo', async () => {
    const { castSpell } = await import('./spells');
    const c = { ...ready(), background: { kind: 'srd' as const, id: 'acolyte' }, magicInitiate: { list: 'cleric' as const, ability: 'wis' as const, cantrips: ['light', 'mending'], spell: 'sanctuary' } };
    const d = derive(c);
    expect(d.magicInitiate[0].label).toBe('Iniziato alla magia – Chierico');
    const once = castSpell(c, d, SPELL_BY_ID.get('sanctuary')!, { kind: 'mi', key: 'background' }, { mi: 'background' })!;
    expect(once.state.resources['mi:background']).toBe(1);
    expect(castSpell(once, derive(once), SPELL_BY_ID.get('sanctuary')!, { kind: 'mi', key: 'background' }, { mi: 'background' })).toBeNull();
    const awake = { ...once, state: { ...once.state, hpCurrent: 1 } }; // per riposare serve almeno 1 PF
    expect(applyLongRest(awake, derive(awake)).state.resources['mi:background']).toBeUndefined();
  });
});
