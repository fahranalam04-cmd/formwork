// node check/turns.mjs [lift or sport ...]   a machine is built in small turns while the page keeps moving (the first cable lift used to stop it for half a second). It must come out exactly as if it had been built in one go, and no single turn may be long. No browser needed
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  three = path.join(R, 'prototypes/storyboard/render/node_modules/three'),
  to = f => ({ url: pathToFileURL(f).href, shortCircuit: true });
registerHooks({
  resolve: (s, c, next) =>
    s === 'three'
      ? to(three + '/build/three.module.js')
      : s.startsWith('three/addons/')
        ? to(three + '/examples/jsm/' + s.slice(13))
        : s.startsWith('/prototypes/')
          ? to(R + s)
          : next(s, c),
});
// as much of a browser as the shapes ask for: a canvas that accepts everything
const ink = new Proxy(
  {},
  {
    get: (o, k) =>
      k in o
        ? o[k]
        : k === 'createImageData'
          ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
          : k === 'measureText'
            ? () => ({ width: 10 })
            : /Gradient$/.test(String(k))
              ? () => ({ addColorStop() {} })
              : () => {},
    set: (o, k, v) => ((o[k] = v), true),
  },
);
Object.assign(globalThis, {
  document: {
    createElement: () => ({ getContext: () => ink, style: {} }),
    documentElement: { dataset: { figure: 'medium' } },
    querySelector: () => null,
  },
  window: globalThis,
  self: globalThis,
  location: { search: '', href: 'http://x/' },
  matchMedia: () => ({ matches: false }),
});
const THREE = await import('three'),
  { Place } = await import('/prototypes/studio/scenes.js');
await import('/prototypes/studio/gym.js');
const { GYM } = await import('/prototypes/studio/lifts.js'),
  { inTurns } = await import('/prototypes/storyboard/render/equipment.js');
const v = new THREE.Vector3(),
  nm = new THREE.Matrix3(),
  S = { unseen: [], cam: { fov: 30 }, scene: new THREE.Scene(), u: {} };
// one number for everything he stands among: every corner where it lies in the room, which way it faces and its colour
const print = G => {
  let sum = 0,
    n = 0;
  G.updateMatrixWorld(true);
  G.traverse(o => {
    const g = o.isMesh && o.geometry,
      p = g?.attributes.position;
    if (!p) return;
    const q = g.attributes.normal,
      c = g.attributes.color,
      I = g.index;
    nm.getNormalMatrix(o.matrixWorld);
    for (let j = 0, m = I ? I.count : p.count; j < m; j++) {
      const i = I ? I.getX(j) : j;
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      let h = Math.round(v.x * 50) * 3 + Math.round(v.y * 50) * 7 + Math.round(v.z * 50) * 13;
      if (q) {
        v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
        h += Math.round(v.x * 40) * 17 + Math.round(v.y * 40) * 19 + Math.round(v.z * 40) * 23;
      }
      if (c) h += Math.round(c.getX(i) * 99) * 29;
      sum += (h * h) % 1000003;
      n++;
    }
  });
  return `${n} corners, ${Math.round(sum / 1e3)}`;
};
const read = id => {
    const d = JSON.parse(fs.readFileSync(`${R}/body/assets/poly/medium/moves/${id}.json`, 'utf8'));
    return { d, length: 2, done: 1, at: () => 0 };
  },
  want = process.argv.slice(2),
  all = want.length ? want : [...GYM, 'climbing'];
let bad = 0,
  same = 0;
const longest = [];
for (const id of all) {
  const kind = GYM.has(id) ? 'gym' : id,
    whole = print(new Place(kind, read(id), S).group),
    gaps = [];
  let last = performance.now();
  const beat = () => {
      const t = performance.now();
      gaps.push(t - last);
      last = t;
    },
    tick = setInterval(beat, 0);
  await new Promise(r => setTimeout(r, 5));
  gaps.length = 0;
  const P = await inTurns(() => new Place(kind, read(id), S));
  beat();
  clearInterval(tick);
  const now = print(P.group);
  if (now !== whole) {
    bad++;
    console.log('BAD', id, 'is not the same when built in turns:', now, 'instead of', whole);
  } else same++;
  longest.push([Math.max(...gaps), id]);
}
longest.sort((a, b) => b[0] - a[0]);
const typical = longest[Math.floor(longest.length / 2)][0],
  slow = longest.filter(l => l[0] > 160);
console.log('ok ', same, 'of', all.length, 'are the same built in turns');
if (slow.length) {
  bad++;
  console.log(
    'BAD stands still for',
    slow
      .slice(0, 5)
      .map(l => `${l[1]} ${Math.round(l[0])} ms`)
      .join(', '),
  );
} else
  console.log(
    'ok  longest stop',
    Math.round(longest[0][0]),
    `ms (${longest[0][1]}), usually`,
    Math.round(typical),
    'ms',
  );
console.log(bad ? bad + ' bad' : 'all good');
process.exitCode = bad ? 1 : 0;
