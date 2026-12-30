// I filmati si guardano solo su richiesta: finché non li chiedi non si scarica nulla.
import { useState } from 'react';
import { filmAsset, SCENES, type SceneId } from './scenes';

export function Scene({ scene, title }: { scene: SceneId; title: string }) {
  const [on, play] = useState(false);
  const [failed, fail] = useState(false);
  const style = { objectPosition: SCENES[scene].at };
  return (
    <figure className="film-scene">
      {on && !failed
        ? <video ref={(v) => { if (v) v.muted = true; }} src={filmAsset(`${scene}.mp4`)} poster={filmAsset(`${scene}.webp`)} style={style} muted playsInline autoPlay loop controls aria-label={title} onError={() => fail(true)} />
        : <button type="button" onClick={() => { fail(false); play(true); }}><img src={filmAsset(`${scene}.webp`)} alt="" loading="lazy" style={style} /><span className="play-mark" aria-hidden="true" /><span className="play-label">{failed ? 'Il filmato non si carica. Riprova' : `Guarda: ${title}`}</span></button>}
    </figure>
  );
}
