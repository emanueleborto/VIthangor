// Orthographic relief rig. Coordinates in the 472 × 590 character design space.
// The boot contacts are fixed. Separate joints drive the hand, shoulders and head.
const vertex = `
attribute vec2 uv;
varying vec2 tex;
uniform float time,casting,hurt,look,focus;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float bell(vec2 p,vec2 origin,vec2 radius){
  vec2 q=(p-origin)/radius;
  return 1.-smoothstep(.15,1.,dot(q,q));
}
void main(){
  vec2 rest=uv*vec2(472.,590.);
  float x=rest.x,y=rest.y;
  float chest=bell(rest,vec2(236.,262.),vec2(230.,248.));
  float head=1.-smoothstep(148.,195.,y);
  float palm=bell(rest,vec2(93.,308.),vec2(109.,105.));
  float fist=bell(rest,vec2(400.,420.),vec2(86.,115.));
  float hem=smoothstep(320.,450.,y)*(1.-smoothstep(485.,530.,y));
  float feather=smoothstep(305.,402.,x)*(1.-smoothstep(45.,85.,y));
  float cycle=time*1.61+.28*sin(time*.8)+.22*sin(time*.34);
  float inhale=sin(cycle)+.2*sin(cycle*2.-.7);
  float sway=sin(time*.99)+.4*sin(time*2.15);
  float gust=.58+.27*sin(time*.83)+.14*sin(time*1.4);
  float wind=gust*(sin(time*2.9-y*.019)+.6*sin(time*4.8+x*.025));
  float depth=chest*63.+palm*112.+head*55.+fist*34.;
  vec3 p=vec3(rest,depth);
  // Sternum and shoulders lift while the weight transfers between the legs.
  float spine=1.-smoothstep(320.,545.,y);
  p.yz=rot((.056*inhale+.045*casting)*spine)*(p.yz-vec2(380.,0.))+vec2(380.,0.);
  p.xz=rot(spine*(.038*sway-.17*hurt))*(p.xz-vec2(236.,0.))+vec2(236.,0.);
  p.x+=spine*(3.*sway+10.*hurt);
  p.y+=spine*11.*hurt;
  p.xy=rot(head*(.017*sway-.045*casting+.055*hurt))*(p.xy-vec2(236.,162.))+vec2(236.,162.);
  p.xz=rot(head*(.05*sin(time*.78)+.12*look))*(p.xz-vec2(236.,0.))+vec2(236.,0.);
  p.yz=rot(head*(.038*sin(time*1.7-.58)+.11*focus))*(p.yz-vec2(160.,0.))+vec2(160.,0.);
  // Elbow flexion and opposing motion of the resting fist.
  p.yz=rot(palm*(.025*sin(cycle-.9)+.012*sin(time*2.25)+.14*casting))*(p.yz-vec2(332.,24.))+vec2(332.,24.);
  p.x+=fist*3.5*sin(time*1.7-.6);
  p.y+=fist*4.*sin(time*1.74+.4);
  p.x+=hem*(wind*3.+casting*5.)+feather*wind*3.;
  p.y+=feather*(wind*6.+4.*casting)+hem*sin(x*.053+time*3.)*2.;
  p.x+=chest*(x-236.)*.014*inhale;
  tex=rest;
  gl_Position=vec4((p.x-236.)/268.,(295.-p.y)/334.,-p.z/350.,1.);
}`;
const fragment = `
precision highp float;
varying vec2 tex;
uniform sampler2D skin;
uniform float time,casting,hurt,look,focus,heal,warm;
void main(){
  vec2 uv=tex/vec2(472.,590.);
  vec4 base=texture2D(skin,uv);
  if(base.a<.02)discard;
  float lid=min(abs(mod(time,4.7)-2.3),abs(mod(time,7.9)-6.65));
  float blink=1.-smoothstep(.045,.128,lid);
  float side=step(241.,tex.x);
  vec2 eye=tex-mix(vec2(215.,129.),vec2(266.,128.),side);
  eye.y+=mix(-.13,.13,side)*eye.x;
  vec2 radius=vec2(9.,3.2);
  if(length(eye/radius)<1.){
    vec2 iris=eye-vec2(look*2.,focus*1.4);
    vec3 col=vec3(.86,.87,.85);
    if(length(iris)<3.8)col=vec3(.43,.49,.53);
    if(length(iris)<2.)col=vec3(.075,.08,.105);
    if(length(iris+vec2(1.2,1.3))<1.1)col=vec3(1.);
    if(eye.y < -3.2+blink*6.6)col=vec3(.28,.11,.08);
    base.rgb=col;
  }
  float glow=1.-smoothstep(0.,126.,distance(tex,vec2(102.,258.)));
  base.rgb+=mix(vec3(.16,.68,1.),vec3(1.,.43,.09),warm)*glow*(.17+.08*sin(time*3.)+casting*.9);
  base.rgb+=hurt*vec3(.46,.005,.01)+heal*vec3(.04,.44,.28);
  gl_FragColor=base;
}`;

export function mountRig(canvas:HTMLCanvasElement,image:HTMLImageElement){
  const gl=canvas.getContext('webgl',{antialias:false,premultipliedAlpha:false,alpha:true});
  if(!gl)return;
  const program=gl.createProgram()!;
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(kind)!;
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)??'shader');
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'link');
  gl.useProgram(program);
  const pts:number[]=[],tri:number[]=[];
  const w=76,h=96;
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
    pts.push(x/w,y/h);
    const i=y*(w+1)+x;
    if(x<w&&y<h)tri.push(i,i+1,i+w+1,i+1,i+w+2,i+w+1);
  }
  const pos=gl.createBuffer(),indices=gl.createBuffer(),texture=gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER,pos);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'uv');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  const uniforms=['time','casting','hurt','heal','look','focus','warm'].map(k=>gl.getUniformLocation(program,k));
  return {
    render(...values:number[]){
      gl.clear(gl.COLOR_BUFFER_BIT);
      uniforms.forEach((u,i)=>gl.uniform1f(u,values[i]));
      gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0);
    },
    dispose(){gl.deleteBuffer(pos);gl.deleteBuffer(indices);gl.deleteTexture(texture);gl.deleteProgram(program);},
  };
}
