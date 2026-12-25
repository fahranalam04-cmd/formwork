// node prototypes/studio/pack.mjs [folder]   puts the live site, without the storyboard, in one folder that works from any address. The originals are only read
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../..'),
  out = path.resolve(process.argv[2] ?? path.join(root, 'dist/site')),
  NM = path.join(root, 'prototypes/storyboard/render/node_modules/three');
fs.rmSync(path.join(root, 'dist/site'), { recursive: true, force: true });
const put = (to, data) => {
    const f = path.join(out, to);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
  },
  read = f => fs.readFileSync(f, 'utf8'),
  one = (s, a, b) => {
    if (s.split(a).length !== 2) throw new Error('expected once: ' + a.slice(0, 80));
    return s.replace(a, () => b);
  };
const EQ = "'/prototypes/storyboard/render/equipment.js'",
  FIX = {
    'gym-machines.js': s => one(s, EQ, "'./equipment.js'"),
    'gym.js': s => one(s, EQ, "'./equipment.js'"),
    'props.js': s => one(s, EQ, "'./equipment.js'"),
    'scenes.js': s => one(s, EQ, "'./equipment.js'"),
    'live.js': s =>
      one(
        one(s, EQ, "'./equipment.js'"),
        "fetch('/body/assets/figure/poses.json')",
        "fetch(new URL('./data/figure/poses.json', import.meta.url))",
      ),
    'stage.js': s =>
      one(
        one(
          s,
          "`/body/assets/poly/${FACETS.replace(/\\W/g, '')}/`",
          "new URL('./data/man/', import.meta.url).href",
        ),
        "'/body/assets/figure/'",
        "new URL('./data/figure/', import.meta.url).href",
      ),
  };
for (const f of fs.readdirSync(here).filter(f => f.endsWith('.js')))
  put(f, (FIX[f] ?? (s => s))(read(path.join(here, f))));
put('equipment.js', read(path.join(root, 'prototypes/storyboard/render/equipment.js')));
put('style.css', read(path.join(here, 'style.css')));
put('share.jpg', fs.readFileSync(path.join(here, 'share.jpg')));
let html = read(path.join(here, 'index.html'));
for (const who of [
  'martinjario',
  'licenses/by/4.0',
  'Tennis-MoCap',
  'licenses/by-sa/3.0',
  'ACCAD',
  'mocap.cs.cmu.edu',
  'Special Gothic',
])
  if (!html.includes(who)) throw new Error('the credits must name ' + who); // the licences ask for it
html = one(html, "fetch('/prototypes/explorer/content.json')", "fetch('./data/content.json')");
html = one(
  html,
  '"/prototypes/storyboard/render/node_modules/three/build/three.module.js"',
  '"./three/build/three.module.js"',
);
html = one(
  html,
  '"/prototypes/storyboard/render/node_modules/three/examples/jsm/"',
  '"./three/examples/jsm/"',
);
if (process.env.SITE_URL)
  html = one(html, 'content="share.jpg"', `content="${new URL('share.jpg', process.env.SITE_URL)}"`);
/* chats and LinkedIn only take a full address */ html = one(
  one(html, '<!doctype html>', '<!DOCTYPE html>'),
  '<title>Formwork</title>',
  '<title>Formwork</title><meta name="claude:search" content="An interactive 3D figure of the human body for learning about muscles. Tap a muscle to move in on it, then see the sports that use it and the gym lifts that train it, and watch the figure perform each one. Dark, realistic, faceted style, with sound.">',
);
put('index.html', html);
// only the parts of three that are used
const seen = new Set(),
  walk = f => {
    if (seen.has(f)) return;
    seen.add(f);
    const s = read(f);
    put('three/' + path.relative(NM, f).replaceAll('\\', '/'), s);
    for (const m of s.matchAll(/(?:from|import)\s*'(\.{1,2}\/[^']+)'/g))
      walk(path.resolve(path.dirname(f), m[1]));
  };
walk(path.join(NM, 'build/three.module.js'));
for (const f of fs.readdirSync(out).filter(f => f.endsWith('.js')))
  for (const m of read(path.join(out, f)).matchAll(/'three\/addons\/([^']+)'/g))
    walk(path.join(NM, 'examples/jsm', m[1]));
put('three/LICENSE.txt', read(path.join(NM, 'LICENSE')));
// many small files become a few: a list of names and sizes, then the files one after another. SHIM hands them out again under their old addresses
const bundle = (to, files) => {
  const list = files.map(([n, f]) => [n, fs.statSync(f).size]),
    head = Buffer.from(JSON.stringify(list)),
    size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  const whole = Buffer.concat([size, head, ...files.map(([, f]) => fs.readFileSync(f))]),
    small = gzipSync(whole, { level: 9 });
  put(to, small.length < whole.length * 0.95 ? small : whole);
};
const SHIM =
  `{ const real = self.fetch.bind(self), kept = new Map(), open = u => { let p = kept.get(u); if (p) return p; p = real(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); }).then(b => { const h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }).then(b => { const n = new DataView(b).getUint32(0, true), files = {}; let at = 4 + n; for (const [k, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { files[k] = [at, size]; at += size; } return { b, files }; }); p.catch(() => kept.delete(u)); kept.set(u, p); if (kept.size > 5) kept.delete([...kept.keys()].find(k => /[/](moves|sound)[/]/.test(k))); return p; };
  self.fetch = async (a, o) => { const u = String(a?.url ?? a), m = u.match(/^(.*\\/)data\\/man\\/moves\\/([^./]+)\\.([^/]+)$/), d = !m && u.match(/^(.*\\/)data\\/man\\/([^/]+)$/), s = !m && !d && u.match(/^(.*\\/)sound\\/([^/]+\\.flac)$/), q = !m && !d && !s && u.match(/^(.*\\/)sound\\/sport\\/([^/]+)\\/([^/]+)$/); if (!m && !d && !s && !q) return real(a, o); const [pack, name] = m ? [m[1] + 'data/moves/' + m[2] + '.bin', m[3]] : d ? [d[1] + 'data/man.bin', d[2]] : q ? [q[1] + 'sound/' + q[2] + '.bin', q[3]] : [s[1] + 'sound.bin', s[2]], { b, files } = await open(pack), f = files[name]; return f ? new Response(b.slice(f[0], f[0] + f[1])) : new Response('', { status: 404 }); }; }`.replaceAll(
    '\\\\',
    '\\',
  );
const copy = (from, to, ok) => {
  for (const e of fs.readdirSync(from, { withFileTypes: true }))
    if (e.isFile() && ok(e.name)) put(to + e.name, fs.readFileSync(path.join(from, e.name)));
};
const all = (d, ok) =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .filter(e => e.isFile() && ok(e.name))
    .map(e => [e.name, path.join(d, e.name)]);
bundle(
  'sound.bin',
  all(path.join(here, 'sound'), n => n.endsWith('.flac')),
);
for (const id of fs
  .readdirSync(path.join(here, 'sound/sport'), { withFileTypes: true })
  .filter(e => e.isDirectory()))
  bundle(
    `sound/${id.name}.bin`,
    all(path.join(here, 'sound/sport', id.name), n => /[.](flac|mp3)$/.test(n)),
  );
/* each sport's own sounds, fetched when it is opened */ copy(
  path.join(here, 'fonts'),
  'fonts/',
  n => /\.woff2$/.test(n) || /^(OFL|LICEN)/i.test(n),
);
const M = path.join(root, 'body/assets/poly/medium'),
  D = /\.(bin|json)$/;
bundle(
  'data/man.bin',
  all(M, n => D.test(n) && !/^(sit|pulldown)_/.test(n)),
);
{
  const by = {};
  for (const [n, f] of all(path.join(M, 'moves'), n => D.test(n))) {
    const [k, ...rest] = n.split('.');
    (by[k] ??= []).push([rest.join('.'), f]);
  }
  for (const k in by) bundle(`data/moves/${k}.bin`, by[k]);
}
put('poses.worker.js', SHIM + '\n' + read(path.join(here, 'poses.worker.js')));
put(
  'index.html',
  one(html, '<script type="importmap">', `<script>${SHIM}</script>\n<script type="importmap">`),
);
put('data/figure/poses.json', read(path.join(root, 'body/assets/figure/poses.json')));
put('data/content.json', read(path.join(root, 'prototypes/explorer/content.json')));
let n = 0,
  size = 0;
const left = [],
  count = p => {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) count(f);
      else {
        n++;
        size += fs.statSync(f).size;
        if (
          /\.(js|html|css)$/.test(e.name) &&
          !f.includes(path.join(out, 'three')) &&
          /['"`(]\/(body|prototypes)\//.test(read(f))
        )
          left.push(e.name);
      }
    }
  };
count(out);
if (left.length) throw new Error('still points at the project: ' + left);
console.log(n, 'files,', (size / 1048576).toFixed(1), 'MB in', out);
