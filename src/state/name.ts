/** Il cognome si scrive Moskaar. I salvataggi e i backup più vecchi hanno «Moskar»: restano intatti e validi. */
const OLD_NAME = 'Vithangor Moskar';
export const FULL_NAME = 'Vithangor Moskaar';
export const isVithangorName = (name: string) => name === FULL_NAME || name === OLD_NAME;
export const displayName = (name: string) => (name === OLD_NAME ? FULL_NAME : name);
