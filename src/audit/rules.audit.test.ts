// Campagna di verifiche sulle regole: ogni livello, ogni combinazione rilevante, ogni lancio.
import { describe, expect, it } from 'vitest';
import type { Character, MiList } from '../types';
import { CLERIC, SPELLS, SPELL_BY_ID } from '../data';
import { vithangorTemplate } from '../state/defaults';
import { migrateCharacter } from '../state/storage';
import { derive } from '../rules/engine';
import { applyLevelUp, levelUpDiff } from '../rules/levelup';
import { castOptions, castSpell } from '../rules/spells';
import { applyDamage, applyHealing, applyLongRest, applyShortRest, setTempHp, undoLog } from '../rules/rest';
import { levelFeatOptions, miPool, validateMiChoice } from '../rules/magicInitiate';
import { checkStep, STEPS } from '../rules/validation';

/** Nessun NaN, Infinity o undefined nei valori numerici derivati. */
function clean(v: unknown, path = 'd'): string[] {
  if (typeof v === 'number') return Number.isFinite(v) ? [] : [path];
  if (Array.isArray(v)) return v.flatMap((x, i) => clean(x, `${path}[${i}]`));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => clean(x, `${path}.${k}`));
  return [];
}
const base = (): Character => ({ ...vithangorTemplate(), state: { ...vithangorTemplate().state, hpCurrent: 999 } });

describe('Statistiche derivate a ogni livello, per Ordine divino e Dominio', () => {
  const combos = Array.from({ length: 20 }, (_, i) => i + 1).flatMap((lvl) =>
    (['protector', 'thaumaturge'] as const).flatMap((order) => (['trickery-2024', 'life-2024'] as const).map((sc) => [lvl, order, sc] as const)));
  it.each(combos)('liv. %i · %s · %s', (lvl, order, sc) => {
    const c: Character = { ...base(), level: lvl, divineOrder: order, subclassId: sc, blessedStrikes: lvl >= 7 ? 'divine-strike' : null };
    const d = derive(c);
    expect(clean(d)).toEqual([]);
    expect(d.pb).toBe(CLERIC.progression.proficiencyBonus[lvl - 1]);
    expect(d.slotsMax).toEqual(CLERIC.progression.spellSlots[lvl - 1]);
    expect(d.preparedMax).toBe(CLERIC.progression.preparedSpells[lvl - 1]);
    expect(d.cantripsMax).toBe(CLERIC.progression.cantrips[lvl - 1] + (order === 'thaumaturge' ? 1 : 0));
    expect(d.hpMax).toBeGreaterThanOrEqual(lvl);
    expect(d.spellDc).toBe(8 + d.pb + d.mods.wis);
    expect(d.features.every((f) => (f.unlockLevel ?? f.level) <= lvl)).toBe(true);
    if (lvl >= 3) expect(d.alwaysPrepared.length).toBeGreaterThan(0);
    else expect(d.alwaysPrepared).toEqual([]);
  });
});

describe('Sali di livello dal 1º al 20º, un livello alla volta', () => {
  let c: Character = { ...base(), level: 1, subclassId: null, levelChoices: {}, cantrips: ['guidance', 'light', 'sacred-flame'] };
  const freeCantrips = SPELLS.filter((s) => s.level === 0 && s.classes.includes('cleric')).map((s) => s.id);
  it.each(Array.from({ length: 19 }, (_, i) => [i + 2]))('verso il livello %i', (to) => {
    const diff = levelUpDiff(c)!;
    expect(diff.to).toBe(to);
    const before = derive(c);
    const nc = freeCantrips.filter((id) => !c.cantrips.includes(id)).slice(0, diff.cantripsGain);
    c = applyLevelUp(c, {
      subclassId: diff.needs.includes('subclass') ? 'trickery-2024' : undefined,
      levelChoice: diff.needs.includes('epicBoon') ? { kind: 'feat', featId: 'boon-of-fate', ability: 'wis' } : diff.needs.includes('asi') ? { kind: 'asi', asi: { wis: 2 } } : undefined,
      blessedStrikes: diff.needs.includes('blessedStrikes') ? 'potent-spellcasting' : undefined,
      newCantrips: nc,
    });
    const after = derive(c);
    expect(c.level).toBe(to);
    expect(after.hpMax).toBeGreaterThan(before.hpMax);
    expect(c.log[0].text).toContain(`→ ${to}`);
    expect(clean(after)).toEqual([]);
  });
  it('al 20º non si sale oltre', () => expect(levelUpDiff(c)).toBeNull());
});

describe('Lancio di ogni incantesimo del chierico con ogni slot disponibile (livello 20)', () => {
  const c20: Character = { ...base(), level: 20 };
  const d20 = derive(c20);
  const list = SPELLS.filter((s) => s.classes.includes('cleric'));
  it.each(list.map((s) => [s.id, s] as const))('%s', (_id, s) => {
    const opts = castOptions(s, c20, d20);
    expect(opts.length).toBeGreaterThan(0);
    if (s.level === 0) { expect(opts[0].mode.kind).toBe('cantrip'); return; }
    const slotOpts = opts.filter((o) => o.mode.kind === 'slot');
    expect(slotOpts.length).toBe(10 - s.level);
    const cast = castSpell(c20, d20, s, slotOpts[0].mode)!;
    expect(cast.state.slotsExpended[s.level - 1]).toBe(1);
    expect(undoLog(cast, cast.log[0].id).state.slotsExpended[s.level - 1]).toBe(0);
    if (s.concentration) expect(cast.state.concentration?.spellId).toBe(s.id);
  });
});

describe('Iniziato alla magia: ogni trucchetto e ogni incantesimo di ogni lista', () => {
  const lists: MiList[] = ['wizard', 'druid', 'cleric'];
  for (const list of lists) {
    const cantrips = miPool(list, 0);
    const spells = miPool(list, 1);
    it.each(cantrips.map((s) => [s.id] as const))(`${list}: trucchetto %s accettato`, (id) => {
      const other = cantrips.find((x) => x.id !== id)!.id;
      expect(validateMiChoice({ list, ability: 'int', cantrips: [id, other], spell: spells[0].id }, null, [])).toEqual([]);
    });
    it.each(spells.map((s) => [s.id] as const))(`${list}: %s lancio gratuito, slot e riposo lungo`, (id) => {
      const c: Character = {
        ...base(), level: 4,
        levelChoices: { '4': { kind: 'feat', featId: 'magic-initiate', magicInitiate: { list, ability: 'cha', cantrips: cantrips.slice(0, 2).map((x) => x.id), spell: id } } },
      };
      const d = derive(c);
      const s = SPELL_BY_ID.get(id)!;
      const opts = castOptions(s, c, d, { mi: 'level-4' });
      expect(opts[0].mode).toEqual({ kind: 'mi', key: 'level-4' });
      expect(opts.filter((o) => o.mode.kind === 'slot').length).toBe(2);
      const once = castSpell(c, d, s, { kind: 'mi', key: 'level-4' }, { mi: 'level-4' })!;
      expect(once.state.slotsExpended.slice(0, 2)).toEqual([0, 0]);
      expect(castSpell(once, derive(once), s, { kind: 'mi', key: 'level-4' }, { mi: 'level-4' })).toBeNull();
      const rested = applyLongRest(once, derive(once));
      expect(castOptions(s, rested, derive(rested), { mi: 'level-4' })[0].available).toBe(true);
      expect(c.prepared).toEqual(base().prepared);
    });
    it(`${list}: rifiuta trucchetti di altre liste`, () => {
      const foreign = SPELLS.find((s) => s.level === 0 && !s.classes.includes(list))!;
      expect(validateMiChoice({ list, ability: 'wis', cantrips: [cantrips[0].id, foreign.id], spell: spells[0].id }, null, []).length).toBeGreaterThan(0);
    });
  }
  it.each([[4], [8], [12], [16], [19]])('talenti proposti al livello %i', (lvl) => {
    const ids = levelFeatOptions({ ...base(), level: 20 }, lvl).map((f) => f.id);
    expect(ids).toContain('magic-initiate');
    expect(ids).not.toContain('ability-score-improvement');
    expect(ids.some((id) => id.startsWith('boon-'))).toBe(lvl >= 19);
  });
});

describe('Punti ferita, riposi e annullamento', () => {
  it.each(Array.from({ length: 20 }, (_, i) => [i + 1]))('danni, cure e PF temporanei al livello %i', (lvl) => {
    let c: Character = { ...base(), level: lvl };
    const d = derive(c);
    c = { ...c, state: { ...c.state, hpCurrent: d.hpMax } };
    c = setTempHp(c, 5);
    c = applyDamage(c, 3).next;
    expect(c.state.hpTemp).toBe(2);
    expect(c.state.hpCurrent).toBe(d.hpMax);
    c = applyDamage(c, 7).next;
    expect(c.state.hpTemp).toBe(0);
    expect(c.state.hpCurrent).toBe(d.hpMax - 5);
    c = applyHealing(c, 100, d.hpMax);
    expect(c.state.hpCurrent).toBe(d.hpMax);
    c = applyDamage(c, 9999).next;
    expect(c.state.hpCurrent).toBe(0);
    c = applyHealing(c, 1, d.hpMax);
    const sr = applyShortRest(c, derive(c), [1]);
    expect(sr.state.hitDiceSpent).toBe(1);
    const lr = applyLongRest(sr, derive(sr));
    expect(lr.state.hpCurrent).toBe(d.hpMax);
    expect(lr.state.hitDiceSpent).toBe(0);
    expect(undoLog(lr, lr.log[0].id).state.hitDiceSpent).toBe(1);
  });
});

describe('Builder: ogni passaggio del personaggio di esempio si valida senza errori di calcolo', () => {
  it.each(STEPS.map((s, i) => [s.title, i] as const))('%s', (_t, i) => {
    const r = checkStep(base(), i);
    expect(Array.isArray(r.errors)).toBe(true);
    expect(r.errors.every((e) => typeof e === 'string' && !/undefined|NaN/.test(e))).toBe(true);
  });
});

describe('Salvataggio: export e import a ogni livello', () => {
  it.each(Array.from({ length: 20 }, (_, i) => [i + 1]))('livello %i', (lvl) => {
    const c = { ...base(), level: lvl };
    const back = migrateCharacter(JSON.parse(JSON.stringify(c)));
    expect(back.level).toBe(lvl);
    expect(derive(back).hpMax).toBe(derive(c).hpMax);
  });
});
