import { describe, expect, it } from 'vitest';
import { loadSettings, saveSettings, SETTINGS_KEY, DEFAULT_SETTINGS } from './theme';

const mem = (v: string | null) => ({ getItem: () => v });

describe('impostazioni', () => {
  it('di base: vista illustrata e copia che parla', () => expect(loadSettings(mem(null))).toEqual(DEFAULT_SETTINGS));
  it('legge le scelte salvate', () => {
    expect(loadSettings(mem(JSON.stringify({ theme: 'nero', text: 'large', motion: 'reduced', view: 'compatta', whispers: false })))).toEqual({ view: 'compatta', whispers: false });
  });
  it('tema, testo ed effetti delle versioni precedenti non contano più', () => {
    for (const theme of ['obsidian', 'nero']) expect(loadSettings(mem(JSON.stringify({ theme })))).toEqual(DEFAULT_SETTINGS);
  });
  it('ignora valori non validi o corrotti', () => {
    expect(loadSettings(mem(JSON.stringify({ view: 'blu', whispers: 7 })))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(mem('{rotto'))).toEqual(DEFAULT_SETTINGS);
  });
  it('regge un LocalStorage che lancia errori', () => expect(loadSettings({ getItem: () => { throw new Error('x'); } })).toEqual(DEFAULT_SETTINGS));
  it('salva con la chiave dell\'app', () => {
    const store: Record<string, string> = {};
    saveSettings({ ...DEFAULT_SETTINGS, view: 'compatta' }, { setItem: (k, v) => { store[k] = v; } });
    expect(JSON.parse(store[SETTINGS_KEY]).view).toBe('compatta');
  });
});
