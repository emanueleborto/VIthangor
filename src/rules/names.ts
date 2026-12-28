/** Nome confermato dall'utente: niente spazi ai bordi, mai vuoto, al massimo 60 caratteri. */
export function commitName(prev: string, input: string): string {
  const n = input.trim().slice(0, 60);
  return n || prev;
}

/** Le categorie di armatura del motore, con il nome del manuale italiano. */
const ARMOR: Record<string, string> = { light: 'leggere', medium: 'medie', heavy: 'pesanti', shield: 'scudi' };
export const armorTrainingName = (id: string) => ARMOR[id] ?? id;
