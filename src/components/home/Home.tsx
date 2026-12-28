// Home: la sala dell'Archivio. Il personaggio attivo è lì, vivo, davanti al rosone di Noxis.
import { useStore } from '../../state/store';
import { continueRoute, formatRoute, navigate } from '../../state/router';
import { derive } from '../../rules/engine';
import { isPlayable } from '../../rules/validation';
import { speciesById, subclassById } from '../../data';
import { Icon } from '../art/Icon';
import { Scene } from '../figure/Scene';
import { Portrait } from '../portrait/Portrait';
import { MaskPicker } from '../sheet/Sheet';
import type { Character } from '../../types';

const playable = (c: Character) => isPlayable(c).ok;
const when = (ts: number) => new Date(ts).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function lastSession(c: Character): number | null {
  const play = c.log.find((e) => e.type !== 'note');
  return play ? play.ts : null;
}

export function EmptyArchive() {
  const { create } = useStore();
  const start = (kind: 'blank' | 'vithangor') => { const c = create(kind); navigate({ name: 'builder', id: c.id, step: 0 }); };
  return (
    <main className="home">
      <Scene className="scena-home vuota">
        <div className="home-id">
          <h1 className="home-name">L'archivio è vuoto</h1>
          <p className="home-testo">Il basamento aspetta qualcuno. Il Builder ti guida in dieci passaggi e salva tutto su questo dispositivo.</p>
          <div className="home-actions">
            <button className="btn primary big" onClick={() => start('blank')}><Icon name="piu" size={18} />Crea un personaggio</button>
            <button className="btn big" onClick={() => start('vithangor')}><Icon name="panoramica" size={20} />Parti da Vithangor Moskar</button>
          </div>
          <a href="#/archivio">Hai un file JSON? Importalo dall'archivio</a>
        </div>
      </Scene>
    </main>
  );
}

export function Home() {
  const { lib, active, create, updateById } = useStore();
  if (lib.characters.length === 0) return <EmptyArchive />;
  const c = active ?? [...lib.characters].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const d = derive(c);
  const { ok: ready, missing } = isPlayable(c);
  const sc = subclassById(c.subclassId);
  const session = lastSession(c);
  const hp = Math.min(c.state.hpCurrent, d.hpMax);
  const recent = [...lib.characters].sort((a, b) => b.updatedAt - a.updatedAt).filter((x) => x.id !== c.id).slice(0, 6);
  return (
    <main className="home">
      <Scene key={c.id} c={c} d={ready ? d : { ...d, hpMax: 0 }} className="scena-home">
        <section className="home-id" aria-labelledby="home-name">
          <h1 id="home-name" className="home-name">{c.name}</h1>
          <p className="home-class">Chierico{sc && d.level >= 3 ? `, ${sc.name.it}` : ''}</p>
          <dl className="facts">
            <div><dt><Icon name="livello" size={18} />Livello</dt><dd>{d.level}</dd></div>
            <div><dt><Icon name="pf" size={18} />{ready ? 'PF' : 'PF massimi'}</dt><dd>{ready ? <>{hp}<small>/{d.hpMax}</small></> : d.hpMax}</dd></div>
            <div><dt><Icon name="ca" size={18} />CA</dt><dd>{d.ac}</dd></div>
            <div><dt><Icon name="specie" size={18} />Specie</dt><dd className="testo">{speciesById(c.speciesId).name.it}</dd></div>
          </dl>
          <div className="home-actions">
            <button className="btn primary big" onClick={() => navigate(continueRoute(c, playable))}>{ready ? 'Continua' : 'Continua la creazione'}<Icon name="avanti" size={18} /></button>
            <button className="btn big" onClick={() => { const n = create('blank'); navigate({ name: 'builder', id: n.id, step: 0 }); }}><Icon name="piu" size={18} />Nuovo personaggio</button>
          </div>
          <p className={`status-line ${ready ? 'ready' : ''}`}>
            <Icon name={ready ? 'spunta' : 'attenzione'} size={16} />
            {ready ? (session ? `Pronto per giocare. Ultima azione: ${when(session)}.` : `Pronto per giocare. Ultima modifica: ${when(c.updatedAt)}.`)
              : `Da completare: ${missing.map((m) => m.title).join(', ')}.`}
          </p>
        </section>
        <MaskPicker c={c} set={(fn) => updateById(c.id, fn)} />
      </Scene>

      {recent.length > 0 && (
        <section className="recent" aria-labelledby="recent-h">
          <div className="row between">
            <h2 id="recent-h">Altri personaggi</h2>
            <a href="#/archivio">Gestisci l'archivio</a>
          </div>
          <div className="recent-list">
            {recent.map((x) => {
              const dx = derive(x);
              return (
                <a key={x.id} className="char-card" href={formatRoute(continueRoute(x, playable))}>
                  <figure className="ritratto ritratto-riga"><Portrait portrait={x.portrait} name={x.name} /></figure>
                  <span className="grow"><strong>{x.name}</strong><small>Chierico {dx.level}, {speciesById(x.speciesId).name.it.toLowerCase()}{playable(x) ? '' : ', da completare'}</small></span>
                  <Icon name="avanti" size={18} />
                </a>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
