// Il tiro raccontato: i dadi rotolano, si fermano sul valore uscito, poi compare il totale.
import type { RollView } from '../../state/store';
import { Die } from './Die';

const MAX = 8;

export function RollCard({ roll }: { roll: RollView }) {
  const solid = roll.dice.filter((x) => x.sides <= 20);
  const shown = solid.slice(0, MAX), rest = solid.length - shown.length;
  const size = shown.length === 1 ? 84 : shown.length === 2 ? 68 : shown.length <= 4 ? 50 : 40;
  return (
    <div className="roll-card">
      <div className="roll-dice" aria-hidden="true">
        {shown.map((x, i) => <Die key={i} sides={x.sides} value={x.value} size={size} delay={i * 70} skin={x.dropped ? 'spento' : roll.peak ?? 'normale'} />)}
        {rest > 0 && <span className="roll-more">+{rest}</span>}
      </div>
      <div className="roll-text">
        <span className="roll-label">{roll.label}</span>
        <b className="roll-total">{roll.total}</b>
        <span className="roll-detail">{roll.detail}</span>
        {roll.note && <span className="roll-note">{roll.note}</span>}
      </div>
    </div>
  );
}
