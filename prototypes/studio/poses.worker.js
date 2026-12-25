// Fetches one saved pose and works out which way every point faces. Runs beside the page, so loading never makes the picture stutter.
const kept = {}, once = (k, f) => kept[k] ??= f().catch(e => { delete kept[k]; throw e; });   // fetched once; a failed one is asked for again next time
const flat = get => once('flat', () => get('flat.bin').then(b => new Uint16Array(b))), recent = [];   // recent: whole movements, many moments in one small file
onmessage = async ({ data: { base, name, facets } }) => {
  try {
    const get = async n => { const r = await fetch(base + n); if (!r.ok) throw new Error(n); return r.arrayBuffer(); };
    const F = await once('f', () => get('f.bin').then(b => new Uint32Array(b))), [pack, at] = name.split('#'), v = at ? await unpack(get, pack, +at) : new Float32Array(await get(name + '.v.bin')), n = v.length / 3, N = new Float32Array(v.length), o = new Int8Array(n * 4);
    for (let i = 0; i < F.length; i += 3) {
      const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
    }
    if (facets) { const id = await flat(get), S = new Float32Array(65536 * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) S[id[i] * 3 + a] += N[i * 3 + a]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) N[i * 3 + a] = S[id[i] * 3 + a]; } // every flat plate faces one way
    for (let i = 0; i < n; i++) { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], k = 127 / (Math.hypot(x, y, z) || 1); o[i * 4] = x * k; o[i * 4 + 1] = y * k; o[i * 4 + 2] = z * k; }
    const A = at && await shade(get, pack, +at); postMessage({ name, v, o, A }, [v.buffer, o.buffer, ...(A ? [A.buffer] : [])]);
  } catch (e) { postMessage({ name, error: String(e) }); }
};

// a sport is kept as the corners of his plates only; every other point is one of those corners, or lies on a triangle between three of them
const open = (get, pack) => { if (!recent.includes(pack)) { recent.push(pack); if (recent.length > 5) delete kept['m:' + recent.shift()]; } return once('m:' + pack, async () => { const [b, d, a] = await Promise.all([get(`moves/${pack}.bin`), get(`moves/${pack}.json`), get(`moves/${pack}.ao.bin`)]); return { P: new Int16Array(b), d: JSON.parse(new TextDecoder().decode(d)), A: new Uint8Array(a) }; }); };
async function unpack(get, pack, i) {
  const { P, d } = await open(get, pack), b = await once('sheet', () => get('moves/expand.bin')), [n, m, c] = new Uint32Array(b, 0, 4), C = new Uint32Array(b, 16, n), T = new Uint32Array(b, 16 + n * 4, m * 3), B = new Float32Array(b, 16 + n * 4 + m * 12, m * 3), v = new Float32Array((n + m) * 3), o = i * c * 3;
  for (let j = 0; j < n; j++) { const q = o + C[j] * 3; v[j * 3] = P[q] / 64; v[j * 3 + 1] = P[q + 1] / 64; v[j * 3 + 2] = P[q + 2] / 64; }
  for (let j = 0; j < m; j++) for (let a = 0; a < 3; a++) v[(n + j) * 3 + a] = (P[o + T[j * 3] * 3 + a] * B[j * 3] + P[o + T[j * 3 + 1] * 3 + a] * B[j * 3 + 1] + P[o + T[j * 3 + 2] * 3 + a] * B[j * 3 + 2]) / 64;
  return v;
}
async function shade(get, pack, i) { const { d, A } = await open(get, pack), s = d.shades.indexOf(i); if (s < 0) return null; const id = await flat(get), Z = await once('zone', () => get('zone.bin').then(b => new Uint8Array(b))), o = new Uint8Array(id.length * 2); for (let j = 0; j < id.length; j++) { o[j * 2] = A[s * d.plates + id[j]]; o[j * 2 + 1] = o[j * 2] ? 255 : 0; } return o; }
