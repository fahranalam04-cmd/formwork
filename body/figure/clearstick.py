"""python clearstick.py badminton tennis ...   carries the racket round him instead of through him.
He is broader than the people who were recorded, so a racket that passed their chest goes into his. For every moment this tries many small turns of the stick
about his grip, throws away the ones that touch him, and picks the smoothest run through the rest (dynamic programming). At the hit the stick is left alone."""

import sys, json, pathlib, numpy as np
from multiprocessing import Pool

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "check"))
LONG = {"golf": 108, "badminton": 67, "tennis": 68}
unit = lambda v: v / np.linalg.norm(v)


def turned(H, way):  # the same grip with the stick pointing another way, turned the shortest way round
    o = H[:3]
    y = unit(H[3:6] - o)
    g = o + y * 6
    a = np.cross(y, way)
    s, c = np.linalg.norm(a), y @ way
    if s < 1e-9:
        return H.copy()
    a = a / s
    r = lambda v: v * c + np.cross(a, v) * s + a * (a @ v) * (1 - c)
    return np.concatenate([g + r(H[3 * i : 3 * i + 3] - g) for i in range(3)])


RINGS = np.r_[0, 5, 10, 16, 23, 31, 40, 50, 61, 73]
SPOKES = 12
TURN = np.array(
    [[0.0, 0.0]]
    + [
        [t * np.cos(q), t * np.sin(q)]
        for t in RINGS[1:]
        for q in np.linspace(0, 2 * np.pi, SPOKES, endpoint=False)
    ]
)  # every small turn tried: degrees towards the edge of the face, degrees towards its front


def lean(
    H, turn
):  # the stick after that turn. It is measured on the stick itself, so the same turn means the same thing at every moment
    t = np.radians(np.hypot(*turn))
    if t < 1e-6:
        return H.copy()
    o = H[:3]
    y = unit(H[3:6] - o)
    z = H[6:9] - o
    z = unit(z - y * (z @ y))
    w = np.cross(y, z)
    u = np.array(turn) / np.hypot(*turn)
    return turned(H, y * np.cos(t) + (w * u[0] + z * u[1]) * np.sin(t))


def price(
    job,
):  # what one moment costs with each turn: through him or the floor, too close, further than need be
    import sports as sp

    h0, x, TRI, L, kind, hold = job
    pts = np.concatenate([x, x[TRI].mean(1)])
    pts = pts[np.linalg.norm(pts - h0[:3], axis=1) > 23]
    out = np.zeros(len(TURN))
    for j in range(len(TURN)):
        h = lean(h0, TURN[j])
        p, q = sp.stick(h, L, kind)
        out[j] += (
            0.012 * hold * (TURN[j] ** 2).sum() + 400 * max(0, 1.5 - min(p[:, 1].min(), q[:, 1].min())) ** 2
        )
        S = np.concatenate([p[0] + (q[0] - p[0]) * np.linspace(0, 1, 14)[:, None], p[1:]])
        gap = np.sqrt(((S[:, None] - pts[None]) ** 2).sum(2)).min()
        out[j] += 9 * max(0, 8 - gap) ** 2
        if gap < 14 and sum(sp.pierced(x, p, q)):
            out[j] += 5000
    return out


def clear(sp, X, d, say=print, cache=None, most=17):
    H = np.array(d["hold"], float)
    kind = d["tool"]
    L = LONG[kind]
    a = d["ready"]
    n = len(X)
    W = np.array(d["warp"])
    hit = d.get("ball", {}).get("at")
    kh = a + float(np.interp(hit * 60, np.arange(len(W)), W)) if hit is not None else -99
    K = len(TURN)

    def halves(v):
        w, b = v[:n], v[n:]
        c = [w[i] + (b[i] / 2 if i < n - 1 else 0) + (b[i - 1] / 2 if i else 0) for i in range(n)]
        c[0] = 0.05 * (TURN**2).sum(1)
        return c

    jobs = [
        (
            sp.at(H, i) if i % 1 else H[int(i)],
            sp.at(X, i) if i % 1 else X[int(i)],
            sp.TRI,
            L,
            kind,
            80 if abs(i - kh) <= 2.5 else 8 if abs(i - kh) <= 4 else 1,
        )
        for i in [*range(n), *[i + 0.5 for i in range(n - 1)]]
    ]
    if cache and pathlib.Path(cache).exists():
        v = np.load(cache)
    else:
        with Pool(3) as P:
            v = np.array(P.map(price, jobs, chunksize=4))
        if cache:
            np.save(cache, v)
    cost = halves(v)
    far = ((TURN[:, None] - TURN[None]) ** 2).sum(2)
    step = (
        0.16 * far + np.where(far > most**2, 4e4, 0)
    )  # changing the turn costs more the faster it changes, and it may never flick from one side of him to the other
    into = [cost[0]]
    b0 = []
    for i in range(1, a + 1):
        q = into[-1][None] + step
        b0.append(q.argmin(1))
        into.append(q.min(1) + cost[i])
    best = (np.inf,)
    for r in range(K):  # he ends exactly as he began, so it can go round again
        v = np.full(K, np.inf)
        v[r] = into[-1][r]
        bk = []
        for i in range(a + 1, n):
            q = v[None] + step
            bk.append(q.argmin(1))
            v = q.min(1) + cost[i]
        if v[r] < best[0]:
            best = (v[r], r, bk)
    k = best[1]
    path = [k]
    for b in reversed(best[2]):
        k = int(b[k])
        path.append(k)
    k = path[-1]
    for b in reversed(b0):
        k = int(b[k])
        path.append(k)
    U = TURN[path[::-1]].copy()
    through = lambda i, u: sum(sp.pierced(X[i], *sp.stick(lean(H[i], u), L, kind)))
    for _ in range(4):  # take the corners off, unless that would push it back into him
        for i in range(1, n - 1):
            if abs(i - kh) <= 2.5 or i == a:
                continue
            m = (U[i - 1] + 2 * U[i] + U[i + 1]) / 4
            if not through(i, m):
                U[i] = m
    G = np.array([lean(H[i], U[i]) for i in range(n)])
    off = np.hypot(*U.T)
    jump = np.hypot(*np.diff(U, axis=0).T)
    left = [i for i in range(1, n) if sum(sp.pierced(X[i], *sp.stick(G[i], L, kind)))]
    half = [
        i + 0.5
        for i in range(1, n - 1)
        if sum(sp.pierced(sp.at(X, i + 0.5), *sp.stick(sp.at(G, i + 0.5), L, kind)))
    ]
    say(
        f"{kind}: hit at moment {kh:.1f}, turned {off[int(round(kh))]:.1f} deg there; most {off.max():.0f} deg at moment {int(off.argmax())}; quickest change {jump.max():.0f} deg at {int(jump.argmax())}; still through him at",
        left,
        "and between",
        half,
    )
    return np.round(G, 2).tolist(), off


if __name__ == "__main__":
    import sports as sp

    for k in [
        a for a in sys.argv[1:] if a != "dry" and "=" not in a
    ]:  # (run once on a freshly built file: it starts from the hold it finds)
        X, d = sp.load(k)
        G, off = clear(
            sp,
            X,
            d,
            cache=(lambda c: c and c[0][6:] + k + ".npy")([a for a in sys.argv if a.startswith("cache=")]),
        )
        print(off.round().astype(int).tolist())
        if "dry" not in sys.argv:
            d["hold"] = G
            json.dump(d, open(sp.M / f"{k}.json", "w"))
