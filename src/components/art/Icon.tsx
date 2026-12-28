// Marchio, icone e oggetti di scena. Le icone sono una sola famiglia (icons.ts); gli oggetti sono resi in 3D come la figura.
import { ICONS, type IconName } from './icons';
import amuleto from '../../assets/arte/amuleto.webp';
import armi from '../../assets/arte/armi.webp';
import chiavi from '../../assets/arte/chiavi.webp';
import dado from '../../assets/arte/dado.webp';
import fuoco from '../../assets/arte/fuoco.webp';
import scalpello from '../../assets/arte/scalpello.webp';
import tomo from '../../assets/arte/tomo.webp';
import zaino from '../../assets/arte/zaino.webp';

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

/** La clessidra richiama la fine dei cicli. */
export function Logo({ size = 34 }: { size?: number }) {
  return <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path fill="var(--action)" fillRule="evenodd" d="M3 3h26v3h-4v4h-3v3h-3v6h3v3h3v4h4v3H3v-3h4v-4h3v-3h3v-6h-3v-3H7V6H3zM10 6v3h3v3h6V9h3V6zM10 26h12v-3h-3v-3h-6v3h-3z" />
  </svg>;
}

const RELICS = { amuleto, armi, chiavi, dado, fuoco, scalpello, tomo, zaino } as const;
export type RelicName = keyof typeof RELICS;

/** Oggetto di scena, decorativo. */
export function Relic({ name, size = 120, className = '' }: { name: RelicName; size?: number; className?: string }) {
  return <img className={`relic ${className}`} src={RELICS[name]} width={size} height={size} alt="" loading="lazy" decoding="async" draggable={false} />;
}
