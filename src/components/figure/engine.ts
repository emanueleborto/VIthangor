/**
 * Il teatro di Vithangor: un piccolo renderer WebGL2 scritto apposta per questa figura.
 * La luce è già cotta nei vertici (Blender/Cycles); qui si muovono le ossa e si aggiungono
 * solo le luci di gioco: cristallo, bordo, lampi, anello della vita.
 */
import type { MaskId } from '../../types'
export type FigureEvent = 'danno' | 'cura' | 'temporanei' | 'lancio' | 'potere' | 'livello' | 'riposo-breve' | 'riposo-lungo' | 'ispirazione' | 'critico' | 'fallimento'
export type FigureLife = 'in-piedi' | 'a-terra' | 'morto'
export interface FigureState {
  hp: number
  temp: number
  life: FigureLife
  mask: MaskId
  double: boolean
  inspired: boolean
}
/** «scena»: come l'intera, con margine per doppio e scintille (combacia con sala.webp). */
export type Framing = 'intera' | 'busto' | 'scena'

interface Model {
  head: {
    lo: number[]; hi: number[]; verts: number; tris: number
    bones: { n: string; a: number; b: number }[]
    piv: Record<string, number[]>
    headAxisX: number[]; headAxisZ: number[]; maskRot: number[]; maskScale: number; lid: number; ring: number
  }
  data: string
}

type M4 = Float32Array
type V3 = [number, number, number]

const ident = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
const at = (m: M4, p: V3): V3 => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]
function move(x: number, y: number, z: number): M4 { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m }
function turn(axis: V3, a: number): M4 {
  const l = Math.hypot(...axis) || 1, x = axis[0] / l, y = axis[1] / l, z = axis[2] / l, c = Math.cos(a), s = Math.sin(a), t = 1 - c
  return new Float32Array([c + x * x * t, y * x * t + z * s, z * x * t - y * s, 0, x * y * t - z * s, c + y * y * t, z * y * t + x * s, 0, x * z * t + y * s, y * z * t - x * s, c + z * z * t, 0, 0, 0, 0, 1])
}
const around = (p: V3, m: M4): M4 => mul(move(...p), mul(m, move(-p[0], -p[1], -p[2])))
function stretch(x: number, y: number, z: number): M4 { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x) }

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aCol; layout(location=2) in float aSway;
uniform mat4 uVP, uM; uniform vec3 uLo, uRange; uniform float uTime, uWind, uGust;
out vec3 vP; out vec3 vC; out float vS;
void main(){
  vec3 p = uLo + aPos * uRange;
  float w = aSway * uWind;
  p.x += w * (sin(uTime*1.3 + p.x*3. + p.z*2.)*.012 + uGust*.05);
  p.y += w * (sin(uTime*1.05 + p.x*5.)*.014 + abs(uGust)*.02);
  vec4 q = uM * vec4(p, 1.);
  vP = q.xyz; vC = aCol; vS = aSway;
  gl_Position = uVP * q;
}`
const FS = `#version 300 es
precision highp float;
in vec3 vP; in vec3 vC; in float vS; out vec4 o;
uniform vec3 uEye, uLight, uLightCol, uRim, uFlash; uniform float uFlashK, uGrey, uDim, uRing, uHp, uTemp, uAlpha, uGlow, uCrystal, uTime; uniform vec3 uTint;
void main(){
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  vec3 v = normalize(uEye - vP);
  if (dot(n, v) < 0.) n = -n;
  vec3 c = vC;
  if (uRing > .5) {
    float lit = step(vS + .001, uHp);
    float t = step(vS + .001, uTemp);
    vec3 warm = mix(vec3(.80,.27,.22), vec3(.93,.66,.34), smoothstep(.22,.5,uHp));
    float pulse = uHp < .25 ? .72 + .28*sin(uTime*3.2) : 1.;
    c = mix(vec3(.10,.095,.10), warm*pulse, lit);
    c = mix(c, vec3(.36,.68,.64), t);
    o = vec4(c*uDim*uAlpha, uAlpha); return;
  }
  vec3 L = uLight - vP; float d2 = dot(L,L); L = L/sqrt(d2);
  c += (vC*.85 + .10) * uLightCol * (max(dot(n,L),0.) + .18) / (.25 + 3.2*d2);
  c += vC * uCrystal * uGlow;
  float f = pow(1. - max(dot(n,v),0.), 2.2);
  c += uRim * f;
  c = mix(c, uFlash, uFlashK * (.25 + .75*f));
  float g = dot(c, vec3(.3,.59,.11));
  c = mix(c, vec3(g)*vec3(.93,.97,1.06), uGrey);
  c = min(c * uDim * uTint, vec3(.985));
  o = vec4(c*uAlpha, uAlpha);
}`
const PVS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform mat4 uVP; uniform float uH; out vec4 vCol; out float vR;
void main(){ gl_Position = uVP * vec4(aA.xyz,1.); gl_PointSize = aA.w * uH / gl_Position.w; vCol = vec4(aB.rgb, 1.); vR = aB.a; }`
const PFS = `#version 300 es
precision highp float; in vec4 vCol; in float vR; out vec4 o;
void main(){ vec2 p = gl_PointCoord*2.-1.; float c=cos(vR), s=sin(vR); p = mat2(c,-s,s,c)*p; float d = abs(p.x)*1.7+abs(p.y); float a = smoothstep(1.,.82,d); float lit = p.x*p.y > 0. ? 1. : .72; o = vec4(vCol.rgb*lit*a, 0.); }`

interface Particle { p: V3; v: V3; s: number; r: number; w: number; c: V3; t: number; life: number }

async function unpack(model: Model) {
  const bin = Uint8Array.from(atob(model.data), (c) => c.charCodeAt(0))
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buf = await new Response(stream).arrayBuffer()
  const { verts, tris } = model.head, n = tris * 3
  const pos = new Uint16Array(buf, 0, verts * 3)
  const idx = new Uint16Array(buf, verts * 6, n)
  const col = new Uint8Array(buf, verts * 6 + n * 2, n * 3)
  const sway = new Uint8Array(buf, verts * 6 + n * 5, n)
  const STRIDE = 12, out = new ArrayBuffer(n * STRIDE), u16 = new Uint16Array(out), u8 = new Uint8Array(out)
  for (let i = 0; i < n; i++) {
    const k = idx[i], o = i * STRIDE
    u16[o / 2] = pos[k]; u16[o / 2 + 1] = pos[k + verts]; u16[o / 2 + 2] = pos[k + verts * 2]
    u8[o + 6] = col[i]; u8[o + 7] = col[i + n]; u8[o + 8] = col[i + n * 2]; u8[o + 9] = sway[i]
  }
  return out
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(t)!
    gl.shaderSource(sh, s); gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader')
    gl.attachShader(p, sh)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
  const u: Record<string, WebGLUniformLocation | null> = {}
  const k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < k; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name] = gl.getUniformLocation(p, a.name) }
  return { p, u }
}

/** Una molla smorzata: tutto ciò che segue la testa o il mantello passa da qui. */
class Spring {
  x = 0
  v = 0
  to = 0
  k: number
  d: number
  constructor(k = 60, d = 11) { this.k = k; this.d = d }
  step(dt: number) { this.v += (this.k * (this.to - this.x) - this.d * this.v) * dt; this.x += this.v * dt }
  snap() { this.x = this.to; this.v = 0 }
}

const TONE: Record<FigureEvent, { flash: V3; k: number; dur: number }> = {
  danno: { flash: [.86, .24, .20], k: .85, dur: .75 },
  cura: { flash: [1, .82, .52], k: .55, dur: 1.3 },
  temporanei: { flash: [.45, .84, .78], k: .55, dur: 1.1 },
  lancio: { flash: [.62, .45, 1], k: .35, dur: 1.5 },
  potere: { flash: [1, .86, .56], k: .4, dur: 1.5 },
  livello: { flash: [1, .85, .52], k: .7, dur: 2.4 },
  'riposo-breve': { flash: [1, .66, .34], k: .32, dur: 1.8 },
  'riposo-lungo': { flash: [.5, .56, .95], k: .3, dur: 3.2 },
  ispirazione: { flash: [1, .84, .48], k: .5, dur: 1.4 },
  critico: { flash: [1, .86, .5], k: .6, dur: 1.4 },
  fallimento: { flash: [.55, .14, .14], k: .5, dur: 1.1 },
}

export class FigureEngine {
  private gl: WebGL2RenderingContext
  private main; private parts; private vao; private pvao; private pbuf
  private raf = 0
  private last = 0
  private time = Math.random() * 20
  private alive = true
  private running = false
  private state: FigureState
  private hp = new Spring(26, 9)
  private temp = new Spring(26, 9)
  private yaw = new Spring(70, 14)
  private headYaw = new Spring(42, 11)
  private headPitch = new Spring(42, 11)
  private eyeX = new Spring(140, 22)
  private eyeZ = new Spring(140, 22)
  private braid = new Spring(30, 3.4)
  private gust = new Spring(16, 4)
  private recoil = new Spring(120, 13)
  private grey = new Spring(14, 7)
  private slump = new Spring(12, 6)
  private double = new Spring(18, 8)
  private arm = new Spring(40, 11)
  private wear = 0
  private wearTo = 0
  private shown: Exclude<MaskId, 'volto'> = 'anziano'
  private next: Exclude<MaskId, 'volto'> | null = null
  private spin = 0
  private blink = 0
  private blinkAt = 2
  private event: { id: FigureEvent; t: number } | null = null
  private sparks: Particle[] = []
  private range = new Map<string, { a: number; b: number }>()
  private W = 0
  private H = 0
  private framing: Framing
  readonly still: boolean
  private canvas: HTMLCanvasElement
  private head: Model['head']

  static async create(canvas: HTMLCanvasElement, state: FigureState, opt: { framing: Framing; still: boolean }) {
    const model = (await import('./model.json')).default as Model
    const data = await unpack(model)
    return new FigureEngine(canvas, model.head, data, state, opt)
  }

  private constructor(canvas: HTMLCanvasElement, head: Model['head'], data: ArrayBuffer, state: FigureState, opt: { framing: Framing; still: boolean }) {
    this.canvas = canvas
    this.head = head
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' })
    if (!gl) throw new Error('WebGL2 non disponibile')
    this.gl = gl
    this.framing = opt.framing
    this.still = opt.still
    this.main = program(gl, VS, FS)
    this.parts = program(gl, PVS, PFS)
    for (const b of head.bones) this.range.set(b.n, { a: b.a, b: b.b })
    this.vao = gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 12, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 12, 6)
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 12, 9)
    this.pvao = gl.createVertexArray()
    gl.bindVertexArray(this.pvao)
    this.pbuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16)
    this.state = state
    if (state.mask !== 'volto') { this.shown = state.mask; this.wear = this.wearTo = 1 }
    this.apply(state)
    for (const s of [this.hp, this.temp, this.grey, this.slump, this.double, this.arm]) s.snap()
    if (!this.still) { this.hp.x = 0 }
  }

  private apply(s: FigureState) {
    this.hp.to = clamp(s.hp)
    this.temp.to = clamp(s.temp)
    this.grey.to = s.life === 'morto' ? 1 : s.life === 'a-terra' ? .55 : 0
    this.slump.to = s.life === 'in-piedi' ? 0 : 1
    this.double.to = s.double ? 1 : 0
  }

  set(s: FigureState) {
    const old = this.state
    this.state = s
    this.apply(s)
    if (s.mask !== old.mask) {
      if (this.still) { if (s.mask !== 'volto') this.shown = s.mask; this.wear = this.wearTo = s.mask === 'volto' ? 0 : 1 }
      else if (s.mask === 'volto') { this.wearTo = 0; this.next = null }
      else if (s.mask === this.shown) this.wearTo = 1
      else { this.wearTo = 0; this.next = s.mask }
    }
    if (this.still) { for (const k of [this.hp, this.temp, this.grey, this.slump, this.double, this.arm]) k.snap(); this.draw() }
  }

  play(id: FigureEvent) {
    if (this.still) return
    this.event = { id, t: 0 }
    const crystal = this.head.piv.crystal as V3
    if (id === 'danno') { this.recoil.v = 3.4; this.gust.v = 3; this.braid.v = 4; this.blink = .3 }
    if (id === 'fallimento') { this.headPitch.v = 2.6; this.blink = .35 }
    if (id === 'lancio') { this.gust.v = -3.2; this.burst(crystal, 26, [.62, .46, 1], .9, .5) }
    if (id === 'potere') { this.gust.v = -2.6; this.burst([0, -.35, 1.02], 24, [1, .82, .48], .8, .5) }
    if (id === 'cura') this.rise(34, [1, .80, .46])
    if (id === 'temporanei') this.rise(26, [.45, .85, .78])
    if (id === 'ispirazione' || id === 'critico') this.burst([0, -.1, 1.75], 26, [1, .84, .5], .9, .7)
    if (id === 'livello') { this.gust.v = -5; this.rise(70, [1, .82, .48]); this.burst(crystal, 30, [.7, .52, 1], 1.2, .8) }
    if (id === 'riposo-lungo') this.rise(24, [.55, .6, 1])
    if (id === 'riposo-breve') this.rise(16, [1, .62, .3])
  }

  private burst(c: V3, n: number, col: V3, speed: number, life: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, b = Math.random() * 2 - .6, s = speed * (.35 + Math.random() * .65)
      this.sparks.push({ p: [...c], v: [Math.cos(a) * s, Math.sin(a) * s * .6, b * s], s: .018 + Math.random() * .03, r: Math.random() * 6, w: (Math.random() - .5) * 8, c: col, t: 0, life: life * (.7 + Math.random() * .9) })
    }
  }
  private rise(n: number, col: V3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = .5 + Math.random() * .42
      this.sparks.push({ p: [Math.cos(a) * r, Math.sin(a) * r * .86, Math.random() * .3], v: [-Math.sin(a) * .18, Math.cos(a) * .14, .55 + Math.random() * .8], s: .016 + Math.random() * .03, r: Math.random() * 6, w: (Math.random() - .5) * 5, c: col, t: -Math.random() * .7, life: 1.1 + Math.random() * .9 })
    }
  }

  /** Puntatore in coordinate della figura: x,y in [-1,1]; null quando esce. */
  look(p: { x: number; y: number } | null) {
    if (this.state.life !== 'in-piedi') p = null
    this.headYaw.to = p ? clamp(p.x, -1, 1) * .24 : 0
    this.headPitch.to = p ? clamp(p.y, -1, 1) * .13 : 0
    this.eyeX.to = p ? clamp(p.x, -1, 1) * .20 : 0
    this.eyeZ.to = p ? clamp(p.y, -1, 1) * .12 : 0
  }
  drag(yaw: number) { this.yaw.to = clamp(yaw, -.95, .95) }
  release() { this.yaw.to = 0 }

  start() { if (this.still) { this.draw(); return } if (this.running || !this.alive) return; this.running = true; this.last = 0; this.raf = requestAnimationFrame(this.loop) }
  stop() { this.running = false; cancelAnimationFrame(this.raf) }
  destroy() { this.alive = false; this.stop(); this.gl.getExtension('WEBGL_lose_context')?.loseContext() }

  private loop = (now: number) => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.loop)
    if (!this.last) this.last = now - 16
    const dt = now - this.last
    const busy = this.event || this.sparks.length || this.wear !== this.wearTo || this.next
    if (!busy && dt < 30) return
    this.last = now
    this.advance(Math.min(dt, 60) / 1000)
    this.draw()
  }

  advance(dt: number) {
    this.time += dt
    const steps = Math.max(1, Math.ceil(dt / .012)), h = dt / steps
    const down = this.slump.x
    for (let i = 0; i < steps; i++) {
      const before = this.headYaw.x
      for (const s of [this.hp, this.temp, this.yaw, this.headYaw, this.headPitch, this.eyeX, this.eyeZ, this.gust, this.recoil, this.grey, this.slump, this.double, this.arm]) s.step(h)
      this.braid.v -= ((this.headYaw.x - before) / h) * h * 5
      this.braid.step(h)
    }
    this.blinkAt -= dt
    if (this.blinkAt < 0) { this.blink = .16; this.blinkAt = 2.2 + Math.random() * 4.5; if (Math.random() < .18) this.blinkAt = .22 }
    this.blink = Math.max(0, this.blink - dt)
    // maschera: dalla mano al volto e ritorno
    const speed = dt / .62
    if (this.wear < this.wearTo) this.wear = Math.min(this.wearTo, this.wear + speed)
    else if (this.wear > this.wearTo) this.wear = Math.max(this.wearTo, this.wear - speed)
    else if (this.next && this.wear === 0) {
      this.spin += dt / .42
      if (this.spin > .5 && this.shown !== this.next) this.shown = this.next
      if (this.spin >= 1) { this.spin = 0; this.next = null; this.wearTo = 1 }
    }
    this.arm.to = this.wearTo === 1 && this.wear === 1 ? 1 : 0
    if (this.event) { this.event.t += dt; if (this.event.t > TONE[this.event.id].dur) this.event = null }
    for (const s of this.sparks) { s.t += dt; if (s.t < 0) continue; s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt]; s.v = [s.v[0] * (1 - 1.6 * dt), s.v[1] * (1 - 1.6 * dt), s.v[2] * (1 - .5 * dt)]; s.r += s.w * dt }
    this.sparks = this.sparks.filter((s) => s.t < s.life)
    if (!down && this.state.inspired && Math.random() < dt * 2.2) this.sparks.push({ p: [(Math.random() - .5) * 1.1, -.1, .2 + Math.random() * 1.4], v: [0, 0, .22], s: .014 + Math.random() * .014, r: 0, w: 1.4, c: [1, .82, .46], t: 0, life: 1.6 })
  }

  resize(w: number, h: number, dpr: number) {
    const k = Math.min(2, dpr)
    this.W = Math.max(1, Math.round(w * k)); this.H = Math.max(1, Math.round(h * k))
    if (this.canvas.width !== this.W) this.canvas.width = this.W
    if (this.canvas.height !== this.H) this.canvas.height = this.H
    if (!this.running) this.draw()
  }

  private bones() {
    const t = this.time, P = this.head.piv as Record<string, V3>, M: Record<string, M4> = {}
    const quiet = this.still ? 0 : 1, down = this.slump.x
    const br = Math.sin(t * 1.55) * quiet * (1 - down * .6)
    const rec = this.recoil.x, X = this.head.headAxisX as V3, Z = this.head.headAxisZ as V3
    const body = mul(move(-.12 * this.double.x, rec * .05, -down * .02), around([0, 0, .1], turn([1, 0, 0], -rec * .06 + down * .045)))
    const chest = mul(body, mul(move(0, 0, br * .0035), around([0, 0, .95], stretch(1 + br * .006, 1 + br * .011, 1))))
    M.legs = move(0, 0, 0); M.plinth = move(0, 0, 0); M.ring = move(0, 0, 0)
    M.torso = chest; M.cloak = body
    M.mantle = mul(body, move(0, 0, br * .005))
    const yaw = this.headYaw.x + Math.sin(t * .43) * .02 * quiet, pitch = -this.headPitch.x + Math.sin(t * .61 + 1) * .010 * quiet + rec * .16 + down * .42
    const head = mul(mul(body, move(0, 0, br * .006)), around(P.neck, mul(turn(Z, yaw), turn(X, pitch))))
    M.head = head; M.baffi = head
    const beard = mul(mul(body, move(0, 0, br * .006)), around(P.neck, mul(turn(Z, yaw * .55), turn(X, pitch * .45))))
    M.beard = beard
    const sw = this.braid.x + Math.sin(t * .9) * .018 * quiet
    M.braidL = mul(beard, around(P.knotL, turn([0, 1, 0], sw + .02 * Math.sin(t * 1.1) * quiet)))
    M.braidR = mul(beard, around(P.knotR, turn([0, 1, 0], sw * .86 + .02 * Math.sin(t * .97 + 2) * quiet)))
    const lift = (this.event?.id === 'danno' ? -.03 : this.event?.id === 'lancio' || this.event?.id === 'livello' ? .035 * Math.sin(Math.PI * clamp(this.event.t / .9)) : 0) - down * .02
    M.browL = mul(head, move(0, 0, lift + .003 * Math.sin(t * .37) * quiet)); M.browR = mul(head, move(0, 0, lift * .7 + .006 * Math.max(0, Math.sin(t * .29)) * quiet))
    const shut = Math.max(down > .5 ? 1 : 0, this.blink > 0 ? Math.sin(Math.PI * clamp(this.blink / .16)) : 0) * (this.blink > .16 ? 1 : 1)
    const lid = turn(X, (this.head.lid * Math.PI) / 180 * clamp(shut + this.eyeZ.x * -.6, 0, 1))
    M.lidL = mul(head, around(P.eyeL, lid)); M.lidR = mul(head, around(P.eyeR, lid))
    const eye = mul(turn(Z, this.eyeX.x), turn(X, -this.eyeZ.x))
    M.eyeL = mul(head, around(P.eyeL, eye)); M.eyeR = mul(head, around(P.eyeR, eye))
    // braccia: la mano che regge la maschera si alza durante il gesto e si abbassa quando è indossata
    const f = ease(this.wear), mid = Math.sin(Math.PI * f)
    const castUp = this.event && (this.event.id === 'lancio' || this.event.id === 'livello') ? Math.sin(Math.PI * clamp(this.event.t / 1.1)) : 0
    M.armL = mul(mul(body, move(0, 0, br * .004 + castUp * .035)), ident()); M.staff = M.armL
    const arm = mul(turn([0, 0, 1], -mid * .38), turn([1, 0, 0], (Math.sin(t * .8) * .016 * quiet + mid * .34) + this.arm.x * .62 + down * .5))
    M.armR = mul(mul(body, move(0, 0, br * .004)), around(P.shoulderR, arm))
    // maschera
    const h = at(M.armR, P.hand), q = at(head, P.face)
    const c: V3 = [lerp(h[0], q[0], f) + mid * .05, lerp(h[1], q[1], f) - mid * .30, lerp(h[2], q[2], f) + mid * .07]
    const R = this.head.maskRot
    const ang = Math.acos(clamp((R[0] + R[4] + R[8] - 1) / 2, -1, 1)), ax: V3 = [R[7] - R[5], R[2] - R[6], R[3] - R[1]]
    const followHead = new Float32Array(head); followHead[12] = followHead[13] = followHead[14] = 0
    const followArm = new Float32Array(M.armR); followArm[12] = followArm[13] = followArm[14] = 0
    const base = f > .5 ? followHead : followArm
    const s = lerp(1, this.head.maskScale, f)
    const flip = this.spin > 0 ? turn([0, 0, 1], this.spin < .5 ? this.spin * Math.PI : (this.spin - 1) * Math.PI) : ident()
    M.mask = mul(move(...c), mul(mul(mul(base, turn(ax, ang * f)), flip), mul(stretch(s, s, s), move(-P.hand[0], -P.hand[1], -P.hand[2]))))
    return M
  }

  draw() {
    const gl = this.gl
    if (!this.W || gl.isContextLost()) return
    const { u } = this.main, asp = this.W / this.H, t = this.time
    gl.viewport(0, 0, this.W, this.H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    // inquadratura: la figura intera col basamento, o il busto
    const full = this.framing !== 'busto'
    const eye: V3 = full ? [0, -6.8, 1.28] : [-.12, -3.7, 1.60], tgt: V3 = full ? [0, 0, .80] : [0, 0, 1.45]
    const wide = this.framing === 'scena'
    const needH = wide ? 2.95 : full ? 2.36 : .92, needW = wide ? 3.03 : full ? 2.02 : .84
    const dist = Math.hypot(eye[0] - tgt[0], eye[1] - tgt[1], eye[2] - tgt[2])
    const tanY = Math.max(needH / 2 / dist, needW / 2 / dist / asp)
    const vp = mul(persp(tanY, asp, 2, 12), lookAt(eye, tgt))
    const world = around([0, 0, 0], turn([0, 0, 1], this.yaw.x))
    const M = this.bones()
    gl.useProgram(this.main.p); gl.bindVertexArray(this.vao)
    gl.uniform3fv(u.uLo, this.head.lo); gl.uniform3fv(u.uRange, this.head.hi.map((h, i) => h - this.head.lo[i]))
    gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uGust, this.gust.x)
    const ev = this.event, tone = ev ? TONE[ev.id] : null, p = ev ? ev.t / tone!.dur : 0
    const env = ev ? Math.min(1, p * 9) * (1 - p) ** 1.5 : 0
    const down = this.slump.x
    const cr = at(M.staff, this.head.piv.crystal as V3), crw = at(world, cr)
    const magic = ev && (ev.id === 'lancio' || ev.id === 'livello') ? env * 5 : 0
    const pulse = (.34 + .10 * Math.sin(t * 1.7)) * (1 - down) + magic
    gl.uniform3fv(u.uLight, crw); gl.uniform3f(u.uLightCol, .40 * pulse, .26 * pulse, .74 * pulse)
    const insp = this.state.inspired ? .34 + .08 * Math.sin(t * 2) : 0
    gl.uniform3f(u.uRim, insp * 1.0, insp * .74, insp * .36)
    gl.uniform3fv(u.uFlash, tone?.flash ?? [0, 0, 0]); const flashK = env * (tone?.k ?? 0)
    gl.uniform1f(u.uGrey, this.grey.x)
    const night = ev?.id === 'riposo-lungo' ? Math.sin(Math.PI * p) * .62 : 0
    gl.uniform1f(u.uDim, (1 - .38 * down) * (1 - night) * 1.04)
    gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform1f(u.uAlpha, 1)
    gl.uniform1f(u.uHp, this.hp.x); gl.uniform1f(u.uTemp, this.temp.x)
    const worn = this.wear > .86
    const paint = (vpm: M4, w: M4, skip: Set<string>) => {
      gl.uniformMatrix4fv(u.uVP, false, vpm)
      for (const [name, r] of this.range) {
        if (skip.has(name)) continue
        let m = M[name]
        if (name.startsWith('mask_')) { if (name !== `mask_${this.shown}`) continue; m = M.mask }
        else if (worn && (name === 'baffi' || name.startsWith('brow') || name.startsWith('lid') || name.startsWith('eye'))) continue
        gl.uniformMatrix4fv(u.uM, false, mul(w, m ?? ident()))
        gl.uniform1f(u.uRing, name === 'ring' ? 1 : 0)
        gl.uniform1f(u.uWind, name === 'ring' || name === 'plinth' || this.still ? 0 : 1)
        gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uCrystal, 0); gl.uniform1f(u.uFlashK, name === 'plinth' ? flashK * .18 : flashK)
        gl.drawArrays(gl.TRIANGLES, r.a * 3, (r.b - r.a) * 3)
      }
    }
    gl.disable(gl.BLEND)
    paint(vp, world, new Set())
    if (this.double.x > .02) {
      // Invocare Duplicità: lo stesso corpo, fatto di luce
      const g = mul(move(.60 * this.double.x, .62, .04), mul(world, mul(turn([0, 0, 1], -.22), stretch(.9, .9, .9))))
      const skip = new Set(['plinth', 'ring'])
      gl.colorMask(false, false, false, false); paint(vp, g, skip); gl.colorMask(true, true, true, true)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL)
      gl.uniform1f(u.uAlpha, .46 * this.double.x); gl.uniform3f(u.uTint, .82, .74, 1.5); gl.uniform3f(u.uRim, .5, .36, .95); gl.uniform1f(u.uGrey, .7)
      paint(vp, g, skip); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND)
    }
    if (this.sparks.length) {
      const live = this.sparks.filter((s) => s.t >= 0), a = new Float32Array(live.length * 8)
      live.forEach((s, i) => { const k = Math.sin(Math.PI * clamp(s.t / s.life) ** .6); a.set([...s.p, s.s * (.5 + k * .5), s.c[0] * k, s.c[1] * k, s.c[2] * k, s.r], i * 8) })
      gl.useProgram(this.parts.p); gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW)
      gl.uniformMatrix4fv(this.parts.u.uVP, false, vp); gl.uniform1f(this.parts.u.uH, this.H / tanY)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, live.length); gl.depthMask(true); gl.disable(gl.BLEND)
    }
  }
}

function persp(tanY: number, asp: number, n: number, f: number): M4 {
  const m = new Float32Array(16)
  m[0] = 1 / (tanY * asp); m[5] = 1 / tanY; m[10] = -(f + n) / (f - n); m[11] = -1; m[14] = (-2 * f * n) / (f - n)
  return m
}
function lookAt(e: V3, t: V3): M4 {
  const nz = [e[0] - t[0], e[1] - t[1], e[2] - t[2]], l = Math.hypot(...nz) || 1, z = nz.map((v) => v / l)
  const x0 = [-z[1], z[0], 0], xl = Math.hypot(...x0) || 1, x = x0.map((v) => v / xl)
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1])
}
