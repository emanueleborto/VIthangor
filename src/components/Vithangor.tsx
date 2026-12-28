import { useEffect, useRef } from 'react';
import { drawArms } from './figure/arms';
import { idleDirector } from './figure/idle';
import equipment from '../assets/rituali.webp';
import sprite from '../assets/vithangor.webp';
import { useStore } from '../state/store';
import { isStill } from './figure/motion';
import { mountRig } from './figure/gliecia';

const alt='Vithangor Moskar, nano di Gliecia dagli occhi grigi, con berretto e poncho bordeaux, mazza e scudo';
export function Vithangor({print=false}:{print?:boolean}){
  if(print)return <Portrait/>;
  return <LivingSprite/>;
}

function Portrait(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const img=new Image();
    img.onload=()=>{
      const ctx=ref.current?.getContext('2d');
      if(ctx)drawArms(ctx,img,0,-1,0,0,0,0,false,true);
    };
    img.src=sprite;
    return ()=>{img.onload=null;};
  },[]);
  return <canvas ref={ref} width={268} height={334} className="p-portrait" aria-label={alt}/>;
}

function LivingSprite(){
  const {active}=useStore();
  const host=useRef<HTMLDivElement>(null);
  const reaction=useRef({at:-5000,kind:''});
  const hp=active?.state.hpCurrent??0;
  const event=active?.log[0];
  const last=useRef({hp,id:event?.id});
  useEffect(()=>{
    if(last.current.id!==event?.id){
      const kind=last.current.hp>hp?'hurt':last.current.hp<hp||event?.type==='rest'?'heal':
        event?.type==='spell'||event?.type==='feature'?'cast':'';
      if(kind)reaction.current={kind,at:performance.now()};
      last.current={hp,id:event?.id};
    }
  },[hp,event]);

  useEffect(()=>{
    const box=host.current!;
    const img=box.querySelector('img')!;
    const [canvas,fx]=box.querySelectorAll('canvas');
    const ctx=fx.getContext('2d')!;
    const props=new Image();
    props.src=equipment;
    const director=idleDirector(box,canvas,ctx,img,props,box.parentElement!.querySelector<HTMLElement>('.duet')!);
    const skip=()=>{reaction.current={at:-5000,kind:''};director.next();};
    box.addEventListener('idle-next',skip);
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let rig:ReturnType<typeof mountRig>,alive=true,visible=false,raf=0,prev=0;
    let look=0,focus=0,dx=0,dy=0;
    function load(){
      if(!alive||rig)return;
      try{rig=mountRig(canvas,img);}catch(error){console.warn(error);box.dataset.mode='still';}
      if(rig)box.dataset.mode='rig';
      resume();
    }
    function draw(now:number){
      raf=0;
      if(!alive||document.hidden||!visible)return;
      const still=isStill();
      if(!still)raf=requestAnimationFrame(draw);
      if(!still&&now-prev<1000/60)return;
      const dt=prev<0?0:Math.min(.1,(now-prev)/1000);
      prev=now;
      const warm=document.documentElement.dataset.scene==='noxis';
      const t=still?0:now/1000;
      const {kind,at}=reaction.current;
      const age=Math.max(0,(now-at)/1000);
      const pulse=(k:string,d:number)=>!still&&kind===k&&age<d?Math.sin(Math.PI*age/d):0;
      const cast=pulse('cast',1.18),hurt=pulse('hurt',.69),heal=pulse('heal',1.3);
      look+=.13*(dx-look);focus+=.13*(dy-focus);
      const attack=kind==='attack'&&!still?age:-1;
      const guard=pulse('guard',1.05);
      const strike=attack<0?0:pulse('attack',1.08)*Math.tanh((age-.34)*9);
      ctx.clearRect(0,0,268,334);
      const resting=!still&&age>4&&!box.hasAttribute('data-down')&&!!box.closest('.in-panoramica');
      if(director.step(dt,resting,rig,t,warm))return;
      rig?.render(t,cast,hurt,heal,still?0:look,still?0:focus,Number(warm),strike,guard);
      if(img.naturalWidth)drawArms(ctx,img,t,attack,guard,cast,hurt,heal,warm,!rig);
    }
    const pose=(e:Event)=>{reaction.current={kind:(e as CustomEvent<string>).detail,at:performance.now()};};
    window.addEventListener('vithangor-pose',pose);
    function resume(){
      cancelAnimationFrame(raf);prev=-100;
      draw(performance.now());
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume();});
    observer.observe(box);
    const changes=new MutationObserver(resume);
    changes.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion','data-scene']});
    const gaze=(e:PointerEvent)=>{
      if(!visible||isStill()||e.pointerType==='touch')return;
      const rect=box.getBoundingClientRect();
      dx=Math.tanh((e.clientX-rect.x-rect.width*.5)/260);
      dy=Math.tanh((e.clientY-rect.y-rect.height*.25)/310);
    };
    const reset=()=>{dx=dy=0;};
    const lost=(e:Event)=>{e.preventDefault();delete box.dataset.mode;rig=undefined;};
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',load);
    document.addEventListener('pointermove',gaze);document.addEventListener('pointerleave',reset);
    document.addEventListener('visibilitychange',resume);media.addEventListener('change',resume);
    if(img.complete&&img.naturalWidth)load();else img.addEventListener('load',load);
    return ()=>{
      box.removeEventListener('idle-next',skip);window.removeEventListener('vithangor-pose',pose);alive=false;observer.disconnect();changes.disconnect();cancelAnimationFrame(raf);rig?.dispose();
      img.removeEventListener('load',load);
      canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',load);
      document.removeEventListener('pointermove',gaze);document.removeEventListener('pointerleave',reset);
      document.removeEventListener('visibilitychange',resume);media.removeEventListener('change',resume);
    };
  },[]);
  return <><div data-down={hp<=0?true:undefined} ref={host} className="dwarf" role="img" aria-label={alt} onPointerDown={e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width;
    reaction.current={kind:x<.38?'attack':x>.62?'guard':'cast',at:performance.now()};
  }}>
    <img hidden alt="" src={sprite} draggable={false}/>
    <canvas aria-hidden="true" width="268" height="334"/>
    <canvas aria-hidden="true" width="268" height="334"/>
  </div>
    <div className="duet" aria-hidden="true"/>
    {hp>0&&<button type="button" className="idle-next" aria-label="Scena successiva" title="Scena successiva · solo animazione" onClick={()=>host.current?.dispatchEvent(new Event('idle-next'))}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" width="19" height="19" aria-hidden="true"><path d="M5 5l10 7-10 7zM18 5v14"/></svg>
    </button>}</>;
}
