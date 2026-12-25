"""American football: a ball carrier runs into two defenders and breaks through. No free recording of a real tackle was found, so the hit is staged from separate recordings of real people:
the runner (CMU 127_29, "run duck underneath", then 127_05, "run to quick stop"), the defenders' stance (77_03, "ready stance") and their fall (90_18, a fall onto the back).
Ours: how low he ducks, the ball in his arm, how far each defender is driven back, and the timing of the hits."""

import numpy as np, pathlib
import mocap as mc
from mocap import sk, unit
from scipy.ndimage import gaussian_filter1d

RAW = pathlib.Path(__file__).resolve().parent.parent / "assets/motion/raw/cmu-asfamc"
soft = lambda a, b, u: (lambda t: t * t * t * (t * (t * 6 - 15) + 10))(np.clip((u - a) / (b - a), 0, 1))
FPS = 120
UPPER = ["chest", "neck", "head"] + [
    f"{b}.{x}" for x in "LR" for b in ("clav", "shoulder", "elbow", "wrist", "hand")
]


def load(n, hz=9, **k):
    return mc.amc(RAW / f"{n}.amc", RAW / f"{n.split('_')[0]}.asf").smooth(hz, **k)


def along(c, a, b):
    h = c.P["pelvis"][b] - c.P["pelvis"][a]
    return c.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(h[0], h[2])))))


def carrier(join=(200, 37), over=34, last=178):
    A = along(load("127_29", ankle=13, ball=13), 0, 205)
    B = along(load("127_05", ankle=13, ball=13), 0, 120)
    i, j = join
    n = i + last - j
    P, G = {}, {}
    w = soft(i - over / 2, i + over / 2, np.arange(n))
    go = (A.P["pelvis"][i] - B.P["pelvis"][j]) * [1, 0, 1]
    ia = np.minimum(np.arange(n), A.n - 1)
    ib = np.clip(np.arange(n) - i + j, 0, B.n - 1)
    va = (A.P["pelvis"][205] - A.P["pelvis"][198]) / 7 * [1, 0, 1]
    ext = np.maximum(np.arange(n) - (A.n - 1), 0)[:, None] * va
    for k in A.P:
        P[k] = (A.P[k][ia] + ext) * (1 - w)[:, None] + (B.P[k][ib] + go) * w[:, None]
    for k in A.G:
        G[k] = np.stack(
            [
                sk.slerp(A.G[k][a], B.G[k][b], q) if 0 < q < 1 else (B.G[k][b] if q >= 1 else A.G[k][a])
                for a, b, q in zip(ia, ib, w)
            ]
        )
    c = mc.Clip(P, G, FPS)
    o = c.P["pelvis"][0] * [1, 0, 1]
    c.P = {k: v - o for k, v in c.P.items()}
    # shoulder first, not head first: his back never drops further than this from upright
    hips = c.P["pelvis"]
    u = unit(c.P["neck"] - hips)
    lean = np.degrees(np.arccos(np.clip(u[:, 1], -1, 1)))
    want = np.where(lean < 26, lean, 26 + (lean - 26) * 0.50)
    want = gaussian_filter1d(want, 4)
    axis = unit(np.cross(u, [0, 1.0, 0]))
    R = np.stack([sk.turn(a, v) for a, v in zip(axis, lean - want)])
    H = np.stack([sk.turn(a, v * 0.35) for a, v in zip(axis, lean - want)])
    up = (lean - want) * 0.16
    for k in UPPER:
        c.P[k] = hips + np.einsum("nab,nb->na", R, c.P[k] - hips)
    for k in c.G:
        b = k.split(".")[0]
        if b in ("clav", "upper", "fore", "hand", "chest", "neck", "head"):
            c.G[k] = (R if b != "head" else H) @ c.G[k]
        elif b == "pelvis":
            c.G[k] = H @ c.G[k]
    for k in list(c.P):
        if k.split(".")[0] not in ("knee", "ankle", "ball"):
            c.P[k] = c.P[k] + np.stack([0 * up, up, 0 * up], 1)
    c.lean = want
    return c


def tuck(c, side="L"):  # the ball: high and tight against the ribs, forearm under it, hand over the point
    sg = 1 if side == "L" else -1
    free = {}
    for f in range(c.n):
        C = c.G["chest"][f]
        up, fo = unit(np.array([0.40 * sg, -0.86, -0.34])), unit(np.array([-0.12 * sg, 0.30, 0.95]))
        free[f] = (C @ up, C @ fo)
    return free


def ready():
    c = load("77_03", 6)
    return c.cut(300, 700).face(0, 100)


def falling():
    c = load("90_18", 9)
    return c.face(0, 60)


STANCE, FALL = None, None


def defender(u, kick=(290.0, 2.2)):
    """The pose of a man who was hit u seconds ago (before the hit: waiting). His own directions: he faces +z and is driven towards -z."""
    global STANCE, FALL, TOP
    if STANCE is None:
        r, f = ready(), falling()
        r.centre = r.P["pelvis"][100] * [1, 0, 1]
        f.centre = f.P["pelvis"][60] * [1, 0, 1]
        STANCE, FALL = r, f
    i = 100 + 60 * np.clip(-u, 0, 2)
    A = {**sk.STAND, **mc.specs(STANCE, [i], grip=0.30)[0]}
    f = np.clip(74 + max(u - 0.06, 0) * FPS * 1.0, 60, 186)
    B = {**sk.STAND, **mc.specs(FALL, [f], grip=0.35)[0]}
    A = dict(A)
    W = lambda q, x, p: q.__setitem__(x, tuple(unit(np.array(p, float))))
    for x, sg in (("L", 1), ("R", -1)):
        A["arm" + x] = (
            tuple(unit(np.array([0.62 * sg, -0.62, 0.48]))),
            tuple(unit(np.array([0.10 * sg, 0.22, 0.97]))),
        )
        W(A, "elbow" + x, (0.7 * sg, -0.6, -0.5))
        A["fingers" + x] = tuple(unit(np.array([-0.1 * sg, 0.45, 0.9])))
        A["palm" + x] = tuple(unit(np.array([-0.55 * sg, -0.35, 0.55])))
        q = np.array(A["foot" + x])
        A["foot" + x] = tuple(q + [7 * sg, 0, 0])
    if u <= 0:
        return A
    import sports_moves as sm

    w = float(soft(0.05, 0.36, u))
    C = sm.blend(A, B, w, step=(0, 1, 0, 1), lift=0, arms=(0, 1))
    V, K = kick
    back = V / K * (1 - np.exp(-K * u))
    lag = V / K * (1 - np.exp(-K * max(0, u - 0.07)))
    fold = float(
        soft(0, 0.10, u) * (1 - soft(0.16, 0.46, u))
    )  # first he is folded over the shoulder and carried back, then he falls
    C["spine"] = tuple(np.array(C["spine"]) + [26 * fold, 0, 0])
    C["neck"] = tuple(np.array(C["neck"]) + [14 * np.sin(np.pi * np.clip((u - 0.03) / 0.26, 0, 1)), 0, 0])
    C["pelvis"] = tuple(np.array(C["pelvis"]) - [0, 0, back])
    lift = 7 * np.sin(np.pi * np.clip(u / 0.34, 0, 1))
    C["pelvis"] = tuple(np.array(C["pelvis"]) + [0, lift, 0])
    for x in "LR":
        C["foot" + x] = tuple(np.array(C["foot" + x]) - [0, 0, lag] + [0, lift * 0.8, 0])
    return C


BONES = [
    ("pelvis", "chest", 14),
    ("chest", "neck", 15),
    ("head", "head", 13),
    ("clav.L", "upper.L", 9),
    ("clav.R", "upper.R", 9),
] + [
    (f"{a}.{x}", f"{b}.{x}", r)
    for x in "LR"
    for a, b, r in (
        ("upper", "fore", 5.5),
        ("fore", "hand", 4.5),
        ("thigh", "shank", 8.5),
        ("shank", "foot", 6),
        ("foot", "toes", 4.5),
    )
]


def capsules(spec, yaw=0.0, at=(0, 0, 0)):
    _, J, _, _ = sk.solve(spec)
    R = mc.ax(1, np.array(float(yaw)))
    q = lambda k: R @ J[k] + at
    H = J["head"]
    o = []
    for a, b, r in BONES:
        o.append(
            (
                q(a) + (R @ [0, 8.0, 2] if a == "head" else 0),
                q(b) + (R @ [0, 10.0, 2] if a == "head" else 0),
                r,
                a,
            )
        )
    return o


def gap(A, B):  # the closest two bodies come, negative when they overlap, and which parts
    best = (1e9, "", "")
    for a0, a1, ra, na in A:
        t = np.linspace(0, 1, 6)[:, None]
        p = a0 + (a1 - a0) * t
        for b0, b1, rb, nb in B:
            d = b1 - b0
            L = max(d @ d, 1e-9)
            s = np.clip((p - b0) @ d / L, 0, 1)[:, None]
            g = np.linalg.norm(p - (b0 + d * s), axis=1).min() - ra - rb
            if g < best[0]:
                best = (g, na, nb)
    return best


def runner(c, frames, arms=None):  # his pose dictionaries, with the ball arm tucked
    arms = arms or tuck(c)
    S = []
    for f in frames:
        i = int(min(round(f), c.n - 1))
        q = {**sk.STAND, **mc.specs(c, [min(f, c.n - 1.001)], grip=0.45)[0]}
        q["armL"] = arms[i]
        C = c.G["chest"][i]
        fo = np.array(arms[i][1])
        q["elbowL"] = tuple(C @ np.array([0.5, -0.3, -0.8]))
        q["fingersL"] = tuple(unit(fo * 0.9 + C @ np.array([-0.35, 0.25, 0.1])))
        q["palmL"] = tuple(C @ np.array([-0.93, 0.35, -0.05]))
        q["gripL"] = 0.30
        S.append(q)
    return S


def find(c, hit, kicks, side=(-60, 61, 6), deep=(20, 100, 6), phis=range(-70, 71, 10), other=None, show=3):
    """Tries many places to stand and ways to be driven back. Keeps the one where shoulder meets chest at `hit`, they stay together while he is driven back, and no two bodies pass through each other. other: a man already hit: (hit, kick, turn, x, z)."""
    U = np.r_[
        -0.6,
        -0.45,
        -0.30,
        -0.2,
        -0.12,
        -0.06,
        -0.03,
        0,
        0.04,
        0.08,
        0.13,
        0.18,
        0.24,
        0.3,
        0.38,
        0.46,
        0.55,
        0.65,
        0.8,
        1.0,
    ]
    Z0 = int(np.flatnonzero(U == 0)[0])
    F = np.clip(hit + U * FPS, 0, c.n - 1)
    A = [capsules(q) for q in runner(c, F)]
    T = np.linspace(0, 1, 6)[:, None]
    run = lambda x: np.concatenate([a + (b - a) * T for a, b, *_ in x])
    rad = lambda x: np.repeat([r for _, _, r, _ in x], 6)
    pts = [run(x) for x in A]
    ra = rad(A[0])
    na = np.repeat([n for *_, n in A[0]], 6)
    good = np.isin(na, ["clav.R", "clav.L", "chest", "upper.R", "head", "neck"])
    if other:
        h0, k0, t0, x0, z0 = other
        E = [capsules(defender((hit - h0) / FPS + u, k0), t0, np.array([x0, 0, z0])) for u in U]
        pts = [np.concatenate([p, run(e)]) for p, e in zip(pts, E)]
        ra = np.r_[ra, rad(E[0])]
        good = np.r_[good, np.zeros(len(ra) - len(good), bool)]
    pel = c.P["pelvis"][int(hit)]
    best = []
    for kick in kicks:
        D = [capsules(defender(u, kick)) for u in U]
        rb = np.array([r for _, _, r, _ in D[0]])
        trunk = np.isin([n for *_, n in D[0]], ["pelvis", "chest", "clav.L", "clav.R"])
        for phi in phis:
            R = mc.ax(1, np.array(180.0 + phi))
            seg = [(np.stack([a for a, *_ in d]) @ R.T, np.stack([b for _, b, *_ in d]) @ R.T) for d in D]
            for x in range(*side):
                for z in range(*deep):
                    at = np.array([x, 0, z + pel[2]])
                    g = np.empty(len(U))
                    touch = []
                    for j in sorted(range(len(U)), key=lambda j: abs(j - Z0 - 1)):
                        (a, b), p = seg[j], pts[j]
                        d = b - a
                        q = p[:, None] - (a + at)
                        t = np.clip((q * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1)
                        w = np.linalg.norm(q - d * t[..., None], axis=-1) - ra[:, None] - rb
                        g[j] = w.min()
                        if g[j] < -12:
                            break
                        if Z0 <= j <= Z0 + 3:
                            touch.append((j, w[good][:, trunk].min()))
                    else:
                        touch = [v for _, v in sorted(touch)]
                        best.append(
                            (
                                (np.maximum(0, -g[: Z0 - 1] + 1) ** 2).sum() * 3
                                + (np.maximum(0, -g[Z0 - 1 :] - 3.5) ** 2).sum()
                                + sum(m * max(0, v - 0.5) ** 2 for m, v in zip((6, 3, 1.5, 0.5), touch)),
                                kick,
                                phi,
                                x,
                                float(z + pel[2]),
                                np.round(touch, 1).tolist(),
                                g.round(1).tolist(),
                            )
                        )
    best.sort(key=lambda q: q[0])
    return best[:show]
