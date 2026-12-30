import { useMemo, useState } from 'react';
import type { Character, SpellData } from '../../types';
import { SCHOOLS, SPELLS, SPELL_BY_ID } from '../../data';
import { derive } from '../../rules/engine';
import { Icon, Modal } from '../ui';
import { CustomSpellEditor, levelLabel, SpellDetail, SpellTags } from '../shared';

type SetFn = (fn: (c: Character) => Character) => void;

/** Scelta dei trucchetti e preparazione degli incantesimi (Chierico 2024). */
export function SpellPreparation({ c, set }: { c: Character; set: SetFn }) {
  const d = useMemo(() => derive(c), [c]);
  const [q, setQ] = useState('');
  const [lvl, setLvl] = useState<number | 'all'>('all');
  const [view, setView] = useState<SpellData | null>(null);
  const [editor, setEditor] = useState(false);
  const always = new Map(d.alwaysPrepared.map((a) => [a.id, a.source]));
  const pool: SpellData[] = [...SPELLS.filter((s) => s.classes.includes('cleric')), ...c.customSpells];
  const match = (s: SpellData) => !q || `${s.name.it} ${s.name.en}`.toLowerCase().includes(q.toLowerCase());

  const toggleCantrip = (id: string) => set((x) => x.cantrips.includes(id) ? { ...x, cantrips: x.cantrips.filter((s) => s !== id) } : x.cantrips.length >= d.cantripsMax ? x : { ...x, cantrips: [...x.cantrips, id] });
  const togglePrep = (id: string) => set((x) => x.prepared.includes(id) ? { ...x, prepared: x.prepared.filter((s) => s !== id) } : x.prepared.length >= d.preparedMax ? x : { ...x, prepared: [...x.prepared, id] });

  const levels = [0, ...Array.from({ length: 9 }, (_, i) => i + 1)].filter((l) => lvl === 'all' || l === lvl);
  return (
    <div className="stack">
      <div className="grid g3">
        <div className="stat"><span className="lbl">Trucchetti</span><span className="val mono" style={{ color: c.cantrips.length === d.cantripsMax ? 'var(--text)' : undefined }}>{c.cantrips.length}/{d.cantripsMax}</span><span className="sub">{c.divineOrder === 'thaumaturge' ? 'incl. +1 Taumaturgo' : 'gestiti a parte, non usano slot'}</span></div>
        <div className="stat"><span className="lbl">Preparati</span><span className="val mono" style={{ color: c.prepared.length > d.preparedMax ? 'var(--accent-text)' : c.prepared.length === d.preparedMax ? 'var(--text)' : undefined }}>{c.prepared.length}/{d.preparedMax}</span><span className="sub">fino al {d.maxSpellLevel}º livello</span></div>
        <div className="stat"><span className="lbl">Sempre preparati</span><span className="val mono">{d.alwaysPrepared.length}</span><span className="sub">non occupano posti</span></div>
      </div>
      {d.alwaysPrepared.length > 0 && (
        <div className="alert info">
          <strong>Sempre preparati:</strong> {d.alwaysPrepared.map((a) => `${SPELL_BY_ID.get(a.id)?.name.it ?? a.id.replace('manual:', '')} (${a.source})`).join(', ')}
        </div>
      )}
      <div className="alert info" style={{ fontSize: '.9rem' }}>Regola 2024: puoi cambiare la lista degli incantesimi preparati quando termini un riposo lungo. Puoi preparare solo incantesimi di un livello per cui hai slot.</div>
      <div className="row">
        <input type="text" placeholder="Cerca per nome" aria-label="Cerca un incantesimo per nome italiano o inglese" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        <select aria-label="Filtra per livello" value={lvl} onChange={(e) => setLvl(e.target.value === 'all' ? 'all' : Number(e.target.value))} style={{ maxWidth: 180 }}>
          <option value="all">Tutti i livelli</option>
          {Array.from({ length: 10 }, (_, i) => <option key={i} value={i}>{levelLabel(i)}</option>)}
        </select>
        <button className="btn small right" onClick={() => setEditor(true)}><Icon name="piu" size={16} />Aggiungi dal manuale</button>
      </div>
      {levels.map((l) => {
        const list = pool.filter((s) => s.level === l && match(s)).sort((a, b) => a.name.it.localeCompare(b.name.it));
        if (!list.length) return null;
        const locked = l > d.maxSpellLevel;
        return (
          <div key={l}>
            <div className="lvl-head"><h3>{l === 0 ? 'Trucchetti' : levelLabel(l)}</h3>{locked && l > 0 && <span className="badge">Nessuno slot: non preparabili</span>}</div>
            <div className="prep-griglia">
              {list.map((s) => {
                const isAlways = always.has(s.id);
                const on = l === 0 ? c.cantrips.includes(s.id) : c.prepared.includes(s.id) || isAlways;
                const full = l === 0 ? c.cantrips.length >= d.cantripsMax : c.prepared.length >= d.preparedMax;
                const disabled = isAlways || (l > 0 && locked) || (!on && full);
                return (
                  <div key={s.id} className={`li prep ${l > 0 && locked ? 'locked' : ''}`}>
                    <input type="checkbox" aria-label={`Seleziona ${s.name.it}`} checked={on} disabled={disabled} onChange={() => (l === 0 ? toggleCantrip(s.id) : togglePrep(s.id))} />
                    <button className="prep-nome" onClick={() => setView(s)}>
                      <strong>{s.name.it}</strong> <small>{SCHOOLS[s.school]}</small>
                    </button>
                    <span className="prep-segni"><SpellTags s={s} />{isAlways && <span className="badge ok">{always.get(s.id)}</span>}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <Modal open={!!view} onClose={() => setView(null)} title={view ? `${view.name.it}` : ''}>
        {view && <SpellDetail s={view} d={d} c={c} set={set} />}
      </Modal>
      {editor && <CustomSpellEditor open={editor} onClose={() => setEditor(false)} onSave={(s) => set((x) => ({ ...x, customSpells: [...x.customSpells, s] }))} />}
    </div>
  );
}
