// Many small files become one, so the browser asks for a handful of files instead of hundreds.
// A pack is: the length of a list (4 bytes), the list itself as JSON [[name, size], ...], then the files
// one after another. src/data/unpack.ts reads it back.
import { gzipSync } from 'node:zlib';

export type NamedFile = [name: string, data: Uint8Array];

export function pack(files: NamedFile[]): Buffer {
  const list = Buffer.from(JSON.stringify(files.map(([name, data]) => [name, data.length])));
  const listLength = Buffer.alloc(4);
  listLength.writeUInt32LE(list.length);
  const whole = Buffer.concat([listLength, list, ...files.map(([, data]) => data)]);
  const squeezed = gzipSync(whole, { level: 9 });
  // recordings are squeezed already: doing it twice only costs the visitor time
  return squeezed.length < whole.length * 0.95 ? squeezed : whole;
}
