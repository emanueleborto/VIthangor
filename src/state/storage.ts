// Salvataggio locale (LocalStorage), import/export JSON e migrazioni di schema.
// Nessun dato lascia il dispositivo.
import { MASKS, type Character, type Library } from '../types';
import { ALIGNMENTS, BACKGROUNDS, DATA_VERSION, SPELLS } from '../data';
import { newCharacter, SCHEMA_VERSION } from './defaults';
import { uid } from '../rules/rest';
import { adoptSpellList } from './vithangor';

const KEY = 'vithangor:scheda:v1';
export const EXPORT_FORMAT = 'dnd55-character-builder';

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Unione profonda: i campi mancanti (versioni vecchie) vengono presi dai valori predefiniti. */
function mergeDefaults<T>(def: T, val: unknown): T {
  if (!isObj(def) || !isObj(val)) return (val === undefined ? def : (val as T));
  const out: Record<string, unknown> = { ...(def as Record<string, unknown>) };
  for (const [k, v] of Object.entries(val)) {
    const d = (def as Record<string, unknown>)[k];
    out[k] = isObj(d) && isObj(v) && k !== 'levelChoices' && k !== 'customTexts' && k !== 'resources' ? mergeDefaults(d, v) : v;
  }
  return out as T;
}

export function migrateCharacter(raw: unknown): Character {
  if (!isObj(raw)) throw new Error('Formato del personaggio non valido.');
  if (typeof raw.name !== 'string' || typeof raw.level !== 'number') throw new Error('Il file non contiene un personaggio valido (mancano nome o livello).');
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  if (version > SCHEMA_VERSION) throw new Error(`Il file è stato creato con una versione più recente dell'app (schema ${version}).`);
  const src: Record<string, unknown> = { ...raw };
  if (version < 2) {
    // v2: niente regole 2014. Il Dominio 2014 diventa quello 2024; le sottorazze tornano Nano 2024.
    if (src.subclassId === 'trickery-2014') src.subclassId = 'trickery-2024';
    delete src.legacyVariantId;
    delete src.applyLegacyAsi;
    delete src.legacyToolChoice;
  }
  if (version < 3) migrateMagicInitiate(src);
  if (version < 4) {
    // v4: niente più pixel art. Il ritratto caricato resta; quello in pixel art diventa l'illustrazione predefinita.
    const p = isObj(src.portrait) ? src.portrait : {};
    src.portrait = p.mode === 'upload' && typeof p.upload === 'string' ? { mode: 'upload', upload: p.upload } : { mode: 'illustrated', upload: null };
  }
  if (version < 5 && typeof src.alignment === 'string') {
    // v5: allineamenti scritti come nell'SRD italiano («Legale buono»); quelli scritti a mano non si toccano.
    const same = ALIGNMENTS.find((a) => a.toLowerCase() === (src.alignment as string).trim().toLowerCase());
    if (same) src.alignment = same;
  }
  const c = mergeDefaults(newCharacter(), src);
  if (!MASKS.includes(c.portrait.mask)) c.portrait = { ...c.portrait, mask: 'volto' };
  c.schemaVersion = SCHEMA_VERSION;
  c.level = Math.min(20, Math.max(1, Math.round(c.level)));
  if (!Array.isArray(c.state.slotsExpended) || c.state.slotsExpended.length < 9) c.state.slotsExpended = [...(c.state.slotsExpended ?? []), 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9);
  // v6: la lista di incantesimi scelta per la campagna, livello per livello.
  return version < 6 ? adoptSpellList(c) : c;
}

/** v3: Iniziato alla Magia con lista esplicita, risorse per istanza, voci «manual:» ricondotte al database. */
function migrateMagicInitiate(src: Record<string, unknown>) {
  const mi = isObj(src.magicInitiate) ? { ...src.magicInitiate } : null;
  if (mi) {
    const bgId = isObj(src.background) && src.background.kind === 'srd' ? String(src.background.id) : null;
    const bg = BACKGROUNDS.find((b) => b.id === bgId);
    const fixed = bg?.feat.id === 'magic-initiate' ? (bg.feat.list ?? null) : null;
    if (!('list' in mi)) mi.list = fixed ?? 'cleric';
    const byName = (x: unknown) => {
      if (typeof x !== 'string' || !x.startsWith('manual:')) return x;
      const name = x.slice(7).trim().toLowerCase();
      return SPELLS.find((s) => s.name.en.toLowerCase() === name || s.name.it.toLowerCase() === name)?.id ?? x;
    };
    if (Array.isArray(mi.cantrips)) mi.cantrips = mi.cantrips.map(byName);
    mi.spell = byName(mi.spell ?? null);
    src.magicInitiate = mi;
  }
  if (isObj(src.state) && isObj(src.state.resources) && 'magicInitiate' in src.state.resources) {
    const res = { ...src.state.resources } as Record<string, unknown>;
    res['mi:background'] = res.magicInitiate;
    delete res.magicInitiate;
    src.state = { ...src.state, resources: res };
  }
}

export const LIBRARY_KEY = KEY;
export const BACKUP_KEY = `${KEY}:ultimo-backup-buono`;
export const QUARANTINE_KEY = `${KEY}:quarantena`;
export const CORRUPT_PREFIX = `${KEY}:corrotto:`;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): Store | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

export interface QuarantineItem { raw: unknown; error: string; at: number }

export type LoadResult =
  | { status: 'empty'; lib: Library }
  | { status: 'ok'; lib: Library; quarantined: QuarantineItem[] }
  | { status: 'corrupt'; lib: Library; raw: string; copyKey: string; error: string; hasBackup: boolean }
  | { status: 'unavailable'; lib: Library };

const emptyLibrary = (): Library => ({ schemaVersion: SCHEMA_VERSION, activeId: null, view: 'manager', characters: [] });

function parseLibrary(raw: string): { lib: Library; quarantined: QuarantineItem[] } {
  const parsed: unknown = JSON.parse(raw);
  if (!isObj(parsed) || !Array.isArray(parsed.characters)) throw new Error('Il salvataggio non contiene un archivio di personaggi.');
  const quarantined: QuarantineItem[] = [];
  const characters: Character[] = [];
  for (const x of parsed.characters) {
    try { characters.push(migrateCharacter(x)); } catch (e) { quarantined.push({ raw: x, error: (e as Error).message, at: Date.now() }); }
  }
  const activeId = characters.some((c) => c.id === parsed.activeId) ? String(parsed.activeId) : characters[0]?.id ?? null;
  return { lib: { schemaVersion: SCHEMA_VERSION, activeId, view: 'manager', characters }, quarantined };
}

/**
 * Carica l'archivio senza mai perdere dati:
 * - dato illeggibile → copia in una chiave a parte, salvataggio bloccato finché l'utente non sceglie;
 * - singolo personaggio illeggibile → quarantena, gli altri si caricano;
 * - nessun personaggio demo come ripiego.
 */
export function loadLibrary(storage: Store | undefined = browserStorage()): LoadResult {
  if (!storage) return { status: 'unavailable', lib: emptyLibrary() };
  let raw: string | null;
  try { raw = storage.getItem(KEY); } catch { return { status: 'unavailable', lib: emptyLibrary() }; }
  if (raw == null || raw === '') return { status: 'empty', lib: emptyLibrary() };
  try {
    const { lib, quarantined } = parseLibrary(raw);
    if (quarantined.length) {
      let prev: unknown[] = [];
      try { prev = JSON.parse(storage.getItem(QUARANTINE_KEY) ?? '[]'); } catch { prev = []; }
      safeSet(storage, QUARANTINE_KEY, JSON.stringify([...(Array.isArray(prev) ? prev : []), ...quarantined]));
    } else safeSet(storage, BACKUP_KEY, raw);
    return { status: 'ok', lib, quarantined };
  } catch (e) {
    const copyKey = CORRUPT_PREFIX + new Date().toISOString();
    safeSet(storage, copyKey, raw);
    return { status: 'corrupt', lib: emptyLibrary(), raw, copyKey, error: (e as Error).message, hasBackup: !!storage.getItem(BACKUP_KEY) };
  }
}

function safeSet(storage: Store, k: string, v: string) { try { storage.setItem(k, v); return true; } catch { return false; } }

/** Ripristina l'ultimo archivio letto correttamente (null se non esiste o non è leggibile). */
export function restoreBackup(storage: Store | undefined = browserStorage()): Library | null {
  const raw = storage?.getItem(BACKUP_KEY);
  if (!raw) return null;
  try { return parseLibrary(raw).lib; } catch { return null; }
}

export function readQuarantine(storage: Store | undefined = browserStorage()): QuarantineItem[] {
  try { const v = JSON.parse(storage?.getItem(QUARANTINE_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function saveLibrary(lib: Library, storage: Store | undefined = browserStorage(), opt: { blocked?: boolean } = {}): boolean {
  if (!storage || opt.blocked) return false;
  return safeSet(storage, KEY, JSON.stringify(lib));
}

export const isEmbedded = () => { try { return window.self !== window.top; } catch { return true; } };

export function characterJson(c: Character): string {
  return JSON.stringify({ format: EXPORT_FORMAT, schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, exportedAt: new Date().toISOString(), character: c }, null, 2);
}

/** Scarica il file JSON. In una pagina incorporata (dove i download sono bloccati) copia il JSON negli appunti. */
export async function exportCharacter(c: Character): Promise<'download' | 'clipboard' | 'failed'> {
  if (isEmbedded()) {
    try { await navigator.clipboard.writeText(characterJson(c)); return 'clipboard'; } catch { return 'failed'; }
  }
  const blob = new Blob([characterJson(c)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const safe = c.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'personaggio';
  a.download = `${safe}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'download';
}

export function parseImport(text: string, existingIds: string[]): Character {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('Il file non è un JSON valido.'); }
  const raw = isObj(parsed) && parsed.format === EXPORT_FORMAT ? parsed.character : parsed;
  const c = migrateCharacter(raw);
  if (existingIds.includes(c.id)) c.id = uid();
  c.updatedAt = Date.now();
  return c;
}
