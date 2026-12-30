// Schermata bloccante quando il salvataggio non si legge: nessun dato viene sovrascritto finché l'utente non sceglie.
import { useState } from 'react';
import { useStore } from '../../state/store';
import { isEmbedded } from '../../state/storage';

export function Recovery() {
  const { load, resolveCorrupt, toast } = useStore();
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  if (load.status !== 'corrupt') return null;
  const download = async () => {
    if (isEmbedded()) {
      try { await navigator.clipboard.writeText(load.raw); toast('Dati originali copiati negli appunti. Incollali in un file di testo per conservarli.', 'good'); }
      catch { toast('Il browser ha bloccato la copia. Seleziona il testo qui sotto e copialo a mano.', 'bad'); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([load.raw], { type: 'application/json' }));
    a.download = 'archivio-dati-originali.json';
    a.click();
  };
  return (
    <main className="page" style={{ maxWidth: 760 }}>
      <div className="stack">
        <div>
          <h1>I dati salvati non si leggono</h1>
          <p>Il salvataggio su questo dispositivo è danneggiato. Non ho cancellato né sovrascritto nulla: ne ho fatto una copia e ho sospeso il salvataggio finché non scegli come procedere.</p>
        </div>
        <section className="panel stack">
          <div>
            <h2>1. Conserva i dati originali</h2>
            <p className="muted">Scarica il file così com'è. Potrai farlo riparare o recuperare i dati a mano.</p>
            <button className="btn" onClick={download}>Scarica i dati originali</button>
          </div>
          <div>
            <h2>2. Scegli come ripartire</h2>
            <div className="row">
              <button className="btn primary" disabled={!load.hasBackup} onClick={() => { if (resolveCorrupt('backup')) toast('Ultima copia buona ripristinata.', 'good'); }}>Ripristina l'ultima copia buona</button>
              <button className="btn danger" onClick={() => setConfirmEmpty(true)}>Riparti dal livello 1</button>
            </div>
            {!load.hasBackup && <p className="muted" style={{ marginTop: 'var(--s2)' }}>Non c'è una copia buona precedente su questo dispositivo.</p>}
            {confirmEmpty && (
              <div className="alert warn" style={{ marginTop: 'var(--s3)' }}>
                <p>Vithangor ripartirà dal livello 1. I dati danneggiati restano comunque conservati a parte su questo dispositivo.</p>
                <div className="row"><button className="btn" onClick={() => setConfirmEmpty(false)}>Annulla</button><button className="btn danger" onClick={() => resolveCorrupt('empty')}>Riparti vuoto</button></div>
              </div>
            )}
          </div>
        </section>
        <details className="panel"><summary>Vedi i dati originali</summary><p className="muted" style={{ marginTop: 'var(--s3)' }}>Errore di lettura: {load.error}</p><textarea readOnly rows={8} value={load.raw} aria-label="Dati originali" style={{ marginTop: 'var(--s3)' }} /></details>
      </div>
    </main>
  );
}
