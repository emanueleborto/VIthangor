import { useRef } from 'react';
import type { Character } from '../../types';
import { useStore } from '../../state/store';
import { compressImage } from '../../portrait/image';
import { MASK_INFO, Portrait } from './Portrait';
import { Field, Icon } from '../ui';

type SetFn = (fn: (c: Character) => Character) => void;

/** Ritratto e aspetto: la figura scolpita con la maschera scelta o un'immagine caricata, salvata solo su questo dispositivo. */
export function AppearanceEditor({ c, set }: { c: Character; set: SetFn }) {
  const { toast } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const p = c.portrait;
  const onFile = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast('Questo file non è un\'immagine. Scegli un JPEG, PNG o WebP.', 'bad'); return; }
    try {
      const url = await compressImage(f, 640);
      set((x) => ({ ...x, portrait: { ...x.portrait, mode: 'upload', upload: url } }));
      toast('Ritratto aggiornato. L\'immagine è stata ridotta per stare nel salvataggio del dispositivo.', 'good');
    } catch {
      toast('Non riesco a leggere questa immagine. Prova con un JPEG o un PNG.', 'bad');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  return (
    <div className="appearance">
      <figure className="ritratto ritratto-grande">
        <Portrait portrait={p} name={c.name} />
      </figure>
      <div className="stack">
        <p className="muted">{p.mode === 'upload' && p.upload ? 'Immagine caricata da te, salvata solo su questo dispositivo.' : `Indossa: ${MASK_INFO[p.mask].name.toLowerCase()}. Cambia maschera sul palco, accanto alla figura, oppure carica un'immagine tua.`}</p>
        <div className="row">
          <button className="btn primary" onClick={() => fileRef.current?.click()}><Icon name="carica" size={16} />Carica un ritratto</button>
          {p.mode === 'upload' && <button className="btn" onClick={() => set((x) => ({ ...x, portrait: { ...x.portrait, mode: 'illustrated', upload: null } }))}>Torna alla figura</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label="Carica un ritratto" />
        <Field label="Aspetto">
          <textarea rows={4} value={c.appearance} onChange={(e) => set((x) => ({ ...x, appearance: e.target.value }))} placeholder="Corporatura, cicatrici, abiti, come si muove…" />
        </Field>
      </div>
    </div>
  );
}
