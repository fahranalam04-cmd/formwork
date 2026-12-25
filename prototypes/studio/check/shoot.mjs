// node shoot.mjs jobs.json   [{name, url, size?, wait?}]  opens each page in a hidden browser and saves check/pics/<name>.jpg
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  out = path.join(here, 'pics');
fs.mkdirSync(out, { recursive: true });
const puppeteer = (
  await import(
    pathToFileURL(
      path.join(
        root,
        'prototypes/storyboard/render/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js',
      ),
    )
  )
).default;
const server = spawn(process.execPath, [path.join(root, 'prototypes/explorer/serve.mjs')], {
  env: { ...process.env, PORT: port },
  stdio: 'ignore',
});
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  for (const j of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
    const p = await b.newPage();
    p.on('pageerror', e => console.log('page error', e.message));
    p.on('console', m => {
      if (m.type() === 'error') console.log('console', m.text().slice(0, 300));
    });
    await p.setViewport({ width: j.size?.[0] ?? 900, height: j.size?.[1] ?? 1100 });
    await p.goto(`http://localhost:${port}${j.url}`);
    await p.waitForFunction('window.ready', { timeout: 60000 });
    await new Promise(r => setTimeout(r, j.wait ?? 100));
    console.log(j.name, await p.evaluate(j.eval ?? '[window.tris,window.meshes]'));
    await p.screenshot({ path: path.join(out, j.name + '.jpg'), type: 'jpeg', quality: 92 });
    await p.close();
  }
} finally {
  await b.close();
  server.kill();
}
