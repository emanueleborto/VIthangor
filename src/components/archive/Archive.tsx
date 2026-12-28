// Archivio dei personaggi: apri, modifica, duplica, esporta, importa, elimina (con conferma).
import { useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { parseImport, readQuarantine } from '../../state/storage';
import { continueRoute, navigate } from '../../state/router';
import { speciesById, subclassById } from '../../data';
import { derive } from '../../rules/engine';
import { isPlayable } from '../../rules/validation';
import { Icon, Modal, useExport } from '../ui';
import { Relic } from '../art/Icon';
import { Portrait } from '../portrait/Portrait';
import type { Character } from '../../types';

const playable = (c: Character) => isPlayable(c).ok;

export function Archive() {
  const { lib, create, duplicate, remove, addImported, toast, load } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [toDelete, setToDelete] = useState<Character | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const ex = useExport();
  const quarantine = readQuarantine();
  const list = [...lib.characters].sort((a, b) => b.updatedAt - a.updatedAt);

  const importText = (text: string) => {
    try {
      const c = parseImport(text, lib.characters.map((x) => x.id));
      addImported(c);
      toast(`${c.name} importato nell'archivio.`, 'good');
      return true;
    } catch (e) {
      toast(`Importazione non riuscita. ${(e as Error).message}`, 'bad');
      return false;
    }
  };
  const onImport = async (f: File | undefined) => {
    if (!f) return;
    importText(await f.text());
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <main className="page">
      <div className="page-head">
        <div className="grow">
          <h1>Personaggi</h1>
          <p className="lead">Si salvano da soli su questo dispositivo. Per spostarli altrove esportali in JSON e importali sull'altro dispositivo.</p>
        </div>
        <Relic name="tomo" size={132} />
        <div className="row azioni-pagina">
          <button className="btn primary" onClick={() => { const c = create('blank'); navigate({ name: 'builder', id: c.id, step: 0 }); }}><Icon name="piu" /> Nuovo personaggio</button>
          <button className="btn" onClick={() => { const c = create('vithangor'); navigate({ name: 'builder', id: c.id, step: 0 }); }}>Dal modello di Vithangor</button>
          <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="carica" /> Importa file JSON</button>
          <button className="btn ghost" onClick={() => setPaste('')}>Incolla JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} aria-label="File JSON da importare" />
        </div>
      </div>

      {load.status === 'ok' && load.quarantined.length > 0 && (
        <div className="alert warn" style={{ marginBottom: 'var(--s4)' }}>
          {load.quarantined.length === 1 ? 'Un personaggio salvato non è leggibile' : `${load.quarantined.length} personaggi salvati non sono leggibili`}: li ho messi da parte senza cancellarli. Puoi esportarli per recuperarli a mano.
        </div>
      )}
      {list.length === 0 && <div className="alert info">L'archivio è vuoto. Crea un personaggio o importa un file JSON.</div>}

      <div className="archive-list">
        {list.map((c) => {
          const d = derive(c);
          const sc = subclassById(c.subclassId);
          const ok = playable(c);
          return (
            <article key={c.id} className="archive-row">
              <figure className="ritratto ritratto-riga"><Portrait portrait={c.portrait} name={c.name} /></figure>
              <div style={{ minWidth: 0 }}>
                <h2>{c.name}</h2>
                <div className="meta">Chierico {d.level}{sc && d.level >= 3 ? `, ${sc.name.it}` : ''}. {speciesById(c.speciesId).name.it}. Modificato il {new Date(c.updatedAt).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.</div>
                {!ok && <span className="badge warn" style={{ marginTop: 4 }}>Creazione da completare</span>}
              </div>
              <div className="row row-actions">
                <button className="btn small primary" onClick={() => navigate(continueRoute(c, playable))}>{ok ? 'Apri scheda' : 'Continua'}</button>
                <button className="btn small" onClick={() => navigate({ name: 'builder', id: c.id, step: 0 })}><Icon name="modifica" size={16} /> Modifica</button>
                <button className="btn small" onClick={() => { const n = duplicate(c.id); if (n) toast(`Creato «${n.name}».`, 'good'); }}><Icon name="duplica" size={16} /> Duplica</button>
                <button className="btn small" onClick={() => ex.exportJson(c)}><Icon name="scarica" size={16} /> Esporta</button>
                <button className="btn small danger" aria-label={`Elimina ${c.name}`} onClick={() => setToDelete(c)}><Icon name="elimina" size={16} /> Elimina</button>
              </div>
            </article>
          );
        })}
      </div>

      {quarantine.length > 0 && (
        <details className="panel" style={{ marginTop: 'var(--s5)' }}>
          <summary>Dati messi da parte ({quarantine.length})</summary>
          <p className="muted" style={{ marginTop: 'var(--s3)' }}>Questi dati non si leggevano come personaggi. Sono conservati così come erano: copiali e inviali a chi può ripararli, o importali dopo averli corretti.</p>
          <textarea readOnly rows={6} value={JSON.stringify(quarantine.map((q) => q.raw), null, 2)} aria-label="Dati messi da parte" />
        </details>
      )}

      <Modal open={paste !== null} onClose={() => setPaste(null)} title="Importa da testo JSON"
        footer={<><button className="btn" onClick={() => setPaste(null)}>Annulla</button><button className="btn primary" disabled={!paste?.trim()} onClick={() => importText(paste ?? '') && setPaste(null)}>Importa</button></>}>
        <p className="muted">Incolla il contenuto di un file esportato da questa app.</p>
        <textarea rows={10} value={paste ?? ''} onChange={(e) => setPaste(e.target.value)} aria-label="JSON del personaggio" />
      </Modal>
      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title={`Eliminare ${toDelete?.name ?? ''}?`}
        footer={<>
          <button className="btn" onClick={() => setToDelete(null)}>Tieni il personaggio</button>
          <button className="btn" onClick={() => toDelete && ex.exportJson(toDelete)}>Esporta prima</button>
          <button className="btn danger" onClick={() => { remove(toDelete!.id); toast(`${toDelete!.name} eliminato.`); setToDelete(null); }}>Elimina definitivamente</button>
        </>}>
        <p>Il personaggio verrà rimosso da questo dispositivo e non si potrà recuperare. Se vuoi conservarne una copia, esportalo prima.</p>
      </Modal>
    </main>
  );
}
