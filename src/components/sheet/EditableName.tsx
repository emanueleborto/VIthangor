import { useState } from 'react';
import { Icon } from '../art/Icon';
import { commitName } from '../../rules/names';

/** Nome del personaggio: clic per modificarlo, Invio per salvare, Esc per annullare. */
export function EditableName({ name, onChange }: { name: string; onChange: (n: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <p className="name-edit" title="Clic per cambiare il nome">
        <button className="name-btn" onClick={() => setDraft(name)} aria-label={`${name}: cambia il nome`}>{name}<span className="name-pen"><Icon name="modifica" size={18} /></span></button>
      </p>
    );
  }
  const save = () => { onChange(commitName(name, draft)); setDraft(null); };
  return (
    <input className="name-input" autoFocus value={draft} maxLength={60} aria-label="Nome del personaggio"
      onChange={(e) => setDraft(e.target.value)} onBlur={save}
      onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setDraft(null); }} />
  );
}
