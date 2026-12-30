import type { Character } from '../../types';
import type { Derived, Resource } from '../../rules/engine';
import { withLog } from '../../rules/rest';
import type { SetFn } from './Sheet';

export function spendResource(c: Character, r: Resource, why: string, amount = 1): Character | null {
  if (r.used + amount > r.max) return null;
  const next = { ...c, state: { ...c.state, resources: { ...c.state.resources, [r.key]: r.used + amount } } };
  return withLog(next, { type: 'feature', text: `${why} (${r.label}: ${r.max - r.used - amount}/${r.max} rimasti).`, undo: { t: 'resource', key: r.key, amount } });
}

/** Una clessidra: la sabbia sta sopra finché la risorsa c'è, scende quando è spesa. */
function Sand() {
  return (
    <svg viewBox="0 0 20 28" aria-hidden="true">
      <path className="vetro" d="M4 4c0 5 4.200 6.500 4.200 10S4 19 4 24h12c0-5-4.200-6.500-4.200-10S16 9 16 4z" />
      <path className="sabbia su" d="M5.700 7.500h8.600c-.8 2.300-3.200 3.600-4.300 6-1.100-2.400-3.500-3.700-4.300-6z" />
      <path className="sabbia giu" d="M5 23c.4-2.600 3-3.200 5-4.800 2 1.600 4.600 2.200 5 4.800z" />
      <path className="ottone" d="M2.500 3h15M2.500 25h15" />
    </svg>
  );
}

export function ResourcePips({ r, set }: { c?: Character; r: Resource; set: SetFn }) {
  return (
    <span className="pips" role="group" aria-label={r.label}>
      {Array.from({ length: r.max }, (_, i) => {
        const used = i < r.used;
        return (
          <button key={i} className={`pip ${used ? 'used' : ''}`} title={used ? 'Ripristina manualmente' : 'Segna come usato'}
            aria-label={`${r.label} ${i + 1}: ${used ? 'usato' : 'disponibile'}`}
            onClick={() => set((x) => {
              const cur = x.state.resources[r.key] ?? 0;
              const val = used ? i : i + 1;
              return withLog({ ...x, state: { ...x.state, resources: { ...x.state.resources, [r.key]: val } } }, {
                type: 'resource', text: `${r.label}: ${used ? 'ripristinati manualmente' : 'segnati come usati'}, disponibili ${r.max - val}/${r.max}.`,
                undo: !used && val - cur === 1 ? { t: 'resource', key: r.key, amount: 1 } : undefined,
              });
            })}><Sand /></button>
        );
      })}
    </span>
  );
}

export function SlotPips({ c, d, set, level }: { c: Character; d: Derived; set: SetFn; level: number }) {
  const max = d.slotsMax[level - 1] ?? 0;
  const used = Math.min(max, c.state.slotsExpended[level - 1] ?? 0);
  return (
    <span className="pips slots" role="group" aria-label={`Slot di ${level}º livello`}>
      {Array.from({ length: max }, (_, i) => {
        // La clessidra n-esima segna n slot spesi, da sinistra; toccarne una spesa libera da lì in poi.
        const isUsed = i < used;
        return (
          <button key={i} className={`pip ${isUsed ? 'used' : ''}`} title={isUsed ? 'Ripristina slot' : 'Spendi slot manualmente'} aria-label={`Slot ${level}º ${i + 1}: ${isUsed ? 'speso' : 'disponibile'}`}
            onClick={() => set((x) => {
              const arr = [...x.state.slotsExpended];
              const cur = Math.min(max, arr[level - 1] ?? 0);
              arr[level - 1] = isUsed ? i : i + 1;
              return withLog({ ...x, state: { ...x.state, slotsExpended: arr } }, {
                type: 'slot', text: `Slot di ${level}º livello ${isUsed ? 'ripristinati manualmente' : 'spesi manualmente'}: disponibili ${max - arr[level - 1]}/${max}.`,
                undo: !isUsed && arr[level - 1] - cur === 1 ? { t: 'slot', level } : undefined,
              });
            })}><Sand /></button>
        );
      })}
    </span>
  );
}

/** Gli slot di tutti i livelli, una colonna per livello: lo stato della magia in un colpo d'occhio. */
export function SlotBoard({ c, d, set }: { c: Character; d: Derived; set: SetFn }) {
  return (
    <div className="slot-board">
      {d.slotsMax.map((max, i) => (
        <div key={i} className="slot-lvl">
          <span className="slot-n">{i + 1}º livello</span>
          <SlotPips c={c} d={d} set={set} level={i + 1} />
          <span className="slot-left">{max - Math.min(max, c.state.slotsExpended[i] ?? 0)} su {max}</span>
        </div>
      ))}
    </div>
  );
}
