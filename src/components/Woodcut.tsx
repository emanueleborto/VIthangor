import { createContext, useContext, useLayoutEffect, useState } from 'react';
import { Vithangor } from './Vithangor';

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
  const {scene}=useContext(SceneContext)!;
  if(print)return <Vithangor print/>;
  return <div className="stage">
    <svg aria-hidden="true" className="horizon" viewBox="0 0 200 100" preserveAspectRatio="none" shapeRendering="crispEdges">
      {scene==='gliecia'?<>
        <path fill="#344e69" d="M0 39l30-26 14 12 9-7 32 31 16-9 10 5 38-41 22 22 6-5 23 19V100H0z"/>
        <path fill="#8dabbd" d="M0 39l30-26 14 12 9-7 22 22-20-15-3 7-6-5-6 7-11-16-2 8-7-2zM111 45l38-41 22 22 6-5 23 19-24-13-8 9-7-13-11-11-7 18 2-14z"/>
        <path fill="#1d3049" d="M0 75l40-39 16 15 11-7 23 24 33-1 35-33 10 10 15-12 17 10v56H0z"/>
        <path fill="#101c30" d="M0 70h15V55h4V41h2v-6h2v6h3v14h9V43h3V33h2v10h4v11h3v8h22v-8h8v37H0zM122 91V73h27V60h13V45h4v-9h2v9h4v16h6V51h4v-5h2v5h5v15h11v25z"/>
        <path stroke="#e9b172" strokeDasharray="1 3" strokeWidth="2" d="M17 59h28M35 64h21M19 48h7M153 65h33M164 51h6"/>
      </>:<>
        <circle cx="100" cy="40" r="32" fill="#260f1b" stroke="#c67836"/>
        {[21,51,149,179].map(x=><g key={x} transform={'translate('+x+' 0)'}>
          <path fill="#25151f" d="M-5 0h10v70h4v10h-18V70h4z"/>
          <path fill="#643239" d="M-4 0h1v70h-1zM2 0h1v70H2zM-8 67H8v2H-8z"/>
          <path fill="#b85d36" d="M-6 67l2-5 1-7 3 6 3-10 3 16z"/>
          <path fill="#ffcc72" d="M-3 67l3-6 3 6z"/>
        </g>)}
      </>}
      <path fill="#0b101e" d="M0 84h36v-2h31v-2h66v2h31v2h36v16H0z"/>
      <path fill="#768399" d="M0 84h36v1H0zM36 82h31v1H36zM67 80h66v1H67zM133 82h31v1h-31zM164 84h36v1h-36z"/>
      <path fill="#293141" d="M42 89h23v1H42zM80 91h28v1H80zM116 88h38v1h-38zM125 94h10v1h-10z"/>
    </svg>
    <Vithangor/>
  </div>;
}
