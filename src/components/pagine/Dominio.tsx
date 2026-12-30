// Il Dominio dell'Inganno: uno resta fermo, l'altro nasce dai suoi tratti. Guardarlo non costa nulla, invocarlo sì.
import { useEffect, useState } from 'react';
import { useSettings } from '../../state/settings';
import { DuplicateManifestation, Whisper } from '../../effetti/Duplicate';
import { ChannelPanel, DomainFeatures, InterventionPanel, OtherResources, useChannel } from '../sheet/sections';
import type { PageProps } from './parts';

export function Dominio(props: PageProps) {
  const { c, d } = props;
  const { settings, change } = useSettings();
  const { cd, canDuplicate, invoke, finish } = useChannel(props);
  const active = c.state.duplicateActive;
  const [demo, show] = useState(false);
  // Aprire il privilegio fa vedere la copia una volta: è una dimostrazione, non spende nulla.
  useEffect(() => { const t = window.setTimeout(() => show(true), 700); return () => window.clearTimeout(t); }, []);
  const on = active || demo;
  const why = active ? null : d.level < 3 ? 'Si ottiene al 3º livello.' : d.actionsBlocked ?? (cd && cd.used >= cd.max ? 'Nessun uso di Incanalare divinità rimasto: ne torna uno con un riposo breve.' : null);
  const end = (heal: boolean) => { finish(heal); show(false); };
  return (
    <div className={`dominio ${on ? 'doppio-vivo' : ''}`} id="dominio">
      <section className="palco" aria-labelledby="dup-t">
        <DuplicateManifestation on={on} eager alt="Vithangor immobile a sinistra; dai fili del suo mantello nasce una copia scarabocchiata che indica lontano" />
        <div className="palco-testo">
          <h2 id="dup-t"><span className={on ? 'eco' : ''} data-t="Invocare duplicità">Invocare duplicità</span></h2>
          {active ? (
            <>
              <p className="stato-vivo">Copia attiva per 1 minuto, senza concentrazione.</p>
              <p>Puoi lanciare dalla copia usando i tuoi sensi. Azione bonus per spostarla di 9 m entro 36 m da te.{d.level >= 6 ? ' Puoi scambiare posizione quando la crei o la muovi.' : ''}</p>
              {d.level >= 17 && <p>Vantaggio per il gruppo contro bersagli entro 1,5 m dalla copia. Quando termina puoi curare te o una creatura entro 1,5 m dalla copia.</p>}
              <div className="row"><button className="btn primary" onClick={() => end(false)}>Termina il duplicato</button>{d.level >= 17 && <button className="btn" onClick={() => end(true)}>Termina e recupera {d.level} PF</button>}</div>
            </>
          ) : (
            <>
              <p>Azione bonus. Una copia di te per 1 minuto, entro 9 metri. Spende un uso di Incanalare divinità.</p>
              <div className="row">
                <button className="btn primary rosso" disabled={!canDuplicate} onClick={invoke}>Invoca il duplicato</button>
                <button className="btn" aria-pressed={demo} onClick={() => show(!demo)}>{demo ? 'Sciogli la copia' : 'Guarda senza invocare'}</button>
              </div>
              <p className="muted"><small>{why ?? (cd ? `${cd.max - cd.used} usi su ${cd.max}.` : '')}</small></p>
            </>
          )}
        </div>
        <Whisper on={on && settings.whispers} />
        <button className="link zitto" onClick={() => change({ whispers: !settings.whispers })}>{settings.whispers ? 'Zittisci la copia' : 'Lascia parlare la copia'}</button>
      </section>
      <div className="colonne">
        <ChannelPanel {...props} />
        <DomainFeatures {...props} />
        <InterventionPanel {...props} />
        <OtherResources {...props} />
      </div>
    </div>
  );
}
