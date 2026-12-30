// Marchio e icone: una sola famiglia vettoriale (icons.ts).
import { ICONS, type IconName } from './icons';

export type { IconName } from './icons';

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  const [line, face] = ICONS[name];
  return (
    <svg className={`ico ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {face && <path className="ico-face" d={face} />}
      <path className="ico-line" d={line} />
    </svg>
  );
}

/** La clessidra appuntata al mantello: la fine dei cicli. */
export function Logo({ size = 34 }: { size?: number }) {
  return <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 4.5h18M7 27.5h18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M10 6.5c0 5.2 4.6 6.4 4.6 9.5S10 20.300 10 25.500h12c0-5.200-4.600-6.400-4.600-9.500S22 11.700 22 6.500z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M12.600 10.600h6.800c-.9 1.900-2.700 2.900-3.400 4.600-.7-1.700-2.500-2.700-3.400-4.600zM11.600 24.200c.4-2.300 2.600-3 4.400-4.800 1.800 1.800 4 2.500 4.400 4.800z" fill="currentColor" />
  </svg>;
}
