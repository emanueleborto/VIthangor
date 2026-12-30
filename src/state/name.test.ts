import { expect, it } from 'vitest';
import { displayName, FULL_NAME, isVithangorName } from './name';
import { optimized } from './vithangor';
import { characterJson, parseImport } from './storage';

it('la scheda nuova usa Moskaar', () => expect(optimized(1).name).toBe(FULL_NAME));
it('un backup con il vecchio cognome resta valido e non viene riscritto', () => {
  const old = { ...optimized(7), name: 'Vithangor Moskar' };
  const back = parseImport(characterJson(old), []);
  expect(back.name).toBe('Vithangor Moskar');
  expect(isVithangorName(back.name)).toBe(true);
  expect(displayName(back.name)).toBe('Vithangor Moskaar');
  expect(isVithangorName('Altro nano')).toBe(false);
});
