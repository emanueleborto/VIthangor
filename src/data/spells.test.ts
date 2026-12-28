import { describe, expect, it } from 'vitest';
import extraDb from './spells/spells-5.5-extra.json';
import srdDb from './spells/spells.json';
import { SPELL_BY_ID, SPELLS } from '.';
import { vithangorTemplate } from '../state/defaults';
import { derive } from '../rules/engine';
import { castOptions, castSpell } from '../rules/spells';
import type { SpellData } from '../types';

const extras = extraDb.spells as unknown as SpellData[];

describe('Liste di mago e druido per Iniziato alla magia', () => {
  const at = (list: string, level: number) => SPELLS.filter((s) => s.classes.includes(list) && s.level === level).map((s) => s.id);
  it('contiene i trucchetti e gli incantesimi di 1º livello SRD con testo completo', () => {
    expect(at('wizard', 0)).toEqual(expect.arrayContaining(['fire-bolt', 'mage-hand', 'minor-illusion', 'prestidigitation', 'ray-of-frost', 'elementalism', 'true-strike']));
    expect(at('wizard', 1)).toEqual(expect.arrayContaining(['magic-missile', 'shield', 'find-familiar', 'mage-armor', 'sleep', 'chromatic-orb', 'ice-knife']));
    expect(at('druid', 0)).toEqual(expect.arrayContaining(['druidcraft', 'shillelagh', 'produce-flame', 'starry-wisp', 'guidance']));
    expect(at('druid', 1)).toEqual(expect.arrayContaining(['goodberry', 'entangle', 'faerie-fire', 'healing-word', 'speak-with-animals']));
    for (const id of [...at('wizard', 0), ...at('wizard', 1), ...at('druid', 0), ...at('druid', 1)]) {
      const s = SPELL_BY_ID.get(id)!;
      if (s.textRequired) continue;
      expect(s.description.it.length, id).toBeGreaterThan(30);
      expect(s.description.en.length, id).toBeGreaterThan(30);
      expect(s.source, id).toBe('SRD 5.2.1');
    }
  });
  it('conta le liste complete, incluse le voci fuori SRD', () => {
    expect(at('wizard', 0).length).toBe(20);
    expect(at('wizard', 1).length).toBe(32);
    expect(at('druid', 0).length).toBe(13);
    expect(at('druid', 1).length).toBe(18);
  });
});

describe('Catalogo incantesimi 5.5 fuori SRD', () => {
  it('ogni incantesimo ha solo dati fattuali, il manuale e nessun testo', () => {
    expect(extras.length).toBeGreaterThanOrEqual(30);
    for (const s of extras) {
      expect(typeof s.level, s.id).toBe('number');
      expect(s.school, s.id).toBeTruthy();
      expect(s.castingTime?.it, s.id).toBeTruthy();
      expect(s.range?.it, s.id).toBeTruthy();
      expect(Array.isArray(s.components), s.id).toBe(true);
      expect(s.duration?.it, s.id).toBeTruthy();
      expect(s.book, s.id).toBeTruthy();
      expect(s.textRequired, s.id).toBe(true);
      expect(s.description, s.id).toEqual({ it: '', en: '' });
      expect(s.classes.length, s.id).toBeGreaterThan(0);
    }
    expect(extras.filter((s) => s.classes.includes('cleric')).length).toBeGreaterThanOrEqual(24);
  });

  it('non duplica gli id dell\'SRD e li include in SPELLS', () => {
    const srdIds = new Set((srdDb.spells as { id: string }[]).map((s) => s.id));
    const extraIds = extras.map((s) => s.id);
    expect(extraIds.filter((id) => srdIds.has(id))).toEqual([]);
    expect(new Set(extraIds).size).toBe(extraIds.length);
    expect(SPELLS.length).toBe(srdIds.size + extras.length);
    expect(SPELL_BY_ID.get('circle-of-power')?.classes).toContain('cleric');
    expect(SPELL_BY_ID.get('power-word-fortify')?.classes).toContain('cleric');
  });

  it('un incantesimo senza testo incollato si prepara e si lancia normalmente', () => {
    const c = { ...vithangorTemplate(), level: 5, prepared: ['feign-death'] };
    const d = derive(c);
    const s = SPELL_BY_ID.get('feign-death')!;
    const opts = castOptions(s, c, d);
    expect(opts.map((o) => o.label)).toContain('Slot di 3º livello');
    const after = castSpell(c, d, s, { kind: 'slot', level: 3 });
    expect(after).not.toBeNull();
    expect(after!.state.slotsExpended[2]).toBe(1);
  });
});
