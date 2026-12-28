import { describe, expect, it } from 'vitest';
import { rollDice } from './dice';

describe('rollDice', () => {
  it('restituisce i singoli dadi, così la scheda può mostrarli', () => {
    const r = rollDice('2d8+3')!;
    expect(r.dice).toHaveLength(2);
    expect(r.dice.every((x) => x.sides === 8 && x.value >= 1 && x.value <= 8)).toBe(true);
    expect(r.total).toBe(r.dice[0].value + r.dice[1].value + 3);
  });
  it('rifiuta le espressioni che non capisce', () => expect(rollDice('2x8')).toBeNull());
});
