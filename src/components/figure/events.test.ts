import { describe, expect, it } from 'vitest';
import { vithangorTemplate } from '../../state/defaults';
import { withLog } from '../../rules/rest';
import type { Character } from '../../types';
import { duplicityStarted, figureEvents, figureState } from './events';

const base = (): Character => { const c = vithangorTemplate(); return { ...c, state: { ...c.state, hpCurrent: 18 } }; };
const st = (c: Character, s: Partial<Character['state']>): Character => ({ ...c, state: { ...c.state, ...s } });

describe('Reazioni della figura', () => {
  it('danno, cura e PF temporanei', () => {
    const c = base();
    expect(figureEvents(c, st(c, { hpCurrent: 10 }))).toEqual(['danno']);
    expect(figureEvents(st(c, { hpCurrent: 3 }), c)).toEqual(['cura']);
    expect(figureEvents(c, st(c, { hpTemp: 5 }))).toEqual(['temporanei']);
  });
  it('perdere solo PF temporanei è comunque un colpo ricevuto', () => {
    const c = st(base(), { hpTemp: 6 });
    expect(figureEvents(c, st(c, { hpTemp: 1 }))).toEqual(['danno']);
  });
  it('il riposo vince sulla cura che porta con sé', () => {
    const c = st(base(), { hpCurrent: 4 });
    const lungo = withLog(st(c, { hpCurrent: 18 }), { type: 'rest', text: 'Riposo lungo: tutto ripristinato.' });
    const breve = withLog(st(c, { hpCurrent: 12 }), { type: 'rest', text: 'Riposo breve: 1 Dadi Vita spesi.' });
    expect(figureEvents(c, lungo)).toEqual(['riposo-lungo']);
    expect(figureEvents(c, breve)).toEqual(['riposo-breve']);
  });
  it('lancio, potere divino, livello e ispirazione', () => {
    const c = base();
    expect(figureEvents(c, withLog(c, { type: 'spell', text: 'Benedizione lanciato.' }))).toEqual(['lancio']);
    expect(figureEvents(c, withLog(st(c, { resources: { channelDivinity: 1 } }), { type: 'feature', text: 'Incanalare divinità: Scintilla divina' }))).toEqual(['potere']);
    expect(figureEvents(c, { ...c, level: 4 })).toEqual(['livello']);
    expect(figureEvents(c, st(c, { inspiration: true }))).toEqual(['ispirazione']);
    expect(figureEvents(st(c, { inspiration: true }), c)).toEqual([]);
  });
  it('terminare la concentrazione o correggere uno slot a mano non è un lancio', () => {
    const c = st(base(), { concentration: { spellId: 'bless', name: 'Benedizione' } as Character['state']['concentration'] });
    expect(figureEvents(c, withLog(st(c, { concentration: null }), { type: 'spell', text: 'Concentrazione su Benedizione terminata.' }))).toEqual([]);
    expect(figureEvents(c, withLog(c, { type: 'slot', text: 'Slot di 1º livello spesi manualmente.' }))).toEqual([]);
  });
  it('nessun cambiamento, o un altro personaggio: nessuna reazione', () => {
    const c = base();
    expect(figureEvents(c, { ...c, notes: 'x' })).toEqual([]);
    expect(figureEvents(c, { ...st(c, { hpCurrent: 1 }), id: 'altro' })).toEqual([]);
  });
  it('stato mostrato: frazione di PF, vita, maschera', () => {
    const c = base();
    expect(figureState(st(c, { hpCurrent: 9, hpTemp: 3 }), { hpMax: 18, dead: false })).toMatchObject({ hp: .5, life: 'in-piedi', mask: 'volto' });
    expect(figureState(st(c, { hpCurrent: 0 }), { hpMax: 18, dead: false }).life).toBe('a-terra');
    expect(figureState(st(c, { hpCurrent: 0, dead: true }), { hpMax: 18, dead: true }).life).toBe('morto');
  });
  it('Invocare duplicità accende il doppio', () => {
    const c = base();
    expect(duplicityStarted(c, withLog(c, { type: 'feature', text: 'Incanalare divinità: Invocare duplicità (Incanalare divinità: 1/2 rimasti).' }))).toBe(true);
    expect(duplicityStarted(c, withLog(c, { type: 'feature', text: 'Incanalare divinità: Scintilla divina' }))).toBe(false);
  });
});

describe('personaggio ancora da completare', () => {
  it('sta in piedi anche se i PF massimi non sono ancora calcolati', () => {
    const c = base();
    expect(figureState({ ...c, state: { ...c.state, hpCurrent: 0 } }, { hpMax: 0, dead: false }, false).life).toBe('in-piedi');
  });
});
