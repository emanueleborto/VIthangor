// G. Cambio di sezione: una pennellata attraversa una parte della pagina mentre il nuovo contenuto è già lì.
import { useEffect, useMemo, useRef, useState } from 'react';
import { isStill, seeded } from '../motion/motion';

export function InkTransition({ k }: { k: string }) {
  const last = useRef(k);
  const [n, run] = useState(0);
  useEffect(() => { if (last.current === k) return; last.current = k; if (!isStill()) run((x) => x + 1); }, [k]);
  useEffect(() => { if (!n) return; const t = window.setTimeout(() => run(0), 520); return () => window.clearTimeout(t); }, [n]);
  const hairs = useMemo(() => { const r = seeded(n * 7 + 1); return Array.from({ length: 26 }, (_, i) => { const y = 30 + i * 9 + r() * 6; return { d: `M${-60 - r() * 60} ${y + 50}C300 ${y - 34 + r() * 30} 700 ${y + 40 - r() * 30} ${1040 + r() * 70} ${y - 46}`, w: 5 + r() * 13, t: r() * 70, red: i === 19 }; }); }, [n]);
  if (!n) return null;
  return <svg key={n} className="ink-transition" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">{hairs.map((x, i) => <path key={i} d={x.d} pathLength={1} strokeWidth={x.w} className={x.red ? 'red' : ''} style={{ animationDelay: `${x.t}ms` }} />)}</svg>;
}
