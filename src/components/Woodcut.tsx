import { createContext, useContext, useRef, useLayoutEffect, useState } from 'react';
import { Vithangor } from './Vithangor';
import pass from '../assets/pass.webp';

const scenes = {gliecia: {label:'Gliecia'},noxis: {label:'Noxis'}};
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
  if(print)return <Vithangor print/>;
  return <div className="stage"><Pass/><Vithangor/></div>;
}

function Pass(){
  const ref=useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const canvas=ref.current!;
    const image=new Image();
    image.onload=()=>{
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
    };
    image.src=pass;
    return ()=>{image.onload=null;};
  },[]);
  return <canvas className="horizon" ref={ref} width={280} height={280} aria-hidden="true"/>;
}
