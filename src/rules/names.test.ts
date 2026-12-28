import { describe, expect, it } from 'vitest';
import { armorTrainingName, commitName } from './names';

describe('nome del personaggio', () => {
  it('salva il nuovo nome ripulito dagli spazi', () => expect(commitName('Brokk', '  Brokk il Mutevole ')).toBe('Brokk il Mutevole'));
  it('un nome vuoto ripristina il precedente', () => expect(commitName('Brokk', '   ')).toBe('Brokk'));
  it('limita la lunghezza a 60 caratteri', () => expect(commitName('Brokk', 'x'.repeat(80))).toHaveLength(60));
});

describe('Competenze nelle armature', () => {
  it('hanno un nome italiano per ogni categoria del motore', () => {
    expect(['light', 'medium', 'heavy', 'shield'].map(armorTrainingName)).toEqual(['leggere', 'medie', 'pesanti', 'scudi']);
  });
});
