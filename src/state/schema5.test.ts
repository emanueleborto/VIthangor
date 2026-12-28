import { describe, expect, it } from 'vitest';
import { migrateCharacter } from './storage';
import { SCHEMA_VERSION, vithangorTemplate } from './defaults';
import { ALIGNMENTS } from '../data';

describe('Schema 5: maschera indossata e allineamenti dell\'SRD italiano', () => {
  const v4 = () => ({ ...JSON.parse(JSON.stringify(vithangorTemplate())), schemaVersion: 4, alignment: 'Legale Buono', portrait: { mode: 'illustrated', upload: null } });
  it('la versione attuale è almeno la 5', () => expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(5));
  it('un salvataggio v4 parte dal volto scoperto', () => expect(migrateCharacter(v4()).portrait).toEqual({ mode: 'illustrated', upload: null, mask: 'volto' }));
  it('l\'allineamento salvato resta selezionabile', () => {
    const c = migrateCharacter(v4());
    expect(c.alignment).toBe('Legale buono');
    expect(ALIGNMENTS).toContain(c.alignment);
  });
  it('un allineamento scritto a mano non cambia', () => expect(migrateCharacter({ ...v4(), alignment: 'Fedele a Noxis' }).alignment).toBe('Fedele a Noxis'));
  it('il ritratto caricato resta', () => expect(migrateCharacter({ ...v4(), portrait: { mode: 'upload', upload: 'data:image/png;base64,AA' } }).portrait).toEqual({ mode: 'upload', upload: 'data:image/png;base64,AA', mask: 'volto' }));
  it('una maschera sconosciuta torna al volto', () => expect(migrateCharacter({ ...v4(), schemaVersion: 5, portrait: { mode: 'illustrated', upload: null, mask: 'drago' } }).portrait.mask).toBe('volto'));
});
