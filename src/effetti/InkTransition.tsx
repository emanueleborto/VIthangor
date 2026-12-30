// G. Cambio di sezione: un solo colpo di pennello corre sotto l'intestazione. La pagina nuova è già lì e nulla la copre.
import { useEffect, useRef, useState } from 'react';
import { isStill } from '../motion/motion';

export function InkTransition({ k }: { k: string }) {
  const last = useRef(k);
  const [n, run] = useState(0);
  useEffect(() => { if (last.current === k) return; last.current = k; if (!isStill()) run((x) => x + 1); }, [k]);
  if (!n) return null;
  return <svg key={n} className="ink-transition" viewBox="0 0 1000 13" preserveAspectRatio="none" aria-hidden="true" onAnimationEnd={() => run(0)}><path d="M0 7C120 5 240 2 420 2S780 1 1000 4L960 6 996 8 930 10C760 13 560 12 400 11S130 9 0 7Z" /></svg>;
}
