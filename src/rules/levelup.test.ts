import { describe, expect, it } from 'vitest';
import { vithangorTemplate } from '../state/defaults';
import type { Character } from '../types';
import { derive } from './engine';
import { applyLevelUp, levelUpDiff } from './levelup';

function brokk(over: Partial<Character> = {}): Character {
  const c: Character = {
    ...vithangorTemplate(),
    pointBuy: { str: 8, dex: 12, con: 14, int: 12, wis: 15, cha: 10 },
    divineOrder: 'protector',
    classSkills: ['insight', 'persuasion'],
    cantrips: ['guidance', 'sacred-flame', 'thaumaturgy'],
    completed: true,
    ...over,
  };
  c.state = { ...c.state, hpCurrent: derive(c).hpMax };
  return c;
}

describe('Sali di livello', () => {
  it('3 → 4: richiede Aumento dei punteggi e un trucchetto in più', () => {
    const c = brokk({ level: 3 });
    const diff = levelUpDiff(c)!;
    expect(diff.to).toBe(4);
    expect(diff.needs).toContain('asi');
    expect(diff.needs).toContain('cantrip');
    expect(diff.cantripsGain).toBe(1);
    expect(() => applyLevelUp(c, { newCantrips: ['light'] })).toThrow();
    const next = applyLevelUp(c, { levelChoice: { kind: 'asi', asi: { wis: 2 } }, newCantrips: ['light'] });
    expect(next.level).toBe(4);
    expect(next.levelChoices['4']).toEqual({ kind: 'asi', asi: { wis: 2 } });
    expect(next.cantrips).toContain('light');
    expect(next.state.hpCurrent - c.state.hpCurrent).toBe(5 + 2 + 1);
  });

  it('4 → 5: competenza +3, slot di 3º livello, Bruciare i non morti, incantesimi di dominio', () => {
    const c = brokk({ level: 4, levelChoices: { 4: { kind: 'asi', asi: { wis: 2 } } }, cantrips: ['guidance', 'sacred-flame', 'thaumaturgy', 'light'] });
    const diff = levelUpDiff(c)!;
    expect(diff.pbTo).toBe(3);
    expect(diff.slotsTo).toEqual([4, 3, 2]);
    expect(diff.newFeatures.map((f) => f.id)).toContain('sear-undead');
    expect(diff.newDomainSpells).toEqual(['hypnotic-pattern', 'nondetection']);
    expect(diff.preparedGain).toBe(2);
    expect(diff.needs).toEqual([]);
  });

  it('6 → 7 chiede Colpi benedetti, 2 → 3 senza Dominio chiede la sottoclasse, al 20º non si sale', () => {
    expect(levelUpDiff(brokk({ level: 6, levelChoices: { 4: { kind: 'asi', asi: { wis: 2 } } } }))!.needs).toContain('blessedStrikes');
    expect(levelUpDiff(brokk({ level: 2, subclassId: null }))!.needs).toContain('subclass');
    expect(levelUpDiff(brokk({ level: 20 }))).toBeNull();
  });

  it('mantiene gli slot già spesi e registra il passaggio', () => {
    const c = brokk({ level: 4, levelChoices: { 4: { kind: 'asi', asi: { wis: 2 } } }, cantrips: ['guidance', 'sacred-flame', 'thaumaturgy', 'light'] });
    c.state = { ...c.state, slotsExpended: [3, 1, 0, 0, 0, 0, 0, 0, 0] };
    const next = applyLevelUp(c, {});
    expect(next.state.slotsExpended.slice(0, 3)).toEqual([3, 1, 0]);
    expect(next.log[0].text).toContain('Sali di livello: 4 → 5');
  });

  it('con i PF tirati salva il tiro del nuovo livello', () => {
    const c = brokk({ level: 3, hpMethod: 'rolled', hpRolls: [6, 4] });
    const next = applyLevelUp(c, { hpRoll: 8, levelChoice: { kind: 'asi', asi: { con: 2 } }, newCantrips: ['light'] });
    expect(next.hpRolls[2]).toBe(8);
  });
});
