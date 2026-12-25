"""Solves a whole movement onto the faceted figure and packs it small for the page: body/assets/poly/medium/moves/<name>.bin (every plate corner in every moment, 1/64 cm steps) and <name>.json.
make(name, specs, extra) is called by sports_moves.py. The page puts the full surface back together from expand.bin."""

import sys, pathlib

ARGV = sys.argv
sys.argv = ["polypage.py", "medium", "-"]
import json, time, numpy as np
import polypage as pp
from polypage import V, src, F, kind, part, follow, slide, corner, tri, hit, bary, owner, pn, FIG, ride

sys.argv = ARGV
from polyride import bent
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
import rig
from rig import sk

OUT = pp.OUT / "moves"
OUT.mkdir(exist_ok=True)
BODY = rig.Body()
E = V[corner]
A0 = pp.area(E)
TK = pp.own[tri[:, 0]] if pp.own.ndim == 1 else None


def expand():  # how the page rebuilds every point: which plate corner it is, or where on which triangle a light-spot rides
    n, m = len(corner), len(hit)
    np.concatenate(
        [
            np.array([n, m, len(V), 0], np.uint32).view(np.uint8),
            corner.astype(np.uint32).view(np.uint8),
            corner[tri[hit]].astype(np.uint32).ravel().view(np.uint8),
            bary.astype(np.float32).ravel().view(np.uint8),
        ]
    ).tofile(OUT / "expand.bin")


def shade(
    X, rays=36
):  # how much open space each plate sees in this pose, so an armpit is dark only while it is closed
    C = X[corner]
    T = C[tri]
    a = T.mean(1)
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    g = 400
    y = min(0, X[:, 1].min()) - 0.3
    s = rtcs.EmbreeScene()
    TriangleMesh(
        s,
        np.concatenate(
            [T, np.array([[[-g, y, -g], [g, y, g], [g, y, -g]], [[-g, y, -g], [-g, y, g], [g, y, g]]])]
        ).astype(np.float32),
    )
    up = np.where(np.abs(N[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    t = np.cross(up, N)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(N, t)
    far = np.zeros(len(a))
    r_ = np.random.default_rng(1)
    for i in range(rays):
        r = np.sqrt((i + 0.5) / rays)
        p = 2 * np.pi * i * 0.618034 + r_.random(len(a)) * 0.4
        D = t * (r * np.cos(p))[:, None] + b * (r * np.sin(p))[:, None] + N * np.sqrt(1 - r * r)
        h = s.run((a + N * 0.12).astype(np.float32), D.astype(np.float32), query="DISTANCE")
        far += np.clip(np.minimum(h, 1e4) / 70, 0, 1) ** 0.6
    far /= rays
    k = pp.own[tri[:, 0]]
    w = pp.area(C)
    q = np.bincount(k, far * w, len(F)) / np.maximum(np.bincount(k, w, len(F)), 1e-6)
    return q


SAFE = np.fromfile(FIG / "stand_hero.ao.bin", np.uint8).reshape(-1, 2)[:, 0].astype(float)[pn].mean(1)
_S = np.fromfile(FIG / "stand_hero.v.bin", np.float32).reshape(-1, 3)
FEET = {
    x: np.where((_S[:, 1] < 13) & (_S[:, 0] * k > 0))[0] for x, k in (("L", 1), ("R", -1))
}  # the skin of each foot


def surface(specs, floor=True):  # poses the old body, and lifts the feet out of the floor
    X = []
    for s in specs:
        v, miss = BODY.pose(s)
        if floor:
            for _ in range(2):
                if v[:, 1].min() > -0.4:
                    break
                for (
                    x
                ) in "LR":  # each foot by its own depth: a foot that stands higher up, on a hold, stays there
                    if (y := v[FEET[x], 1].min()) < 0:
                        s["foot" + x] = tuple(np.array(s["foot" + x]) - [0, y, 0])
                v, miss = BODY.pose(s)
        X.append(v)
    return X


def unfold(A, R, Y, o, rounds, most=5):
    """Every moment starts from the one before it, so a plate that once flipped over stayed flipped. A muscle that comes out folded is solved again from the clean body; if that is not enough, its plates hold on to the body more tightly, or to where they lay a moment ago. The best of them is kept."""
    was = bent(V, F, kind, src, Y)
    bad = np.flatnonzero(was > most)
    if not len(bad):
        return Y
    mine = np.unique(np.concatenate([np.asarray(F[f], int) for f in np.flatnonzero(np.isin(kind, bad))]))
    fresh = o.copy()
    fresh[mine] = 0
    best, low = Y, was[bad].sum() * 0.8
    for start, cling in ((fresh, 0), (fresh, 0.25), (o, 1.0), (fresh, 1.0)):
        c = np.zeros(len(V))
        c[mine] = cling
        at = A + np.einsum("nab,nb->na", R, start)
        Z = slide(V, at if start is o else A, F, kind, part, src, rounds * 2, at, R, c)
        now = bent(V, F, kind, src, Z)
        if now[bad].sum() < low and now.sum() < was.sum():
            best, low = Z, now[bad].sum() * 0.8
        if now[bad].max() < most:
            break
    return best


def back(A, R, o, after, rounds, most=5):
    """The same the other way round: a muscle still folded here, but whole a moment later, takes over how it lies then."""
    was = bent(V, F, kind, src, A + np.einsum("nab,nb->na", R, o))
    bad = np.flatnonzero(was > most)
    if not len(bad):
        return o
    mine = np.unique(np.concatenate([np.asarray(F[f], int) for f in np.flatnonzero(np.isin(kind, bad))]))
    p = o.copy()
    p[mine] = after[mine]
    at = A + np.einsum("nab,nb->na", R, p)
    c = np.zeros(len(V))
    c[mine] = 1
    Z = slide(V, at, F, kind, part, src, rounds * 2, at, R, c)
    now = bent(V, F, kind, src, Z)
    return (
        np.einsum("nba,nb->na", R, Z - A)
        if now[bad].sum() < was[bad].sum() * 0.8 and now.sum() < was.sum()
        else o
    )


def home(
    Y, over=6
):  # he leaves from exactly how he stands on the page: what the first moment is off by fades out over the next few
    f = OUT / "stand.npy"
    d = np.load(f) - Y[0] if f.exists() else 0
    return Y + d * np.clip(1 - np.arange(len(Y)) / over, 0, 1)[:, None, None] if np.abs(d).max() < 2 else Y


def make(name, X, extra=None, lead=None, shades=6, rounds=260, log=True, same=None):
    """X: the old body in every key moment. lead: how far plates had slid in the pose this carries on from."""
    t0 = time.time()
    OFF, XS, RS = [], [], []
    for v in X:
        A, R = follow(v.astype(float))
        o = OFF[-1] if OFF else np.zeros_like(A) if lead is None else lead
        Y = unfold(
            A, R, slide(V, A, F, kind, part, src, rounds, A + np.einsum("nab,nb->na", R, o), R), o, rounds
        )
        OFF.append(np.einsum("nba,nb->na", R, Y - A))
        XS.append(A)
        RS.append(R)
    for i in range(len(OFF) - 2, 0, -1):
        OFF[i] = back(XS[i], RS[i], OFF[i], OFF[i + 1], rounds)
    for _ in range(3):
        OFF = [OFF[0]] + [(a + 2 * b + c) / 4 for a, b, c in zip(OFF, OFF[1:], OFF[2:])] + [OFF[-1]]
    if same:
        a, b = same
        OFF[a] = OFF[b] = (OFF[a] + OFF[b]) / 2  # the same moment twice: where it goes round again
    Y = home(np.stack([A + np.einsum("nab,nb->na", R, o) for A, R, o in zip(XS, RS, OFF)]))
    if name == "cable-fly" and len(Y) == 19:
        z = np.load(pathlib.Path(__file__).with_name("fly_chest.npz"))
        Y[:, z["points"]] += (
            z["move"] / 64.0
        )  # its chest was chosen by eye out of two solutions: rounded, with the line down the middle. Made for this pose: after changing the pose, look at it again
    np.round(np.clip(Y, -500, 500) * 64).astype(np.int16).tofile(OUT / f"{name}.bin")
    at = sorted({int(round(i)) for i in np.linspace(0, len(Y) - 1, shades)})
    base = shade(np.load(OUT / "stand.npy") if (OUT / "stand.npy").exists() else V)
    AO = [
        np.where(
            kind == -2,
            0,
            np.clip(
                105 + 0.59 * np.clip(SAFE * (shade(Y[i]) / np.maximum(base, 0.05)) ** 0.8, 0, 255), 0, 255
            ),
        ).astype(np.uint8)
        for i in at
    ]
    np.stack(AO).tofile(OUT / f"{name}.ao.bin")
    json.dump(
        {"keys": len(Y), "corners": len(V), "plates": len(F), "shades": at, **(extra or {})},
        open(OUT / f"{name}.json", "w"),
    )
    k = pp.own[tri[:, 0]]
    worst = []
    for i, y in enumerate(Y):
        a = pp.area(y[corner])
        r = {ride.K[q]: a[kind[k] == q].sum() / A0[kind[k] == q].sum() for q in np.unique(kind) if q >= 0}
        worst += [(abs(np.log(v)), m, v, i) for m, v in r.items()]
    if log:
        w = max(worst)
        print(
            f"{name}: {len(Y)} moments, {time.time() - t0:.0f} s, most stretched {w[1]} {w[2]:.2f}x at moment {w[3]}, file {(OUT / f'{name}.bin').stat().st_size / 1e6:.2f} MB",
            flush=True,
        )
    return Y, OFF
