import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { criticalDice } from '../rules/dice';
import { clipRate, PLATES, SCENES } from './scenes';

describe('I video del Background', () => {
  it('ogni scena e ogni tavola ha i suoi file', () => {
    for (const id of Object.keys(SCENES)) for (const ext of ['mp4', 'webp']) expect(existsSync(`public/film/${id}.${ext}`), `${id}.${ext}`).toBe(true);
    PLATES.forEach((p, i) => { expect(existsSync(`public/film/tavole/${i + 1}.webp`)).toBe(true); expect(p.to).toBeGreaterThan(p.from); });
  });
  it('nessuno spezzone scorre in meno di un secondo e mezzo', () => {
    for (const p of PLATES) expect((p.to - p.from) / clipRate(p.to - p.from)).toBeGreaterThan(1.7);
  });
  it('il critico raddoppia solo i dadi', () => {
    expect(criticalDice('1d6-1')).toBe('2d6-1');
    expect(criticalDice('d8 + 2d6+3')).toBe('2d8 + 4d6+3');
  });
});
