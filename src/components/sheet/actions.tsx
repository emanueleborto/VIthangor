import type { Character } from '../../types';
import type { Derived, Resource } from '../../rules/engine';
import { withLog } from '../../rules/rest';
import type { SetFn } from './Sheet';

export function spendResource(c: Character, r: Resource, why: string, amount = 1): Character | null {
  if (r.used + amount > r.max) return null;
  const next = { ...c, state: { ...c.state, resources: { ...c.state.resources, [r.key]: r.used + amount } } };
  return withLog(next, { type: 'feature', text: `${why} (${r.label}: ${r.max - r.used - amount}/${r.max} rimasti).`, undo: { t: 'resource', key: r.key, amount } });
}

/** Una gemma tagliata: piena se la risorsa c'è, un incavo vuoto se è spesa. */
function Gem({ kind }: { kind: 'slot' | 'risorsa' }) {
  return kind === 'slot' ? (
    <svg viewBox="0 0 24 28" aria-hidden="true"><path className="gem-back" d="M12 1.5 21 9.5 12 26.5 3 9.5z" /><path className="gem-a" d="M12 1.5 8.5 9.5H3z" /><path className="gem-b" d="M12 1.5l3.5 8h-7z" /><path className="gem-c" d="M12 1.5 21 9.5h-5.5z" /><path className="gem-d" d="M3 9.5h5.5L12 26.5z" /><path className="gem-e" d="M8.5 9.5h7L12 26.5z" /><path className="gem-f" d="M15.5 9.5H21L12 26.5z" /><path className="gem-edge" d="M12 1.5 21 9.5 12 26.5 3 9.5z" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path className="gem-back" d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" /><path className="gem-a" d="M8 2h8l-2.5 5.5h-3L7.5 10.5 2 8z" /><path className="gem-c" d="M16 2l6 6-5.5 2.5-3-3z" /><path className="gem-b" d="M10.5 7.5h3l3 3v3l-3 3h-3l-3-3v-3z" /><path className="gem-d" d="M2 8l5.5 2.5v3L2 16z" /><path className="gem-e" d="M2 16l5.5-2.5 3 3L8 22z" /><path className="gem-f" d="M22 8v8l-6 6H8l2.5-5.5h3l3-3v-3z" /><path className="gem-edge" d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" /></svg>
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
            })}><Gem kind="risorsa" /></button>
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
        // La gemma n-esima segna n slot spesi, da sinistra; toccare una gemma spesa libera da lì in poi.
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
            })}><Gem kind="slot" /></button>
        );
      })}
    </span>
  );
}

/** Le gemme di tutti i livelli, una colonna per livello: lo stato della magia in un colpo d'occhio. */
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
