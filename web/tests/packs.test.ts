import { expect, it } from 'vitest';
import { pack } from '../scripts/pack';
import { unpack } from '../src/data/unpack';

const toArrayBuffer = (data: Uint8Array): ArrayBuffer => new Uint8Array(data).buffer;

it('a pack gives back every file as it was', async () => {
  const words = new TextEncoder().encode(
    JSON.stringify({ name: 'Lats', does: 'pulls the arm down. '.repeat(40) }),
  );
  const numbers = new Uint8Array(1000).map((_, i) => i * 7);
  const files = await unpack(
    toArrayBuffer(
      pack([
        ['json', words],
        ['bin', numbers],
        ['empty', new Uint8Array()],
      ]),
    ),
  );
  expect([...files.keys()]).toEqual(['json', 'bin', 'empty']);
  expect(new Uint8Array(files.get('json')!)).toEqual(new Uint8Array(words));
  expect(new Uint8Array(files.get('bin')!)).toEqual(numbers);
});

it('files that do not get smaller are packed without squeezing', async () => {
  const noise = crypto.getRandomValues(new Uint8Array(5000));
  const packed = pack([['noise', noise]]);
  expect(packed[0] === 31 && packed[1] === 139).toBe(false);
  expect(new Uint8Array((await unpack(toArrayBuffer(packed))).get('noise')!)).toEqual(noise);
});
