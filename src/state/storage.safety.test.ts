// Affidabilità dei salvataggi: nessuna perdita di dati per errori di lettura (AUDIT C1–C3, M3).
import { describe, expect, it } from 'vitest';
import { vithangorTemplate } from './defaults';
import {
  BACKUP_KEY, CORRUPT_PREFIX, LIBRARY_KEY, QUARANTINE_KEY, characterJson, loadLibrary, parseImport, restoreBackup, saveLibrary,
} from './storage';
import { SCHEMA_VERSION } from './defaults';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

const libWith = (...names: string[]) => ({
  schemaVersion: SCHEMA_VERSION, activeId: null, view: 'sheet',
  characters: names.map((n) => ({ ...vithangorTemplate(), name: n })),
});

describe('Caricamento', () => {
  it('primo avvio: archivio vuoto, nessun personaggio demo', () => {
    const r = loadLibrary(new MemStorage());
    expect(r.status).toBe('empty');
    expect(r.lib.characters).toEqual([]);
  });
  it('dati validi: caricati e copiati come ultimo backup buono', () => {
    const st = new MemStorage();
    st.setItem(LIBRARY_KEY, JSON.stringify(libWith('Vithangor')));
    const r = loadLibrary(st);
    expect(r.status).toBe('ok');
    expect(r.lib.characters[0].name).toBe('Vithangor');
    expect(st.getItem(BACKUP_KEY)).toBe(st.getItem(LIBRARY_KEY));
  });
  it('JSON corrotto: nessuna sovrascrittura, copia conservata, salvataggio bloccato', () => {
    const st = new MemStorage();
    st.setItem(LIBRARY_KEY, '{"characters": [ {"name": "Vith');
    const r = loadLibrary(st);
    expect(r.status).toBe('corrupt');
    if (r.status !== 'corrupt') return;
    expect(st.getItem(r.copyKey)).toBe('{"characters": [ {"name": "Vith');
    expect(r.copyKey.startsWith(CORRUPT_PREFIX)).toBe(true);
    expect(r.raw).toBe('{"characters": [ {"name": "Vith');
    // finché l'utente non sceglie, il salvataggio non tocca il dato originale
    expect(saveLibrary(r.lib, st, { blocked: true })).toBe(false);
    expect(st.getItem(LIBRARY_KEY)).toBe('{"characters": [ {"name": "Vith');
  });
  it('un personaggio illeggibile va in quarantena, gli altri si caricano', () => {
    const st = new MemStorage();
    const lib = libWith('Buono');
    (lib.characters as unknown[]).push({ name: 42, level: 'x' });
    st.setItem(LIBRARY_KEY, JSON.stringify(lib));
    const r = loadLibrary(st);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.lib.characters.map((c) => c.name)).toEqual(['Buono']);
    expect(r.quarantined).toHaveLength(1);
    expect(JSON.parse(st.getItem(QUARANTINE_KEY)!)).toHaveLength(1);
  });
  it('si può ripristinare l\'ultimo backup buono', () => {
    const st = new MemStorage();
    st.setItem(LIBRARY_KEY, JSON.stringify(libWith('Prima')));
    loadLibrary(st);
    st.setItem(LIBRARY_KEY, 'rotto');
    expect(loadLibrary(st).status).toBe('corrupt');
    const back = restoreBackup(st);
    expect(back?.characters[0].name).toBe('Prima');
  });
});

describe('Importazione ed esportazione', () => {
  it('esporta e reimporta lo stesso personaggio con un nuovo id se già presente', () => {
    const c = vithangorTemplate();
    const back = parseImport(characterJson(c), [c.id]);
    expect(back.name).toBe(c.name);
    expect(back.id).not.toBe(c.id);
  });
  it('rifiuta un file da una versione più recente', () => {
    expect(() => parseImport(JSON.stringify({ ...vithangorTemplate(), schemaVersion: 999 }), [])).toThrow(/più recente/);
  });
  it('migra i campi nuovi dello stato (morte, Desiderio)', () => {
    const old = { ...vithangorTemplate(), schemaVersion: 3 } as Record<string, unknown>;
    const st = { ...(old.state as Record<string, unknown>) };
    delete st.dead; delete st.diLockRests; delete st.stable;
    const c = parseImport(JSON.stringify({ ...old, state: st }), []);
    expect(c.state.dead).toBe(false);
    expect(c.state.diLockRests).toBe(0);
    expect(c.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('Migrazione v4 (via la pixel art)', () => {
  it('il ritratto in pixel art diventa l\'illustrazione, quello caricato resta', () => {
    const old = { ...vithangorTemplate(), schemaVersion: 3, portrait: { mode: 'pixel', config: { disguise: 'true' }, upload: null } };
    expect(parseImport(JSON.stringify(old), []).portrait).toEqual({ mode: 'illustrated', upload: null, mask: 'volto' });
    const up = { ...old, portrait: { mode: 'upload', config: {}, upload: 'data:image/webp;base64,AAA' } };
    expect(parseImport(JSON.stringify(up), []).portrait).toEqual({ mode: 'upload', upload: 'data:image/webp;base64,AAA', mask: 'volto' });
  });
});
