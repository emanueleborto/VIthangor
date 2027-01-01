import { describe, expect, it } from 'vitest';
import { SPELL_BY_ID } from '../data';
import { derive } from '../rules/engine';
import { applyLongRest } from '../rules/rest';
import { optimized } from '../state/vithangor';
import { daSapere, manca, media, SCENE, spirito, strategie, type Mossa } from './strategie';

const LIVELLI = Array.from({ length: 20 }, (_, i) => i + 1);

describe.each(LIVELLI)('Strategie al livello %i', (l) => {
  const c = optimized(l), d = derive(c), tutte = strategie(d);
  const mi = d.magicInitiate.flatMap((m) => [...m.cantrips, m.spell]);
  const mie = new Set([...c.cantrips, ...c.prepared, ...d.alwaysPrepared.map((a) => a.id), ...mi]);

  it('sono pronte con la scheda riposata, senza doppioni', () => {
    expect(tutte.length).toBeGreaterThanOrEqual(4);
    expect(new Set(tutte.map((s) => s.id)).size).toBe(tutte.length);
    for (const s of tutte) expect(manca(s, c, d), s.nome).toEqual([]);
  });
  it('usano solo magie possedute, con slot e tempi giusti', () => {
    for (const s of tutte) for (const m of s.mosse) for (const id of m.magie ?? []) {
      const sp = SPELL_BY_ID.get(id)!, qui = `${s.nome}: ${id}`;
      expect(sp, qui).toBeTruthy();
      if (m.via === 'intervento') { expect(sp.classes, qui).toContain('cleric'); expect(sp.level, qui).toBeLessThanOrEqual(5); expect(sp.castingTime.it, qui).not.toMatch(/Reazione/); continue; }
      expect(mie.has(id), qui).toBe(true);
      if (m.slot) { expect(sp.level, qui).toBeLessThanOrEqual(m.slot); expect(d.slotsMax[m.slot - 1] ?? 0, qui).toBeGreaterThan(0); }
      // Una magia di 1º o più deve dichiarare lo slot, o essere un'alternativa a un trucchetto nella stessa mossa.
      else if (!m.via) expect(sp.level === 0 || m.magie!.some((x) => SPELL_BY_ID.get(x)!.level === 0), qui).toBe(true);
      const tempo = sp.castingTime.it.split(',')[0];
      if (m.turno !== 'Prima' && m.turno !== 'Turno altrui') expect(tempo, qui).toBe(m.costo);
      if (m.costo === 'Reazione' && tempo !== 'Reazione') {
        // Incantatore da Guerra: un'azione, un solo bersaglio.
        expect(s.privilegio, qui).toBe('feat-war-caster'); expect(tempo, qui).toBe('Azione');
      }
    }
  });
  it('rispettano un turno: una mossa per tipo e un solo slot', () => {
    for (const s of tutte) for (const t of ['Turno 1', 'Turno 2', 'Poi'] as Mossa['turno'][]) {
      const turno = s.mosse.filter((m) => m.turno === t);
      // «Poi» con due slot sarebbe ambiguo quanto un turno solo.
      expect(turno.filter((m) => m.slot).length, `${s.nome}, ${t}: slot`).toBeLessThanOrEqual(1);
      for (const k of ['Azione', 'Azione bonus'] as const) expect(turno.filter((m) => m.costo === k).length, `${s.nome}, ${t}: ${k}`).toBeLessThanOrEqual(1);
    }
  });
  it('una sola magia a concentrazione per strategia', () => {
    for (const s of tutte) {
      const conc = new Set(s.mosse.flatMap((m) => m.magie ?? []).filter((id) => SPELL_BY_ID.get(id)!.concentration));
      expect(conc.size, `${s.nome}: ${[...conc]}`).toBeLessThanOrEqual(1);
    }
  });
  it('i testi sono completi', () => {
    for (const s of tutte) for (const t of [s.quando, s.resa, s.attento, ...s.mosse.map((m) => m.testo)]) { expect(t.length).toBeGreaterThan(10); expect(t, s.nome).not.toMatch(/undefined|NaN|\bnull\b|\+\+|\(\)|\( /); }
    expect(tutte[0].figura).toBeTruthy();
    expect(daSapere(d).length).toBeGreaterThanOrEqual(3);
  });
});

describe('Scelta e disponibilità', () => {
  const prima = (l: number) => strategie(derive(optimized(l)))[0].id;
  it('la prima scelta cambia quando cambia la magia più forte', () => {
    expect([1, 3, 5, 9, 13, 17, 20].map(prima)).toEqual(['benedizione', 'due-bocche', 'guardiani', 'spirito', 'colonna', 'spirito', 'spirito']);
  });
  it('i numeri dello spirito celestiale seguono lo slot', () => {
    expect(spirito(5)).toEqual({ attacchi: 2, danni: '2d6+7' });
    expect(spirito(8)).toEqual({ attacchi: 4, danni: '2d6+10' });
    expect(media('2d6+7')).toBe(14);
  });
  it('ogni scena è in uso, e le frecce disegnate sono quelle che lo spirito tira', () => {
    const scena = (l: number) => strategie(derive(optimized(l)))[0];
    expect(new Set(LIVELLI.map((l) => scena(l).figura))).toEqual(new Set(Object.keys(SCENE)));
    for (const l of LIVELLI) {
      const { figura, mosse } = scena(l), n = { 'strat-drago': 3, 'strat-orco': 4 }[figura as string];
      if (n) expect(mosse.some((m) => m.testo.includes(`: ${n} frecce`)), `livello ${l}`).toBe(true);
    }
  });
  it('dice che cosa manca, e dopo il riposo lungo torna pronta', () => {
    const c = optimized(7);
    c.state.slotsExpended = [4, 3, 3, 1]; c.state.resources.channelDivinity = 3;
    const esilio = strategie(derive(c)).find((s) => s.id === 'esilio')!;
    expect(manca(esilio, c, derive(c))).toEqual(['uno slot di 4º', 'un uso di Incanalare divinità']);
    c.state.duplicateActive = true;
    expect(manca(esilio, c, derive(c))).toEqual(['uno slot di 4º']);
    const r = applyLongRest(c, derive(c));
    expect(manca(esilio, r, derive(r))).toEqual([]);
    const senza = { ...r, prepared: r.prepared.filter((x) => x !== 'banishment') };
    expect(manca(esilio, senza, derive(senza))).toEqual(['Esilio da preparare']);
  });
});
