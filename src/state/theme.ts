// Impostazioni dell'interfaccia, ricordate per dispositivo. Non toccano mai i dati del personaggio.
export interface Settings {
  theme: 'bianco' | 'nero';
  text: 'normal' | 'large';
  motion: 'full' | 'reduced';
  /** Come si apre Gioco: con l'illustrazione grande o con le sole informazioni. */
  view: 'illustrata' | 'compatta';
  /** Le battute della copia illusoria. */
  whispers: boolean;
}
export const SETTINGS_KEY = 'archivio-delle-maschere:impostazioni';
export const DEFAULT_SETTINGS: Settings = { theme: 'bianco', text: 'normal', motion: 'full', view: 'illustrata', whispers: true };

const defaultStorage = (): Storage | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = defaultStorage()): Settings {
  try {
    const v = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null');
    if (!v || typeof v !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      theme: v.theme === 'nero' ? 'nero' : 'bianco',
      text: v.text === 'large' ? 'large' : 'normal',
      motion: v.motion === 'reduced' ? 'reduced' : 'full',
      view: v.view === 'compatta' ? 'compatta' : 'illustrata',
      whispers: v.whispers !== false,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings, storage: Pick<Storage, 'setItem'> | undefined = defaultStorage()): void {
  try { storage?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* archiviazione non disponibile: vale per questa visita */ }
}

export function applySettings(s: Settings) {
  const el = document.documentElement;
  el.dataset.theme = s.theme;
  el.dataset.text = s.text;
  el.dataset.motion = s.motion;
}
