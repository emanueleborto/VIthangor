import { describe, expect, it } from 'vitest';
import snap from './srd-it.json';
import { SPELLS, CLERIC, CONDITIONS, FEATS } from '../data';

/** I contenuti italiani devono restare quelli dell'SRD 5.2.1 ufficiale in italiano (istantanea in srd-it.json). */
const senzaRito = (t: string) => t.replace(/ o rituale/, '');
const up = (s: string) => s[0].toUpperCase() + s.slice(1);

describe('Contenuti allineati all\'SRD 5.2.1 italiano', () => {
  const ids = Object.keys(snap.incantesimi) as (keyof typeof snap.incantesimi)[];
  it.each(ids)('incantesimo %s: nome, tempo, gittata, durata', (id) => {
    const s = SPELLS.find((x) => x.id === id)!;
    const [nome, tempo, gittata, durata] = snap.incantesimi[id];
    expect(s.name.it).toBe(nome);
    expect(s.castingTime.it.toLowerCase()).toContain(up(senzaRito(tempo)).toLowerCase().slice(0, 12));
    expect(s.range.it).toBe(up(gittata));
    expect(s.duration.it).toBe(up(durata));
    expect(s.ritual).toBe(/ o rituale/.test(tempo));
  });
  it('ogni incantesimo dell\'SRD ha almeno una componente', () => {
    expect(SPELLS.filter((s) => !s.book && !s.components.length).map((s) => s.id)).toEqual([]);
  });
  it('condizioni, talenti e privilegi hanno i nomi ufficiali', () => {
    for (const [id, n] of Object.entries(snap.condizioni)) expect(CONDITIONS.find((c) => c.id === id)?.it).toBe(n);
    for (const [id, n] of Object.entries(snap.talenti)) expect(FEATS.find((f) => f.id === id)?.name.it).toBe(n);
    for (const [id, n] of Object.entries(snap.chierico)) expect(CLERIC.features.find((f) => f.id === id)?.name.it).toBe(n);
  });
  it('nessun testo contiene resti di formattazione', () => {
    for (const s of SPELLS.filter((x) => !x.book)) {
      expect(s.description.it).not.toMatch(/<[a-z/]/i);
      expect((s.description.it.match(/\*\*/g) ?? []).length % 2, s.id).toBe(0);
    }
  });
});
