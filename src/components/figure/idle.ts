import { drawArms } from './arms';
import type { mountRig } from './gliecia';

type Rig=ReturnType<typeof mountRig>;
type Ctx=CanvasRenderingContext2D;
const ease=(t:number,a:number,b:number)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
const scenes=[
  ['Pipa',9],['Duplicato',11],['Vedetta',5],['Lanterna',7],['Moneta',6],['Breviario',6]
] as const;
const lines=[
  ['«Ci hanno creduto?»','«Io quasi.»','«Stai migliorando.»'],
  ['«Chi dei due prega?»','«Oggi tocca a te.»','«Noxis lo saprà?»'],
  ['«Mi fido di te.»','«Dovresti conoscerti meglio.»','«Appunto.»'],
];
function light(c:Ctx,x:number,y:number,r:number,color:string,power:number){
  c.save();
  c.globalAlpha*=power;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  c.restore();
}

// Time is advanced only while Gioco is visible. This timeline never edits the sheet.
export function idleDirector(box:HTMLElement,body:HTMLCanvasElement,c:Ctx,img:HTMLImageElement,props:HTMLImageElement,caption:HTMLElement){
  let index=-1,elapsed=0,wait=4,dialogue=-1,manual=false;
  function next(){
    index=(index+1)%scenes.length;
    if(index===1)dialogue=(dialogue+1)%lines.length;
    elapsed=0;wait=0;
  }
  function clear(){
    if(box.dataset.idle){delete box.dataset.idle;caption.textContent='';}
  }
  function step(dt:number,enabled:boolean,rig:Rig,t:number,warm:boolean){
    if(!enabled||!props.naturalWidth||!img.naturalWidth){
      if(manual)wait=4;
      if(box.dataset.idle)wait=8;
      manual=false;clear();return false;
    }
    if(manual){manual=false;next();}
    if(wait>0){
      wait-=dt;
      if(wait>0)return false;
      next();
    }
    elapsed+=dt;
    const [label,duration]=scenes[index];
    if(elapsed>=duration){wait=7+Math.random()*7;clear();return false;}
    if(box.dataset.idle!==label)box.dataset.idle=label;
    const a=elapsed;
    const fade=ease(a,0,.62)*ease(duration-a,0,.62);
    const show=ease(a,.29,1.05)*ease(duration-a,.29,1.05);
    const lift=(1-show)*68;
    const bob=Math.sin(t*1.6);
    const talk=index===1;
    const scan=ease(a,.4,1)-2*ease(a,1.95,2.52)+ease(a,3.8,4.5);
    const glance=[-.62,1,scan,scan,-.61,.55][index]*show;
    const tilt=[.56,0,-.16,.22,-.4,.95][index]*show;
    const say=talk&&a>1.3&&a<9.5?Math.min(2,Math.floor((a-1.3)/2.75)):-1;
    const phrase=say<0?'':lines[dialogue][say];
    if(caption.textContent!==phrase){
      caption.textContent=phrase;
      caption.dataset.speaker=say===1?'copy':'self';
    }
    function actor(copy:boolean){
      const adjusted=copy?t+1.53:t;
      const nod=talk&&say>=0&&copy===(say===1)?.46*Math.sin(a*8):0;
      rig?.render(adjusted,0,0,0,glance,tilt+nod,Number(warm),0,0);
      if(rig)c.drawImage(body,0,0);
      else c.drawImage(img,12*img.naturalWidth/550,20*img.naturalWidth/550,320*img.naturalWidth/550,510*img.naturalWidth/550,41,19.5,185,295);
      if(!copy&&(fade<1||index===2)){
        c.save();c.globalAlpha*=index===2?1:1-fade;
        c.translate(0,index===2?0:38*fade);
        drawArms(c,img,t,-1,0,0,0,0,warm,false);c.restore();
      }
    }
    // Props pivot at the wrist in the atlas. Positive offsets extend toward the viewer.
    function prop(i:number,x:number,y:number,s:number,rot=0,flip=false){
      c.save();c.globalAlpha*=show;c.translate(x,y+lift);c.rotate(rot);
      c.scale(flip?-s:s,s);
      c.drawImage(props,i%3*512,Math.floor(i/3)*512,512,512,-100,-150,200,300);
      c.restore();
    }
    if(talk){
      const split=ease(a,.18,1.38)*ease(duration-a,.18,1.38);
      for(const copy of [true,false]){
        c.save();
        const scale=1-.39*split;
        c.translate(134+(copy?65:-65)*split,314);
        c.scale(copy?-scale:scale,scale);c.translate(-134,-314);
        if(copy){
          c.globalAlpha=.78*split;
          light(c,134,176,154,'#87dfff',.82);
        }
        actor(copy);
        if((say===1)===copy&&say>=0)prop(say===2?2:4,177,170+5*Math.sin(a*6),.55,.14*Math.sin(a*6),say===2);
        else prop(3,106,185,.48);
        c.restore();
      }
      for(let j=0;j<34;j++){
        c.fillStyle='#b9eaff';c.globalAlpha=split*.75;
        c.fillRect(196+Math.round(Math.sin(j*23+t)*58),304-Math.round((j*37+t*54)%187),2,2);
      }
      c.globalAlpha=1;
    }else{
      actor(false);
      if(index===0){
        const draw=ease(a,.9,1.8)*ease(8.7-a,.4,1.3);
        const x=96+13*draw+1.7*Math.sin(t*.99),y=190-35*draw-2*bob;
        prop(0,x,y,.55,-.03);
        const match=ease(a,1.45,2.42)*ease(4.05-a,0,.95);
        if(match>0){
          c.save();c.globalAlpha=match;
          prop(1,x+8+86*(1-match),y-6+69*(1-match),.47,-.07);
          c.restore();
          light(c,x-21,y-38,58,'#ffb44d',match*(.58+.1*Math.sin(t*28)));
        }
        if(a>2.32){
          const puff=.5+.5*Math.sin((a-2.32)*3.25);
          light(c,x-21,y-35,14,'#ff772c',show*(.48+.5*puff));
          for(let j=0;j<92;j++){
            const q=(j*.618+a*.41)%1;
            if(q>(a-2.32)*.65)continue;
            const size=2+Math.floor(q*5);
            c.globalAlpha=show*(1-q)*(.25+.26*puff);
            c.fillStyle=j%3?'#dce6ee':'#a9bed3';
            c.fillRect(Math.round(x-22+Math.sin(11*q-t*1.7)*(3+q*7)-q*21+Math.cos(j)*q*8),Math.round(y-38-q*95),size,size);
          }
          c.globalAlpha=1;
        }
      }
      if(index===3){
        const x=84+Math.sin(a*2.7)*7,y=200-22*show+5*bob;
        prop(5,x,y,.68,.12*Math.sin(a*2.7));
        light(c,x,y+34,99,'#ffb348',show*(.55+.05*Math.sin(t*13)));
      }
      if(index===4){
        const q=((a+.2)%1.66)/1.66;
        const arc=4*q*(1-q);
        prop(2,83,179+10*Math.cos(q*2*Math.PI),.55,.13*Math.sin(q*2*Math.PI));
        c.save();c.globalAlpha=show;c.translate(72+12*Math.sin(q*Math.PI),165-arc*99+lift);
        c.scale(Math.max(.15,Math.abs(Math.cos(q*15.708))),1);
        c.fillStyle='#804322';c.fillRect(-8,-7,16,15);
        c.fillStyle='#efb14d';c.fillRect(-6,-8,12,14);c.fillStyle='#fff0a1';c.fillRect(-4,-6,6,3);c.restore();
      }
      if(index===5){
        prop(3,162,165+3*bob,.55,-.12);
        prop(4,107,185+7*Math.sin(a*3),.42,-.45+.13*Math.cos(a*3));
      }
    }
    return true;
  }
  return {step,next:()=>{manual=true;wait=0;}};
}
