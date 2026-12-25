"""Which way the fibres of each muscle run: a small coordinate system per point (across, across, along) that the page turns into fine strands."""

import json, pathlib, numpy as np

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/figure"
d = np.load(OUT / "figure.npz")
V, part, kind, side = d["V"].astype(float), d["part"], d["kind"], d["side"]
K = json.load(open(OUT / "kinds.json"))
FAN = {
    "chest": (23, 132, -5),
    "lats": (18, 133, -5),
    "traps": (17, 148.5, -8),
    "glutes": (15.5, 80, -7),
    "front-delt": (24.6, 125, -8),
    "side-delt": (24.6, 125, -8),
    "rear-delt": (24.6, 125, -8),
    "upper-back": (17, 148.5, -8),
    "cuff": (18, 143, -8),
}  # where fan-shaped muscles come together
fib = np.zeros((len(V), 4), np.float32)
for p in np.unique(part):
    m = part == p
    v = V[m]
    k = K[kind[m][0]]
    s = side[m][0]
    if k in ("skin", "bone"):
        continue
    if k in FAN:
        for sg in (1, -1) if s == 0 else (s,):
            q = m & (V[:, 0] * sg > -1) if s == 0 else m
            x = V[q] - np.array(FAN[k]) * [sg, 1, 1]
            r = np.linalg.norm(x, axis=1)
            n = np.linalg.svd(x - x.mean(0), full_matrices=False)[2][2]
            u = -x.mean(0)
            u -= n * (u @ n)
            u /= np.linalg.norm(u)
            w = np.cross(n, u)
            ang = np.arctan2(x @ w, -(x @ u))
            R = np.percentile(r, 60)
            fib[q] = np.stack(
                [ang * R, (x @ n) * 0.06, r, np.clip(1 - r / (np.percentile(r, 98) * 0.30), 0, 1)], 1
            )
    else:
        c = v.mean(0)
        U = np.linalg.svd(v - c, full_matrices=False)[2]
        a = (v - c) @ U.T
        L = np.abs(a[:, 0]).max()
        e = np.clip((np.abs(a[:, 0]) / L - 0.74) / 0.24, 0, 1)
        fib[m] = np.stack(
            [a[:, 1], a[:, 2], a[:, 0], e * (0 if k in ("abs", "obliques", "lower-back") else 1)], 1
        )
        if k == "obliques":
            x = v - c
            ax = np.array([-0.62 * s, -0.72, 0.32])
            ax /= np.linalg.norm(ax)
            up = np.cross(ax, [0, 0, 1])
            up /= np.linalg.norm(up)
            fib[m] = np.stack([x @ up, x @ np.cross(ax, up), x @ ax, np.zeros(len(x))], 1)
sk = kind == K.index("skin")
y = V[:, 1]
soft = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))
fib[sk & (y < 40), 3] = soft((y[sk & (y < 40)] - 5) / 8)
h = sk & (y > 60) & (y < 110)
fib[h, 3] = soft(
    (y[h] - 84) / 8
)  # on skin, the last number says how far it has turned into the muscle colour
fib.tofile(OUT / "fibre.bin")
print("fibres", fib.shape, np.abs(fib).max(0).round(1))
