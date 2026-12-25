"""Builds the figure: anatomical muscles from one open model, head and hands from another, every muscle named.

python build.py   ->  ../assets/figure/figure.npz  (points, faces, which muscle, joints)
"""

import json, pathlib
import numpy as np
from scipy.spatial import cKDTree
from read import load
from split import split

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/figure"
OUT.mkdir(parents=True, exist_ok=True)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
MUSCLES = [
    "chest",
    "front-delt",
    "side-delt",
    "rear-delt",
    "biceps",
    "triceps",
    "forearms",
    "abs",
    "obliques",
    "lats",
    "traps",
    "upper-back",
    "lower-back",
    "glutes",
    "quads",
    "adductors",
    "hamstrings",
    "calves",
    "shins",
    "neck",
]
KINDS = MUSCLES + ["serratus", "outer-hip", "bone", "skin", "deep", "cuff"]
# everything a pointer can name that is not one of the twenty: the page says what it is, and gives it no lifts
PARTS = ["head", "hands", "feet", "knees", "ribs", "spine", "hip-bone", "collarbone"]


def cut(v, f, p, n):
    """Slices a surface with a plane. Returns the side the normal points to, then the other side."""
    d = (v - p) @ n
    d[np.abs(d) < 1e-6] = 1e-6
    s = d[f] > 0
    k = s.sum(1)
    keep = [list(map(tuple, f[k == 3])), list(map(tuple, f[k == 0]))]
    new, at = [], {}

    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in at:
            t = d[a] / (d[a] - d[b])
            at[key] = len(v) + len(new)
            new.append(v[a] + (v[b] - v[a]) * t)
        return at[key]

    for tri, on in zip(f[(k == 1) | (k == 2)], s[(k == 1) | (k == 2)]):
        lone = on.sum() == 1
        i = int(np.argmax(on if lone else ~on))
        a, b, c = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]
        x, y = mid(a, b), mid(a, c)
        keep[0 if lone else 1].append((a, x, y))
        keep[1 if lone else 0] += [(x, b, c), (x, c, y)]
    V = np.concatenate([v, np.array(new).reshape(-1, 3)])
    return tidy(V, np.array(keep[0], int).reshape(-1, 3)), tidy(V, np.array(keep[1], int).reshape(-1, 3))


def tidy(v, f):
    u, i = np.unique(f, return_inverse=True)
    return v[u], i.reshape(-1, 3)


def name(i, v):
    """Which muscle a piece is, from the model's own piece number and where it sits. Written for the left side; the right is its mirror image."""
    c = (v.min(0) + v.max(0)) / 2
    lo, hi = v.min(0), v.max(0)
    x, y, z = abs(c[0]), c[1], c[2]
    big = {
        83: "chest",
        84: "chest",
        67: "delt",
        68: "delt",
        48: "biceps",
        49: "biceps",
        62: "triceps",
        64: "triceps",
        73: "abs",
        76: "obliques",
        77: "obliques",
        86: "lats",
        78: "traps",
        80: "traps",
        46: "outer-hip",
        47: "outer-hip",
        69: "glutes",
        70: "glutes",
        57: "outer-hip",
        58: "outer-hip",
        56: "quads",
        59: "quads",
        50: "calves",
        51: "calves",
        54: "calves",
        55: "calves",
        52: "hamstrings",
        53: "hamstrings",
        74: None,
        75: None,
        71: None,
        72: None,
        82: "bone",
        63: "bone",
        85: None,
        60: "bone",
        61: "bone",
        65: "deep",
        66: "deep",
    }
    if i in big:
        return big[i]
    if lo[1] > 150.5 and not (x < 1.2 and z < -5):
        return None  # the bare-muscle face goes: the sculpted head replaces it
    if hi[1] > 153:
        return "neck" if lo[1] > 138 else "bone"
    if x > 19 and y < 118:
        return "forearms"
    if x > 19:
        return "biceps" if y < 127 else "deep"  # brachialis; upper-arm bone
    if y > 100:
        if x < 1.5:
            return "bone"
        if z < -8 and x > 9:
            return "cuff"  # the small muscles on the shoulder blade that turn the arm
        if x > 13.5:
            return "serratus"
        return "bone"
    if y > 55:
        if hi[1] - lo[1] > 40 and 7 < x < 9.5 and z > -2:
            return "quads"  # sartorius, drawn with the quads
        if y < 69 and z > -1.5:
            return "quads"
        if 13 < x:
            return "quads"
        if x < 9 and z < -6:
            return "hamstrings"
        if x < 9:
            return "adductors"
        return "deep"
    if y > 44 and hi[1] - lo[1] < 22:
        return "bone"
    if hi[1] - lo[1] > 20:
        return "calves" if z < -7 else "shins"
    return "bone"


s_size = lambda v: np.ptp(v, 0).max()


def parts():
    """Every piece as (kind, side, points, faces)."""
    out = []
    seen = set()
    for i, v, f in split():
        k = name(i, v)
        c = (v.min(0) + v.max(0)) / 2
        if k is None:
            continue
        key = (len(f), *np.round(c, 1))
        if key in seen:
            continue  # a few muscles are in the file twice
        seen.add(key)
        side = 0 if abs(c[0]) < 1.6 else (1 if c[0] > 0 else -1)
        if k == "delt":  # one shoulder muscle, three heads
            s = side
            top, tip = np.array([s * 18.5, 150, -7.0]), np.array([s * 24.6, 126, -8.0])
            ax = unit(tip - top)
            for kk, deg, flip in (("front-delt", 38, 1), ("rear-delt", -34, -1)):
                a = np.radians(deg)
                d = np.array([s * np.cos(a), 0, np.sin(a)])
                n = unit(np.cross(ax, d))
                n = n if n[2] * flip > 0 else -n
                got, (v, f) = cut(v, f, top, n)
                out.append((kk, side, *got))
            out.append(("side-delt", side, v, f))
            continue
        if k == "lats":  # its flat tendon covers the lower back
            low, high = cut(v, f, np.array([0, 121.0, 0]), unit([0.93, 0.36, 0]))
            a, b = cut(
                *high, np.array([0, 121.0, 0]), unit([-0.93, 0.36, 0])
            )  # everything outside the two slanted lines is lat
            out += [("lats", 1, *low), ("lats", -1, *a), ("lower-back", 0, *b)]
            continue
        if (
            k == "traps"
        ):  # one muscle, two jobs: the top lifts the shoulders, the middle and lower part pull the blades together
            n = unit([-side * 0.10, -1, 0]) if side else np.array([0, -1.0, 0])
            low, top = cut(v, f, np.array([0, 150.6, 0]), n)
            out += [("upper-back", side, *low), ("traps", side, *top)]
            continue
        if k == "forearms" and v[:, 1].min() < 88.5:
            v, f = cut(v, f, np.array([0, 88.5, 0]), np.array([0, 1.0, 0]))[
                0
            ]  # tendons stop where the hand takes over
        if len(f) < 12:
            continue
        if k == "bone" and 104 < c[1] < 147 and abs(c[0]) > 4 and s_size(v) > 6 and i not in (60, 61):
            v = v * [0.90, 1, 0.86] + [
                0,
                0,
                -0.55,
            ]  # ribs sit a little deeper, clear of the muscles over them
        out.append((k, side, v, f))
    return out


# ---------- where the joints are on this body (left side; centimetres; +y up, +z forward, his left is +x)
JOINT = {
    "pelvis": (0, 97, -4),
    "spine1": (0, 106, -4.5),
    "spine2": (0, 117, -6),
    "chest": (0, 128, -8),
    "neck": (0, 149, -7.5),
    "head": (0, 159.5, -3.5),
    "top": (0, 180, -1),
    "clav": (2.5, 147, -2),
    "shoulder": (18.4, 143, -7),
    "elbow": (27.4, 114.6, -9.8),
    "wrist": (32, 92, -2.2),
    "hip": (9, 93, -5),
    "knee": (11, 51, -4.4),
    "ankle": (12.7, 9.5, -6.6),
    "ball": (15.2, 2.5, 6.2),
    "toe": (16.6, 1.5, 14.4),
}
JOINT = {k: np.array(v, float) for k, v in JOINT.items()}


def head_and_hands():
    """The sculpted head and hands (public domain), cut from their body and fitted to this one."""
    v, f = load("../assets/candidates/b3/model.glb")[0]
    key, first, inv = np.unique(
        np.round(v * 500).astype(np.int64), axis=0, return_index=True, return_inverse=True
    )
    v = v[first]
    f = inv.ravel()[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
    out = []
    eyes = load("../assets/candidates/b3/model.glb")[1:]
    fit = lambda p: (p - [0, 180, 0]) * 0.985 + [0, 180, -1.6]
    m = (v[:, 1] > 140) & (np.abs(v[:, 0]) < 13)
    hv, hf = tidy(v, f[m[f].all(1)])
    n = unit([0, 1, 0.30])
    (hv, hf), _ = cut(hv, hf, np.array([0, 156.6, 0]), n)
    lift = (hv - [0, 156.6, 0]) @ n
    pull = (
        np.clip((2.6 - lift) / 2.6, 0, 1) ** 1.6
        * (np.abs(hv[:, 0]) < 9)
        * np.clip((9.5 - hv[:, 2]) / 3, 0, 1)
    )
    hv[:, 0] *= 1 - 0.20 * pull
    hv[:, 2] += (-0.5 - hv[:, 2]) * 0.22 * pull
    hv = fit(hv)
    out.append(("skin", 0, hv, hf))  # the neck edge tucks in behind the neck muscles
    out += [("skin", 0, fit(a), b) for a, b in eyes]
    # left hand
    g = v[:, 0] > 30
    av, af = tidy(v, f[g[f].all(1)])
    r, u, d = np.array([0, 0, -1.0]), unit([-0.287, 0.958, 0]), unit([0.958, 0.287, 0])
    C = np.array([43, 86, 7.0])

    def at(a, b, ra=1.5, rb=0.6):
        q = av - C
        m = (np.abs(q @ r - a) < ra) & (np.abs(q @ u - b) < rb)
        s = av[m] @ d
        return C + r * a + u * b + d * ((s.min() + s.max()) / 2 - C @ d)

    line = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    F = {
        "index": ((-3.4, 0.9), (-7.2, -6.6)),
        "middle": ((-1.7, 0.4), (-4.7, -9.3)),
        "ring": ((0.6, -0.2), (-1.4, -9.7)),
        "pinky": ((3.3, -0.6), (3.9, -8.9)),
    }
    J = {"wrist": at(3.6, 8.6, 3.5)}
    for k, (a, b) in F.items():
        for i, t in ((1, 0), (2, 0.45), (3, 0.74), (4, 0.97)):
            J[f"{k}{i}"] = at(*line(a, b, t), 0.8)
    for i, p in ((1, (-0.6, 6.2)), (2, (-3.3, 5.2)), (3, (-5.7, 3.6)), (4, (-8.0, 1.9))):
        J[f"thumb{i}"] = at(*p, 0.8)
    J["knuckles"] = J["middle1"].copy()
    along = unit(J["middle1"] - J["wrist"])
    palm = -unit(np.cross(J["index1"] - J["wrist"], J["pinky1"] - J["wrist"]))
    palm = palm if palm[0] < 0 else -palm
    palm = unit(palm - along * (palm @ along))
    # turn it a little so it hangs in line with this forearm
    A = np.stack([along, palm, np.cross(along, palm)], 1)
    fwd = unit([0.05, -0.93, 0.30])
    pl = np.array([-0.96, 0, -0.10])
    pl = unit(pl - fwd * (pl @ fwd))
    B = np.stack([fwd, pl, np.cross(fwd, pl)], 1)
    R = B @ A.T
    put = lambda p: (p - J["wrist"]) @ R.T * 0.98 + JOINT["wrist"]
    fore = unit([3.5, -8, 3.4])
    (av, af), _ = cut(av, af, J["wrist"] - fore * 2.6, fore)
    s = (av - J["wrist"]) @ fore
    pull = np.clip((-s - 0.4) / 2.2, 0, 1)[:, None] ** 1.5
    mid = J["wrist"] + fore * s[:, None]
    av = av + (mid - av) * pull * 0.34  # the cuff tucks in under the tendons
    hand = put(av)
    out += [("skin", 1, hand, af), ("skin", -1, hand * [-1, 1, 1], af[:, ::-1])]
    # feet, set under this figure's ankles and turned out a little less
    g = (v[:, 0] > 0) & (v[:, 1] < 26)
    ov, of = tidy(v, f[g[f].all(1)])
    (ov, of), _ = cut(ov, of, np.array([0, 15.8, 0]), np.array([0, -1.0, 0]))
    a = np.radians(-6)
    c = np.array([18.0, 0, -9.7])
    q = (ov - c) * [1.05, 1.0, 1.07]
    q = np.stack(
        [q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), q[:, 1], -q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a)], 1
    )
    ov = q + [12.5, 0, -8.5]
    out += [("skin", 1, ov, of), ("skin", -1, ov * [-1, 1, 1], of[:, ::-1])]
    joints = {k: put(p) for k, p in J.items()}
    return out, joints, (fwd, pl)


def sink(v, skin, amount, depth=0.7):
    """Lets the ends of muscles run in under the skin, so no cut edge shows. amount: 0 = leave alone, 1 = fully under."""
    sv, sf = skin
    a, b, c = sv[sf[:, 0]], sv[sf[:, 1]], sv[sf[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    m = (a + b + c) / 3
    m += n * 0
    d, i = cKDTree(m).query(v, k=6)
    w = 1 / (d + 0.05) ** 2
    w /= w.sum(1, keepdims=True)
    q = (m[i] * w[..., None]).sum(1)
    nn = (n[i] * w[..., None]).sum(1)
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    off = ((v - q) * nn).sum(1)
    want = np.minimum(off, -depth)
    return v + nn * ((want - off) * amount)[:, None]


smooth = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))


def joins(P):
    """Wrists and ankles: tendons dive under the skin, and the top edge of the skin tucks in below the tendons."""
    foot = {s: (v, f) for k, s, v, f in P if k == "skin" and v[:, 1].max() < 40}
    hand = {s: (v, f) for k, s, v, f in P if k == "skin" and s and 60 < v[:, 1].max() < 110}
    out = []
    top = {s: v[:, 1].max() for s, (v, f) in hand.items()}
    for k, s, v, f in P:
        v = v.copy()
        if k == "skin" and s and v[:, 1].max() < 40:
            t = smooth((v[:, 1] - 11.5) / 5.0)
            c = np.array([s * 12.5, 0, -8.1])
            v[:, 0] = c[0] + (v[:, 0] - c[0]) * (1 - 0.42 * t)
            v[:, 2] = c[2] + (v[:, 2] - c[2]) * (1 - 0.42 * t)
        elif k in ("calves", "shins") and v[:, 1].min() < 20:
            t = smooth((21 - v[:, 1]) / 8)
            v[:, 1] -= 3.2 * smooth((26 - v[:, 1]) / 11)
            v = sink(v, foot[s], t)
        elif k == "forearms" and v[:, 1].min() < 90:
            t = smooth((95.5 - v[:, 1]) / 6)
            v[:, 1] -= 1.6 * smooth((97 - v[:, 1]) / 8)
            v = sink(v, hand[s], t)
        out.append((k, s, v, f))
    print("hand tops", top)
    return out


def zones(V, K):
    """A second label per point, for naming whatever the pointer is on."""
    z = K.copy()
    base = len(KINDS)
    x, y = np.abs(V[:, 0]), V[:, 1]
    sk, bo = K == KINDS.index("skin"), K == KINDS.index("bone")
    put = lambda m, n: z.__setitem__(m, base + PARTS.index(n))
    put(sk & (y > 140), "head")
    put(sk & (y < 40), "feet")
    put(sk & (y > 40) & (y < 140), "hands")
    put(bo & (y < 62), "knees")
    put(bo & (y < 30), "feet")
    put(bo & (y > 62) & (y < 109) & (x > 3), "hip-bone")
    put(bo & (y > 62) & (y < 109) & (x <= 3), "spine")
    put(bo & (y >= 109), "ribs")
    put(bo & (y >= 109) & (x < 3.2) & (V[:, 2] < -2), "spine")
    put(bo & (y > 145) & (V[:, 2] > -6) & (x > 1.4), "collarbone")
    return z


def build():
    P = parts()
    H, hj, (along, palm) = head_and_hands()
    P += H
    P = joins(P)
    V, F, K, S, I = [], [], [], [], []
    n = 0
    for j, (k, s, v, f) in enumerate(P):
        if len(f) == 0:
            continue
        V.append(v)
        F.append(f + n)
        n += len(v)
        K.append(np.full(len(v), KINDS.index(k)))
        S.append(np.full(len(v), s))
        I.append(np.full(len(v), j))
    V, F, K, S, I = map(np.concatenate, (V, F, K, S, I))
    J = {**JOINT, **{k: v for k, v in hj.items() if k != "wrist"}}
    np.savez_compressed(
        OUT / "figure.npz",
        V=V.astype(np.float32),
        F=F.astype(np.int32),
        kind=K.astype(np.int16),
        side=S.astype(np.int8),
        part=I.astype(np.int16),
        along=along,
        palm=palm,
    )
    json.dump({k: [round(float(x), 3) for x in v] for k, v in J.items()}, open(OUT / "joints.json", "w"))
    json.dump(KINDS, open(OUT / "kinds.json", "w"))
    V.astype(np.float32).tofile(OUT / "rest.v.bin")
    F.astype(np.uint32).tofile(OUT / "f.bin")
    K.astype(np.uint8).tofile(OUT / "kind.bin")
    zones(V, K).astype(np.uint8).tofile(OUT / "zone.bin")
    json.dump(PARTS, open(OUT / "parts.json", "w"))
    S.astype(np.int8).tofile(OUT / "side.bin")
    print("points", len(V), "triangles", len(F))
    print({k: int((K == i).sum()) for i, k in enumerate(KINDS)})


if __name__ == "__main__":
    build()
