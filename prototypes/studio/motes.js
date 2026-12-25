// Fine light: dust hanging in the studio light, motes that slide along the fibres of the chosen muscle, and the points a machine gathers from.
// Nothing here is thrown about at random: every mote has a path, and the paths are the body's own.
import * as THREE from 'three';
import { DATA, FACETS } from './stage.js';
const TAILS = FACETS ? .22 : .8; // on flat plates long bright tails read as scratches
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const jerk = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }; // the smoothest way from still to still
const seeded = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, ROUND = 'float d=length(gl_PointCoord-.5)*2.;float s=exp(-d*d*3.4)*smoothstep(1.,.7,d);';

const COUNT = 96, TAIL = 12, WAVE = 2.7, TRAIL = .024; // motes on a muscle, points in each tail, seconds for one wave to cross it

export class Motes {
  constructor(S) {
    this.S = S; this.group = new THREE.Group(); S.scene.add(this.group); const r = this.rand = seeded(11); this.time = 0; this.kind = null; this.power = 0; this.phase = 0;
    // ---- dust: drifts slowly through the light, softer the further it is from what the camera is looking at
    const N = 300, seed = new Float32Array(N * 3).map(() => r()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ ...GLOW, uniforms: { t: { value: 0 }, k: { value: 0 }, at: { value: new THREE.Vector3() }, px: { value: 1 }, far: { value: 500 }, side: { value: 1 } },
      vertexShader: `uniform float t,px,far,side;uniform vec3 at;varying float a;void main(){vec3 s=position,B=vec3(330.,240.,300.);vec3 p=s*B+vec3(sin(t*.11+s.y*40.)*6.,t*(.7+s.x*1.1),cos(t*.09+s.x*37.)*6.);vec3 e=mod(p-at+B*.5,B)-B*.5;vec4 q=viewMatrix*vec4(e+at,1.);gl_Position=projectionMatrix*q;
        float blur=clamp(abs(-q.z-far)/150.,0.,1.),size=(.3+.34*s.z+1.4*blur*blur)*px/-q.z;gl_PointSize=max(size,1.8);vec3 v=q.xyz-(viewMatrix*vec4(at,1.)).xyz,L=normalize(vec3(-.55,.54,.62));float beam=exp(-dot(v-L*dot(v,L),v-L*dot(v,L))/5200.);
        vec3 edge=smoothstep(vec3(1.),vec3(.7),abs(e)/(B*.5));float x=gl_Position.x/gl_Position.w;a=(.16+.84*beam)*edge.x*edge.y*edge.z*mix(1.,.2,blur)*(.35+.65*s.z)*(.75+.25*sin(t*.7+s.x*60.))*mix(1.,.22,side*smoothstep(-.05,.25,x));}`,
      fragmentShader: `uniform float k;varying float a;void main(){${ROUND}gl_FragColor=vec4(vec3(.86,.92,1.)*s*a*k,1.);}` })); this.dust.frustumCulled = false; this.dust.renderOrder = 8; this.group.add(this.dust);
    // ---- motes on the muscle: a bright head and a tail that thins out behind it
    this.m = Array.from({ length: COUNT }, (_, i) => ({ path: null, from: new THREE.Vector3(), now: new THREE.Vector3(), blend: 1, late: r(), off: (r() + r() + r() - 1.5) * .30, size: .26 + r() * .26, gap: .3 + r() * .55, long: .5 + r() * .8, lane: r(), on: 0, tail: Array.from({ length: TAIL }, () => new THREE.Vector3()) }));
    this.hp = new Float32Array(COUNT * 3); this.ha = new Float32Array(COUNT * 2); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(this.hp, 3)); h.setAttribute('a', new THREE.BufferAttribute(this.ha, 2));
    this.heads = new THREE.Points(h, new THREE.ShaderMaterial({ ...GLOW, uniforms: { px: { value: 1 }, c: { value: new THREE.Color('#fff') } }, vertexShader: 'attribute vec2 a;uniform float px;varying float k;void main(){vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=max(a.y*px/-q.z,2.);k=a.x;}', fragmentShader: `uniform vec3 c;varying float k;void main(){${ROUND}gl_FragColor=vec4(c*s*k,1.);}` }));
    this.tp = new Float32Array(COUNT * (TAIL - 1) * 6); this.ta = new Float32Array(COUNT * (TAIL - 1) * 2); const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); l.setAttribute('a', new THREE.BufferAttribute(this.ta, 1));
    this.tails = new THREE.LineSegments(l, new THREE.ShaderMaterial({ ...GLOW, uniforms: { c: this.heads.material.uniforms.c }, vertexShader: 'attribute float a;varying float k;void main(){k=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float k;void main(){gl_FragColor=vec4(c*k,1.);}' }));
    for (const o of [this.heads, this.tails]) { o.frustumCulled = false; o.renderOrder = 9; this.group.add(o); }
  }
  async load() { const [a, b] = await Promise.all([fetch(DATA + 'flow.json').then(r => r.json()), fetch(DATA + 'flow.bin').then(r => r.arrayBuffer())]); this.flow = a; this.idx = new Uint32Array(b); return this; }
  // where a path runs right now, on the body as it is posed right now: s = 0..1 along the fibre, lift = how far off the skin
  on(path, s, lift, out) {
    const { bins, per } = this.flow, f = clamp(s, 0, 1) * (bins - 1), i = Math.min(Math.floor(f), bins - 2), t = f - i, S = this.S; let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
    for (let j = -1; j < 3; j++) { const b = clamp(i + j, 0, bins - 1), w = (j === -1 ? -.5 * t + t * t - .5 * t * t * t : j === 0 ? 1 - 2.5 * t * t + 1.5 * t * t * t : j === 1 ? .5 * t + 2 * t * t - 1.5 * t * t * t : -.5 * t * t + .5 * t * t * t) / per; for (let k = 0; k < per; k++) { const p = S.at(this.idx[(path * bins + b) * per + k]); x += p[0] * w; y += p[1] * w; z += p[2] * w; nx += p[3] * w; ny += p[4] * w; nz += p[5] * w; } }
    const n = lift / (Math.hypot(nx, ny, nz) || 1); this.n = [nx * n / lift, ny * n / lift, nz * n / lift]; return out.set(x + nx * n, y + ny * n, z + nz * n);
  }
  // choose the muscle the light runs along. The motes already in the air slide across to it; if there were none they start at the root of its fibres
  follow(kind, side = 0) {
    const key = kind && kind + side; if (key === this.kind || !this.flow) return; const had = this.kind && this.power > .15, of = this.flow.of, L = kind ? (side > 0 ? of[kind + '+'] : side < 0 ? of[kind + '-'] : [...(of[kind + '+'] ?? []), ...(of[kind + '-'] ?? [])]) ?? [] : []; this.kind = key;
    if (!L.length) { this.kind = null; return; } this.phase = had ? .22 : -.06; this.m.forEach((m, i) => { if (m.path !== null && had) { m.from.copy(m.now); m.blend = 0; } else { m.blend = 1; m.fresh = true; } m.path = L[Math.floor((i + m.lane) / COUNT * L.length) % L.length]; });
  }
  // rate: how fast the light runs along the fibres (1 = at rest, more on a pull, below zero when the weight goes back up)
  // few: 0 = all of them, 1 = the few that show the way of the fibres while he trains
  step(dt, { rate = 1, power = 1, room = 1, side = 1, few = 0, v }) {
    const S = this.S, px = S.h * S.r.getPixelRatio() / (2 * Math.tan(S.cam.fov * Math.PI / 360)), far = v.h / 2 / Math.tan(S.cam.fov * Math.PI / 360); this.time += dt; this.phase += dt / WAVE * rate;
    const d = this.dust.material.uniforms; d.t.value = this.time; d.k.value = room; d.at.value.set(...v.at); d.px.value = px; d.far.value = far; d.side.value = side; this.heads.material.uniforms.px.value = px;
    this.power = mix(this.power, this.kind ? power : 0, 1 - Math.exp(-dt * (this.kind ? 7 : 5))); const show = this.power > .004; this.heads.visible = this.tails.visible = show || !!this.first; this.first = false; if (!show) { if (!this.kind) this.m.forEach(m => { m.path = null; }); return false; }
    const scale = clamp(v.h / 80, .75, 1.7); let h = 0, l = 0;
    this.m.forEach((m, i) => {
      const run = this.phase + m.off, lap = Math.floor(run), s = run - lap; let a = m.path === null ? 0 : Math.pow(Math.max(0, Math.sin(Math.PI * clamp(s, 0, 1))), .7) * (run < 0 && this.phase < .5 ? 0 : 1);
      if (m.path !== null) { m.blend = Math.min(1, m.blend + dt / (.62 + .3 * m.late)); this.lean = mix(this.lean ?? 1, Math.sign(rate) || 1, 1 - Math.exp(-dt * .05)); if (m.blend < 1) a = Math.max(a, .6 * Math.sin(Math.PI * jerk(m.blend)));
        for (let k = 0; k < TAIL; k++) { const p = this.on(m.path, s - k * TRAIL * m.long * this.lean, m.gap, m.tail[k]); if (!k) { const c = S.cam.position, x = c.x - p.x, y = c.y - p.y, z = c.z - p.z; m.face = clamp(((this.n[0] * x + this.n[1] * y + this.n[2] * z) / (Math.hypot(x, y, z) || 1) - .12) / .4, 0, 1); /* where the skin turns away they would pile up into a ragged edge */ } const late = m.blend < 1 ? jerk(m.blend - k * .014) : 1; if (late < 1) { const b = Math.sin(Math.PI * late) * Math.min(16, m.from.distanceTo(p) * .16), Z = S.fig.position.z, x = mix(m.from.x, p.x, late), y = mix(m.from.y, p.y, late), z = mix(m.from.z, p.z, late) - Z, w = Math.hypot(x, z) || 1; p.set(x + x / w * b, y, z + z / w * b + Z); } } m.now.copy(m.tail[0]); }
      m.on = m.lap !== lap || m.fresh ? 0 : mix(m.on, a, 1 - Math.exp(-dt * 16)); m.lap = lap; m.fresh = false;
      const A = m.on * this.power * (m.face ?? 1) * (i % 5 < 2 ? 1 - .35 * few : 1 - few); this.hp[h * 3] = m.now.x; this.hp[h * 3 + 1] = m.now.y; this.hp[h * 3 + 2] = m.now.z; this.ha[h * 2] = A * 1.3; this.ha[h * 2 + 1] = m.size * scale * (1 - .3 * few); h++;
      for (let k = 0; k < TAIL - 1; k++) { const p = m.tail[k], q = m.tail[k + 1], o = l * 6; this.tp[o] = p.x; this.tp[o + 1] = p.y; this.tp[o + 2] = p.z; this.tp[o + 3] = q.x; this.tp[o + 4] = q.y; this.tp[o + 5] = q.z; this.ta[l * 2] = A * TAILS * (1 - k / (TAIL - 1)) ** 1.4; this.ta[l * 2 + 1] = A * TAILS * (1 - (k + 1) / (TAIL - 1)) ** 1.4; l++; }
    });
    for (const o of [this.heads, this.tails]) { o.geometry.attributes.position.needsUpdate = o.geometry.attributes.a.needsUpdate = true; } return true;
  }
}

// A machine that arrives as light: points slide in level from both sides, settle on its surface from the floor up, and the solid machine comes up through them.
export class Gather {
  constructor(group, N = 2600) {
    this.group = group; this.rise = { value: -20 }; const r = seeded(5), tri = []; let sum = 0; group.updateMatrixWorld(true); const home = new THREE.Matrix4().copy(group.matrixWorld).invert(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), M = new THREE.Matrix4();
    group.traverse(o => { if (o.name === 'label') return this.reveal(o, 0); if (!o.isMesh) return; const g = o.geometry, P = g.attributes.position, I = g.index, n = (I ?? P).count; for (let c0 = 0; c0 < (o.isInstancedMesh ? o.count : 1); c0++) { M.multiplyMatrices(home, o.matrixWorld); if (o.isInstancedMesh) { const I0 = new THREE.Matrix4(); o.getMatrixAt(c0, I0); M.multiply(I0); } for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k); a.fromBufferAttribute(P, q[0]).applyMatrix4(M); b.fromBufferAttribute(P, q[1]).applyMatrix4(M); c.fromBufferAttribute(P, q[2]).applyMatrix4(M); const A = b.clone().sub(a).cross(c.clone().sub(a)).length(); if (A > 1e-6) { sum += A; tri.push([sum, a.clone(), b.clone(), c.clone()]); } } } this.reveal(o); });
    const to = [], off = [], late = [], end = []; for (let i = 0; i < N; i++) { const w = r() * sum; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; tri[m][0] < w ? lo = m + 1 : hi = m; } const [, p, q, s] = tri[lo]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const x = p.x + (q.x - p.x) * u + (s.x - p.x) * v, y = p.y + (q.y - p.y) * u + (s.y - p.y) * v, z = p.z + (q.z - p.z) * u + (s.z - p.z) * v, g = x > 0 ? 1 : -1, o = [g * (12 + 16 * r()), 1.5 * r(), 0], d = clamp(y / 235, 0, 1) * .9 + r() * .1; for (const e of [0, 1]) { to.push(x, y, z); off.push(...o); late.push(d); end.push(e); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(to, 3)); g.setAttribute('off', new THREE.Float32BufferAttribute(off, 3)); g.setAttribute('late', new THREE.Float32BufferAttribute(late, 1)); g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1)); this.u = { g: { value: 0 }, rise: this.rise, px: { value: 1 } };
    const vs = `attribute vec3 off;attribute float late,end;uniform float g,rise,px;varying float k;float J(float t){t=clamp(t,0.,1.);return t*t*t*(t*(t*6.-15.)+10.);}void main(){float t=clamp(g*1.6-late*.6,0.,1.),e=J(t-end*.05);vec3 p=position+off*(1.-e);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(.4*px/-q.z,1.4,3.2);k=smoothstep(.05,.6,t)*(1.-smoothstep(0.,26.,rise-position.y));}`;
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...GLOW, uniforms: this.u, vertexShader: vs, fragmentShader: `varying float k;void main(){${ROUND}gl_FragColor=vec4(vec3(.82,.9,1.)*s*k*.42,1.);}` })); this.lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...GLOW, uniforms: this.u, vertexShader: vs, fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(vec3(.82,.9,1.)*k*.09,1.);}' })); for (const o of [this.points, this.lines]) { o.frustumCulled = false; o.renderOrder = 7; } this.light = new THREE.Group(); this.light.add(this.points, this.lines); this.set(0, 0);
  }
  reveal(o, lit = 1) { // the solid part shows from the floor up, coming out of black
    const rise = this.rise, patch = (m, lit) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uRise = rise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <project_vertex>', '{vec4 o=vec4(transformed,1.);\n#ifdef USE_INSTANCING\no=instanceMatrix*o;\n#endif\nvUp=(modelMatrix*o).y;}\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;uniform float uRise;').replace('#include <clipping_planes_fragment>', 'if(vUp>uRise)discard;\n#include <clipping_planes_fragment>'); if (lit) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{float up=smoothstep(0.,20.,uRise-vUp);outgoingLight=outgoingLight*up+vec3(.60,.70,.80)*exp(-(uRise-vUp)*.42)*.42*smoothstep(.0,.55,1.-abs(dot(normalize(normal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)));diffuseColor.a*=max(up,.02);}\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'rise' + lit + key; return m; };
    if (!o.material.rises) { o.material.rises = true; patch(o.material, lit); } o.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), 0);
  }
  set(g, rise, px = 1) { this.u.g.value = g; this.rise.value = mix(-4, 275, rise); this.u.px.value = px; this.group.visible = rise > 0; this.light.visible = g > 0 && rise < 1; }
}
