import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute, SECTIONS } from './router';

describe('Percorsi', () => {
  it('le cinque sezioni e le loro parti hanno un indirizzo', () => {
    expect(SECTIONS).toHaveLength(5);
    for (const s of SECTIONS) {
      expect(parseRoute(`#/${s.id}`)).toEqual({ name: 'sheet', section: s.id });
      for (const part of s.parts) {
        expect(parseRoute(`#/${s.id}/${part}`)).toEqual({ name: 'sheet', section: s.id, part });
        expect(formatRoute(parseRoute(`#/${s.id}/${part}`))).toBe(`#/${s.id}/${part}`);
      }
    }
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/impostazioni')).toEqual({ name: 'settings' });
    expect(parseRoute('#/qualcosa')).toEqual({ name: 'home' });
    expect(parseRoute('#/%E0%A4%A')).toEqual({ name: 'home' });
  });
  it('i collegamenti delle versioni precedenti portano alla sezione giusta', () => {
    const old = { panoramica: '#/gioco', combattimento: '#/gioco', risorse: '#/gioco', caratteristiche: '#/personaggio/caratteristiche', competenze: '#/personaggio/competenze', magia: '#/grimorio', inventario: '#/inventario', storia: '#/diario', boh: '#/gioco' };
    for (const [a, b] of Object.entries(old)) expect(formatRoute(parseRoute(`#/p/vithangor/scheda/${a}`))).toBe(b);
    expect(parseRoute('#/archivio')).toEqual({ name: 'home' });
    expect(parseRoute('#/p/abc/builder/3')).toEqual({ name: 'home' });
  });
});
