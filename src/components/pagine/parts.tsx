import { useState, type ReactNode } from 'react';
import type { Character } from '../../types';
import type { Derived } from '../../rules/engine';
import type { SetFn } from '../sheet/types';

export interface PageProps { c: Character; d: Derived; set: SetFn; part?: string }

/** D. Un titolo che sale da dietro la riga. */
export const Rise = ({ children, delay = 0 }: { children: ReactNode; delay?: number }) => <span className="rise"><span style={{ animationDelay: `${delay}ms` }}>{children}</span></span>;

/** H. Un numero che cambia: il valore è subito quello vero, si muove solo l'inchiostro. */
export function Num({ v, className = '' }: { v: string | number; className?: string }) {
  const [seen, setSeen] = useState(v);
  const [n, setN] = useState(0);
  if (seen !== v) { setSeen(v); setN(n + 1); }
  return <span className={`num ${className}`}><span key={n} className={n ? 'cambia' : ''}>{v}</span></span>;
}

export function Head({ n, title, children, className = '' }: { n: string; title: string; children?: ReactNode; className?: string }) {
  return (
    <header className={`testata ${className}`}>
      <span className="testata-n" aria-hidden="true">{n}</span>
      <h1><Rise>{title}</Rise></h1>
      {children}
    </header>
  );
}
