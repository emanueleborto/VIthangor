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

/** Marchio: una maschera divisa a metà, dentro una pietra tagliata. Metà volto, metà ruolo. */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path className="logo-stone" d="M11 1.5h27.5V29L29 38.5H1.5V11z" />
      <path className="logo-half" d="M20 7l9.5 2.8v9.4L24.6 28 20 32z" />
      <path className="logo-line" d="M20 7l9.5 2.8v9.4L24.6 28 20 32l-4.6-4L10.5 19.2V9.8zM20 7v25" />
      <path className="logo-eye" d="M13.2 15.4l4.6 1.500-1.100 2.300-2.800-.5z" />
      <path className="logo-eye-dark" d="M26.8 15.4l-4.6 1.500 1.100 2.300 2.800-.5z" />
    </svg>
  );
}

const RELICS = { amuleto, armi, chiavi, dado, fuoco, scalpello, tomo, zaino } as const;
export type RelicName = keyof typeof RELICS;

/** Oggetto di scena, decorativo. */
export function Relic({ name, size = 120, className = '' }: { name: RelicName; size?: number; className?: string }) {
  return <img className={`relic ${className}`} src={RELICS[name]} width={size} height={size} alt="" loading="lazy" decoding="async" draggable={false} />;
}
