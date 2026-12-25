import { describe, expect, it } from 'vitest';
import { type Address, readAddress, writeAddress } from '../src/navigation/addresses';

const ADDRESSES: Address[] = [
  { kind: 'muscle', id: 'lats' },
  { kind: 'lift', id: 'back-squat' },
  { kind: 'lift', id: 'lat-pulldown' },
  { kind: 'sport', id: 'tennis' },
];

describe('addresses', () => {
  it('are written as a path on a site of its own, and after a # anywhere else', () => {
    const [lats] = ADDRESSES;
    expect(writeAddress(lats, '/', '/')).toBe('/muscle/lats/');
    expect(writeAddress(lats, undefined, '/web/dist/')).toBe('#/muscle/lats');
    expect(writeAddress(null, '/', '/')).toBe('/');
    expect(writeAddress(null, undefined, '/web/dist/')).toBe('/web/dist/');
  });

  it('lead back to what they were written for', () => {
    for (const address of ADDRESSES) {
      expect(readAddress(writeAddress(address, undefined, '').replace('#/', ''))).toEqual(address);
    }
  });

  it('that somebody made up lead nowhere', () => {
    for (const text of ['', 'muscle', 'muscle/wings', 'lift/lats', 'sport/chess', 'lift/toString', 'x/y/z']) {
      expect(readAddress(text)).toBeNull();
    }
  });
});
