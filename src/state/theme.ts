// Impostazioni dell'interfaccia, ricordate per dispositivo: tema, dimensione del testo, animazioni.
export interface Settings { theme: 'obsidian' | 'ivory'; text: 'normal' | 'large'; motion: 'full' | 'reduced' }
export const SETTINGS_KEY = 'archivio-delle-maschere:impostazioni';
export const DEFAULT_SETTINGS: Settings = { theme: 'obsidian', text: 'normal', motion: 'full' };

const defaultStorage = (): Storage | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = defaultStorage()): Settings {
  try {
    const v = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null');
    if (!v || typeof v !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      theme: v.theme === 'ivory' ? 'ivory' : 'obsidian',
      text: v.text === 'large' ? 'large' : 'normal',
      motion: v.motion === 'reduced' ? 'reduced' : 'full',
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
