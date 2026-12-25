// Everything the page fetches goes through here, so that a lost connection can be told apart from a browser that
// cannot draw the figure.

/** The folder the site lives in. It may be any folder, so nothing starts with a "/". */
export const SITE: string = new URL(import.meta.env.BASE_URL, self.document?.baseURI ?? self.location.href)
  .href;

/** Something the page needs did not arrive. Trying again may help. */
export class NotLoaded extends Error {
  override name = 'NotLoaded';
}

/** Fetches a file and reads it. A half-read or damaged file counts as one that did not arrive. */
export async function download<T>(
  address: string,
  read: (response: Response) => Promise<T>,
  site = SITE,
): Promise<T> {
  try {
    const response = await fetch(new URL(address, site));
    if (!response.ok) {
      throw new Error(`the server answered ${response.status}`);
    }
    return await read(response);
  } catch (cause) {
    if (cause instanceof ReferenceError) {
      throw cause; // the browser is too old to read it, and trying again would not help
    }
    throw new NotLoaded(`${address} did not load`, { cause });
  }
}

export const downloadJson = <T>(address: string): Promise<T> =>
  download(address, async response => (await response.json()) as T);
