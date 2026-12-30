import { useEffect, useRef, useState } from 'react';
import type { Character } from '../types';
import type { SectionId } from '../state/router';
import { filmEvents } from './events';
import { backdrop, eventDrawing, inkAsset, ROLL_EVENT, rollDrawing, type Drawing, type RollNews } from './drawings';

export const Ink = ({ d, className = '', lazy, alt = '' }: { d: Drawing; className?: string; lazy?: boolean; alt?: string }) =>
  <img className={`ink ${className}`} src={inkAsset(d)} alt={alt} loading={lazy ? 'lazy' : undefined} draggable={false} />;

/** Il bozzetto della scheda: segue lo stato di Vithangor e risponde per un momento a ciò che succede. */
export function LivingInk({ c, section }: { c: Character; section: SectionId }) {
  const base = backdrop(c, section);
  const [moment, setMoment] = useState<{ d: Drawing; k: number } | null>(null);
  const last = useRef(c);
  const count = useRef(0);
  useEffect(() => {
    const d = eventDrawing(filmEvents(last.current, c));
    last.current = c;
    // Se il fondo racconta già la stessa cosa (o Vithangor è a terra) il momento sarebbe di troppo.
    if (c.state.hpCurrent <= 0) setMoment(null);
    else if (d && d !== backdrop(c, section)) setMoment({ d, k: ++count.current });
  }, [c, section]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = rollDrawing((e as CustomEvent<RollNews>).detail);
      if (d) setMoment({ d, k: ++count.current });
    };
    window.addEventListener(ROLL_EVENT, on);
    return () => window.removeEventListener(ROLL_EVENT, on);
  }, []);
  useEffect(() => {
    if (!moment) return;
    const t = window.setTimeout(() => setMoment(null), 2600);
    return () => window.clearTimeout(t);
  }, [moment]);
  const shown = moment?.d ?? base;
  return <div className="living-ink" aria-hidden="true" data-drawing={shown}><Ink key={moment ? moment.k : base} d={shown} /></div>;
}
