// The site's data comes in a few packs, each holding many small files. (One request for a movement instead of
// three, and one for ninety sounds.) scripts/pack.ts writes them, unpack.ts takes them apart.
import { type Pack, unpack } from './unpack';

/** The folder the site lives in. It may be any folder, so nothing starts with a "/". */
export const SITE: string = new URL(import.meta.env.BASE_URL, self.document?.baseURI ?? self.location.href)
  .href;

const PACKS_KEPT = 5;
const opened = new Map<string, Promise<Pack>>();

/** Fetches a pack, or hands out the one it still has. */
export function openPack(address: string, site = SITE): Promise<Pack> {
  const url = new URL(address, site).href;
  const known = opened.get(url);
  if (known) {
    return known;
  }
  const pack = fetch(url).then(async response => {
    if (!response.ok) {
      throw new Error(`${address} did not load`);
    }
    return unpack(await response.arrayBuffer());
  });
  opened.set(url, pack);
  pack.catch(() => opened.delete(url)); // asked for again next time
  if (opened.size > PACKS_KEPT) {
    const spare = [...opened.keys()].find(key => /\/(moves|sound)\//.test(key));
    if (spare) {
      opened.delete(spare);
    }
  }
  return pack;
}

/** One file out of a pack. */
export async function readFile(packAddress: string, name: string, site = SITE): Promise<ArrayBuffer> {
  const file = (await openPack(packAddress, site)).get(name);
  if (!file) {
    throw new Error(`${name} is not in ${packAddress}`);
  }
  return file;
}

export const parseJson = <T>(data: ArrayBuffer): T => JSON.parse(new TextDecoder().decode(data)) as T;
