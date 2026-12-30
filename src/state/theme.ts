// Due scelte di vista, ricordate per dispositivo. Non toccano mai i dati del personaggio.
export interface Settings {
  /** Come si apre Gioco: con l'illustrazione grande o con le sole informazioni. */
  view: 'illustrata' | 'compatta';
  /** Le battute della copia illusoria. */
  whispers: boolean;
}
export const SETTINGS_KEY = 'archivio-delle-maschere:impostazioni';
export const DEFAULT_SETTINGS: Settings = { view: 'illustrata', whispers: true };

const defaultStorage = (): Storage | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

/** Tema, dimensione del testo ed effetti delle versioni precedenti si ignorano: la scheda è solo bianca. */
export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = defaultStorage()): Settings {
  try {
    const v = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null');
    if (!v || typeof v !== 'object') return { ...DEFAULT_SETTINGS };
    return { view: v.view === 'compatta' ? 'compatta' : 'illustrata', whispers: v.whispers !== false };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings, storage: Pick<Storage, 'setItem'> | undefined = defaultStorage()): void {
  try { storage?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* archiviazione non disponibile: vale per questa visita */ }
}
