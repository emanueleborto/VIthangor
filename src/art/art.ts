// Le illustrazioni e i loro livelli. Gli originali sono in arte/originali, qui si usano le versioni per il web.
import contorni from './contorni.json';

/** Larghezza e altezza di ogni livello; `m` dice se esiste la versione piccola per i telefoni (larghezza). */
export const ART = {
  'vithangor-hero': { w: 1672, h: 941, m: 1003 },
  'vithangor-hero-vapore': { w: 340, h: 240, m: 0 },
  'vithangor-hero-piuma': { w: 472, h: 480, m: 0 },
  clessidra: { w: 540, h: 920, m: 297 },
  tomo: { w: 920, h: 920, m: 506 },
  'tomo-segnalibro': { w: 370, h: 264, m: 0 },
  'equipment-mace-shield': { w: 1536, h: 1024, m: 845 },
  'spell-sacred-flame-mano': { w: 1254, h: 1254, m: 690 },
  'spell-sacred-flame-fuoco': { w: 1194, h: 760, m: 657 },
  'gliecia-gates': { w: 1672, h: 941, m: 920 },
  'gliecia-gates-vithangor': { w: 560, h: 550, m: 308 },
  'vithangor-reading': { w: 1122, h: 1402, m: 617 },
  'vithangor-turnaround': { w: 1536, h: 1024, m: 922 },
  'vithangor-combat': { w: 1536, h: 1024, m: 845 },
  'vithangor-duplicate-reale': { w: 1536, h: 1024, m: 845 },
  'vithangor-duplicate-copia': { w: 1536, h: 1024, m: 845 },
  // Le scene delle Strategie: solo inchiostro, da usare su carta.
  'strat-benedizione': { w: 1774, h: 887, m: 922 },
  'strat-parola': { w: 1774, h: 887, m: 922 },
  'strat-copia': { w: 1774, h: 887, m: 922 },
  'strat-comando': { w: 1774, h: 887, m: 922 },
  'strat-marcia': { w: 1774, h: 887, m: 922 },
  'strat-scambio': { w: 1774, h: 887, m: 922 },
  'strat-campana': { w: 1774, h: 887, m: 922 },
  'strat-schivata': { w: 1774, h: 887, m: 922 },
  'strat-scudo': { w: 1774, h: 887, m: 922 },
  'strat-angelo': { w: 1774, h: 887, m: 922 },
  'strat-drago': { w: 1774, h: 887, m: 922 },
  'strat-corsa': { w: 1774, h: 887, m: 922 },
  'strat-luce': { w: 1774, h: 887, m: 922 },
  'strat-orco': { w: 1774, h: 887, m: 922 },
  'strat-re': { w: 1774, h: 887, m: 922 },
  'strat-signore': { w: 1774, h: 887, m: 922 },
} as const;
export type ArtName = keyof typeof ART;

/** Percorso valido sia nella build normale sia in quella servita dalla radice del ramo. */
export const publicAsset = (path: string) => `${import.meta.env.MODE === 'branch' ? './public/' : import.meta.env.BASE_URL}${path}`;
export const artUrl = (name: ArtName, small = false) => publicAsset(`illustrazioni/${name}${small && ART[name].m ? '-m' : ''}.webp`);
export const artSet = (name: ArtName) => (ART[name].m ? `${artUrl(name, true)} ${ART[name].m}w, ${artUrl(name)} ${ART[name].w}w` : undefined);

const cache = new Map<string, Promise<HTMLImageElement>>();
/** L'immagine pronta per una tela. */
export function loadArt(name: ArtName, small = false): Promise<HTMLImageElement> {
  const url = artUrl(name, small);
  let p = cache.get(url);
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { cache.delete(url); no(new Error(url)); }; i.src = url; });
    cache.set(url, p);
  }
  return p;
}

/** Sagome ricavate dai disegni, nelle coordinate dell'illustrazione originale. */
export const OUTLINES = contorni;
