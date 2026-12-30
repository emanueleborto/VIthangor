import { parseImport } from '../../state/storage';
import { isPlayable } from '../../rules/validation';
import type { Settings } from '../../state/theme';
import { useStore } from '../../state/store';
import { useExport } from '../ui';

export function SettingsPage({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const { active,update,toast } = useStore();
  const ex = useExport();
  const opt = <K extends keyof Settings>(k: K, v: Settings[K], label: string) => (
    <button aria-pressed={settings[k] === v} className={settings[k] === v ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: v })}>{label}</button>
  );
  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <div className="page-head"><div><h1>Impostazioni</h1><p className="lead">Valgono per questo dispositivo.</p></div></div>
      <div className="stack">
        <section className="panel">
          <h2>Tema</h2>
          <p className="muted">Bianco come il foglio dei bozzetti. Nero li mostra in negativo e stanca meno al buio.</p>
          <div className="seg" role="group" aria-label="Tema">{opt('theme', 'bianco', 'Bianco')}{opt('theme', 'nero', 'Nero')}</div>
        </section>
        <section className="panel">
          <h2>Dimensione del testo</h2>
          <div className="seg" role="group" aria-label="Dimensione del testo">{opt('text', 'normal', 'Normale')}{opt('text', 'large', 'Grande')}</div>
        </section>
        <section className="panel">
          <h2>Animazioni e filmati</h2>
          <p className="muted">Con «Ridotte» i filmati diventano immagini ferme. Se lo chiede il sistema, succede già da solo.</p>
          <div className="seg" role="group" aria-label="Animazioni">{opt('motion', 'full', 'Complete')}{opt('motion', 'reduced', 'Ridotte')}</div>
        </section>
        <section className="panel">
          <h2>Copia di sicurezza</h2>
          <p className="muted">I dati restano su questo dispositivo. Esporta la scheda prima di cambiare browser.</p>
          <div className="row">
            {active && <button className="btn small" onClick={()=>ex.exportJson(active)}>Esporta Vithangor</button>}
            <label className="field">Ripristina da JSON<input type="file" accept=".json" onChange={async e=>{
              const file=e.target.files?.[0];
              e.target.value='';
              if(!file)return;
              try {
                const c=parseImport(await file.text(),[]);
                if(c.id!=='vithangor'||c.name!=='Vithangor Moskar'||!Number.isInteger(c.level)||c.level<1||c.level>20||!isPlayable(c).ok) throw Error();
                if(confirm('Sostituire la scheda corrente con il backup di livello '+c.level+'?')) update(()=>c);
              } catch {toast('Backup non valido. Seleziona un’esportazione di questa scheda.', 'bad');}
            }}/></label>
          </div>
        </section>
      </div>
    </main>
  );
}
