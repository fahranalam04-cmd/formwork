/** The files in a pack, by name. */
export type Pack = Map<string, ArrayBuffer>;

/** Splits a pack back into its files. */
export async function unpack(data: ArrayBuffer): Promise<Pack> {
  const [first, second] = new Uint8Array(data, 0, 2);
  const isSqueezed = first === 31 && second === 139; // how every gzip file starts
  const whole = isSqueezed
    ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : data;
  const listLength = new DataView(whole).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(whole, 4, listLength))) as [
    string,
    number,
  ][];
  const files: Pack = new Map();
  let at = 4 + listLength;
  for (const [name, size] of list) {
    files.set(name, whole.slice(at, at + size));
    at += size;
  }
  return files;
}
