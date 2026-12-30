import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ART, OUTLINES, type ArtName } from './art';

describe('Le nove illustrazioni', () => {
  it('gli originali sono conservati', () => {
    for (const n of ['relics-hourglass-tome', 'equipment-mace-shield', 'spell-sacred-flame', 'vithangor-hero', 'gliecia-gates', 'vithangor-reading', 'vithangor-combat', 'vithangor-duplicate', 'vithangor-turnaround'])
      expect(existsSync(`arte/originali/${n}.png`), n).toBe(true);
  });
  it('ogni livello ha i suoi file', () => {
    for (const [n, a] of Object.entries(ART) as [ArtName, { m: number }][]) {
      expect(existsSync(`public/illustrazioni/${n}.webp`), n).toBe(true);
      if (a.m) expect(existsSync(`public/illustrazioni/${n}-m.webp`), `${n}-m`).toBe(true);
    }
    expect(existsSync('public/illustrazioni/duplicato-tratti.json')).toBe(true);
  });
  it('le sagome interattive ci sono tutte', () => {
    for (const k of ['mazza', 'scudo', 'clessidra', 'tomo', 'fronte', 'lato', 'retro', 'reale', 'copia'] as const) expect(OUTLINES[k]).toMatch(/^M.*Z$/);
  });
});
