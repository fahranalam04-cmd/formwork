// npm run data
// Gathers everything the page loads while it runs (the figure, the movements, the recordings, the words) into
// public/, packed. The originals are only read.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type NamedFile, pack } from './pack.ts';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.resolve(web, '..');
const from = {
  figure: path.join(project, 'body/assets/poly/medium'),
  movements: path.join(project, 'body/assets/poly/medium/moves'),
  grips: path.join(project, 'body/assets/figure/poses.json'),
  sounds: path.join(project, 'prototypes/studio/sound'),
  sportSounds: path.join(project, 'prototypes/studio/sound/sport'),
  words: path.join(project, 'prototypes/explorer/content.json'),
  preview: path.join(project, 'prototypes/studio/share.jpg'),
};
const isData = (name: string): boolean => /\.(bin|json)$/.test(name);

/** The files in a folder (not in the folders below it) that pass the test, as [name, bytes]. */
const filesIn = (folder: string, wanted: (name: string) => boolean): NamedFile[] =>
  fs
    .readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isFile() && wanted(entry.name))
    .map(entry => [entry.name, fs.readFileSync(path.join(folder, entry.name))]);

let count = 0;
let bytes = 0;
function write(to: string, data: Uint8Array): void {
  const file = path.join(web, 'public', to);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  count++;
  bytes += data.length;
}

for (const [what, place] of Object.entries(from)) {
  if (!fs.existsSync(place)) {
    throw new Error(`${what}: ${place} is not there`);
  }
}

// him: sit_ and pulldown_ are left-overs, that lift now lives with the other movements
write('data/man.bin', pack(filesIn(from.figure, name => isData(name) && !/^(sit|pulldown)_/.test(name))));

// one pack for each movement: back-squat.json, back-squat.bin and back-squat.ao.bin travel together
const movements = new Map<string, NamedFile[]>();
for (const [name, data] of filesIn(from.movements, isData)) {
  const [id, ...part] = name.split('.');
  movements.set(id, [...(movements.get(id) ?? []), [part.join('.'), data]]);
}
for (const [id, files] of movements) {
  write(`data/moves/${id}.bin`, pack(files));
}

write('data/figure/poses.json', fs.readFileSync(from.grips));
write('data/content.json', fs.readFileSync(from.words));
write('share.jpg', fs.readFileSync(from.preview)); // what chats show beside a link

// the sounds of the page itself, then each sport's own, which are fetched when it is opened
write('sound.bin', pack(filesIn(from.sounds, name => name.endsWith('.flac'))));
for (const sport of fs.readdirSync(from.sportSounds, { withFileTypes: true })) {
  if (sport.isDirectory()) {
    const recordings = filesIn(path.join(from.sportSounds, sport.name), name => /\.(flac|mp3)$/.test(name));
    write(`sound/${sport.name}.bin`, pack(recordings));
  }
}
console.log(`${count} files, ${(bytes / 1048576).toFixed(1)} MB, in web/public`);
