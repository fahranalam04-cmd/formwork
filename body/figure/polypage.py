"""Writes the faceted figure in the format the page reads: body/assets/poly/<size>/. It does the page's own poses, so he sits on the same seat and holds the same bar.
python polypage.py medium [pose ...]"""

import sys, time, json, shutil, pathlib, numpy as np

t0 = time.time()
import ride, poly
from polyride import slide
from scipy.spatial import cKDTree

FIG = ride.FIG
size = sys.argv[1]
OUT = FIG.parent / "poly" / size
OUT.mkdir(parents=True, exist_ok=True)
raw = lambda n, t, w=0: (lambda a: a.reshape(-1, w) if w else a)(np.fromfile(FIG / n, t))
tenths = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
ALL = ["stand_hero"] + [f"{k}_{u:g}" for k in ("sit", "pulldown") for u in tenths]
todo = [] if sys.argv[2:] == ["-"] else sys.argv[2:] or ALL  # '-': only get ready, for sportpage.py
rest = raw("rest.v.bin", np.float32, 3).astype(float)
zone, side0, run0 = raw("zone.bin", np.uint8), raw("side.bin", np.int8), raw("run.bin", np.uint8)
fk = np.load(FIG / "figure.npz")["kind"]
z = np.load(FIG / f"poly_{size}_all.npz", allow_pickle=True)
V, src, F, kind, part = z["V"].astype(float), z["src"], z["F"], z["kind"].astype(int), z["part"]
# undo the V-taper to find which spot of the old body each corner came from
c = np.load(FIG / "calm.npz")
Q = c["AQ"]
u = np.unique(Q)
r = np.zeros(len(c["AV"]), int)
r[u] = np.arange(len(u))
CV = c["AV"][u].astype(float)
CN = ride.normals(CV, r[np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])])
TV = poly.taper(CV, poly.arms(CV, CN))
d, i = cKDTree(TV).query(src, k=5)
a = 1 / (d + 0.1) ** 2
a /= a.sum(1, keepdims=True)
home = src + np.einsum("nk,nkc->nc", a, (CV - TV)[i])
home[part > 0] = src[part > 0]
outer = np.flatnonzero(~np.isin(fk, [ride.K.index(k) for k in ("deep", "bone", "cuff")]))
T = cKDTree(rest[outer])
near, w = np.zeros((len(V), 48), int), np.zeros((len(V), 48))
for sel, s in ((part != 1, 2.6), (part == 1, 0.5)):
    d, i = T.query(home[sel], k=48)
    near[sel] = outer[i]
    q = np.exp(-((np.maximum(d - d[:, :1], 0) / s) ** 2))
    w[sel] = q / q.sum(1, keepdims=True)
head = np.flatnonzero(zone == 26)[::7]
m = part == 3
near[m] = np.resize(head, 48) if len(head) < 48 else head[np.linspace(0, len(head) - 1, 48).astype(int)]
w[m] = 1 / 48
C0 = np.einsum("nk,nkc->nc", w, rest[near])


def follow(P):  # each corner moves with the patch of old body it came from, turned but never stretched
    A = P[near]
    C = np.einsum("nk,nkc->nc", w, A)
    H = np.einsum("nk,nka,nkb->nab", w, rest[near] - C0[:, None], A - C[:, None])
    U, S, Vt = np.linalg.svd(H + 1e-6 * np.eye(3))
    D = np.ones((len(V), 3))
    D[:, 2] = np.sign(np.linalg.det(np.einsum("nji,nkj->nik", Vt, U)))
    R = np.einsum("nji,nj,nkj->nik", Vt, D, U)
    return np.einsum("nab,nb->na", R, V - C0) + C, R


# every plate has corners of its own, so its edges are crisp and it catches light as one flat face
own = np.concatenate([[k] * len(p) for k, p in enumerate(F)])
corner = np.concatenate([np.asarray(p, int) for p in F])
start = np.r_[0, np.cumsum([len(p) for p in F])]
tri = []


def ears(P):  # cuts a plate into triangles without crossing its own outline
    q = P - P.mean(0)
    n = np.cross(q, np.roll(q, -1, 0)).sum(0)
    n /= np.linalg.norm(n) + 1e-12
    e = np.cross(n, [0, 1, 0] if abs(n[1]) < 0.9 else [1, 0, 0])
    e /= np.linalg.norm(e)
    X = np.c_[q @ e, q @ np.cross(n, e)]
    ix, out = list(range(len(P))), []
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(ix) > 3:
        best = None
        for j in range(len(ix)):
            a, b, c = ix[j - 1], ix[j], ix[(j + 1) % len(ix)]
            s = cr(X[a], X[b], X[c])
            bad = s <= 1e-9 or any(
                cr(X[a], X[b], X[k]) >= 0 and cr(X[b], X[c], X[k]) >= 0 and cr(X[c], X[a], X[k]) >= 0
                for k in ix
                if k not in (a, b, c)
            )
            l = sum(((X[g] - X[h]) ** 2).sum() for g, h in ((a, b), (b, c), (c, a)))
            score = (-1 if bad else 1) * abs(s) / (l + 1e-9)
            if best is None or score > best[0]:
                best = (score, j)
        j = best[1]
        out.append((ix[j - 1], ix[j], ix[(j + 1) % len(ix)]))
        ix.pop(j)
    return out + [tuple(ix)]


for k, p in enumerate(F):
    tri += [[start[k] + a for a in t] for t in ears(V[np.asarray(p, int)])]
tri = np.array(tri, int)
group = z["group"]
# how far each spot is from the edges of its plate, and what kind of edge: 1 = where two muscles meet, less = inside one muscle
en = {}
for k, p in enumerate(F):
    for a, b in zip(p, list(p[1:]) + [p[0]]):
        e = (min(a, b), max(a, b))
        en[e] = en.get(e, 0) + 1
local = corner[tri]
first = start[own[tri[:, 0]]]
size_ = np.diff(start)[own[tri[:, 0]]]
X3 = V[local]
A2 = np.linalg.norm(np.cross(X3[:, 1] - X3[:, 0], X3[:, 2] - X3[:, 0]), axis=1)
dist = np.zeros((len(tri), 3, 3), np.float32)
mark = np.zeros((len(tri), 3), np.uint8)
for i in range(3):
    a, b = (i + 1) % 3, (i + 2) % 3
    pa, pb = tri[:, a] - first, tri[:, b] - first
    gap = np.abs(pa - pb)
    rim = (gap == 1) | (gap == size_ - 1)
    h = A2 / np.maximum(np.linalg.norm(X3[:, a] - X3[:, b], axis=1), 1e-6)
    dist[:, i, i] = h
    dist[~rim, :, i] = 99
    lone = np.array(
        [en[(min(x, y), max(x, y))] == 1 if r else False for x, y, r in zip(local[:, a], local[:, b], rim)]
    )
    body = kind[own[tri[:, 0]]]
    dist[body == -1, :, i] = 99
    mark[:, i] = np.where(~rim | (body == -2), 0, np.where(lone & (body >= 0), 255, 110))
corner = corner[tri.ravel()]
own = own[tri.ravel()]
tri = np.arange(len(corner), dtype=np.uint32).reshape(-1, 3)
n = len(corner)
flow = raw("flow.bin", np.uint32)
uf, back = np.unique(flow, return_inverse=True)
spots = rest[uf].copy()
low = np.isin(zone[uf], [7, 8]) & (spots[:, 1] < poly.WAIST + 1.2)
spots[low, 1] = poly.WAIST + 1.2  # light on the abs stays above the shorts
# light runs along these spots: each one rides on the plate above it
E = V[corner]
plate = kind[own] != -2
tk = own[tri[:, 0]]
ok = kind[tk] >= 0
TC = E[tri].mean(1)
ft = np.flatnonzero(ok)
tb = cKDTree(
    np.concatenate(
        [
            E[tri[ft]] @ np.array(b) if False else np.einsum("tcx,c->tx", E[tri[ft]], b)
            for b in (
                (0.34, 0.33, 0.33),
                (0.7, 0.15, 0.15),
                (0.15, 0.7, 0.15),
                (0.15, 0.15, 0.7),
                (0.45, 0.45, 0.1),
                (0.1, 0.45, 0.45),
                (0.45, 0.1, 0.45),
            )
        ]
    )
)
hit = ft[tb.query(spots)[1] % len(ft)]
A, B, G = (E[tri[hit][:, x]] for x in range(3))
v0, v1, v2 = B - A, G - A, spots - A
d00, d01, d11, d20, d21 = (
    (v0 * v0).sum(1),
    (v0 * v1).sum(1),
    (v1 * v1).sum(1),
    (v2 * v0).sum(1),
    (v2 * v1).sum(1),
)
den = np.maximum(d00 * d11 - d01 * d01, 1e-9)
bv, bw = np.clip((d11 * d20 - d01 * d21) / den, 0, 1), np.clip((d00 * d21 - d01 * d20) / den, 0, 1)
over = np.maximum(bv + bw, 1)
bary = np.c_[1 - bv / over - bw / over, bv / over, bw / over]
full = lambda e: np.concatenate([e, np.einsum("nc,ncx->nx", bary, e[tri[hit]])])
owner = np.concatenate([own, own[tri[hit][:, 0]]])
nT = cKDTree(rest)
pc = np.array([home[np.asarray(p, int)].mean(0) for p in F])
pn = T.query(pc, k=60)[1]
pn = outer[pn]
if "stand_hero" in todo:
    zp = np.empty(len(F), np.uint8)
    allz = nT.query(pc, k=60)[1]
    for k in range(len(F)):
        q = kind[k]
        near_z = zone[allz[k]]
        pz = part[np.asarray(F[k], int)[0]]
        zp[k] = (
            24
            if q == -2
            else {1: 27, 2: 28, 3: 26}[pz]
            if q < 0
            else q
            if q < 22
            else np.bincount(near_z[near_z >= 22]).argmax()
            if (near_z >= 22).any()
            else 22
        )
        if zp[k] in (24, 25) and q != -2:
            zp[k] = 22
        if (
            group[k] >= 0
            and group[k] % 20 >= 10
            and q >= 0
            and ride.K[q] in ("abs", "obliques", "lower-back")
        ):
            zp[k] = 32  # the front of the shorts does not light up with his abs
        if q >= 0 and ride.K[q] == "adductors" and pc[k][1] > 82.5:
            zp[k] = 32  # nor with his inner thighs
    sp = np.where(np.abs(pc[:, 0]) < 0.8, 0, np.sign(pc[:, 0])).astype(np.int8)
    mid = {int(k) for k in np.unique(zone) if (side0[zone == k] == 0).mean() > 0.5}
    sp[[int(q) in mid for q in zp]] = 0
    g = np.random.default_rng(5)
    fib = np.c_[g.uniform(-60, 60, (len(F), 3)), (group % 20 >= 10) & (group >= 0)].astype(np.float32)
    rp = np.array([run0[p].mean() for p in pn]).astype(np.uint8)
    for name, x in (
        ("f.bin", tri),
        ("zone.bin", zp[owner]),
        ("side.bin", sp[owner]),
        ("fibre.bin", fib[owner]),
        ("run.bin", rp[owner]),
        ("flat.bin", owner.astype(np.uint16)),
        ("edge.bin", np.concatenate([dist.reshape(-1, 3), np.full((len(hit), 3), 99, np.float32)])),
        ("mark.bin", np.concatenate([np.repeat(mark, 3, 0), np.zeros((len(hit), 3), np.uint8)])),
        ("flow.bin", (back.ravel() + n).astype(np.uint32)),
    ):
        x.tofile(OUT / name)
    shutil.copy(FIG / "flow.json", OUT / "flow.json")
    print(size, len(tri), "triangles,", len(owner), "points", round(time.time() - t0), "s")
area = lambda X: (
    np.linalg.norm(np.cross(X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]]), axis=1) / 2
)
a0 = area(E)
worst = []
# each pose carries on from the one before, and how far the plates have slid is evened out over time: no plate ever pops
OFF, XS, RS = [], [], []
for name in todo:
    X, R = follow(raw(name + ".v.bin", np.float32, 3).astype(float))
    o = OFF[-1] if OFF else np.zeros_like(X)
    Y = slide(V, X, F, kind, part, src, 260 if not OFF else 260, X + np.einsum("nab,nb->na", R, o))
    OFF.append(np.einsum("nba,nb->na", R, Y - X))
    XS.append(X)
    RS.append(R)
for _ in range(3 if OFF else 0):
    OFF = (
        [OFF[0]]
        + ([OFF[1]] if len(OFF) > 1 else [])
        + [(a + 2 * b + c) / 4 for a, b, c in zip(OFF[1:], OFF[2:], OFF[3:])]
        + ([OFF[-1]] if len(OFF) > 2 else [])
    )
if "sit_1" in todo and "pulldown_0" in todo:
    a, b = todo.index("sit_1"), todo.index("pulldown_0")
    OFF[a] = OFF[b] = (OFF[a] + OFF[b]) / 2  # the same moment: sitting ends where the pull begins
print("solved", round(time.time() - t0), "s", flush=True)
for name, X, R, o in zip(todo, XS, RS, OFF):
    Y = X + np.einsum("nab,nb->na", R, o)
    full(Y[corner]).astype(np.float32).tofile(OUT / f"{name}.v.bin")
    a1 = area(Y[corner])
    rs = {ride.K[k]: a1[kind[tk] == k].sum() / a0[kind[tk] == k].sum() for k in np.unique(kind) if k >= 0}
    worst.append((max(rs.values()), max(rs, key=rs.get), name))
    lats = rs["lats"]
    if (FIG / f"{name}.ao.bin").exists():
        ao = raw(name + ".ao.bin", np.uint8, 2)[:, 0].astype(float)
        q = ao[pn].mean(1)
        q = np.where(kind == -2, 0, 105 + 0.59 * q)
        np.stack([q, np.where(kind == -2, 0, 255)], 1).astype(np.uint8)[owner].tofile(OUT / f"{name}.ao.bin")
    print(
        f"{name}: lats {lats:.2f}x, most stretched {worst[-1][1]} {worst[-1][0]:.2f}x",
        round(time.time() - t0),
        "s",
        flush=True,
    )
