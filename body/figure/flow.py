"""How far along its own fibres each point of a muscle lies (run.bin, 0-255), and paths that follow those fibres for the light to travel on (flow.bin + flow.json)."""

import json, pathlib, numpy as np

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/figure"
d = np.load(OUT / "figure.npz")
V, F, part, side = d["V"].astype(float), d["F"], d["part"], d["side"]
K = json.load(open(OUT / "kinds.json"))
kind = np.fromfile(OUT / "kind.bin", np.uint8)
n = len(V)
fib = np.fromfile(OUT / "fibre.bin", np.float32).reshape(-1, 4)
ao = np.fromfile(OUT / "stand_hero.ao.bin", np.uint8).reshape(-1, 2)[:, 0] / 255
a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
fn = np.cross(b - a, c - a)
N = np.zeros_like(V)
[np.add.at(N, F[:, k], fn) for k in range(3)]
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
FAN = {"chest", "lats", "traps", "glutes", "front-delt", "side-delt", "rear-delt", "upper-back", "cuff"}
run = np.full(n, 0.5)
rng = np.random.default_rng(4)
BINS, WANT = 12, 90
paths, where = [], {}
for p in np.unique(part):
    m = np.flatnonzero(part == p)
    k = K[kind[m][0]]
    if k in ("skin", "bone"):
        continue
    for sg in (1, -1):
        q = m[V[m, 0] * sg > 0] if side[m[0]] == 0 else m[side[m] == sg]
        if len(q) < 60:
            continue
        z = fib[q, 2]
        lo, hi = np.percentile(z, [1.5, 98.5])
        t = np.clip((z - lo) / max(hi - lo, 1e-6), 0, 1)
        if k in FAN:
            t = 1 - t  # fans gather towards the point they pull on
        else:  # the rest start at the end nearer the middle of the body
            mid = np.array([0, 112, -3.0])
            near = np.linalg.norm(V[q[t < 0.15]].mean(0) - mid) if (t < 0.15).any() else 0
            far = np.linalg.norm(V[q[t > 0.85]].mean(0) - mid) if (t > 0.85).any() else 1
            t = 1 - t if near > far else t
        run[q] = t
        key = f"{K[kind[q[0]]]}{'+' if sg > 0 else '-'}"
        ok = ao[q] > 0.22
        if ok.sum() < 40:
            continue
        share = max(6, int(WANT * len(q) / max(1, ((kind == kind[q[0]]) & (V[:, 0] * sg > 0)).sum())))
        made = 0
        for i in rng.permutation(np.flatnonzero(ok))[: share * 14]:
            if made >= share:
                break
            g = (
                ok
                & (np.abs(fib[q, 0] - fib[q[i], 0]) < 0.9)
                & (np.abs(fib[q, 1] - fib[q[i], 1]) < 2.2)
                & (N[q] @ N[q[i]] > 0.1)
            )
            g = np.flatnonzero(g)
            w = np.minimum((t[g] * BINS).astype(int), BINS - 1)
            have = np.unique(w)
            if len(have) < 7 or np.diff(have).max() > 2:
                continue
            row = []
            for j in np.linspace(
                have[0], have[-1], BINS
            ):  # nearest three points to the middle of the strand at each step along it
                c0 = g[
                    np.argsort(
                        np.abs(t[g] - (j + 0.5) / BINS) * 40 + np.abs(fib[q[g], 0] - fib[q[i], 0]) * 1.5
                    )[:4]
                ]
                row += q[np.resize(c0, 4)].tolist()
            paths.append(row)
            where.setdefault(key, []).append(len(paths) - 1)
            made += 1
(run * 255).round().astype(np.uint8).tofile(OUT / "run.bin")
np.array(paths, np.uint32).tofile(OUT / "flow.bin")
json.dump(dict(bins=BINS, per=4, of=where), open(OUT / "flow.json", "w"))
print(len(paths), "paths", {k: len(v) for k, v in where.items()})
