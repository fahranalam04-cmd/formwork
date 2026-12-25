// Procedural gym machines: latPulldown() and cableStation(). Units are cm, +y up, floor y=0, person faces +z (their left is +x).
// Every solid is swept, turned or bevelled, then merged. Real sizes: see equipment-sources.md.
// Each machine returns a Group with userData.setHand({x,y,z}), cheap enough for every frame: it only sets transforms.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), PI = Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- materials ---------- */
function canvasTex(w, h, paint, { size = 0, srgb = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (size) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); } return t;
}
const pixels = f => (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = clamp(f(x, y), 0, 1) * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); };
// Tiling cell noise: distances to the nearest two seeds. Leather grain and foam both come from it.
function cells(n, w, seed) {
  const r = rng(seed), p = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push([(i + r()) / n * w, (j + r()) / n * w]);
  return (x, y) => { const ci = Math.floor(x / w * n), cj = Math.floor(y / w * n); let a = 1e9, b = 1e9;
    for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { const q = p[((cj + dj + n) % n) * n + (ci + di + n) % n]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); dx = Math.min(dx, w - dx); dy = Math.min(dy, w - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return [a * n / w, b * n / w]; };
}
let maps; const getMaps = () => maps ??= (() => { const a = cells(26, 512, 7), b = cells(60, 512, 9), f = cells(48, 256, 3); return {
  leather: canvasTex(512, 512, pixels((x, y) => { const p = a(x, y), q = b(x, y); return .25 + .6 * smooth(0, .3, p[1] - p[0]) + .15 * smooth(0, .4, q[1] - q[0]); }), { size: 9 }),
  foam: canvasTex(256, 256, pixels((x, y) => .3 + .7 * smooth(0, .45, f(x, y)[0])), { size: 6 }) }; })();

export const PALETTE = { frame: '#e8e6e1', accent: '#2b2e33', pad: '#4a2a1f', metal: '#c9c8c4', touch: '#b08a52' };
// Finishes that share one draw call: colour, roughness, metalness and clear coat travel with each vertex.
const solids = f => ({
  frame: [f.frame, .44, 0, .5], accent: [f.accent, .5, .2, .35], plate: ['#1d1e21', .4, .5, .3], metal: [f.metal, .27, 1, 0], chrome: ['#e6e6e4', .1, 1, 0], nylon: ['#26282c', .46, 0, .25], cable: ['#151517', .36, 0, .5], rubber: ['#1d1d1f', .86, 0, 0],
  piping: [new THREE.Color(f.pad).multiplyScalar(.5), .46, 0, .2], stitch: ['#6f7277', .8, 0, 0], touch: [f.touch, .28, .95, 0], dark: ['#0b0b0c', .9, 0, 0],
});
// The five materials a machine uses. `touch` in finish colours every part a user adjusts (selector pin, knobs).
export function equipmentMaterials(finish = {}) {
  const f = { ...PALETTE, ...finish }, m = getMaps(), P = o => new THREE.MeshPhysicalMaterial(o);
  const solid = P({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .3 });
  solid.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr; varying vec3 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vPbr.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vPbr.y;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= vPbr.z;');
  };
  solid.customProgramCacheKey = () => 'equipment-solid';
  return { solid,
    pad: P({ color: f.pad, roughness: .5, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(f.pad).lerp(new THREE.Color('#ffffff'), .35), clearcoat: .15, clearcoatRoughness: .42, bumpMap: m.leather, bumpScale: 1.1 }),
    foam: P({ color: '#242528', roughness: .72, bumpMap: m.foam, bumpScale: .5 }),
    shield: P({ color: '#3a3f45', roughness: .06, clearcoat: 1, clearcoatRoughness: .04, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }) };
}

/* ---------- geometry helpers ---------- */
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const basis = (x, y, z, p = V(0, 0, 0)) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(p);
const sidePlane = x => basis(Z, Y, V(-1, 0, 0), V(x, 0, 0));                       // flat shape (z, y) standing at this x
const alongX = (x, y, z, s = 1) => basis(V(0, 0, -s), V(s, 0, 0), V(0, -1, 0), V(x, y, z)); // turned part's axis along +x or -x
const aim = (p, dir) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().normalize()), V(1, 1, 1));

// A shape is written down first and made when its machine is put together: { name, args, make }.
const recipe = (name, make) => (...args) => ({ name, args, make: () => make(...args) });

// Making a big machine takes a tenth of a second and more, which would stop the page in the middle of a camera slide.
// inTurns(build) runs `build` at once, but its meshes start empty and are filled a few milliseconds at a time, between two pictures.
let turns = null;
const EMPTY = new THREE.BufferGeometry(), pause = () => new Promise(r => setTimeout(r));
export async function inTurns(build, slice = 5) {
  const mine = turns = []; let result; try { result = build(); } finally { turns = null; }
  let t = performance.now(); const breathe = async () => { if (performance.now() - t > slice) { await pause(); t = performance.now(); } };
  await breathe(); for (const fill of mine) await fill(breathe); return result;
}
// One more shape for inTurns to fill in. Outside of it the shape is made at once.
export function fill(mesh, make) { if (turns) turns.push(async breathe => { mesh.geometry = make(); await breathe(); }); else mesh.geometry = make(); return mesh; }
// The same machine stands in several lifts: whoever still holds a shape shares it with the next one that is written down in the same words.
const shared = new Map(), words = (k, v) => k === 'uuid' ? undefined : v;
async function mark(parts, breathe) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (const { key, look, geo, ms } of parts) {
    const args = geo.args ?? geo.parameters; if (!args) return null;
    const t = key + geo.name + geo.type + JSON.stringify([look, args, ms], words); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } await breathe();
  }
  return `${a >>> 0}.${b >>> 0}.${parts.length}`;
}
async function shapeOf(kit, parts, breathe) {
  const id = await mark(parts, breathe), known = shared.get(id)?.deref(); if (known) { await known.userData.made; return known; }
  const g = new THREE.BufferGeometry(); if (id) shared.set(id, new WeakRef(g));
  await (g.userData.made = (async () => { const all = []; for (const p of parts) { all.push(kit.made(p)); await breathe(); } const whole = mergeGeometries(all); for (const [k, a] of Object.entries(whole.attributes)) g.setAttribute(k, a); await breathe(); })()); return g;
}

// Collects parts by finish; build() merges them into one mesh per material.
class Kit {
  constructor(spec, mats) { this.spec = spec; this.mats = mats; this.parts = {}; }
  add(key, geo, ...ms) { const look = this.spec[key]; (this.parts[look ? 'solid' : key] ??= []).push({ key, look, geo, ms }); return this; }
  made({ key, look: s, geo: r, ms }) {
    const geo = r.make?.() ?? r, g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count; g.clearGroups();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    for (const q of ms.slice().reverse()) g.applyMatrix4(q);
    if (s) { const c = new THREE.Color(s[0]), col = new Float32Array(n * 3), pbr = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; pbr[i] = s[1]; pbr[i + 1] = s[2]; pbr[i + 2] = s[3]; } g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3)); }
    else if (key !== 'label') boxUV(g); return g;
  }
  geo(m = 'solid') { return mergeGeometries(this.parts[m].map(p => this.made(p))); }
  build(name) {
    const G = new THREE.Group(); G.name = name;
    for (const k of Object.keys(this.parts)) { const parts = this.parts[k], m = new THREE.Mesh(turns ? EMPTY : this.geo(k), this.mats[k]); turns?.push(async breathe => { m.geometry = await shapeOf(this, parts, breathe); }); m.name = k; m.castShadow = k !== 'shield' && k !== 'label'; m.receiveShadow = true; if (k === 'shield') m.renderOrder = 2; G.add(m); }
    return G;
  }
}
// Lays textures on at real scale, from whichever side each triangle faces.
function boxUV(g) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), k = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
    for (let j = i; j < i + 3; j++) { uv[j * 2] = k === 0 ? p.getZ(j) : p.getX(j); uv[j * 2 + 1] = k === 1 ? p.getZ(j) : p.getY(j); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const rbox = recipe('box', (w, h, d, r = .6, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
// Turned part from a [radius, height] outline listed bottom to top; hard edges stay hard.
const lathe = recipe('lathe', (pts, seg = 28, crease = .55) => toCreasedNormals(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), crease));
const puck = (r, h, e = .2, seg = 22) => lathe([[0, 0], [r - e, 0], [r, e], [r, h - e], [r - e, h], [0, h]], seg);
const plate = recipe('plate', (shape, t, bevel = .15, curve = 8) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: t - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -(t - 2 * bevel) / 2); return toCreasedNormals(g, .36); // under the 22.5 degree bevel step, so flat faces stay flat
});
// Closed outline from corner points; each corner rounded by its own radius (third number) or by r.
function outline(pts, r) {
  const s = new THREE.Shape(), n = pts.length, P = pts.map(p => new THREE.Vector2(p[0], p[1]));
  for (let i = 0; i < n; i++) {
    const b = P[i], u = P[(i + n - 1) % n].clone().sub(b), w = P[(i + 1) % n].clone().sub(b), k = Math.min(pts[i][2] ?? r, u.length() / 2, w.length() / 2);
    const p = b.clone().addScaledVector(u.normalize(), k), q = b.clone().addScaledVector(w.normalize(), k); i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); s.quadraticCurveTo(b.x, b.y, q.x, q.y);
  }
  s.closePath(); return s;
}
const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, PI * 2, true); return h; };
function slot(x, y, w, h) { const p = new THREE.Path(), r = w / 2, a = h / 2 - r; p.moveTo(x + r, y - a); p.lineTo(x + r, y + a); p.absarc(x, y + a, r, 0, PI, false); p.lineTo(x - r, y - a); p.absarc(x, y - a, r, PI, PI * 2, false); return p; }

// Tube cross-sections as [u, v, normal u, normal v], counter-clockwise.
function section(w, h, r, seg = 5) {
  const o = []; r = Math.min(r, w / 2 - .001, h / 2 - .001);
  for (const [sx, sy, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * PI / 2, c = Math.cos(a), s = Math.sin(a); o.push([sx * (w / 2 - r) + r * c, sy * (h / 2 - r) + r * s, c, s]); }
  return o;
}
const ringOf = (r, seg = 14) => Array.from({ length: seg }, (_, i) => { const a = i / seg * PI * 2; return [r * Math.cos(a), r * Math.sin(a), Math.cos(a), Math.sin(a)]; });
// Polyline with each inner corner bent to a radius, the way a tube is bent.
function bent(pts, R, seg = 14) {
  const o = [pts[0].clone()];
  for (let i = 1; i < pts.length - 1; i++) {
    const b = pts[i], u = pts[i - 1].clone().sub(b).normalize(), w = pts[i + 1].clone().sub(b).normalize(), half = u.angleTo(w) / 2, r = Array.isArray(R) ? R[i - 1] : R; if (half > PI / 2 - .001) continue;
    const d = r / Math.tan(half), c = b.clone().addScaledVector(u.clone().add(w).normalize(), r / Math.sin(half)), s = b.clone().addScaledVector(u, d).sub(c), e = b.clone().addScaledVector(w, d).sub(c), ang = s.angleTo(e), ax = s.clone().cross(e).normalize();
    for (let k = 0; k <= seg; k++) o.push(c.clone().add(s.clone().applyAxisAngle(ax, ang * k / seg)));
  }
  o.push(pts.at(-1).clone()); return o;
}
// Sweeps a section along a path. `side` is the direction the section's width points. Ends get a rounded cap.
const sweep = recipe('sweep', (path, sec, side = X, { cap = .5, closed = false, open = false } = {}) => {
  const n = path.length, m = sec.length, pos = [], nor = [], idx = [], T = V(), B = V(), N = V(), rings = [], ax = ['x', 'y', 'z'];
  const frame = i => { const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; T.copy(b).sub(a).normalize(); B.copy(side).addScaledVector(T, -side.dot(T)).normalize(); N.copy(T).cross(B); };
  const ring = (i, inset = 0, push = 0, tilt = 0) => { frame(i); rings.push(pos.length / 3); const c = Math.cos(tilt), s = Math.sin(tilt) * Math.sign(push || 1), k = path[i]; for (const [u, v, nu, nv] of sec) { const a = u - nu * inset, b = v - nv * inset; for (const q of ax) { pos.push(k[q] + B[q] * a + N[q] * b + T[q] * push); nor.push((B[q] * nu + N[q] * nv) * c + T[q] * s); } } };
  const lid = (i, inset, push) => { frame(i); const c = pos.length / 3, s = Math.sign(push), k = path[i]; for (const q of ax) { pos.push(k[q] + T[q] * push); nor.push(T[q] * s); } for (const [u, v, nu, nv] of sec) for (const q of ax) { pos.push(k[q] + B[q] * (u - nu * inset) + N[q] * (v - nv * inset) + T[q] * push); nor.push(T[q] * s); } for (let j = 0; j < m; j++) { const a = c + 1 + j, b = c + 1 + (j + 1) % m; s > 0 ? idx.push(c, a, b) : idx.push(c, b, a); } };
  const caps = !closed && !open, Q = 3;
  if (caps) { lid(0, cap, -cap); for (let q = Q; q > 0; q--) { const a = q / Q * PI / 2; ring(0, cap * (1 - Math.cos(a)), -cap * Math.sin(a), a); } }
  for (let i = 0; i < n; i++) ring(i);
  if (caps) { for (let q = 1; q <= Q; q++) { const a = q / Q * PI / 2; ring(n - 1, cap * (1 - Math.cos(a)), cap * Math.sin(a), a); } lid(n - 1, cap, cap); }
  for (let r = 0; r < rings.length - (closed ? 0 : 1); r++) for (let j = 0; j < m; j++) { const a = rings[r] + j, b = rings[r] + (j + 1) % m, q = rings[(r + 1) % rings.length], c = q + j, d = q + (j + 1) % m; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
});
const rod = (a, b, r, seg = 18) => sweep([a, b], ringOf(r, seg), Math.abs(b.x - a.x) > a.distanceTo(b) * .7 ? Z : X, { cap: Math.min(.15, r / 3) });
// Bead of weld where a tube meets a face: a slightly uneven ring round the section.
function weld(p, dir, side, w, h, r, size = .4) {
  const T = dir.clone().normalize(), B = side.clone().addScaledVector(T, -side.dot(T)).normalize(), N = T.clone().cross(B), s = section(w, h, r, 5), out = [];
  for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .7)); for (let j = 0; j < k; j++) { const t = j / k; out.push(p.clone().addScaledVector(B, a[0] + (b[0] - a[0]) * t).addScaledVector(N, a[1] + (b[1] - a[1]) * t)); } }
  out.forEach((q, i) => q.addScaledVector(T, .08 * Math.sin(i * 2.1))); return sweep(out, ringOf(size, 5), T, { closed: true });
}

/* ---------- shared parts ---------- */
const FR = [6.6, 10, 2.9]; // main frame tube, 66 x 100 mm with big corners
function bolt(k, m, r = .85) { k.add('metal', puck(r * 1.55, .22, .07, 18), m); k.add('chrome', lathe([[0, .2], [r, .2], [r, .8], [r * .86, .95], [r * .5, .95], [r * .5, .35]], 18), m); k.add('dark', new THREE.CircleGeometry(r * .56, 6), m, at(0, .42, 0), new THREE.Matrix4().makeRotationX(-PI / 2)); }
const boltX = (k, x, y, z, r) => bolt(k, alongX(x, y, z, Math.sign(x)), r);
// The turning part of a pulley about x: grooved rim and pierced web. `r` is where the cable runs.
function rotor(k, r, w = 2.5) {
  const R = r + .75, h = w / 2; k.add('nylon', lathe([[R - 2.1, -h], [R - .25, -h], [R, -h + .2], [R, -h + .42], [r + .02, -.3], [r - .2, 0], [r + .02, .3], [R, h - .42], [R, h - .2], [R - .25, h], [R - 2.1, h], [R - 2.3, h - .25], [R - 2.3, -h + .25], [R - 2.1, -h]], 56), alongX(0, 0, 0));
  const s = new THREE.Shape(); s.absarc(0, 0, R - 2.1, 0, PI * 2, false); const c = (R - .6) / 2; for (let i = 0; i < 6; i++) s.holes.push(hole(c * Math.cos(i * PI / 3), c * Math.sin(i * PI / 3), Math.min((R - 3.6) / 2 - .4, c * .4))); k.add('nylon', plate(s, 1, .12, 12), sidePlane(0));
}
const hub = (k, y, z, w = 2.7) => k.add('metal', puck(1.6, w, .14, 26), alongX(-w / 2, y, z));
function cheeks(k, shape, y, z, { gap = 1.75, t = .7, key = 'accent' } = {}) { hub(k, y, z, gap * 2 - .1); for (const s of [-1, 1]) { k.add(key, plate(shape, t, .16, 10), sidePlane(s * (gap + t / 2))); boltX(k, s * (gap + t), y, z, .95); } }
const foot = (k, x, z, r = 3.4) => k.add('rubber', lathe([[0, 0], [r, 0], [r + .2, .25], [r - .1, 1.5], [r - .5, 1.9], [0, 1.9]], 28), at(x, 0, z));
// Fluted hand knob on a turned collar, axis +y.
function knob(k, m, r = 2.3) {
  const s = new THREE.Shape(), n = 72; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = r * (1 + .05 * Math.cos(a * 9)); i ? s.lineTo(q * Math.cos(a), q * Math.sin(a)) : s.moveTo(q, 0); } s.closePath();
  k.add('metal', lathe([[0, 0], [1.35, 0], [1.5, .15], [1.5, 1], [.95, 1.2], [.95, 2.4], [0, 2.4]], 24), m); k.add('touch', plate(s, 1.9, .35, 4), m, at(0, 3, 0), new THREE.Matrix4().makeRotationX(-PI / 2)); k.add('metal', puck(r * .5, .25, .08), m, at(0, 3.9, 0));
}

// Cable path round pulleys in the plane x=0. Stops are {y, z, r, turn}: turn +1 or -1 is the way round, no r means an end.
function route(stops) {
  const pts = [], lines = stops.slice(0, -1).map((a, i) => { const b = stops[i + 1], dz = b.z - a.z, dy = b.y - a.y, s1 = (a.turn ?? 0) * (a.r ?? 0), s2 = (b.turn ?? 0) * (b.r ?? 0), th = Math.atan2(dy, dz) - Math.asin(clamp((s2 - s1) / Math.hypot(dz, dy), -1, 1)), nz = -Math.sin(th), ny = Math.cos(th); return [[a.z - s1 * nz, a.y - s1 * ny], [b.z - s2 * nz, b.y - s2 * ny]]; });
  stops.forEach((s, i) => { if (!s.r) return pts.push(V(0, s.y, s.z)); const p = lines[i - 1][1], q = lines[i][0], a0 = Math.atan2(p[1] - s.y, p[0] - s.z); let da = Math.atan2(q[1] - s.y, q[0] - s.z) - a0; while (da * s.turn < -1e-6) da += s.turn * PI * 2; const n = Math.max(3, Math.ceil(Math.abs(da) / .11)); for (let j = 0; j <= n; j++) pts.push(V(0, s.y + s.r * Math.sin(a0 + da * j / n), s.z + s.r * Math.cos(a0 + da * j / n))); });
  return pts;
}
const CR = .32, SEG = 10; // cable: 6.4 mm over its nylon coat

// Crimped stop, swivel eye and carabiner, built up +y. The carabiner's lower bow sits round y0 + 3.4.
const HANG = 18;
function hanger(k, y0 = 0) {
  const cy = y0 + 7.6, ring = [], eye = [];
  for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2, t = Math.sin(a); ring.push(V(0, cy + 4.3 * t, (1.35 + .45 * t) * Math.cos(a) * (1 + .12 * Math.cos(2 * a)))); } k.add('chrome', sweep(ring, ringOf(.42, 10), X, { closed: true })); k.add('metal', puck(.66, 2.9, .15, 16), at(0, cy - 1.2, 1.42));
  for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; eye.push(V(1.05 * Math.cos(a), y0 + 12.4 + 1.15 * Math.sin(a), 0)); } k.add('metal', sweep(eye, ringOf(.34, 8), Z, { closed: true }));
  k.add('metal', puck(.95, 1.5, .2), at(0, y0 + 13.3, 0)); k.add('rubber', lathe([[0, 0], [1.25, 0], [1.6, .3], [1.6, 1.2], [1.05, 3.4], [.55, 4.6], [0, 4.6]], 26), at(0, y0 + 14.7, 0)); return y0 + HANG;
}
function gripSleeve(k, m, r, R, L, collar = true) {
  const p = [[r, 0], [R - .12, 0], [R, .15]], n = Math.floor((L - 2) / .95); for (let i = 0; i < n; i++) { const y = 1 + i * .95; p.push([R, y + .6], [R - .13, y + .7], [R - .13, y + .85], [R, y + .95]); } p.push([R, L - .2], [R - .12, L], [r, L]); k.add('rubber', lathe(p, 20, .7), m);
  if (collar) k.add('metal', lathe([[r, -1.1], [R + .1, -1.1], [R + .25, -.95], [R + .25, -.1], [R + .1, .05], [r, .05]], 26), m);
}
// Cambered bar. Local origin is the line through both hands; the middle rises above it and the ends slope down.
function bar(k, { handX, flat, end, slope, r, from, R, bend }) {
  const t = Math.tan(slope), rise = (handX - flat) * t; k.add('chrome', sweep(bent([V(-end, (handX - end) * t, 0), V(-flat, rise, 0), V(flat, rise, 0), V(end, (handX - end) * t, 0)], bend, 10), ringOf(r, 22), Z, { cap: .3 }));
  for (const s of [-1, 1]) { const m = aim(V(s * from, (handX - from) * t, 0), V(s, -t, 0)), L = (end - .8 - from) / Math.cos(slope); gripSleeve(k, m, r, R, L); k.add('metal', lathe([[0, L], [R + .25, L], [R + .25, L + .8], [R + .15, L + 1.2], [R - .2, L + 1.5], [0, L + 1.5]], 26), m); }
  const kn = Math.min(flat - 6, 10); if (kn > 3) for (const s of [-1, 1]) { const p = [[r, 0]]; for (let i = 0; i < kn / .3; i++) p.push([r + .07, i * .3 + .1], [r + .02, i * .3 + .24]); p.push([r, kn]); k.add('metal', lathe(p, 18, .3), alongX(s > 0 ? 4.4 : -4.4 - kn, rise, 0)); }
  k.add('metal', lathe([[r, -2.7], [r + .45, -2.7], [r + .6, -2.5], [r + .6, 2.5], [r + .45, 2.7], [r, 2.7]], 26), alongX(0, rise, 0));
  const lug = outline([[-2.6, 0], [2.6, 0], [1.5, 4.1, 1.4], [-1.5, 4.1, 1.4]], .4); lug.holes.push(hole(0, 2.8, .72)); k.add('metal', plate(lug, .8, .14, 8), at(0, rise + r * .8, 0)); return hanger(k, rise + r * .8);
}
// Single stirrup handle: a turning rubber grip hung in a bent steel D.
function stirrup(k) {
  k.add('chrome', sweep(bent([V(-6.7, 0, 0), V(-6.7, 5.5, 0), V(-1.3, 15.4, 0), V(1.3, 15.4, 0), V(6.7, 5.5, 0), V(6.7, 0, 0)], [4, 1.3, 1.3, 4], 7), ringOf(.55, 14), Z, { cap: .2 }));
  k.add('chrome', rod(V(-7.6, 0, 0), V(7.6, 0, 0), .7)); gripSleeve(k, alongX(-5.6, 0, 0), .7, 1.65, 11.2, false);
  for (const s of [-1, 1]) { k.add('metal', puck(2.05, .7, .18, 28), alongX(s * 5.5, 0, 0, s)); k.add('metal', puck(1.15, 1.5, .2), alongX(s * 6, 0, 0, s)); k.add('chrome', puck(.95, .5, .15), alongX(s * 7.4, 0, 0, s)); } return hanger(k, 11.6);
}

// All lettering lives in one small picture: the machine's name on top, plate weights below.
const STACK = { n: 16, pick: 9, pitch: 2.55, y0: 17.5, long: 27, deep: 11.5 };
const labelMat = title => new THREE.MeshStandardMaterial({ map: canvasTex(1024, 512, g => { g.fillStyle = '#ebe9e4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 74px "Segoe UI", Arial, sans-serif'; g.letterSpacing = '16px'; g.fillText(title, 512, 82); g.letterSpacing = '0px'; g.font = '600 84px "Segoe UI", Arial, sans-serif'; for (let i = 0; i < STACK.n; i++) g.fillText((i + 1) * 5, (i % 8) * 128 + 64, 196 + (i >> 3) * 128 + 34); }, { srgb: true }), transparent: true, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const sign = recipe('sign', (w, h, u, v, uw, vh) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let j = 0; j < 4; j++) a.setXY(j, (u + a.getX(j) * uw) / 1024, 1 - (v + (1 - a.getY(j)) * vh) / 512); return g; });
function letters(k, x, y, z, w, h, ...where) { k.add('label', sign(w, h, ...where), basis(V(0, 0, -1), Y, X, V(x, y, z))); }

// Weight stack, guide rods, header and guards. Plates face +x so the pin and numbers show from the side. `up` gets the parts that rise.
function tower(k, up, { zs, zf, zr, top = 199 }) {
  const { n, pick, pitch, y0, long, deep } = STACK, gr = 8.6, hx = deep / 2, topY = y0 + n * pitch, flat = basis(Z, X, Y), yOf = i => y0 + (i + .5) * pitch;
  for (const s of [-1, 1]) { const z = zs + s * gr; k.add('chrome', rod(V(0, 14, z), V(0, top - 9, z), .95, 20)); k.add('metal', puck(1.9, 1.6, .3), at(0, 13.9, z)); k.add('rubber', lathe([[1, 0], [2.1, 0], [2.3, .3], [2, 1.05], [2.3, 1.8], [2.1, 2.1], [1, 2.1]], 22), at(0, 15.4, z)); }
  const pg = plate(outline([[-long / 2, -hx], [long / 2, -hx], [long / 2, hx], [-long / 2, hx]], 1.3), pitch - .16, .32, 4);
  for (let i = 0; i < n; i++) { const q = i >= n - pick ? up : k, y = yOf(i), c = n - 1 - i; q.add('plate', pg, at(0, y, zs), flat); q.add('dark', new THREE.CircleGeometry(.66, 14), basis(V(0, 0, -1), Y, X, V(hx + .015, y, zs))); q.add('metal', new THREE.TorusGeometry(.74, .11, 6, 18), sidePlane(0), at(zs, y, -hx - .02)); letters(q, hx + .05, y, zs + 5.2, 3.6, 2, (c % 8) * 128, 184 + (c >> 3) * 128, 128, 71); }
  k.add('dark', new THREE.CircleGeometry(1.5, 20), at(0, y0 + (n - pick) * pitch - .06, zs), new THREE.Matrix4().makeRotationX(-PI / 2));
  // top plate, stem and yoke, then the selector pin in the lowest raised plate
  up.add('metal', rbox(deep - .6, 2.6, long - 1.2, .5), at(0, topY + 1.45, zs)); for (const s of [-1, 1]) up.add('nylon', lathe([[1, 0], [2, 0], [2, 2.2], [1.7, 2.5], [1, 2.5]], 22), at(0, topY + 2.7, zs + s * gr));
  up.add('metal', lathe([[0, 0], [2.1, 0], [2.1, .8], [1.3, 1.4], [1.3, 5.2], [.95, 5.8], [0, 5.8]], 26), at(0, topY + 2.7, zs)); up.add('chrome', new THREE.CylinderGeometry(1.75, 1.75, 1.3, 6), at(0, topY + 5, zs));
  const low = y0 + (n - pick) * pitch, py = yOf(n - pick); up.add('chrome', rod(V(0, y0 + 1, zs), V(0, low + .4, zs), .95)); for (let y = y0 + pitch / 2 + 1; y < low; y += pitch) up.add('dark', new THREE.CircleGeometry(.42, 10), basis(V(0, 0, -1), Y, X, V(.96, y, zs)));
  up.add('chrome', rod(V(hx - .2, py, zs), V(hx + 2.4, py, zs), .55)); up.add('touch', lathe([[0, 0], [1.1, 0], [1.35, .2], [1.35, .7], [.9, 1.2], [1, 1.7], [1.65, 2.3], [1.75, 3], [1.45, 3.7], [.8, 4.1], [0, 4.2]], 28), alongX(hx + 1.6, py, zs));
  // tray and header
  k.add('accent', rbox(14.6, 2.4, zr - zf - 9.6, .8), at(0, 12.7, (zf + zr) / 2 - .2)); const hl = long + 3.4; k.add('accent', rbox(15.6, 13, hl, 2.2, 4), at(0, top - 7.5, zs)); for (const s of [-1, 1]) k.add('metal', rbox(.3, .35, hl - 5, .12), at(s * 7.82, top - 12, zs)); letters(k, 7.86, top - 7.2, zs, hl - 3, 4.4, 0, 0, 1024, 164);
  // far side: slotted steel sheet. Near side: smoked clear guard with a window for the pin
  const lo = 14.4, hi = top - 14.6, a = zs - long / 2 - 1.2, b = zs + long / 2 + 1.2, rect = () => outline([[a, lo], [b, lo], [b, hi], [a, hi]], 2.4), back = rect(), sp = (b - a - 7) / 4;
  for (let c = 0; c < 5; c++) for (let y = lo + 10 + (c % 2 ? 7 : 0); y < hi - 7; y += 14) back.holes.push(slot(a + 3.5 + c * sp, y, 1.15, 10.4)); k.add('accent', plate(back, .5, .1, 4), sidePlane(-7.4));
  const win = outline([[zs - 4.4, 17], [zs + 8, 17], [zs + 8, 128], [zs - 4.4, 128]], 3.4), front = rect(); front.holes = [new THREE.Path(win.getPoints(8).reverse())]; k.add('shield', plate(front, .5, .14, 10), sidePlane(7.4));
  k.add('rubber', sweep(win.getPoints(8).slice(0, -1).map(q => V(7.4, q.y, q.x)), ringOf(.4, 8), X, { closed: true })); // trim round the window
  for (const s of [-1, 1]) for (const z of [a + 2, b - 2]) for (const y of [lo + 2.6, hi - 2.6]) { k.add('metal', puck(.8, 1.3, .1, 16), alongX(s * 5.9, y, z, s)); boltX(k, s * 7.66, y, z, .6); }
  return { stackTop: topY + 8.4, pin: [hx + 4, py, zs] };
}

// Upholstered seat: squarer at the back, narrower in front, with a rolled edge, sewn inner panel, piping and stitches.
function rim(topY, W, D, H) {
  const N = 96, O = Array.from({ length: N }, (_, i) => { const a = i / N * PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / 4.6, z = Math.sign(s) * Math.abs(s) ** e * D / 2; return [Math.sign(c) * Math.abs(c) ** e * W / 2 * (1 - .14 * z / D), z]; });
  const nrm = O.map((_, i) => { const a = O[(i + N - 1) % N], b = O[(i + 1) % N], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z); return [x / l, z / l]; }), fall = z => -1.5 * smooth(D * .2, D * .52, z) - .35 * smooth(16, 0, Math.abs(z + 2)), yAt = (y, z, f) => topY - H + y + fall(z) * f; return { N, O, nrm, yAt };
}
const padding = recipe('pad', (topY, cz, W, D, H) => {
  const { N, O, nrm, yAt } = rim(topY, W, D, H);
  // [inset from the outline, height, how much of the top's shape it follows]
  const edge = [[2.2, 0, 0], [.7, .25, 0], [.15, .8, 0], [0, 1.6, 0], [-.15, 3.2, .3], [0, 4.8, .7], [.35, 5.7, .9], [1, 6.35, 1], [2, 6.75, 1], [3.2, 6.92, 1], [4.4, 6.88, 1], [4.8, 6.6, 1], [5, 6.4, 1], [5.2, 6.6, 1], [5.6, 6.9, 1], [7, 7.02, 1]], pos = [], idx = [], put = (d, y, f, q = 1) => { for (let i = 0; i < N; i++) { const z = (O[i][1] - nrm[i][1] * d) * q; pos.push((O[i][0] - nrm[i][0] * d) * q, yAt(y, z, f), cz + z); } };
  for (const e of edge) put(...e); for (const q of [.75, .5, .25]) put(7, 7.02, 1, q); const M = edge.length + 2, c = pos.length / 3; pos.push(0, yAt(7.02, 0, 1), cz);
  for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; idx.push(a, a + N, b, b, a + N, b + N); } for (let i = 0; i < N; i++) idx.push(M * N + i, c, M * N + (i + 1) % N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
function cushion(k, topY, cz, W, D, H = 7) {
  const { N, O, nrm, yAt } = rim(topY, W, D, H); k.add('pad', padding(topY, cz, W, D, H));
  for (const [y, f] of [[1.5, 0], [5.15, .8]]) k.add('piping', sweep(O.map((p, i) => V(p[0] + nrm[i][0] * .1, yAt(y, p[1], f), cz + p[1] + nrm[i][1] * .1)), ringOf(.36, 6), Y, { closed: true }));
  for (const d of [4.15, 5.85]) { const L = O.map((p, i) => { const z = p[1] - nrm[i][1] * d; return V(p[0] - nrm[i][0] * d, yAt(6.91, z, 1) + .04, cz + z); }); let run = 0, next = 0; for (let i = 0; i < N; i++) { const a = L[i], b = L[(i + 1) % N], l = a.distanceTo(b); while (next < run + l) { k.add('stitch', new THREE.CylinderGeometry(.11, .11, .72, 4, 1, true), aim(a.clone().lerp(b, (next - run) / l), b.clone().sub(a))); next += 1.15; } run += l; } }
  k.add('accent', plate(new THREE.Shape(O.map((p, i) => new THREE.Vector2(p[0] - nrm[i][0] * 1.4, p[1] - nrm[i][1] * 1.4))), 1.3, .3, 4), at(0, topY - H - .5, cz), basis(X, Z, V(0, -1, 0)));
}
function roller(k, s, x0, x1, y, z, r) {
  const L = x1 - x0, m = alongX(s * x0, y, z, s), e = 1.7, p = [[2.2, 0]]; for (let i = 0; i <= 6; i++) { const t = i / 6 * PI / 2; p.push([r - e + e * Math.sin(t), e * (1 - Math.cos(t))]); } for (let i = 0; i <= 6; i++) { const t = i / 6 * PI / 2; p.push([r - e + e * Math.cos(t), L - e + e * Math.sin(t)]); } p.push([2.2, L]);
  k.add('foam', lathe(p, 44, .7), m); k.add('metal', lathe([[0, L - .4], [r - 1.9, L - .4], [r - 1.7, L - .1], [r - 1.8, L + .35], [r - 2.4, L + .6], [1.6, L + .75], [0, L + .75]], 36), m); k.add('nylon', lathe([[0, -.7], [r - 1.8, -.7], [r - 1.6, -.4], [r - 1.6, .3], [0, .3]], 32), m); bolt(k, m.clone().multiply(at(0, L + .7, 0)), .75);
}
// Moulded end cap that closes an open tube.
const endCap = (k, p, dir, side, w, h, r) => k.add('accent', sweep([p.clone().addScaledVector(dir, .1), p.clone().addScaledVector(dir, 1.5)], section(w + .35, h + .35, r + .15), side, { cap: .55 }));
// Floor member across the machine, on rubber feet, with two struts up to the rear upright.
function crossFoot(k, z, half, struts) {
  k.add('frame', sweep([V(-half, 5, z), V(half, 5, z)], section(9, 6, 2.6), Z, { cap: .2 })); for (const s of [-1, 1]) { foot(k, s * (half - 3.5), z); endCap(k, V(s * half, 5, z), V(s, 0, 0), Z, 9, 6, 2.6); k.add('frame', weld(V(s * FR[0] / 2, 5, z), X, Z, 9, 6, 2.6)); if (struts) k.add('frame', sweep(bent([V(s * 2.4, 48, z), V(s * 9.5, 40, z), V(s * (half - 6), 6.6, z)], 14, 9), section(5, 4.4, 1.9), Z, { cap: .2 })); }
}

/* ---------- moving parts ---------- */
// Joins the still frame to its moving parts. The cable runs hand -> first pulley (`p`, inside the swivel if there is one) -> ... -> stack.
function rig({ name, k, up, hk, sw, also, mats, spec, tail, pulleys, p, leave, drop, stackTop, swivelZ, rest, start, lift, spinR }) {
  const G = k.build(name), U = up.build('stack'), H = hk.build('handle'), W = sw?.build('swivel'); G.add(U, H); if (also) G.add(also); if (W) { W.position.z = swivelZ; G.add(W); }
  // wrap round the first pulley: rings run from the fixed side, and only as many are drawn as the cable touches
  const step = .06, rings = 66, arc = []; for (let i = 0; i <= rings; i++) { const a = leave + i * step; arc.push(V(0, p.y + p.r * Math.sin(a), p.z - (swivelZ ?? 0) + p.r * Math.cos(a))); }
  const ak = new Kit(spec, mats); ak.add('cable', sweep(arc, ringOf(CR, SEG), X, { open: true })); const wrap = new THREE.Mesh(ak.geo(), mats.solid); wrap.name = 'cableWrap'; wrap.castShadow = wrap.receiveShadow = true; (W ?? G).add(wrap);
  // the two lengths of cable that change, and the pulleys that spin
  const ck = new Kit(spec, mats); ck.add('cable', new THREE.CylinderGeometry(CR, CR, 1, SEG, 1, true), at(0, .5, 0)); const cable = new THREE.InstancedMesh(ck.geo(), mats.solid, 2); cable.name = 'cable';
  const rk = new Kit(spec, mats); rotor(rk, spinR); const wheels = new THREE.InstancedMesh(rk.geo(), mats.solid, pulleys.length); wheels.name = 'pulleys'; for (const m of [cable, wheels]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); }
  const M = new THREE.Matrix4(), S = new THREE.Matrix4(), hand = V(0, 0, 0), tip = V(0, 0, 0), dir = V(0, 0, 0), one = V(1, 1, 1), q = new THREE.Quaternion(), scale = V(1, 1, 1), state = { lift: 0, travel: 0 };
  // Straight length from the hand to the pulley plus the wrap, for a hand at height y and distance z in the pulley's plane.
  let angle = 0; const pull = (y, z) => { const dz = p.z - z, dy = p.y - y, L = Math.hypot(dz, dy), r = Math.min(p.r, L), th = Math.atan2(dy, dz) + Math.asin(r / L); angle = th + PI / 2 - leave; if (angle < 0) angle += PI * 2; tip.set(0, p.y + p.r * Math.cos(th), p.z - p.r * Math.sin(th)); return Math.sqrt(L * L - r * r) + p.r * angle; };
  const base = pull(rest.y, rest.z);
  G.userData.setHand = h => {
    hand.set(h.x ?? 0, h.y, h.z); let yaw = 0, z = hand.z; if (W) { yaw = Math.atan2(-hand.x, swivelZ - hand.z); z = swivelZ - Math.hypot(hand.x, swivelZ - hand.z); }
    const travel = pull(hand.y, z) - base, up = state.lift = clamp(h.lift ?? travel, 0, 112); state.travel = travel;
    if (W) { const d = tip.z - swivelZ; W.rotation.y = yaw; tip.set(d * Math.sin(yaw), tip.y, swivelZ + d * Math.cos(yaw)); }
    dir.copy(tip).sub(hand).normalize(); q.setFromUnitVectors(Y, dir); H.position.copy(hand); H.quaternion.copy(q); U.position.y = up;
    wrap.geometry.setDrawRange(0, clamp(Math.ceil(angle / step), 0, rings) * SEG * 6);
    hand.addScaledVector(dir, tail); scale.set(1, hand.distanceTo(tip), 1); cable.setMatrixAt(0, M.compose(hand, q, scale));
    hand.set(0, stackTop + up, drop.z); scale.set(1, Math.max(.1, drop.y - stackTop - up), 1); cable.setMatrixAt(1, M.compose(hand, q.identity(), scale)); cable.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < pulleys.length; i++) { const w = pulleys[i]; M.makeRotationX(-w.turn * travel / w.r); scale.set(1, w.r / spinR, w.r / spinR); S.compose(hand.set(0, w.y, w.z - (i || !W ? 0 : swivelZ)), q.identity(), scale); M.premultiply(S); if (!i && W) M.premultiply(S.compose(hand.set(0, 0, swivelZ), q.setFromAxisAngle(Y, yaw), one)); wheels.setMatrixAt(i, M); } wheels.instanceMatrix.needsUpdate = true;
    return state.lift;
  };
  G.userData.state = state; G.userData.setHand({ ...start, lift }); let t = 0; G.traverse(o => { if (o.isMesh) t += (o.geometry.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : 1) * (o.geometry.index ? 0 : 1); }); G.userData.triangles = t; return G;
}

/* ---------- lat pulldown ---------- */
// barY, barZ: the line through both hands. handX: each hand's distance from the middle. restY: hand height at which the weights touch down.
// seatY: top of the cushion. padY, padZ, padR: thigh roller centre line and radius. dropZ: where the cable hangs straight down.
// lift: fixes the raised height (cm) at the start; left out, it follows the cable.
export function latPulldown({ barY = 120, barZ = 13, handX = 39, seatY = 44.5, seatZ = -3, seatW = 34, seatD = 37, padY = 68, padZ = 27, padR = 5.5, dropZ = 11, restY = 176, lift, finish } = {}) {
  const f = { ...PALETTE, ...finish }, spec = solids(f), mats = { ...equipmentMaterials(finish), label: labelMat('LAT PULLDOWN') }, kit = () => new Kit(spec, mats), k = kit(), up = kit(), hk = kit();
  const zf = 63, zs = 84, zr = 105.5, by = 222, rg = 6.4, py = 208.6, p1 = { y: py, z: dropZ + rg, r: rg, turn: -1 }, p2 = { y: py, z: zs - rg, r: rg, turn: -1 }, [fw, fh, fr] = FR, sec = section(fw, fh, fr);

  // frame: one bent arch (rear upright and boom), one bent J (base and seat post), front upright
  k.add('frame', sweep(bent([V(0, 6, zr), V(0, by, zr), V(0, by, dropZ - 3)], 27, 22), sec, X, { cap: .3 })); endCap(k, V(0, by, dropZ - 3), V(0, 0, -1), X, fw, fh, fr); const px = seatZ - 1.5;
  k.add('frame', sweep(bent([V(0, 7, zr - 2), V(0, 7, px + 8), V(0, seatY - 17.5, px)], 17, 18), section(fw, 8.6, 2.8), X, { cap: .7 }));
  k.add('frame', sweep([V(0, 8, zf), V(0, 203, zf)], section(fw, 8, 2.8), X, { cap: 1.4 })); k.add('frame', weld(V(0, 11.4, zf), Y, X, fw, 8, 2.8)); k.add('frame', weld(V(0, 11.4, zr), Y, X, fw, fh, fr));
  crossFoot(k, px + 11, 27); crossFoot(k, zr, 37, true); foot(k, 0, zf, 3);
  // side plates joining the front upright to the boom; the gap between them lets the cable through
  const g1 = outline([[zf - 4.3, 189], [zf + 4.3, 189], [zf + 4.3, 209, 7], [zf + 11, by - 2.6], [zf + 11, by + 2.8], [zf - 11, by + 2.8], [zf - 11, by - 2.6], [zf - 4.3, 209, 7]], 2.4);
  for (const s of [-1, 1]) { k.add('accent', plate(g1, .9, .2), sidePlane(s * (fw / 2 + .45))); for (const [y, z] of [[193.5, zf], [201, zf], [by, zf - 7.6], [by, zf + 7.6]]) boltX(k, s * (fw / 2 + .9), y, z, .95); }
  k.add('frame', plate(outline([[zf - 4.6, 10], [zf - 4.6, 30, 2], [zf - 7, 26, 5], [zf - 20, 11.6, 2], [zf - 20, 10, .5]], 1), 1, .25), sidePlane(0));
  for (const p of [p1, p2]) { cheeks(k, outline([[p.z - 6.5, by - 2], [p.z - 2.9, py - 1.5, 3.5], [p.z, py - 4.6, 3.6], [p.z + 2.9, py - 1.5, 3.5], [p.z + 6.5, by - 2]], 2), py, p.z); for (const s of [-1, 1]) k.add('accent', rbox(1.9, 1.4, 12, .4), at(s * 2.4, by - fh / 2 - .1, p.z)); }

  // seat on a telescoping post with a spring knob
  const pB = V(0, seatY - 17.5, px), pd = V(0, seatY - 24.5, -8).normalize(); k.add('metal', sweep([pB.clone().addScaledVector(pd, -4), pB.clone().addScaledVector(pd, 10)], section(4.6, 6, 1.4), X, { cap: .2 }));
  k.add('nylon', sweep([pB.clone().addScaledVector(pd, .3), pB.clone().addScaledVector(pd, 1.6)], section(fw - .3, 8.3, 2.7), X, { cap: .3 })); const kp = pB.clone().addScaledVector(pd, -5.6); knob(k, alongX(fw / 2 - .1, kp.y, kp.z), 2.4); k.add('accent', rbox(12, 1.6, 22, .7), at(0, seatY - 8.6, seatZ)); cushion(k, seatY, seatZ, seatW, seatD);
  // thigh rollers on a curved arm from the front upright
  const pv = V(0, padY + 16, zf - 7.4); k.add('frame', sweep(bent([pv, V(0, pv.y - 1.5, zf - 19), V(0, padY + 1, padZ + 1)], 16, 14), section(4.6, 6, 2), X, { cap: .8 })); const lug = outline([[zf - 4.4, pv.y - 9], [zf - 4.4, pv.y + 9], [zf - 8, pv.y + 6, 4], [zf - 11.8, pv.y, 4], [zf - 8, pv.y - 6, 4]], 1);
  for (const s of [-1, 1]) { k.add('accent', plate(lug, .8, .18), sidePlane(s * 2.9)); boltX(k, s * 3.3, pv.y, pv.z, 1.05); roller(k, s, 4.4, 26, padY, padZ, padR); } k.add('accent', rbox(7, 20, 1.2, .5), at(0, pv.y, zf - 4.4)); knob(k, alongX(3.2, pv.y - 5.4, zf - 7.4), 1.8);
  k.add('metal', puck(2.9, 7.2, .3, 32), alongX(-3.6, padY, padZ)); k.add('chrome', rod(V(-25, padY, padZ), V(25, padY, padZ), 1.2));

  const T = tower(k, up, { zs, zf, zr }), tail = bar(hk, { handX, flat: 23, end: handX + 22, slope: 16 * PI / 180, r: 1.4, from: 31, R: 1.75, bend: 16 });
  k.add('cable', sweep(route([{ y: py + rg, z: p1.z }, p2, { y: py - .4, z: zs }]), ringOf(CR, SEG), X, { cap: .05 }));
  const G = rig({ name: 'latPulldown', k, up, hk, mats, spec, tail, pulleys: [p1, p2], p: p1, leave: PI / 2, drop: { y: py, z: zs }, stackTop: T.stackTop, rest: { y: restY, z: dropZ }, start: { x: 0, y: barY, z: barZ }, lift, spinR: rg });
  G.userData.points = { pulley: [0, py, p1.z], stack: [6, 50, zs], pin: T.pin, seat: [0, seatY, seatZ], rollers: [15, padY + padR, padZ], shroud: [7.4, 140, zs] }; return G;
}

/* ---------- cable station ---------- */
// attachment 'bar': both hands, handX from the middle. 'single': one stirrup handle in the hand at x = handX (+x is their left).
// carriageY: height of the sliding pulley on its column. rest: hand position {y, z} at which the weights touch down.
export function cableStation({ attachment = 'bar', barY = 105, barZ = 30, handX = 15, carriageY = 203, rest, lift, finish } = {}) {
  const f = { ...PALETTE, ...finish }, spec = solids(f), mats = { ...equipmentMaterials(finish), label: labelMat('CABLE STATION') }, kit = () => new Kit(spec, mats), k = kit(), up = kit(), hk = kit(), sw = kit(), ca = kit(), [fw, fh, fr] = FR, sec = section(fw, fh, fr), one = attachment === 'single';
  const zf = 67, zs = 87, zr = 111, by = 224, zc = 55, r = 5, rb = 8, z0 = 46.4; // z0: the cable drops down the middle of the swivel here
  const pc = { y: carriageY, z: z0 - r, r, turn: -1 }, pa = { y: 10.8, z: z0 + r, r, turn: 1 }, pd = { y: 10.8, z: zs + 2 * rb - r, r, turn: 1 }, pt = { y: 207, z: zs + rb, r: rb, turn: 1 };

  k.add('frame', sweep(bent([V(0, 6, zr), V(0, by, zr), V(0, by, 47)], 27, 22), sec, X, { cap: .3 })); endCap(k, V(0, by, 47), V(0, 0, -1), X, fw, fh, fr); k.add('frame', sweep([V(0, 12, zf), V(0, by - 4, zf)], section(fw, 7.4, 2.7), X, { cap: .4 })); k.add('frame', weld(V(0, by - fh / 2 - .1, zf), Y, X, fw, 7.4, 2.7)); k.add('frame', weld(V(0, 9, zr), Y, X, fw, fh, fr));
  // base: two long rails that open out round the user's feet
  crossFoot(k, zr, 35, true); for (const s of [-1, 1]) { k.add('frame', sweep(bent([V(s * 7.6, 5.4, zr + 3), V(s * 7.6, 5.4, 62), V(s * 35, 5.4, 25)], 24, 16), section(7.2, 5.6, 2.4), Y, { cap: .3 })); endCap(k, V(s * 35, 5.4, 25), V(s * 27.4, 0, -37).normalize(), Y, 7.2, 5.6, 2.4); foot(k, s * 32.8, 28, 2.6); foot(k, s * 7.6, 64, 2.6); k.add('metal', rod(V(s * 1.2, 10.8, pd.z), V(s * 9, 10.8, pd.z), .8)); k.add('accent', rbox(1.6, 8, 5, .5), at(s * 7.6, 10.4, pd.z)); }
  // boot: two plates that carry the column, the front upright and the lower pulley
  const boot = outline([[z0 - 1.6, 5], [z0 - 1.6, 16, 3], [zc - 4.4, 30, 3], [zf + 3, 30, 2], [zf + 5.4, 5, 1]], 2); for (const s of [-1, 1]) { k.add('accent', plate(boot, 1, .22), sidePlane(s * 3.85)); boltX(k, s * 4.35, pa.y, pa.z, 1); for (const [y, z] of [[25.5, zc], [25.5, zf], [18.5, zf]]) boltX(k, s * 4.35, y, z, .9); k.add('frame', rbox(3.4, 4, 9, .8), at(s * 5.4, 7.4, zf - 2)); } hub(k, pa.y, pa.z, 6.6);

  // square column with adjustment holes
  const cs = 5.6, c1 = by - fh / 2; k.add('metal', sweep([V(0, 18, zc), V(0, c1, zc)], section(cs, cs, 1.1, 4), X, { cap: .1 })); k.add('accent', rbox(9, 3, 9, .8), at(0, c1 - 1.4, zc));
  for (let y = 38; y < 212; y += 7) { k.add('dark', new THREE.CircleGeometry(.85, 16), basis(V(0, 0, -1), Y, X, V(cs / 2 + .03, y, zc))); k.add('chrome', new THREE.TorusGeometry(.95, .13, 6, 18), sidePlane(0), at(zc, y, -cs / 2 - .02)); } for (const y of [80, 132, 178]) k.add('accent', rbox(4.4, 3.2, zf - zc - 5, .6), at(0, y, (zf + zc) / 2 - .4));
  // sliding carriage with spring pin; its pulley arm swivels round the cable itself
  ca.add('accent', rbox(9.4, 18, 9.4, 1.8, 4), at(0, carriageY, zc)); for (const s of [-1, 1]) { ca.add('nylon', rbox(8.4, 1, 8.4, .4), at(0, carriageY + s * 9.2, zc)); ca.add('accent', plate(outline([[-3.4, 4.6], [3.4, 4.6], [2.6, -2, 2.6], [0, -2.7, 2.4], [-2.6, -2, 2.6]], .4), 1.5, .25), at(0, carriageY + s * 6.4, z0), basis(X, Z, V(0, -1, 0))); boltX(ca, 4.7, carriageY + s * 6.3, zc + 2.4, .6); boltX(ca, 4.7, carriageY + s * 6.3, zc - 2.4, .6); } knob(ca, alongX(4.6, carriageY, zc), 2.3);
  const sz = pc.z - z0; sw.add('metal', puck(1.75, 10.6, .25, 28), at(0, carriageY - 5.3, 0)); cheeks(sw, outline([[1.5, carriageY - 4.6], [1.5, carriageY + 4.6], [sz, carriageY + 2.9, 3], [sz - 3.2, carriageY, 3], [sz, carriageY - 2.9, 3]], 1), carriageY, sz, { gap: 1.7, t: .8 });
  cheeks(k, outline([[pt.z - 7.5, by - 2], [pt.z - 3, pt.y - 1.5, 3.5], [pt.z, pt.y - 4.8, 3.6], [pt.z + 3, pt.y - 1.5, 3.5], [pt.z + 7.5, by - 2]], 2), pt.y, pt.z); hub(k, pd.y, pd.z, 3);

  const T = tower(k, up, { zs, zf: zf + .5, zr, top: 196 }), tail = one ? stirrup(hk) : bar(hk, { handX, flat: 6.5, end: Math.max(25, handX + 10), slope: 13 * PI / 180, r: 1.3, from: 8.8, R: 1.65, bend: 8 });
  ca.add('cable', sweep(route([{ y: pc.y, z: z0 }, pa, pd, pt, { y: pt.y - .4, z: zs }]), ringOf(CR, SEG), X, { cap: .05 }));
  const G = rig({ name: 'cableStation', k, up, hk, sw, also: ca.build('carriage'), mats, spec, tail, pulleys: [pc, pa, pd, pt], p: pc, leave: 0, drop: { y: pt.y, z: zs }, stackTop: T.stackTop, swivelZ: z0, rest: rest ?? (one ? { y: 140, z: 32 } : { y: 146, z: 34 }), start: { x: one ? handX : 0, y: barY, z: barZ }, lift, spinR: r });
  G.userData.points = { pulley: [0, pc.y, pc.z], stack: [6, 50, zs], pin: T.pin, shroud: [7.4, 140, zs] }; return G;
}

// the same parts, for the gym machines in prototypes/studio/gym-machines.js
export { Kit, recipe, solids, labelMat, V, X, Y, Z, at, basis, sidePlane, alongX, aim, rbox, lathe, puck, plate, outline, hole, section, ringOf, bent, sweep, rod, weld, FR, bolt, boltX, rotor, hub, cheeks, foot, knob, route, CR, SEG, gripSleeve, STACK, letters, tower, cushion, roller, endCap, crossFoot, stirrup, hanger };
