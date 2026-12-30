import { useState } from 'react';
import { DAMAGE_TYPES } from '../../data';
import { undoLog } from '../../rules/rest';
import { DeityEditor, LanguagePicker, StoryFields } from './StoryFields';

import { Field, Icon, Modal, Panel } from '../ui';
import { hasIcon } from '../art/icons';
import type { TabProps } from './types';

type Defense = 'resistances' | 'vulnerabilities' | 'immunities';
const DEFENSES: [Defense, string, string][] = [['resistances', 'Resistenza', 'danni dimezzati'], ['vulnerabilities', 'Vulnerabilità', 'danni raddoppiati'], ['immunities', 'Immunità', 'nessun danno']];

/** Difese concesse da oggetti, incantesimi o dal DM: una riga per tipo di danno, una colonna per effetto. */
function DefenseTable({ value, onChange }: { value: Record<Defense, string[]>; onChange: (k: Defense, v: string[]) => void }) {
  return (
    <table className="difese">
      <thead><tr><th scope="col">Danni</th>{DEFENSES.map(([k, t, note]) => <th key={k} scope="col">{t}<small>{note}</small></th>)}</tr></thead>
      <tbody>
        {Object.entries(DAMAGE_TYPES).map(([id, it]) => (
          <tr key={id}>
            <th scope="row"><span>{hasIcon(id) && <Icon name={id} size={18} />}{it}</span></th>
            {DEFENSES.map(([k, t]) => {
              const on = value[k].includes(id);
              return <td key={k}><label><input type="checkbox" checked={on} aria-label={`${t}: ${it}`} onChange={() => onChange(k, on ? value[k].filter((x) => x !== id) : [...value[k], id])} /></label></td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StoryTab({ c, set }: TabProps) {
  return (
    <div className="stack">
      <Panel title="Aspetto"><textarea aria-label="Aspetto" rows={4} value={c.appearance} placeholder="Corporatura, cicatrici, abiti, gesti…" onChange={e=>{const appearance=e.target.value;set(x=>({...x,appearance}));}} /></Panel>
      <Panel title="Divinità"><DeityEditor deity={c.deity} onChange={(deity) => set((x) => ({ ...x, deity }))} /></Panel>
      <Panel title="Lingue"><LanguagePicker c={c} set={set} /></Panel>
      <Panel title="Personalità e storia">
        <div className="grid g3" style={{ marginBottom: 10 }}>
          <Field label="Età"><input type="text" value={c.age} onChange={(e) => set((x) => ({ ...x, age: e.target.value }))} /></Field>
          <Field label="Altezza"><input type="text" value={c.height} onChange={(e) => set((x) => ({ ...x, height: e.target.value }))} /></Field>
          <Field label="Peso"><input type="text" value={c.weight} onChange={(e) => set((x) => ({ ...x, weight: e.target.value }))} /></Field>
        </div>
        <StoryFields c={c} set={set} />
      </Panel>
    </div>
  );
}

export function NotesTab({ c, set }: TabProps) {
  const m = c.manual;
  const setM = (p: Partial<typeof m>) => set((x) => ({ ...x, manual: { ...x.manual, ...p } }));
  return (
    <div className="note-griglia">
      <Panel title="Note di sessione" className="note-larghe"><textarea aria-label="Note di sessione" rows={8} value={c.notes} onChange={(e) => set((x) => ({ ...x, notes: e.target.value }))} placeholder="Appunti, PNG, indizi, tesori…" /></Panel>
      <Panel title="Modifiche manuali">
        <p className="muted">Per oggetti magici, effetti temporanei o decisioni del DM. Vengono sommate ai valori calcolati e mostrate come «bonus manuale».</p>
        <div className="grid modifiche">
          <Field label="Bonus PF massimi"><input type="number" value={m.hpMaxBonus} onChange={(e) => setM({ hpMaxBonus: Number(e.target.value) || 0 })} /></Field>
          <Field label="Bonus CA"><input type="number" value={m.acBonus} onChange={(e) => setM({ acBonus: Number(e.target.value) || 0 })} /></Field>
          <Field label="Bonus iniziativa"><input type="number" value={m.initiativeBonus} onChange={(e) => setM({ initiativeBonus: Number(e.target.value) || 0 })} /></Field>
          <Field label="Bonus velocità (metri)"><input type="number" step={1.5} value={Math.round(m.speedBonusFt * 3) / 10} onChange={(e) => setM({ speedBonusFt: Math.round((Number(e.target.value) || 0) / 1.5) * 5 })} /></Field>
        </div>
        <Field label="Altre competenze (strumenti, veicoli…)"><input type="text" value={m.otherProficiencies} onChange={(e) => setM({ otherProficiencies: e.target.value })} /></Field>
      </Panel>
      <Panel title="Difese aggiuntive">
        <p className="muted">La resistenza al veleno del nano è già inclusa. Aggiungi qui solo quelle che vengono da oggetti, incantesimi o dal DM: il calcolo dei danni le applica.</p>
        <DefenseTable value={m} onChange={(k, v) => setM({ [k]: v })} />
      </Panel>
    </div>
  );
}

export function LogTab({ c, set }: TabProps) {
  const [confirm, setConfirm] = useState(false);
  const [filter, setFilter] = useState('all');
  const list = c.log.filter((l) => filter === 'all' || l.type === filter);
  const TYPES: Record<string, string> = { all: 'Tutto', spell: 'Incantesimi', slot: 'Slot', rest: 'Riposi', feature: 'Capacità', hp: 'Punti ferita', resource: 'Risorse', condition: 'Condizioni' };
  return (
    <Panel title="Registro delle attività" actions={<>
      <select aria-label="Filtra il registro" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 'auto' }}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <button className="btn small danger" disabled={!c.log.length} onClick={() => setConfirm(true)}>Svuota</button>
    </>}>
      <p className="muted">Ogni evento ha l'orario locale. «Annulla» ripristina la risorsa consumata; «Elimina» rimuove solo la voce errata.</p>
      {list.length === 0 && <div className="alert info">Nessuna attività registrata.</div>}
      <div className="list">
        {list.map((l) => (
          <div key={l.id} className="li" style={{ opacity: l.undone ? 0.55 : 1 }}>
            <span className="mono muted" style={{ minWidth: 104 }}>{new Date(l.ts).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
            <span className="badge">{TYPES[l.type] ?? l.type}</span>
            <span className="grow" style={{ textDecoration: l.undone ? 'line-through' : undefined }}>{l.text}</span>
            {l.undo && !l.undone && <button className="btn small" onClick={() => set((x) => undoLog(x, l.id))}>Annulla</button>}
            {l.undone && <span className="badge">Annullato</span>}
            <button className="btn ghost small" onClick={() => set((x) => ({ ...x, log: x.log.filter((e) => e.id !== l.id) }))} aria-label="Elimina voce"><Icon name="chiudi" size={14} /></button>
          </div>
        ))}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Svuotare il registro?" footer={<><button className="btn" onClick={() => setConfirm(false)}>Annulla</button><button className="btn danger" onClick={() => { set((x) => ({ ...x, log: [] })); setConfirm(false); }}>Svuota</button></>}>
        <p>Le voci verranno eliminate. Le risorse attuali non cambiano.</p>
      </Modal>
    </Panel>
  );
}
