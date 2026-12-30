import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applySettings, loadSettings, saveSettings, type Settings } from './theme';

interface Value { settings: Settings; change: (p: Partial<Settings>) => void }
const Ctx = createContext<Value | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, set] = useState<Settings>(() => loadSettings());
  useEffect(() => { applySettings(settings); saveSettings(settings); }, [settings]);
  const value = useMemo<Value>(() => ({ settings, change: (p) => set((s) => ({ ...s, ...p })) }), [settings]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSettings(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('SettingsProvider mancante');
  return v;
}
