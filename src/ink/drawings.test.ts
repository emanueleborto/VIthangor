import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { optimized } from '../state/vithangor';
import { backdrop, DRAWINGS, eventDrawing, rollDrawing } from './drawings';

const with_ = (s: object) => { const c = optimized(5); return { ...c, state: { ...c.state, ...s } }; };
const bless = { spellId: 'bless', name: 'Benedizione', since: 0 };

describe('I bozzetti seguono il gioco', () => {
  it('lo stato più grave vince sulla sezione', () => {
    expect(backdrop(with_({}), 'panoramica')).toBe('carte');
    expect(backdrop(with_({ concentration: bless }), 'panoramica')).toBe('spilla');
    expect(backdrop(with_({ concentration: bless, duplicateActive: true }), 'panoramica')).toBe('duevolti');
    expect(backdrop(with_({ concentration: bless, duplicateActive: true, hpCurrent: 0 }), 'panoramica')).toBe('maschere');
  });
  it('eventi e tiri scelgono il momento', () => {
    expect(eventDrawing(['temporanei'])).toBeNull();
    expect(eventDrawing(['danno', 'lancio'])).toBe('mantello');
    expect(rollDrawing({ kind: 'attack', natural: 20 })).toBe('moneta');
    expect(rollDrawing({ kind: 'check', skillId: 'deception', natural: 9 })).toBe('duevolti');
    expect(rollDrawing({ kind: 'check', skillId: 'stealth', natural: 9 })).toBeNull();
  });
  it('ogni disegno ha il suo file', () => { for (const d of DRAWINGS) expect(existsSync(`public/inchiostro/${d}.webp`), d).toBe(true); });
});
