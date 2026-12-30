import { useMemo } from 'react';
import type { SpellData } from '../types';
import { SacredFlameEffect } from './SacredFlame';
import { motifPaths } from './motif';

/** Il disegno di una magia: Fiamma sacra ha la sua illustrazione, le altre un segno che nasce dalla scuola. */
export function SpellMotif({ s, burst = 0 }: { s: SpellData; burst?: number }) {
  const paths = useMemo(() => (s.id === 'sacred-flame' ? [] : motifPaths(s.school, s.id)), [s.id, s.school]);
  if (s.id === 'sacred-flame') return <SacredFlameEffect burst={burst} alt="Una mano aperta regge una fiamma bianca e nera" eager />;
  return (
    <svg key={`${s.id}${burst}`} className={`motif m-${s.school} ${burst ? 'flash' : ''}`} viewBox="0 0 200 200" aria-hidden="true">
      {paths.map((d, i) => <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 14}ms` }} />)}
    </svg>
  );
}
