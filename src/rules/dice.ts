// Dadi: generazione casuale e lettura di espressioni come «2d8+3». Nessuna regola di gioco qui.

export interface Die { sides: number; value: number }

export const d = (sides: number) => 1 + Math.floor(Math.random() * sides);

export function rollDice(expr: string): { total: number; detail: string; dice: Die[] } | null {
  const parts = expr.replace(/\s+/g, '').match(/[+-]?[^+-]+/g);
  if (!parts) return null;
  let total = 0;
  const det: string[] = [];
  const dice: Die[] = [];
  for (const p of parts) {
    const sign = p.startsWith('-') ? -1 : 1;
    const body = p.replace(/^[+-]/, '');
    const m = /^(\d*)d(\d+)$/.exec(body);
    if (m) {
      const n = Number(m[1] || 1), s = Number(m[2]);
      const rolls = Array.from({ length: n }, () => d(s));
      dice.push(...rolls.map((value) => ({ sides: s, value })));
      total += sign * rolls.reduce((x, y) => x + y, 0);
      det.push(`${sign < 0 ? '−' : ''}[${rolls.join(', ')}]`);
    } else if (/^\d+$/.test(body)) {
      total += sign * Number(body);
      det.push(`${sign < 0 ? '−' : '+'}${body}`);
    } else return null;
  }
  return { total, detail: det.join(' '), dice };
}

/** Colpo critico: raddoppiano i dadi, non i modificatori. «1d6-1» diventa «2d6-1». */
export const criticalDice = (expr: string) => expr.replace(/(\d*)d(\d+)/g, (_, n: string, s: string) => `${Number(n || 1) * 2}d${s}`);
