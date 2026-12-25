/**
 * The colours of the figure and the room: dark satin metal, with thin light along the edges of its plates. Cool
 * white only, because yellow and orange are out and red only ever means wrong form.
 */
export const LOOK = {
  body: '#33363b',
  skin: '#14161a',
  bone: '#33363b',
  tendon: '#33363b',
  /** the chosen muscle */
  lit: '#9ba2ac',
  /** the muscles that help it */
  help: '#6f7884',
  /** only ever used for bad form */
  wrong: '#d4082c',
  roomDark: '#07080b',
  roomLight: '#262b33',
  keyLight: '#f6f8ff',
  rimLight: '#dbe6f5',
  /** light the chosen muscle gives off by itself */
  glow: 0.19,
  roughness: 0.54,
} as const;
