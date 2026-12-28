import { describe, expect, it } from 'vitest';
import type { Character, MagicInitiateChoice } from '../types';
import { SPELL_BY_ID } from '../data';
import { newCharacter, vithangorTemplate } from '../state/defaults';
import { migrateCharacter } from '../state/storage';
import { derive } from './engine';
import { castOptions, castSpell } from './spells';
import { applyLongRest } from './rest';
import { levelFeatOptions, miInstances, setMiChoice, validateMiChoice } from './magicInitiate';

const wizard: MagicInitiateChoice = { list: 'wizard', ability: 'int', cantrips: ['fire-bolt', 'mage-hand'], spell: 'shield' };
const druid: MagicInitiateChoice = { list: 'druid', ability: 'wis', cantrips: ['druidcraft', 'shillelagh'], spell: 'goodberry' };

/** Vithangor al 4° livello con background personalizzato (Iniziato alla Magia, Mago) e talento del 4° livello (Iniziato alla Magia, Druido). */
function withTwoInitiates(): Character {
  const c = vithangorTemplate();
  return {
    ...c,
    level: 4,
    background: { kind: 'custom', custom: { name: 'Ciarlatano', description: '', abilityOptions: ['dex', 'con', 'cha'], skills: ['deception', 'sleight-of-hand'], tools: '', featId: 'magic-initiate', equipment: '', gp: 0, otherFeatures: '' } },
    magicInitiate: { ...wizard },
    levelChoices: { '4': { kind: 'feat', featId: 'magic-initiate', magicInitiate: { ...druid } } },
  };
}

describe('Iniziato alla magia (talento 2024, SRD 5.2.1)', () => {
  it('accetta esattamente 2 trucchetti e 1 incantesimo di 1º livello della stessa lista', () => {
    expect(validateMiChoice(wizard, null, [])).toEqual([]);
    expect(validateMiChoice({ ...wizard, cantrips: ['fire-bolt'] }, null, [])).toContain('Scegli esattamente 2 trucchetti.');
    expect(validateMiChoice({ ...wizard, cantrips: ['fire-bolt', 'mage-hand', 'light'] }, null, [])).toContain('Scegli esattamente 2 trucchetti.');
    expect(validateMiChoice({ ...wizard, cantrips: ['fire-bolt', 'druidcraft'] }, null, [])).toContain('Artificio druidico non è un trucchetto della lista del mago.');
    expect(validateMiChoice({ ...wizard, spell: 'goodberry' }, null, [])).toContain('Bacche benefiche non è un incantesimo di 1º livello della lista del mago.');
    expect(validateMiChoice({ ...wizard, spell: null }, null, [])).toContain('Scegli 1 incantesimo di 1º livello.');
    expect(validateMiChoice({ ...wizard, list: null }, null, [])).toContain('Scegli la lista di incantesimi.');
  });

  it('è ripetibile solo con una lista diversa, e rispetta la lista fissata dal background', () => {
    expect(validateMiChoice(druid, null, ['druid'])).toContain('Hai già Iniziato alla magia con la lista del druido: scegli una lista diversa.');
    expect(validateMiChoice(wizard, 'cleric', [])).toContain('Questo background concede Iniziato alla magia con la lista del chierico.');
  });

  it('raccoglie le istanze dal background e dai talenti di livello, con etichette distinte', () => {
    const c = withTwoInitiates();
    const d = derive(c);
    expect(miInstances(c).map((i) => i.key)).toEqual(['background', 'level-4']);
    expect(d.magicInitiate.map((m) => m.label)).toEqual(['Iniziato alla magia – Mago', 'Iniziato alla magia – Druido']);
    const w = d.magicInitiate[0];
    expect(w.ability).toBe('int');
    expect(w.dc).toBe(8 + d.pb + d.mods.int);
    expect(w.attack).toBe(d.pb + d.mods.int);
  });

  it('non tocca gli incantesimi del chierico', () => {
    const c = withTwoInitiates();
    const d = derive(c);
    expect(c.prepared).toEqual(vithangorTemplate().prepared);
    expect(c.cantrips).toEqual(vithangorTemplate().cantrips);
    expect(d.alwaysPrepared.map((a) => a.id)).not.toContain('shield');
    expect(d.alwaysPrepared.map((a) => a.id)).not.toContain('goodberry');
  });

  it('lancio gratuito e slot sono modalità distinte; il riposo lungo ripristina il lancio gratuito', () => {
    let c = withTwoInitiates();
    let d = derive(c);
    const shield = SPELL_BY_ID.get('shield')!;
    const opts = castOptions(shield, c, d, { mi: 'background' });
    expect(opts.map((o) => o.label)).toEqual(['Gratuito con Iniziato alla magia (1 per riposo lungo)', 'Slot di 1º livello', 'Slot di 2º livello']);

    c = castSpell(c, d, shield, { kind: 'mi', key: 'background' }, { mi: 'background' })!;
    expect(c.state.resources['mi:background']).toBe(1);
    expect(c.state.slotsExpended[0]).toBe(0);
    d = derive(c);
    expect(castOptions(shield, c, d, { mi: 'background' })[0].available).toBe(false);
    expect(castSpell(c, d, shield, { kind: 'mi', key: 'background' }, { mi: 'background' })).toBeNull();

    c = castSpell(c, d, shield, { kind: 'slot', level: 1 }, { mi: 'background' })!;
    expect(c.state.slotsExpended[0]).toBe(1);
    expect(c.state.resources['mi:background']).toBe(1);

    c = { ...c, state: { ...c.state, hpCurrent: 1 } }; // per riposare serve almeno 1 PF
    c = applyLongRest(c, derive(c));
    d = derive(c);
    expect(castOptions(shield, c, d, { mi: 'background' })[0].available).toBe(true);
    expect(c.state.slotsExpended[0]).toBe(0);
  });

  it('i trucchetti si lanciano senza slot', () => {
    const c = withTwoInitiates();
    const opts = castOptions(SPELL_BY_ID.get('fire-bolt')!, c, derive(c), { mi: 'background' });
    expect(opts).toEqual([{ mode: { kind: 'cantrip' }, label: 'Trucchetto (nessuno slot)', available: true }]);
  });

  it('offre i talenti d\'origine ai livelli di Aumento, senza ripetere quelli non ripetibili', () => {
    const c = withTwoInitiates();
    const at8 = levelFeatOptions({ ...c, level: 8 }, 8).map((f) => f.id);
    expect(at8).toContain('magic-initiate');
    expect(at8).toContain('alert');
    const allLists: Character = { ...c, level: 8, levelChoices: { ...c.levelChoices, '8': { kind: 'feat', featId: 'magic-initiate', magicInitiate: { list: 'cleric', ability: 'wis', cantrips: [], spell: null } } } };
    expect(levelFeatOptions(allLists, 12).map((f) => f.id)).not.toContain('magic-initiate');
    const alert: Character = { ...c, level: 8, levelChoices: { ...c.levelChoices, '8': { kind: 'feat', featId: 'alert' } } };
    expect(levelFeatOptions(alert, 12).map((f) => f.id)).not.toContain('alert');
  });

  it('setMiChoice aggiorna l\'istanza giusta senza toccare le altre', () => {
    const c = withTwoInitiates();
    const next = setMiChoice(c, 'level-4', { ...druid, cantrips: ['guidance', 'shillelagh'] });
    expect((next.levelChoices['4'] as { magicInitiate: MagicInitiateChoice }).magicInitiate.cantrips).toEqual(['guidance', 'shillelagh']);
    expect(next.magicInitiate).toEqual(c.magicInitiate);
  });

  it('migra i personaggi salvati prima della v3', () => {
    const old = { ...newCharacter(), schemaVersion: 2, background: { kind: 'srd', id: 'sage' }, magicInitiate: { ability: 'int', cantrips: ['manual:Fire Bolt', 'light'], spell: null } } as unknown as Record<string, unknown>;
    (old.state as { resources: Record<string, number> }).resources = { magicInitiate: 1 };
    const c = migrateCharacter(old);
    expect(c.magicInitiate.list).toBe('wizard');
    expect(c.magicInitiate.cantrips).toEqual(['fire-bolt', 'light']);
    expect(c.state.resources['mi:background']).toBe(1);
    expect(c.state.resources.magicInitiate).toBeUndefined();
  });

  it('una copia del personaggio mantiene la configurazione', () => {
    const c = withTwoInitiates();
    const copy = migrateCharacter(JSON.parse(JSON.stringify(c)));
    expect(copy.magicInitiate).toEqual(c.magicInitiate);
    expect(copy.levelChoices['4']).toEqual(c.levelChoices['4']);
  });
});
