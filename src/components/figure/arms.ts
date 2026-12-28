// Orthographic camera. All joints in stage pixels, +z towards the player.
type Point=[number,number,number];
const ease=(t:number,a:number,b:number)=>{
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
export function drawArms(ctx:CanvasRenderingContext2D,img:HTMLImageElement,t:number,attack:number,guard:number,cast:number,hurt:number,heal:number,warm:boolean,body:boolean){
  const u=img.naturalWidth/550;
  const stamp=(x:number,y:number,w:number,h:number,l:number,top:number,s:number)=>
    ctx.drawImage(img,x*u,y*u,w*u,h*u,l,top,w*s,h*s);
  if(body)stamp(12,20,320,510,41,19.5,295/510);
  const cycle=t*1.61+.28*Math.sin(t*.8)+.22*Math.sin(t*.34);
  const breath=Math.sin(cycle)+.2*Math.sin(cycle*2-.7);
  const windup=ease(attack,0,.32)-ease(attack,.32,.54);
  const swing=ease(attack,.32,.55)-ease(attack,.59,1.08);
  const recoil=ease(attack,.53,.64)-ease(attack,.64,.92);
  const sway=2.7*Math.sin(t*.99)+Math.sin(t*2.15);
  const brace=Math.max(guard,hurt*.86);
  const back=cast*.8+brace;
  // The sleeve follows the wrist. The mace stays rigid relative to the grip.
  const wrist:Point=[75+sway+12*windup+27*swing-6*back,177-4*breath-37*windup+14*swing-10*cast,33+52*swing-13*windup];
  const angle=-.14+.034*Math.sin(t*1.49)-.26*windup+1.25*swing-.17*recoil+.13*cast;
  const depth=1+wrist[2]/260;
  ctx.save();
  ctx.translate(wrist[0],wrist[1]);
  ctx.scale(depth,depth);
  ctx.rotate(angle);
  ctx.scale(1,Math.cos(swing*.79));
  stamp(346,8,178,277,-54*.49,-174*.49,.49);
  ctx.restore();
  // Lift the shield while turning its face towards the camera.
  const shield:Point=[193+sway-51*brace-24*cast+6*swing,188-3*breath-43*brace-32*cast+5*hurt+2*Math.sin(cycle-.9),35+48*brace+22*cast];
  const [x,y,z]=shield;
  const size=1+z/235;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size*Math.cos(.32-.27*back+.08*Math.sin(t*1.6)),size);
  ctx.rotate(.045*Math.sin(cycle-.6)-.13*hurt+.08*swing);
  stamp(327,299,214,220,-107*.5,-110*.5,.5);
  ctx.restore();
  const power=Math.max(cast,heal);
  if(!power)return;
  const color=heal?'#6affe1':warm?'#ffac49':'#7fe4ff';
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.globalAlpha=power;
  const r=42+power*44;
  const glow=ctx.createRadialGradient(0,0,2,0,0,r);
  glow.addColorStop(0,'#fffde1');glow.addColorStop(.24,color+'ae');glow.addColorStop(1,color+'00');
  ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);
  for(let i=0;i<64;i++){
    const a=t*1.8+i*Math.PI/32;
    const ring=(i%2?34:49)*size+power*7;
    ctx.fillStyle=i%4?color:'#fff8ca';
    ctx.fillRect(Math.round(Math.cos(a)*ring),Math.round(Math.sin(a)*ring),2,i%4?2:4);
    if(i%2===0){
      const f=(t*.93+i*.618)%1;
      ctx.globalAlpha=power*(1-f);
      ctx.fillRect(Math.round(Math.cos(a)*45*f),Math.round(-f*106),2,3);
      ctx.globalAlpha=power;
    }
  }
  ctx.restore();
}
