import type { Settings } from '../../state/theme';
import { useStore } from '../../state/store';
import { useExport } from '../ui';

export function SettingsPage({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const { lib } = useStore();
  const ex = useExport();
  const opt = <K extends keyof Settings>(k: K, v: Settings[K], label: string) => (
    <button aria-pressed={settings[k] === v} className={settings[k] === v ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: v })}>{label}</button>
  );
  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <div className="page-head"><div><h1>Impostazioni</h1><p className="lead">Valgono per questo dispositivo.</p></div></div>
      <div className="stack">
        <section className="panel">
          <h3>Tema</h3>
          <p className="muted">Ossidiana è il tema dell'archivio. Avorio è più chiaro, utile con molta luce.</p>
          <div className="seg" role="group" aria-label="Tema">{opt('theme', 'obsidian', 'Ossidiana')}{opt('theme', 'ivory', 'Avorio')}</div>
        </section>
        <section className="panel">
          <h3>Dimensione del testo</h3>
          <div className="seg" role="group" aria-label="Dimensione del testo">{opt('text', 'normal', 'Normale')}{opt('text', 'large', 'Grande')}</div>
        </section>
        <section className="panel">
          <h3>Animazioni</h3>
          <p className="muted">Le animazioni sono già ridotte se il sistema lo chiede. Qui puoi ridurle sempre.</p>
          <div className="seg" role="group" aria-label="Animazioni">{opt('motion', 'full', 'Complete')}{opt('motion', 'reduced', 'Ridotte')}</div>
        </section>
        <section className="panel">
          <h3>Copia di sicurezza</h3>
          <p className="muted">Esporta ogni personaggio in un file JSON. Conservalo: puoi reimportarlo dall'archivio in qualsiasi momento.</p>
          <div className="row">
            {lib.characters.map((c) => <button key={c.id} className="btn small" onClick={() => ex.exportJson(c)}>Esporta {c.name}</button>)}
            {lib.characters.length === 0 && <span className="muted">Nessun personaggio da esportare.</span>}
          </div>
        </section>
      </div>
    </main>
  );
}
