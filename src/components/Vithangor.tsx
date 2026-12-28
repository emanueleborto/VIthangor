import { useEffect, useRef } from 'react';
import sprite from '../assets/vithangor.webp';
import { useStore } from '../state/store';
import { isStill } from './figure/motion';
import { mountRig } from './figure/gliecia';

const alt='Vithangor Moskar, nano di Gliecia dagli occhi grigi, con cappello piumato e poncho cremisi';
export function Vithangor({print=false}:{print?:boolean}){
  if(print)return <img className="p-portrait" src={sprite} alt={alt}/>;
  return <LivingSprite/>;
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
      if(!still&&now-prev<1000/30)return;
      prev=now;
      const warm=document.documentElement.dataset.scene==='noxis';
      const t=still?0:now/1000;
      const {kind,at}=reaction.current;
      const age=Math.max(0,(now-at)/1000);
      const pulse=(k:string,d:number)=>!still&&kind===k&&age<d?Math.sin(Math.PI*age/d):0;
      const cast=pulse('cast',1.18),hurt=pulse('hurt',.42),heal=pulse('heal',1.3);
      look+=.13*(dx-look);focus+=.13*(dy-focus);
      rig?.render(t,cast,hurt,heal,still?0:look,still?0:focus,Number(warm));
      ctx.clearRect(0,0,268,334);
      const x=Math.round(67+2*Math.sin(t*.99)),y=Math.round(145+4*Math.sin(t*2.35)-cast*18);
      const color=heal?'#6affe1':warm?'#ffac49':'#7fe4ff';
      const r=19+cast*34+heal*9;
      const glow=ctx.createRadialGradient(x,y,1,x,y,r);
      glow.addColorStop(0,color+'c0');glow.addColorStop(1,color+'00');
      ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
      for(let j=0;j<20;j++){
        const a=t*2.4+j*Math.PI/10;
        ctx.fillStyle=j%3?color:'#fff6cf';
        const ring=7+2*Math.sin(t*3)+cast*28;
        ctx.fillRect(Math.round(x+Math.cos(a)*ring),Math.round(y+Math.sin(a)*ring*.88),1,1);
      }
      ctx.fillStyle='#fffee2';ctx.fillRect(x-1,y-5,2,10);ctx.fillRect(x-4,y-1,8,2);
      for(let j=0;j<24;j++){
        const q=(j*.618+t*.6)%1;
        ctx.fillStyle=color;ctx.globalAlpha=1-q;
        ctx.fillRect(Math.floor(x+Math.sin(t*2+j*9)*(6+q*(14+cast*50))),Math.floor(y-q*(28+cast*60)),j%3?1:2,2);
      }
      if(heal){
        ctx.fillStyle='#8fffd3';ctx.globalAlpha=heal;
        for(let i=0;i<32;i++)ctx.fillRect(40+(i*83)%185,290-(i*41+t*95)%225,2,5);
      }
      ctx.globalAlpha=1;
    }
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
      alive=false;observer.disconnect();changes.disconnect();cancelAnimationFrame(raf);rig?.dispose();
      img.removeEventListener('load',load);
      canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',load);
      document.removeEventListener('pointermove',gaze);document.removeEventListener('pointerleave',reset);
      document.removeEventListener('visibilitychange',resume);media.removeEventListener('change',resume);
    };
  },[]);
  return <div ref={host} className="dwarf" role="img" aria-label={alt} onPointerDown={()=>{reaction.current={kind:'cast',at:performance.now()};}}>
    <img alt="" src={sprite} draggable={false}/>
    <canvas aria-hidden="true" width="268" height="334"/>
    <canvas aria-hidden="true" width="268" height="334"/>
  </div>;
}
