// Campagna di verifiche sui dati: ogni voce del database viene controllata singolarmente.
import { describe, expect, it } from 'vitest';
import {
  BACKGROUNDS, CATALOG, CLERIC, CONDITIONS, DAMAGE_TYPES, FEATS, LANGUAGES, SCHOOLS, SKILLS, SPECIES, SPELLS, SPELL_BY_ID, SUBCLASSES,
} from '../data';
import { SCROLL } from '../state/defaults';

const BAD = /undefined|NaN|\[object Object\]|_[A-Z][a-z]+_|\uFFFD/;
const CLASSES = ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard', 'artificer'];

describe('Incantesimi: ogni voce', () => {
  it.each(SPELLS.map((s) => [s.id, s] as const))('%s', (_id, s) => {
    expect(s.level).toBeGreaterThanOrEqual(0);
    expect(s.level).toBeLessThanOrEqual(9);
    expect(SCHOOLS[s.school], 'scuola').toBeTruthy();
    expect(s.name.it.trim().length).toBeGreaterThan(1);
    expect(s.name.en.trim().length).toBeGreaterThan(1);
    for (const f of ['castingTime', 'range', 'duration'] as const) {
      expect(s[f].it.trim(), f).not.toBe('');
      expect(s[f].it, f).not.toMatch(BAD);
    }
    expect(s.components.every((x) => ['V', 'S', 'M'].includes(x)), 'componenti').toBe(true);
    if (s.components.includes('M') && !s.unverified?.includes('components')) expect(s.material?.it, 'materiale').toBeTruthy();
    if (!s.components.includes('M')) expect(s.material ?? null, 'materiale senza M').toBeNull();
    expect(s.classes.length).toBeGreaterThan(0);
    expect(s.classes.every((c) => CLASSES.includes(c)), 'classi').toBe(true);
    expect(s.concentration, 'concentrazione coerente con la durata').toBe(/Concentrazione/.test(s.duration.it));
    if (s.textRequired) {
      expect(s.book).toBeTruthy();
      expect(s.description.it).toBe('');
    } else {
      expect(s.description.it.length, 'testo IT').toBeGreaterThan(20);
      expect(s.description.en.length, 'testo EN').toBeGreaterThan(20);
      expect(s.description.it, 'testo IT pulito').not.toMatch(/undefined|NaN|\[object Object\]/);
    }
    if (s.cantripScaling) expect(s.level, 'potenziamento solo per trucchetti').toBe(0);
    for (const dmg of s.damage) {
      expect(dmg.dice).toMatch(/^\d+d\d+$/);
      expect(DAMAGE_TYPES[dmg.type], `tipo di danno ${dmg.type}`).toBeTruthy();
    }
    if (s.upcast) expect(s.level).toBeGreaterThan(0);
    expect(SPELL_BY_ID.get(s.id)).toBe(s);
  });
  it('nessun id duplicato', () => expect(new Set(SPELLS.map((s) => s.id)).size).toBe(SPELLS.length));
});

describe('Capacità del chierico: ogni voce', () => {
  it.each(CLERIC.features.map((f) => [f.id, f] as const))('%s', (_id, f) => {
    expect(f.level).toBeGreaterThanOrEqual(1);
    expect(f.level).toBeLessThanOrEqual(20);
    expect(f.name.it.trim()).not.toBe('');
    expect((f.text?.it ?? f.summary?.it ?? '').length).toBeGreaterThan(10);
  });
});

describe('Progressione del chierico, livello per livello', () => {
  const p = CLERIC.progression;
  it.each(Array.from({ length: 20 }, (_, i) => [i + 1]))('livello %i', (lvl) => {
    const i = lvl - 1;
    expect(p.proficiencyBonus[i]).toBe(Math.ceil(lvl / 4) + 1);
    expect(p.cantrips[i]).toBeGreaterThanOrEqual(3);
    expect(p.preparedSpells[i]).toBeGreaterThanOrEqual(4);
    expect(p.spellSlots[i].length).toBe(Math.min(9, Math.ceil(lvl / 2)));
    expect(p.spellSlots[i].every((n: number) => n >= 1)).toBe(true);
    if (i > 0) expect(p.preparedSpells[i]).toBeGreaterThanOrEqual(p.preparedSpells[i - 1]);
  });
});

describe('Sottoclassi: ogni capacità e ogni incantesimo di Dominio', () => {
  for (const sc of SUBCLASSES) {
    it.each(sc.features.map((f) => [f.id, f] as const))(`${sc.id}: %s`, (_id, f) => {
      expect([3, 6, 17]).toContain(f.level);
      expect(f.name.it.trim()).not.toBe('');
      expect(f.name.en.trim()).not.toBe('');
      expect((f.text?.it ?? f.summary?.it ?? '').length).toBeGreaterThan(20);
    });
    it.each(Object.entries(sc.domainSpells).flatMap(([lvl, ids]) => ids.map((id) => [lvl, id] as const)))(`${sc.id}: liv. %s %s`, (lvl, id) => {
      const s = SPELL_BY_ID.get(id);
      expect(s, id).toBeTruthy();
      expect(s!.level).toBeLessThanOrEqual(Math.ceil(Number(lvl) / 2));
    });
  }
  it('Dominio dell\'Inganno 2024: capacità ai livelli 3, 6, 17 come nel Manuale del Giocatore', () => {
    const t = SUBCLASSES.find((s) => s.id === 'trickery-2024')!;
    expect(t.features.map((f) => [f.level, f.name.en])).toEqual([
      [3, 'Trickery Domain Spells'], [3, 'Blessing of the Trickster'], [3, 'Invoke Duplicity'], [6, "Trickster's Transposition"], [17, 'Improved Duplicity'],
    ]);
    expect(t.domainSpells).toEqual({
      3: ['charm-person', 'disguise-self', 'invisibility', 'pass-without-trace'], 5: ['hypnotic-pattern', 'nondetection'], 7: ['confusion', 'dimension-door'], 9: ['dominate-person', 'modify-memory'],
    });
  });
});

describe('Talenti, background, specie, abilità, condizioni, lingue', () => {
  it.each(FEATS.map((f) => [f.id, f] as const))('talento %s', (_id, f) => {
    expect(['origin', 'general', 'epic']).toContain(f.category);
    expect(f.name.it.trim()).not.toBe('');
    expect(f.text.it.length).toBeGreaterThan(20);
    expect(f.text.it).not.toMatch(/undefined|NaN/);
  });
  it.each(BACKGROUNDS.map((b) => [b.id, b] as const))('background %s', (_id, b) => {
    expect(b.abilityOptions).toHaveLength(3);
    expect(b.skills).toHaveLength(2);
    expect(FEATS.some((f) => f.id === b.feat.id)).toBe(true);
    expect(b.equipment.A.label.it).toBeTruthy();
    expect(b.equipment.B.label.it).toBeTruthy();
  });
  it.each(SPECIES.flatMap((s) => s.traits.map((t) => [t.id, t] as const)))('tratto %s', (_id, t) => {
    expect(t.name.it.trim()).not.toBe('');
    expect((t.text?.it ?? t.effect?.it ?? '').length).toBeGreaterThan(5);
  });
  it.each(SKILLS.map((s) => [s.id, s] as const))('abilità %s', (_id, s) => {
    expect(['str', 'dex', 'con', 'int', 'wis', 'cha']).toContain(s.ability);
    expect(s.it).toBeTruthy();
  });
  it.each(CONDITIONS.map((c) => [c.id, c] as const))('condizione %s', (_id, c) => {
    expect(c.it).toBeTruthy();
    expect(c.text.it.length).toBeGreaterThan(10);
  });
  it('lingue standard e rare', () => {
    expect(LANGUAGES.standard.length).toBeGreaterThanOrEqual(10);
    expect(LANGUAGES.rare.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Equipaggiamento: ogni oggetto del catalogo', () => {
  it.each(CATALOG.map((i) => [i.id, i] as const))('%s', (_id, i) => {
    expect(['weapon', 'armor', 'shield', 'gear', 'magic', 'personal']).toContain(i.category);
    expect(i.name.it.trim()).not.toBe('');
    expect(i.weightLb).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(i.costGp)).toBe(true);
    if (i.weapon) {
      expect(i.weapon.damage).toMatch(/^\d+d\d+$|^1$/);
      expect(DAMAGE_TYPES[i.weapon.damageType]).toBeTruthy();
    }
    if (i.armor) expect(i.armor.type === 'shield' ? i.armor.base === 2 : i.armor.base >= 11).toBe(true);
  });
});

describe('Pergamena di Vithangor', () => {
  it('ha i 5 capitoli, la frase finale e il titolo', () => {
    expect(SCROLL.title).toBe('VITHANGOR MOSKAAR');
    expect(SCROLL.epithet).toBe('Il nano dalle mille maschere.');
    expect(SCROLL.chapters).toHaveLength(5);
    expect(SCROLL.quote).toContain('tranne forse me stesso');
  });
  it.each(SCROLL.chapters.flatMap((c) => c.paragraphs.map((p) => [c.title, p] as const)))('%s: paragrafo pulito', (_t, p) => {
    expect(p.length).toBeGreaterThan(10);
    expect(p).not.toMatch(BAD);
  });
});
