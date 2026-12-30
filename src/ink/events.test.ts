import { describe, expect, it } from 'vitest';
import { vithangorTemplate } from '../state/defaults';
import { withLog } from '../rules/rest';
import type { Character } from '../types';
import { filmEvents } from './events';

const base = (): Character => { const c = vithangorTemplate(); return { ...c, state: { ...c.state, hpCurrent: 18 } }; };
const st = (c: Character, s: Partial<Character['state']>): Character => ({ ...c, state: { ...c.state, ...s } });

describe('Reazioni del film', () => {
  it('danno, cura e PF temporanei', () => {
    const c = base();
    expect(filmEvents(c, st(c, { hpCurrent: 10 }))).toEqual(['danno']);
    expect(filmEvents(st(c, { hpCurrent: 3 }), c)).toEqual(['cura']);
    expect(filmEvents(c, st(c, { hpTemp: 5 }))).toEqual(['temporanei']);
  });
  it('perdere solo PF temporanei è comunque un colpo ricevuto', () => {
    const c = st(base(), { hpTemp: 6 });
    expect(filmEvents(c, st(c, { hpTemp: 1 }))).toEqual(['danno']);
  });
  it('il riposo vince sulla cura che porta con sé', () => {
    const c = st(base(), { hpCurrent: 4 });
    const lungo = withLog(st(c, { hpCurrent: 18 }), { type: 'rest', text: 'Riposo lungo: tutto ripristinato.' });
    const breve = withLog(st(c, { hpCurrent: 12 }), { type: 'rest', text: 'Riposo breve: 1 Dadi Vita spesi.' });
    expect(filmEvents(c, lungo)).toEqual(['riposo-lungo']);
    expect(filmEvents(c, breve)).toEqual(['riposo-breve']);
  });
  it('lancio, potere divino, livello e ispirazione', () => {
    const c = base();
    expect(filmEvents(c, withLog(c, { type: 'spell', text: 'Benedizione lanciato.' }))).toEqual(['lancio']);
    expect(filmEvents(c, withLog(st(c, { resources: { channelDivinity: 1 } }), { type: 'feature', text: 'Incanalare divinità: Scintilla divina' }))).toEqual(['potere']);
    expect(filmEvents(c, { ...c, level: 4 })).toEqual(['livello']);
    expect(filmEvents(c, st(c, { inspiration: true }))).toEqual(['ispirazione']);
    expect(filmEvents(st(c, { inspiration: true }), c)).toEqual([]);
  });
  it('terminare la concentrazione o correggere uno slot a mano non è un lancio', () => {
    const c = st(base(), { concentration: { spellId: 'bless', name: 'Benedizione' } as Character['state']['concentration'] });
    expect(filmEvents(c, withLog(st(c, { concentration: null }), { type: 'spell', text: 'Concentrazione su Benedizione terminata.' }))).toEqual([]);
    expect(filmEvents(c, withLog(c, { type: 'slot', text: 'Slot di 1º livello spesi manualmente.' }))).toEqual([]);
  });
  it('nessun cambiamento, o un altro personaggio: nessuna reazione', () => {
    const c = base();
    expect(filmEvents(c, { ...c, notes: 'x' })).toEqual([]);
    expect(filmEvents(c, { ...st(c, { hpCurrent: 1 }), id: 'altro' })).toEqual([]);
  });
});
