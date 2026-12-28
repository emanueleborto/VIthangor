import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute, guardRoute, continueRoute } from './router';
import { vithangorTemplate } from './defaults';
import type { Character } from '../types';

describe('Percorsi', () => {
  it('legge e scrive gli indirizzi', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/archivio')).toEqual({ name: 'archive' });
    expect(parseRoute('#/impostazioni')).toEqual({ name: 'settings' });
    expect(parseRoute('#/p/abc/builder/3')).toEqual({ name: 'builder', id: 'abc', step: 3 });
    expect(parseRoute('#/p/abc/scheda/magia')).toEqual({ name: 'sheet', id: 'abc', section: 'magia' });
    expect(parseRoute('#/p/abc/scheda')).toEqual({ name: 'sheet', id: 'abc', section: 'panoramica' });
    expect(parseRoute('#/qualcosa')).toEqual({ name: 'home' });
    for (const r of ['#/archivio', '#/p/x/builder/2', '#/p/x/scheda/inventario']) expect(formatRoute(parseRoute(r))).toBe(r);
  });
  it('una sezione sconosciuta torna alla panoramica', () => {
    expect(parseRoute('#/p/abc/scheda/boh')).toEqual({ name: 'sheet', id: 'abc', section: 'panoramica' });
  });
});

describe('Protezioni', () => {
  const incomplete = vithangorTemplate();
  const ready = { ...vithangorTemplate(), id: 'ok' } as Character;
  const playable = (c: Character) => c.id === 'ok';
  it('un personaggio inesistente porta all\'archivio', () => {
    expect(guardRoute({ name: 'sheet', id: 'nope', section: 'panoramica' }, [incomplete], playable)).toEqual({ name: 'archive' });
  });
  it('la scheda di un personaggio incompleto apre il Builder', () => {
    expect(guardRoute({ name: 'sheet', id: incomplete.id, section: 'magia' }, [incomplete], playable)).toEqual({ name: 'builder', id: incomplete.id, step: incomplete.builderStep });
    expect(guardRoute({ name: 'sheet', id: 'ok', section: 'magia' }, [ready], playable)).toEqual({ name: 'sheet', id: 'ok', section: 'magia' });
  });
  it('CONTINUA: Builder se incompleto, scheda se completo', () => {
    expect(continueRoute(incomplete, playable)).toEqual({ name: 'builder', id: incomplete.id, step: incomplete.builderStep });
    expect(continueRoute(ready, playable)).toEqual({ name: 'sheet', id: 'ok', section: 'panoramica' });
  });
});
