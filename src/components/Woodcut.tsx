import { createContext, useContext, useLayoutEffect, useState } from 'react';
import pass from '../assets/gliecia.webp';
import sanctuary from '../assets/noxis.webp';

const scenes = {
  gliecia: {label:'Gliecia',src:pass,alt:'Vithangor al passo di Gliecia, con il libro di preghiere chiuso.'},
  noxis: {label:'Noxis',src:sanctuary,alt:'Vithangor nel santuario di Noxis a lume di candela.'},
};
type SceneId=keyof typeof scenes;
const key='vithangor:paesaggio';
export function useSettingArt(){
  const [scene,select]=useState<SceneId>(()=>{
    try{return localStorage.getItem(key)==='noxis'?'noxis':'gliecia';}catch{return 'gliecia';}
  });
  useLayoutEffect(()=>{
    document.documentElement.dataset.scene=scene;
    try{localStorage.setItem(key,scene);}catch{/* Sessione senza persistenza. */}
  },[scene]);
  return {scene,select};
}
export const SceneContext=createContext<ReturnType<typeof useSettingArt> | null>(null);
export function SceneSwitch(){
  const {scene,select}=useContext(SceneContext)!;
  return <div className="scene-switch" role="group" aria-label="Stile della scheda">
    {(Object.keys(scenes) as SceneId[]).map(id=><button key={id} type="button" aria-pressed={scene===id} onClick={()=>select(id)}>{scenes[id].label}</button>)}
  </div>;
}
export function Woodcut({print=false}:{print?:boolean}){
  const {scene}=useContext(SceneContext)!;
  const {src,alt}=scenes[scene];
  return <img key={scene} className={print?'p-portrait':'woodcut'} src={src} alt={alt} draggable={false}/>;
}
