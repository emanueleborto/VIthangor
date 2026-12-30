// I campi modificabili del Diario: divinità, lingue, personalità e storia.
import type { Character, Deity } from '../../types';
import { LANGUAGES } from '../../data';
import { Field } from '../ui';

interface StepProps { c: Character; set: (fn: (c: Character) => Character) => void }

export function DeityEditor({ deity, onChange }: { deity: Deity; onChange: (d: Deity) => void }) {
  const f = (k: keyof Deity, label: string, area = false) => (
    <Field label={label}>
      {area ? <textarea value={String(deity[k])} onChange={(e) => onChange({ ...deity, [k]: e.target.value })} />
        : <input type="text" value={String(deity[k])} onChange={(e) => onChange({ ...deity, [k]: e.target.value })} />}
    </Field>
  );
  return (
    <div className="stack">
      <div className="grid g2">{f('name', 'Nome')}{f('title', 'Titolo')}{f('symbol', 'Simbolo sacro')}{f('alignment', 'Allineamento')}</div>
      {f('domains', 'Domini')}
      {f('philosophy', 'Filosofia', true)}
      {f('description', 'Descrizione', true)}
      {f('relationship', 'Relazione con il personaggio', true)}
      <div className="panel">
        <div className="row"><h3 style={{ margin: 0 }}>Regole aggiuntive concordate con il DM</h3></div>
        <p className="muted">Lascia vuoto se la divinità è solo narrativa. Ciò che scrivi qui è un promemoria: l'app non lo applica automaticamente alle meccaniche.</p>
        <textarea value={deity.homebrewRules} onChange={(e) => onChange({ ...deity, homebrewRules: e.target.value })} placeholder="Es. (homebrew concordato con il DM) …" />
      </div>
    </div>
  );
}

export function StoryFields({ c, set }: StepProps) {
  const f = (k: keyof Character, label: string, rows = 4) => (
    <Field label={label}><textarea rows={rows} value={String(c[k] ?? '')} onChange={(e) => set((x) => ({ ...x, [k]: e.target.value }))} /></Field>
  );
  return (
    <div className="stack">
      <div className="grid g2">{f('personality', 'Personalità')}{f('ideals', 'Ideali')}{f('bonds', 'Legami')}{f('flaws', 'Difetti')}</div>
      {f('backstory', 'Storia del personaggio', 14)}
    </div>
  );
}

export function LanguagePicker({ c, set }: StepProps) {
  const toggle = (id: string) => set((x) => ({ ...x, languages: x.languages.includes(id) ? x.languages.filter((l) => l !== id) : [...x.languages, id] }));
  const std = c.languages.filter((l) => l !== 'common' && LANGUAGES.standard.some((s) => s.id === l)).length;
  return (
    <div className="stack">
      <div className="alert info">{`Comune + due lingue standard a scelta (${std}/2). Le lingue rare si ottengono solo da privilegi specifici.`}</div>
      <div className="row">
        {LANGUAGES.standard.map((l) => (
          <button key={l.id} aria-pressed={!!(c.languages.includes(l.id))} className={`btn small ${c.languages.includes(l.id) ? 'on' : ''}`} disabled={l.id === 'common'} onClick={() => toggle(l.id)}>{l.it}</button>
        ))}
      </div>
      <details><summary className="muted" style={{ cursor: 'pointer' }}>Lingue rare (solo se un privilegio le concede)</summary>
        <div className="row" style={{ marginTop: 6 }}>{LANGUAGES.rare.map((l) => <button key={l.id} aria-pressed={!!(c.languages.includes(l.id))} className={`btn small ${c.languages.includes(l.id) ? 'on' : ''}`} onClick={() => toggle(l.id)}>{l.it}</button>)}</div>
      </details>
      <Field label="Altre lingue della tua ambientazione"><input type="text" value={c.extraLanguages} onChange={(e) => set((x) => ({ ...x, extraLanguages: e.target.value }))} /></Field>
    </div>
  );
}
