import { parseImport } from '../../state/storage';
import { isPlayable } from '../../rules/validation';
import { useStore } from '../../state/store';
import { useExport } from '../ui';
import { isVithangorName } from '../../state/name';

/** I dati vivono solo nel browser: da qui si salvano in un file e si rimettono. */
export function Backup() {
  const { active, update, toast } = useStore();
  const ex = useExport();
  return (
    <details className="copia">
      <summary>Copia di sicurezza</summary>
      <p className="muted">I dati restano su questo dispositivo. Esporta la scheda prima di cambiare telefono o browser.</p>
      <div className="row">
        {active && <button className="btn" onClick={() => ex.exportJson(active)}>Esporta Vithangor</button>}
        <label className="field">Ripristina da JSON<input type="file" accept=".json" onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            const c = parseImport(await file.text(), []);
            if (c.id !== 'vithangor' || !isVithangorName(c.name) || !Number.isInteger(c.level) || c.level < 1 || c.level > 20 || !isPlayable(c).ok) throw Error();
            if (confirm(`Sostituire la scheda corrente con il backup di livello ${c.level}?`)) update(() => c);
          } catch { toast('Backup non valido. Seleziona un’esportazione di questa scheda.', 'bad'); }
        }} /></label>
      </div>
    </details>
  );
}
