import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Character, Library } from '../types';
import { loadLibrary, restoreBackup, saveLibrary, type LoadResult } from './storage';
import { vithangorTemplate, newCharacter } from './defaults';
import { uid } from '../rules/rest';
import type { D20Mode } from '../rules/checks';

/** Un tiro da mostrare con i dadi: i valori sono già decisi, qui si raccontano soltanto. */
export interface RollView {
  label: string;
  total: number;
  dice: { sides: number; value: number; dropped?: boolean }[];
  detail: string;
  note?: string;
  peak?: 'alto' | 'basso';
}
export interface Toast { id: string; text: string; tone?: 'info' | 'good' | 'bad' | 'roll'; roll?: RollView }

interface Store {
  lib: Library;
  active: Character | null;
  /** Esito del caricamento: «corrupt» blocca il salvataggio finché l'utente non sceglie come procedere. */
  load: LoadResult;
  saved: boolean;
  update: (fn: (c: Character) => Character) => void;
  updateById: (id: string, fn: (c: Character) => Character) => void;
  setActive: (id: string | null) => void;
  create: (kind: 'blank' | 'vithangor') => Character;
  duplicate: (id: string) => Character | null;
  remove: (id: string) => void;
  addImported: (c: Character) => void;
  resolveCorrupt: (how: 'backup' | 'empty') => boolean;
  /** Vantaggio o svantaggio dichiarato per il prossimo d20: torna normale dopo un tiro. */
  rollMode: D20Mode;
  setRollMode: (m: D20Mode) => void;
  toasts: Toast[];
  toast: (text: string, tone?: Toast['tone'], roll?: RollView) => void;
  dismissToast: (id: string) => void;
}

import { fillBlanks, optimized, START_LEVEL } from './vithangor';
function single(lib: Library):Library {
  const mine=lib.characters.find(x=>x.id==='vithangor');
  const c=mine ? fillBlanks(mine) : optimized(START_LEVEL);
  return {...lib,characters:[c],activeId:c.id};
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [load, setLoad] = useState<LoadResult>(() => loadLibrary());
  const [lib, setLib] = useState<Library>(() => single(load.lib));
  const [saved, setSaved] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [rollMode, setRollMode] = useState<D20Mode>('normal');
  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const blocked = load.status === 'corrupt';

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info', roll?: RollView) => {
    const id = uid();
    setToasts((t) => [...t.filter((x) => !roll || !x.roll).slice(-3), { id, text, tone, roll }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'roll' ? 7000 : tone === 'bad' ? 6000 : 3500);
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  /** Ogni modifica passa da qui: segna i dati come da salvare. */
  const mutate = useCallback((fn: (l: Library) => Library) => { dirty.current = true; setLib(fn); }, []);

  // Salvataggio automatico solo dopo una modifica reale e mai sopra un dato illeggibile.
  useEffect(() => {
    if (!dirty.current || blocked) return;
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const ok = saveLibrary(lib);
      setSaved(ok);
      if (ok) dirty.current = false;
      else toast('Non riesco a salvare su questo dispositivo (spazio pieno o salvataggio disattivato). Esporta il personaggio in JSON per non perdere le modifiche.', 'bad');
    }, 250);
    const flush = () => { if (dirty.current) saveLibrary(lib); };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => { window.removeEventListener('pagehide', flush); window.removeEventListener('beforeunload', flush); };
  }, [lib, toast, blocked]);

  const update = useCallback((fn: (c: Character) => Character) => {
    mutate((l) => ({ ...l, characters: l.characters.map((c) => (c.id === l.activeId ? { ...fn(c), updatedAt: Date.now() } : c)) }));
  }, [mutate]);
  const updateById = useCallback((id: string, fn: (c: Character) => Character) => {
    mutate((l) => ({ ...l, characters: l.characters.map((c) => (c.id === id ? { ...fn(c), updatedAt: Date.now() } : c)) }));
  }, [mutate]);

  const store = useMemo<Store>(() => ({
    lib, load, saved, update, updateById, rollMode, setRollMode, toasts, toast, dismissToast,
    active: lib.characters.find((c) => c.id === lib.activeId) ?? null,
    setActive: (id) => setLib((l) => (l.activeId === id ? l : { ...l, activeId: id })),
    create: (kind) => {
      const c = kind === 'vithangor' ? vithangorTemplate() : newCharacter();
      mutate((l) => ({ ...l, characters: [...l.characters, c], activeId: c.id }));
      return c;
    },
    duplicate: (id) => {
      const src = lib.characters.find((c) => c.id === id);
      if (!src) return null;
      const copy: Character = { ...JSON.parse(JSON.stringify(src)), id: uid(), name: `${src.name} (copia)`, createdAt: Date.now(), updatedAt: Date.now() };
      mutate((l) => ({ ...l, characters: [...l.characters, copy], activeId: copy.id }));
      return copy;
    },
    remove: (id) => mutate((l) => {
      const characters = l.characters.filter((c) => c.id !== id);
      return { ...l, characters, activeId: l.activeId === id ? characters[0]?.id ?? null : l.activeId };
    }),
    addImported: (c) => mutate((l) => ({ ...l, characters: [...l.characters, c], activeId: c.id })),
    resolveCorrupt: (how) => {
      if (how === 'backup') {
        const b = restoreBackup();
        if (!b) return false;
        setLoad({ status: 'ok', lib: b, quarantined: [] });
        dirty.current = true;
        setLib(single(b));
        return true;
      }
      // Archivio vuoto: il dato illeggibile resta comunque conservato nella sua copia.
      const empty: Library = { ...load.lib, characters: [], activeId: null };
      setLoad({ status: 'empty', lib: empty });
      dirty.current = true;
      setLib(single(empty));
      return true;
    },
  }), [lib, load, saved, update, updateById, rollMode, toasts, toast, dismissToast, mutate]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider mancante');
  return s;
}
