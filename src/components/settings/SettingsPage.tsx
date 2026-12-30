import { parseImport } from '../../state/storage';
import { isPlayable } from '../../rules/validation';
import type { Settings } from '../../state/theme';
import { useStore } from '../../state/store';
import { useExport } from '../ui';
import { useSettings } from '../../state/settings';
import { isVithangorName } from '../../state/name';
import { Head } from '../pagine/parts';

export function SettingsPage() {
  const { settings, change } = useSettings();
  const { active,update,toast } = useStore();
  const ex = useExport();
  const opt = <K extends keyof Settings>(k: K, v: Settings[K], label: string) => (
    <button aria-pressed={settings[k] === v} className={settings[k] === v ? 'on' : ''} onClick={() => change({ [k]: v })}>{label}</button>
  );
  return (
    <main className="pagina impostazioni">
      <Head n="00" title="Impostazioni"><p className="testata-nota">Valgono per questo dispositivo e non cambiano la scheda.</p></Head>
      <div className="colonne">
        <section className="panel">
          <h2>Tema</h2>
          <p className="muted">Carta è il foglio bianco dei disegni. Inchiostro mette le figure ritagliate sul nero e stanca meno al buio.</p>
          <div className="seg" role="group" aria-label="Tema">{opt('theme', 'bianco', 'Carta')}{opt('theme', 'nero', 'Inchiostro')}</div>
        </section>
        <section className="panel">
          <h2>Dimensione del testo</h2>
          <div className="seg" role="group" aria-label="Dimensione del testo">{opt('text', 'normal', 'Normale')}{opt('text', 'large', 'Grande')}</div>
        </section>
        <section className="panel">
          <h2>Effetti</h2>
          <p className="muted">Con «Ridotti» disegni, neve, fiamma e transizioni restano fermi. Se lo chiede il sistema, succede già da solo.</p>
          <div className="seg" role="group" aria-label="Effetti">{opt('motion', 'full', 'Completi')}{opt('motion', 'reduced', 'Ridotti')}</div>
        </section>
        <section className="panel">
          <h2>Pagina di Gioco</h2>
          <p className="muted">Compatta riduce i disegni e mette tutto su tre colonne.</p>
          <div className="seg" role="group" aria-label="Pagina di Gioco">{opt('view', 'illustrata', 'Illustrata')}{opt('view', 'compatta', 'Compatta')}</div>
        </section>
        <section className="panel">
          <h2>Voce della copia</h2>
          <p className="muted">Il duplicato ogni tanto commenta. Si può zittire.</p>
          <div className="seg" role="group" aria-label="Voce della copia">{opt('whispers', true, 'Parla')}{opt('whispers', false, 'Tace')}</div>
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
                if(c.id!=='vithangor'||!isVithangorName(c.name)||!Number.isInteger(c.level)||c.level<1||c.level>20||!isPlayable(c).ok) throw Error();
                if(confirm('Sostituire la scheda corrente con il backup di livello '+c.level+'?')) update(()=>c);
              } catch {toast('Backup non valido. Seleziona un’esportazione di questa scheda.', 'bad');}
            }}/></label>
          </div>
        </section>
      </div>
    </main>
  );
}
