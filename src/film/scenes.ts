// I video si usano solo nella sezione Background.
export const SCENES = {
  ritratto: { at: '72% 24%' },
  tempio: { at: '60% 62%' },
  clessidra: { at: '50% 46%' },
  ombra: { at: '50% 32%' },
  volti: { at: '50% 45%' },
} satisfies Record<string, { at: string }>;
export type SceneId = keyof typeof SCENES;

/** Percorso di un file in public/film, valido sia nella build normale sia in quella servita dalla radice del ramo. */
export const filmAsset = (file: string) => `${import.meta.env.MODE === 'branch' ? './public/' : import.meta.env.BASE_URL}film/${file}`;

/** Le 14 tavole dello storyboard con il punto del filmato «maschere» in cui iniziano e finiscono (secondi). */
export const PLATES: { title: string; from: number; to: number }[] = [
  { title: 'La maschera nell’occhio', from: 0, to: 1.42 },
  { title: 'L’inchino agli anziani', from: 1.7, to: 2.95 },
  { title: 'Una mano di carte', from: 3, to: 3.82 },
  { title: 'La moneta al mercato', from: 4.1, to: 4.95 },
  { title: 'La riverenza a corte', from: 5, to: 5.82 },
  { title: 'La caduta tra le maschere', from: 6.1, to: 8.3 },
  { title: 'La clessidra', from: 8.6, to: 9.78 },
  { title: 'L’ombra con il cappello', from: 10.2, to: 17.42 },
  { title: 'La spilla si stacca', from: 17.5, to: 18.84 },
  { title: 'Il mantello cade', from: 18.95, to: 20.45 },
  { title: 'Senza cappello', from: 20.5, to: 21.95 },
  { title: 'Due volti', from: 22, to: 23.5 },
  { title: 'Tutti i volti', from: 23.6, to: 25.65 },
  { title: 'Un volto solo', from: 25.8, to: 28.9 },
];
export const plateAt = (t: number) => { let i = PLATES.length - 1; while (i > 0 && PLATES[i].from > t + .05) i--; return i; };
