import { useContext, useState } from 'react';
import { SceneContext, Woodcut } from './Woodcut';
import { Modal } from './ui';

const works = [
  { title: 'Il passo di Gliecia', poster: 'gliecia', film: 'gliecia', label: 'Film · 0:14',
    text: 'A Gliecia mi chiamavano il discepolo modello. Avevo imparato perfino quando abbassare gli occhi.' },
  { title: 'Sotto le maschere', poster: 'occhio', film: 'maschere', label: 'Film · 0:29',
    text: 'Quando mi cacciarono, provai a guardarmi nel ghiaccio. Per la prima volta non sapevo che faccia fare. Noxis era lì.' },
  { title: 'Il mantello cremisi', poster: 'studio', film: '', label: 'Tavola illustrata',
    text: 'La piuma si vede da mezzo miglio. Tutti ricordano il cappello. Quasi nessuno ricorda il mio viso.' },
];
const asset = (file:string) => (import.meta.env.MODE === 'branch' ? './public/' : import.meta.env.BASE_URL)+'storia/'+file;
const preference = 'vithangor:ritratto';

export function Chronicle({ journal = false }) {
  const {scene} = useContext(SceneContext)!;
  const [selected, select] = useState<number|null>(null);
  const [sprite, setSprite] = useState(()=>{
    try { return !journal && localStorage.getItem(preference)==='sprite'; } catch { return false; }
  });
  const [failed, fail] = useState(false);
  const current = selected===null ? null : works[selected];
  const index = scene==='gliecia'?0:1;
  function show(i:number) { fail(false); select(i); }
  function toggle() {
    setSprite(!sprite);
    try { localStorage.setItem(preference,sprite?'film':'sprite'); } catch { /* Solo per questa sessione */ }
  }
  return <>
    {journal ? <section className="folios" aria-label="Filmati e bozzetti">
      {works.map((work,i)=><button key={work.poster} onClick={()=>show(i)}>
        <img src={asset(work.poster+'.webp')} alt=""/>
        <small>{work.label}</small>{work.title}
      </button>)}
    </section> : <div className="effigy">
      {sprite ? <Woodcut/> : <button className="still" onClick={()=>show(index)} aria-label={'Guarda '+works[index].title}>
        <img key={scene} src={asset(works[index].poster==='gliecia'?'gliecia.webp':'maschere.webp')} alt=""/>
        <span>▶ &nbsp; {works[index].title}</span>
      </button>}
      <button className="swap" onClick={toggle}>{sprite?'Ritratto':'Pixel art'}</button>
    </div>}
    {current && <Modal wide open title={current.title} onClose={()=>select(null)}>
      <div className="cinema">
        {current.film ? failed ?
          <p>Filmato non disponibile. <button className="link" onClick={()=>fail(false)}>Riprova</button></p> :
          <video key={current.film} controls playsInline autoPlay aria-label={current.title}
            src={asset(current.film+'.mp4')} poster={asset(current.poster+'.webp')} onError={()=>fail(true)}/>
          : <a href={asset('studio.webp')} target="_blank" rel="noreferrer">
            <img src={asset('studio.webp')} alt="Vithangor, profilo, retro e dettagli del costume. Apri a dimensione originale"/>
          </a>}
        <p>«{current.text}»</p>
        <div className="row">{works.map((w,i)=><button key={w.poster} className={'btn small'+(i===selected?' primary':'')} aria-pressed={i===selected} onClick={()=>show(i)}>{w.title}</button>)}</div>
      </div>
    </Modal>}
  </>;
}
