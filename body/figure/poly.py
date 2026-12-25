"""The faceted figure: every muscle group is rebuilt from its own flat facets, borders between groups run exactly along facet edges, and he has a V-taper.
python poly.py        -> poly_<size>.npz for each facet size (chunky, medium, fine)
Starts from calm.npz (closed body, one label per spot). Head: Blender Studio's planar head, CC0. Left and right are mirror images."""

import sys, time, numpy as np, ride
from scipy import sparse
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree

FIG = ride.FIG
K = ride.K
SIZE = {
    k: v
    for k, v in {"bold": 0.62, "medium": 1.0, "fine": 1.75}.items()
    if k in (sys.argv[1:] or ["medium"]) or k == "medium"
}
# V-taper: how wide the trunk is at each height, against the sculpt (1 = unchanged), and how deep
TAPER = np.array(
    [
        (0, 0.97, 1),
        (40, 0.97, 1),
        (72, 0.95, 0.98),
        (84, 0.90, 0.95),
        (94, 0.89, 0.94),
        (99, 0.885, 0.92),
        (104, 0.925, 0.92),
        (112, 0.94, 0.93),
        (120, 0.96, 0.95),
        (128, 0.99, 0.97),
        (136, 1.05, 0.97),
        (145, 1.06, 0.97),
        (149.5, 0.88, 0.97),
        (153, 0.79, 0.98),
        (156.5, 0.87, 1),
        (160, 0.92, 1),
        (185, 0.92, 1),
    ]
)
FINER = {
    "forearms": 0.72,
    "biceps": 0.85,
    "triceps": 0.85,
    "neck": 0.85,
    "serratus": 0.62,
    "abs": 0.74,
    "front-delt": 0.8,
    "side-delt": 0.8,
    "rear-delt": 0.8,
    "shins": 0.85,
    "calves": 0.9,
    "bone": 0.8,
    "rotator": 0.8,
}


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def taper(X, arm):
    y = X[:, 1]
    from scipy.interpolate import PchipInterpolator as P

    sx, sz = P(TAPER[:, 0], TAPER[:, 1])(y), P(TAPER[:, 0], TAPER[:, 2])(y)
    T = np.c_[X[:, 0] * sx, y, (X[:, 2] + 2) * sz - 2]
    A = X + np.sign(X[:, :1]) * smooth((y - 84) / 40)[:, None] * [
        0.9,
        0,
        0,
    ]  # the hands stay where they were, so his grip still fits the bar
    return T * (1 - arm[:, None]) + A * arm[:, None]


def arms(X, N):  # how much each spot belongs to an arm, from the learned body
    P = np.load(FIG / "ride.npz")["P"].astype(float)
    j = [
        i
        for i, n in enumerate(ride.JN)
        if any(q in n for q in ("uparm", "lowarm", "wrist", "index", "middle", "ring", "pinky", "thumb"))
    ]
    w = ride.MW[:, j].sum(1)
    d, i = cKDTree(P).query(X, k=10, workers=4)
    a = np.exp(-(((d - d[:, :1]) / 1.2) ** 2)) * np.clip(
        np.einsum("nc,nkc->nk", N, ride.normals(P, ride.MF)[i]) + 0.2, 0.001, 1
    )
    return (a * w[i]).sum(1) / a.sum(1)


def dense():
    z = np.load(FIG / "calm.npz")
    Q = z["AQ"]
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    V, own = z["AV"], z["AK"].astype(int)
    sk = K.index("skin")
    keep = ~((own[F] == sk).all(1)) & (V[F][:, :, 1].max(1) < 160.5)
    F2 = F[keep & (V[F][:, :, 0].mean(1) > 0)]
    V2 = V.copy()
    he = np.sort(np.concatenate([F2[:, [0, 1]], F2[:, [1, 2]], F2[:, [2, 0]]]), 1)
    u, c = np.unique(he, axis=0, return_counts=True)
    mid = np.unique(u[c == 1])
    mid = mid[(np.abs(V2[mid, 0]) < 1.6) & (V2[mid, 1] > 70)]
    V2[mid, 0] = 0  # his right half is the mirror image
    lab = own[cKDTree(V).query(V2, workers=4)[1]]
    n, c = connected_components(
        sparse.coo_matrix(
            (np.ones(len(F2) * 2), (np.r_[F2[:, 0], F2[:, 1]], np.r_[F2[:, 1], F2[:, 2]])), (len(V2),) * 2
        ),
        directed=False,
    )
    big = np.argmax(np.bincount(c))
    f = F2[(c[F2] == big).all(1)]
    u = np.unique(f)
    r = np.zeros(len(V2), int)
    r[u] = np.arange(len(u))
    V2, F2, lab = V2[u], r[f], lab[u]
    lab[(lab == sk)] = -1
    good = np.flatnonzero(lab >= 0)
    bad = np.flatnonzero(lab < 0)
    lab[bad] = lab[good][cKDTree(V2[good]).query(V2[bad])[1]]
    return V2, F2, lab


def facets(V, F, lab, h, rng):
    n = len(V)
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    L = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) + 1e-6
    size = np.array([FINER.get(k, 1.0) for k in K])[lab]
    G = sparse.csr_matrix((L, (e[:, 0], e[:, 1])), (n, n))
    G = G + G.T
    cnt = {}
    t = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    u, c = np.unique(t, axis=0, return_counts=True)
    rim = np.zeros(n, bool)
    rim[u[c == 1].ravel()] = True  # rim: the middle line, wrists, ankles, neck
    a, b = e.T
    cross = lab[a] != lab[b]
    line = np.zeros(n, bool)
    line[np.where(lab[a[cross]] < lab[b[cross]], a[cross], b[cross])] = True
    T = cKDTree(V)
    near = lambda i, r: np.unique(lab[T.query_ball_point(V[i], r)]).size
    edge = np.flatnonzero(line | rim)
    many = np.array([near(i, 0.55) for i in edge])
    corner = edge[(many >= 3) | ((many >= 2) & rim[edge])]
    ends = edge[rim[edge]]
    chosen = []
    C = np.zeros((0, 3))

    def pick(cand, gap):  # spread points out: take one, skip everything closer than `gap`
        nonlocal C
        order = rng.permutation(len(cand))
        cand = cand[order]
        g = gap[order] if np.ndim(gap) else np.full(len(cand), gap)
        tree = cKDTree(C) if len(C) else None
        free = np.ones(len(cand), bool)
        if tree is not None:
            free = tree.query(V[cand])[0] > g
        P = V[cand]
        S = cKDTree(P)
        for i in range(len(cand)):
            if free[i]:
                chosen.append(cand[i])
                free[S.query_ball_point(P[i], g[i])] = False
        C = V[np.array(chosen)]

    pick(corner, h * 0.42)
    pick(np.flatnonzero(rim), h * 0.72 * size[rim])
    pick(np.flatnonzero(line & ~rim), h * 0.74 * size[line & ~rim])
    fixed = len(chosen)
    inside = np.flatnonzero(~line & ~rim)
    pick(inside, h * 0.80 * size[inside])
    S = np.array(chosen)
    for _ in range(6):  # even out the points inside each muscle; those on borders stay
        d, _, src = dijkstra(G, directed=False, indices=S, min_only=True, return_predecessors=True)
        k = np.zeros(n, int)
        k[S] = np.arange(len(S))
        own = k[src]
        cen = (
            np.stack([np.bincount(own, V[:, q], len(S)) for q in range(3)], 1)
            / np.maximum(np.bincount(own, minlength=len(S)), 1)[:, None]
        )
        for l in np.unique(lab[S[fixed:]]):
            m = np.flatnonzero((lab == l) & ~line & ~rim)
            w = fixed + np.flatnonzero(lab[S[fixed:]] == l)
            S[w] = m[cKDTree(V[m]).query(cen[w])[1]]
        S = np.r_[S[:fixed], S[fixed:]]
    d, _, src = dijkstra(G, directed=False, indices=S, min_only=True, return_predecessors=True)
    k = np.zeros(n, int)
    k[S] = np.arange(len(S))
    own = k[src]
    t = own[F]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    _, i = np.unique(np.sort(t, 1), axis=0, return_index=True)
    t = t[i]
    P = V[S].copy()
    # four facets can meet around a missing one: close every small hole that is not the rim
    for _ in range(3):
        he = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        s = set(map(tuple, he))
        op = {b: a for a, b in s if (b, a) not in s}
        seen = set()
        add = []
        for q in list(op):
            loop = [q]
            while op.get(loop[-1]) is not None and op[loop[-1]] != q and len(loop) < 7:
                loop.append(op[loop[-1]])
            if 3 <= len(loop) < 7 and op.get(loop[-1]) == q and frozenset(loop) not in seen:
                seen.add(frozenset(loop))
                add += [(loop[0], loop[i], loop[i + 1]) for i in range(1, len(loop) - 1)]
        if not add:
            break
        t = np.concatenate([t, np.array(add)])
    nv = ride.normals(V, F)
    nt = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    flip = (nt * nv[S][t].sum(1)).sum(1) < 0
    good = ~flip | True
    cen = P[t].mean(1)
    fl = np.full(len(t), -1)
    near = T.query(cen, k=25, workers=4)[1]
    fl = np.array([np.bincount(lab[q]).argmax() for q in near])
    kinds = [
        set(lab[T.query_ball_point(p, 0.5)]) for p in P
    ]  # a facet belongs to a muscle all three of its corners touch
    for i, q in enumerate(t):
        both = kinds[q[0]] & kinds[q[1]] & kinds[q[2]]
        fl[i] = fl[i] if not both or fl[i] in both else min(both, key=lambda x: 0 if x == fl[i] else 1)
    # corners sit on the surface, so flat facets cut inside it: move every inner corner out until the facets match on average
    N = nv[S]
    mid = np.zeros(len(P))
    for _ in range(4):
        cen = P[t].mean(1)
        j = T.query(cen, workers=4)[1]
        gap = ((V[j] - cen) * nv[j]).sum(1)
        w = np.bincount(t.ravel(), minlength=len(P))
        P += (
            N
            * (
                0.8
                * np.clip(np.bincount(t.ravel(), np.repeat(gap, 3), len(P)) / np.maximum(w, 1), -0.5, 0.8)
                * ~rim[S]
            )[:, None]
        )
    P[np.abs(V[S][:, 0]) < 0.05, 0] = 0
    border = line[S] & ~rim[S]
    return P, t, fl, border, N


# how many flat planes a muscle gets, next to its size
PLANES = {
    "abs": 1.4,
    "serratus": 1.6,
    "obliques": 0.9,
    "lats": 0.9,
    "chest": 1.0,
    "glutes": 0.9,
    "quads": 1.1,
    "neck": 4.5,
    "bone": 0.9,
    "forearms": 1.2,
    "biceps": 1.2,
    "triceps": 1.2,
    "calves": 1.1,
}
ABS = [108.6, 114.6, 120.6]  # heights where one ab block ends and the next begins
MID = [K.index("abs"), K.index("chest")]  # these have a groove down the middle
HEM, BAND, WAIST = 75.5, 98.4, 101.8  # fitted shorts: bottom edge, start and top of the waistband


def zones(y, kind):  # which piece of a muscle a height belongs to: ab blocks, neck, shorts, waistband
    b = np.where(
        kind == K.index("abs"),
        np.digitize(y, ABS),
        np.where(kind == K.index("neck"), np.digitize(y, NECK), 0),
    )
    arm = np.isin(kind, [K.index(k) for k in ("forearms", "biceps", "triceps")])
    return np.where(arm, 0, np.where((y > HEM) & (y <= BAND), 10, np.where((y > BAND) & (y <= WAIST), 11, b)))


NECK = [149.5, 153.5]  # the slope of the shoulders, the bend, the upright neck


def planes(P, t, kind, scale, rng):
    """Cuts every muscle into flat planes: facets that face the same way and lie together become one plane (variational shape approximation)."""
    import heapq

    n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    A = np.linalg.norm(n, axis=1) / 2
    n /= np.maximum(2 * A, 1e-9)[:, None]
    c = P[t].mean(1)
    m = len(t)
    eds = {}
    block = zones(c[:, 1], kind)
    for f, q in enumerate(t):
        for a, b in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0])):
            eds.setdefault((min(a, b), max(a, b)), []).append(f)
    nb = [[] for _ in range(m)]
    for fs in eds.values():
        if len(fs) == 2 and kind[fs[0]] == kind[fs[1]] and block[fs[0]] == block[fs[1]]:
            nb[fs[0]].append(fs[1])
            nb[fs[1]].append(fs[0])
    i = np.array([(a, b) for a in range(m) for b in nb[a]])
    _, comp = connected_components(
        sparse.coo_matrix((np.ones(len(i)), (i[:, 0], i[:, 1])), (m, m)), directed=False
    )
    reg = np.full(m, -1)
    total = 0
    for q in np.unique(comp):
        fs = np.flatnonzero(comp == q)
        area = A[fs].sum()
        k = max(1, int(round(scale * PLANES.get(K[kind[fs[0]]], 1.0) * (area / 26) ** 0.72)))
        k = min(k, max(1, len(fs) // 5))
        k = (
            1
            if (kind[fs[0]] == K.index("abs") and block[fs[0]] < 10)
            else min(k, max(1, round(k * 0.6)))
            if block[fs[0]] == 11
            else k
        )
        size = np.sqrt(area / k)
        seeds = [fs[np.argmax(A[fs])]]
        F6 = np.c_[n[fs] * 1.4, c[fs] / size * 0.55]
        while len(seeds) < k:
            d = np.min([((F6 - F6[np.flatnonzero(fs == s)[0]]) ** 2).sum(1) for s in seeds], 0)
            seeds.append(fs[np.argmax(d * (A[fs] > 0.02))])
        for it in range(14):
            own = {}
            N = np.array([n[s] for s in seeds]) if it == 0 else N
            C = np.array([c[s] for s in seeds]) if it == 0 else C
            cost = lambda f, j: (
                A[f] * (((n[f] - N[j]) ** 2).sum() + 0.16 * ((c[f] - C[j]) ** 2).sum() / size**2)
            )
            heap = [(-1.0, int(s), j) for j, s in enumerate(seeds)]
            heapq.heapify(heap)
            while heap:
                _, f, j = heapq.heappop(heap)
                if f in own:
                    continue
                own[f] = j
                for g in nb[f]:
                    if g not in own:
                        heapq.heappush(heap, (cost(g, j), g, j))
            o = np.array([own[f] for f in fs])
            w = A[fs]
            N = np.stack([np.bincount(o, n[fs][:, x] * w, k) for x in range(3)], 1)
            N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            C = (
                np.stack([np.bincount(o, c[fs][:, x] * w, k) for x in range(3)], 1)
                / np.maximum(np.bincount(o, w, k), 1e-9)[:, None]
            )
            e = ((n[fs] - N[o]) ** 2).sum(1) + 0.16 * ((c[fs] - C[o]) ** 2).sum(1) / size**2
            seeds = [fs[np.flatnonzero(o == j)[np.argmin(e[o == j])]] for j in range(k)]
        reg[fs] = o + total
        total += k
    return reg, n, A, block


def outline(P, t, reg, kind, tol):
    """The planes as polygons: corners where three planes meet, straight edges between them, one more corner wherever a straight edge would stray too far."""
    pair = {}
    nxt = {}
    for f, q in enumerate(t):
        for a, b in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0])):
            pair[(a, b)] = reg[f]
    out = {(a, b): (g, pair.get((b, a), -9)) for (a, b), g in pair.items() if pair.get((b, a), -9) != g}
    at = {}
    for (a, b), (g, h) in out.items():
        for v in (a, b):
            at.setdefault(v, set()).update((g, h))
    anchor = {v for v, g in at.items() if len(g) >= 3}
    loops = {}
    for (a, b), (g, _) in out.items():
        nxt.setdefault(g, {}).setdefault(a, []).append(b)
    for g, m in nxt.items():
        m = {a: list(b) for a, b in m.items()}
        L = []
        while m:
            a = next(iter(m))
            path = [a]
            while path[-1] in m:
                b = m[path[-1]].pop()
                if not m[path[-1]]:
                    del m[path[-1]]
                if b == path[0]:
                    break
                path.append(b)
            L.append(path)
        loops[g] = sorted(L, key=len, reverse=True)
    rkind = {}
    for f, g in enumerate(reg):
        rkind[g] = kind[f]

    def split(chain):  # add the point farthest from the straight line
        G = at[chain[1]] if len(chain) > 2 else set()
        inner = len(G) == 2 and min(G) >= 0 and len({rkind[g] for g in G}) == 1
        p = P[chain]
        d = p[-1] - p[0]
        l = np.linalg.norm(d)
        if len(chain) < 3:
            return
        e = (
            np.linalg.norm(p - p[0], axis=1)
            if l < 1e-6
            else np.linalg.norm(np.cross(p - p[0], d / l), axis=1)
        )
        i = int(np.argmax(e[1:-1])) + 1
        bend = len(chain) > 2 and any(rkind.get(g) == K.index("neck") for g in G)
        lim = max(0.7, 0.10 * l) if bend else max(2.2, 0.34 * l) if inner else max(tol, 0.15 * l)
        if e[i] > lim:
            anchor.add(chain[i])
            split(chain[: i + 1])
            split(chain[i:])

    for need in (0, 1, 1, 1):
        for g, L in loops.items():
            for path in L:
                i = [j for j, v in enumerate(path) if v in anchor]
                if need and len(i) >= 3:
                    continue
                if len(i) == 0:
                    anchor.update(path[:: max(1, len(path) // 3)][:3])
                    continue
                q = path[i[0] :] + path[: i[0] + 1]
                cut = [j for j, v in enumerate(q) if v in anchor]
                for a, b in zip(cut, cut[1:]):
                    if need and b - a > 1:
                        anchor.add(q[(a + b) // 2])
                    elif not need:
                        split(q[a : b + 1])
    return {g: [[v for v in p if v in anchor] for p in L] for g, L in loops.items()}, at


def build():
    t0 = time.time()
    V, F, lab = dense()
    N = ride.normals(V, F)
    V = taper(V, arms(V, N))
    top = V[:, 1] > 154
    at = lambda y: (
        2
        * V[
            (np.abs(V[:, 1] - y) < 1)
            & ~np.isin(lab, [K.index(k) for k in ("biceps", "triceps", "forearms")]),
            0,
        ].max()
    )
    print(
        "waist",
        round(min(at(y) for y in range(100, 116)), 1),
        "hips",
        round(max(at(y) for y in range(84, 96)), 1),
        "lats",
        round(max(at(y) for y in range(124, 134)), 1),
    )
    save = dict(FINER)
    FINER.clear()
    P, t, kind, border, NV = facets(V, F, lab, 1.45, np.random.default_rng(7))
    FINER.update(save)
    P[(P[:, 0] < 1.5) & (P[:, 1] > 86) & (P[:, 1] < 150), 0] = 0  # nothing thin along the middle line
    q = P[t].mean(1)
    kind[
        (kind == K.index("obliques")) & (q[:, 0] < 7.4) & (q[:, 2] > 2) & (q[:, 1] > WAIST) & (q[:, 1] < 125)
    ] = K.index("abs")  # ab blocks as wide as they are tall
    q = P[t].mean(1)
    low = (
        np.isin(kind, [K.index(k) for k in ("bone", "outer-hip", "glutes", "abductors") if k in K])
        & (q[:, 1] > WAIST)
        & (q[:, 1] < 110)
        & (np.abs(q[:, 2]) < 30)
    )
    kind[low & (q[:, 2] < -2) & (q[:, 0] < 7)] = K.index("lower-back")
    kind[low & ~((q[:, 2] < -2) & (q[:, 0] < 7)) & ~((q[:, 0] < 6) & (q[:, 2] > 0))] = K.index(
        "obliques"
    )  # no small loose plates above the waistband
    side = np.intersect1d(
        np.unique(t[kind == K.index("abs")]),
        np.unique(t[np.isin(kind, [K.index("obliques"), K.index("serratus")])]),
    )
    side = side[(P[side, 1] > WAIST) & (P[side, 1] < 123.5) & (P[side, 0] > 4)]
    P[side, 0] = np.interp(
        P[side, 1], [100, 108, 116, 124], [6.6, 7.3, 7.7, 7.9]
    )  # one clean line down each side of the abs
    ck = zones(P[t].mean(1)[:, 1], kind)
    for q, h in ((10, HEM), (11, BAND), (12, WAIST)):  # hem and waistband are level
        lo, hi = {10: (ck < 10, ck == 10), 11: (ck == 10, ck == 11), 12: (ck == 11, ck < 10)}[q]
        near = lambda s: np.unique(t[s])
        e = np.intersect1d(
            near(lo & (np.abs(P[t].mean(1)[:, 1] - h) < 3)), near(hi & (np.abs(P[t].mean(1)[:, 1] - h) < 3))
        )
        P[e, 1] = h
    print("base", len(t), round(time.time() - t0), "s")
    for name, scale in SIZE.items():
        reg, n, A, block = planes(P, t, kind, scale, np.random.default_rng(1))
        L, at_ = outline(P, t, reg, kind, {"bold": 0.75, "medium": 0.55, "fine": 0.4}[name])
        rk = {g: kind[np.flatnonzero(reg == g)[0]] for g in L}
        bl = {g: block[np.flatnonzero(reg == g)[0]] for g in L}
        gk = {
            g: rk[g] * 20 + (0 if rk[g] == K.index("neck") else bl[g]) if bl[g] < 10 else 2000 + bl[g]
            for g in L
        }  # the shorts are one garment, not one piece per muscle
        RN = {g: (n[reg == g] * A[reg == g][:, None]).sum(0) for g in L}
        RN = {g: v / np.linalg.norm(v) for g, v in RN.items()}
        RC = {g: (P[t[reg == g]].mean(1) * A[reg == g][:, None]).sum(0) / A[reg == g].sum() for g in L}
        used = sorted({v for q in L.values() for p in q for v in p})
        X = {}
        for v in used:  # put each corner where its planes really cross, but not far from where it was
            G = [g for g in at_[v] if g >= 0]
            M = 0.12 * np.eye(3)
            b = np.zeros(3)
            for g in G:
                M += np.outer(RN[g], RN[g])
                b += RN[g] * (RN[g] @ (RC[g] - P[v]))
            d = np.linalg.solve(M, b)
            l = np.linalg.norm(d)
            d *= min(1, 1.1 / max(l, 1e-9))
            d[0] *= abs(P[v][0]) > 0.02
            X[v] = P[v] + d
        verts, key, polys, pk, src, multi, gr = [], {}, [], [], [], 0, []

        def vert(v, k, x):
            if (v, k) not in key:
                key[(v, k)] = len(verts)
                verts.append(x)
                src.append(P[v] if not isinstance(v, tuple) else x)
            return key[(v, k)]

        touch = {}
        for g, q in L.items():
            for p in q:
                for v in p:
                    touch.setdefault((v, gk[g]), []).append(g)
        shared = {
            v: len({gk[g] for g in at_[v] if g >= 0}) > 1
            or (abs(P[v][0]) < 0.02 and any(rk[g] in MID and bl[g] < 10 for g in at_[v] if g >= 0))
            for v in used
        }
        for g, q in L.items():
            multi += len(q) > 1
            poly = []
            for v in q[0]:
                x = X[v]
                if shared[v]:
                    gs = touch[(v, gk[g])]
                    to = np.mean([RC[h] for h in gs], 0) - x
                    nn = np.mean([RN[h] for h in gs], 0)
                    to -= nn * (to @ nn) / max(nn @ nn, 1e-9)
                    l = np.linalg.norm(to)
                    x = x + to / max(l, 1e-9) * min(0.36, l * 0.3) * np.array(
                        [abs(x[0]) > 0.02 or (rk[g] in MID and bl[g] < 10), 1, 1]
                    )
                if bl[g] >= 10:
                    x = x + NV[v] * np.array([abs(x[0]) > 0.02, 1, 1]) * (
                        0.62 if bl[g] == 11 else 0.5
                    )  # cloth sits on top of him
                poly.append(vert(v, gk[g], x))
            if len(poly) < 3:
                continue
            if rk[g] == K.index("abs") and bl[g] < 10:  # each ab block is a low pyramid with a flat top
                Z = np.array([verts[a] for a in poly])
                m = Z.mean(0)
                top = []
                for a in poly:
                    top.append(
                        vert(
                            (a, "top"),
                            gk[g],
                            m + (np.array(verts[a]) - m) * 0.52 + RN[g] * (1.15 if bl[g] else 0.5),
                        )
                    )
                    src[top[-1]] = np.array(verts[top[-1]]) - RN[g]
                polys.append(top)
                pk.append(rk[g])
                gr.append(gk[g])
                for a in range(len(poly)):
                    b = (a + 1) % len(poly)
                    polys.append([poly[a], poly[b], top[b], top[a]])
                    pk.append(rk[g])
                    gr.append(gk[g])
            else:
                polys.append(poly)
                pk.append(rk[g])
                gr.append(gk[g])
        under = [[vert(v, "under", X[v] - NV[v] * 0.55) for v in q[0]] for q in L.values() if len(q[0]) >= 3]
        np.savez(
            FIG / f"poly_{name}.npz",
            V=np.array(verts),
            src=np.array(src),
            poly=np.array(polys + under, dtype=object),
            kind=np.array(pk + [-2] * len(under)),
            group=np.array(gr + [-2] * len(under)),
        )
        print(name, 2 * len(polys), "planes on the body,", multi, "with a hole", round(time.time() - t0), "s")


def head():
    """A plain faceted head with no face, drawn by hand: half of it, then mirrored. Chin at 0, crown at 22.6 cm."""
    R = [
        [(0, 21.3, 4.6), (4.0, 20.9, 2.6), (5.0, 20.9, -2.6), (3.0, 20.8, -7.0), (0, 20.8, -8.4)],
        [
            (0, 16.6, 8.9),
            (4.3, 17.2, 6.9),
            (7.1, 16.6, 1.6),
            (7.2, 16.4, -4.2),
            (4.3, 16.2, -9.0),
            (0, 16.2, -10.4),
        ],
        [
            (0, 9.8, 9.9),
            (5.3, 11.6, 6.9),
            (7.35, 10.8, 1.4),
            (7.3, 10.6, -3.8),
            (4.5, 10.2, -8.7),
            (0, 10.0, -10.0),
        ],
        [(0, 4.6, 9.7), (4.5, 5.6, 6.7), (6.4, 5.2, 1.0), (6.0, 5.4, -3.6), (3.8, 5.4, -7.2), (0, 5.4, -8.2)],
        [(0, 0.2, 8.2), (2.5, 0.5, 6.8), (4.9, 2.1, 0.6), (4.4, 3.0, -3.4), (2.8, 3.4, -5.8), (0, 3.4, -6.6)],
    ]
    V, F = [(0, 22.6, -1.8)], []
    at = []
    for r in R:
        at.append(list(range(len(V), len(V) + len(r))))
        V += r
    a = at[0]
    F += [(0, a[i], a[i + 1]) for i in range(4)]
    b = at[1]
    F += [
        (a[0], b[0], b[1]),
        (a[0], b[1], a[1]),
        (a[1], b[1], b[2]),
        (a[1], b[2], a[2]),
        (a[2], b[2], b[3]),
        (a[2], b[3], a[3]),
        (a[3], b[3], b[4]),
        (a[3], b[4], a[4]),
        (a[4], b[4], b[5]),
    ]
    for p, q in ((at[1], at[2]), (at[2], at[3]), (at[3], at[4])):
        for i in range(5):
            F += (
                [(p[i], q[i], q[i + 1]), (p[i], q[i + 1], p[i + 1])]
                if (i + (p is at[2])) % 2
                else [(p[i], q[i], p[i + 1]), (p[i + 1], q[i], q[i + 1])]
            )
    e = at[4]
    V.append((0, 1.6, 1.0))
    F += [(e[0], len(V) - 1, e[1]), (e[1], len(V) - 1, e[2]), (e[2], len(V) - 1, e[3])]
    o = len(V)
    V += [
        (7.2, 12.4, -1.0),
        (7.0, 11.8, 1.0),
        (6.7, 8.0, 0.9),
        (6.7, 7.4, -0.6),
        (7.2, 9.6, -3.0),
        (8.5, 11.4, -2.1),
        (7.9, 8.8, -0.9),
    ]
    F += [
        (o, o + 5, o + 1),
        (o + 1, o + 5, o + 6),
        (o + 1, o + 6, o + 2),
        (o + 2, o + 6, o + 3),
        (o + 3, o + 6, o + 4),
        (o + 4, o + 6, o + 5),
        (o + 4, o + 5, o),
    ]
    V = np.array(V, float)
    c = np.array([0, 11, -1.0])
    G = []
    for f in F:
        p = V[list(f)]
        G.append(f if np.cross(p[1] - p[0], p[2] - p[0]) @ (p.mean(0) - c) > 0 else f[::-1])
    m = V * [-1, 1, 1]
    n = len(V)
    G += [tuple(x if V[x, 0] == 0 else x + n for x in f[::-1]) for f in G]
    V = np.concatenate([V, m]) * 0.955
    V[:, 1] += 179.6 - V[:, 1].max()
    V[:, 2] += 2.2
    return V, G


RING = np.array(
    [
        (0, 152.3, 1.3),
        (3.4, 153.2, 0.9),
        (6.0, 154.3, -2.2),
        (6.0, 155.2, -5.6),
        (3.5, 155.6, -8.2),
        (0, 155.6, -9.1),
    ]
)
JAW = np.array(
    [
        (0, 161.4, 3.6),
        (3.1, 161.8, 2.6),
        (5.1, 163.0, -0.4),
        (5.0, 164.0, -3.3),
        (2.9, 164.2, -5.0),
        (0, 164.3, -5.3),
    ]
)


def neck(V, src, F, kind, grp):
    """The cut-out neck was spiky, so it is drawn by hand: a ten-sided column up into the jaw, and two sloping sheets down to the shoulders that end exactly where the kept plates begin."""
    nk, tr = K.index("neck"), K.index("traps")
    drop = np.array([k == nk or (k == tr and V[p][:, 1].max() > 151) for p, k in zip(F, kind)])
    key = lambda i: tuple(np.round(src[i], 2))
    kept = set()
    for p, d, k in zip(F, drop, kind):
        if not d and k >= 0:
            kept |= {frozenset((key(a), key(b))) for a, b in zip(p, list(p[1:]) + [p[0]])}

    def base(q):  # the edge this muscle shares with plates that stay, in order
        nx = {
            a: b
            for p, d, k in zip(F, drop, kind)
            if d and k == q
            for a, b in zip(p, list(p[1:]) + [p[0]])
            if frozenset((key(a), key(b))) in kept
        }
        s = next(a for a in nx if a not in nx.values())
        c = [s]
        while c[-1] in nx:
            c.append(nx[c[-1]])
        return c

    v, sr, f, kd, gr = list(V), list(src), [], [], []
    put = lambda x, y=None: (
        v.append(np.array(x, float)),
        sr.append(np.array(x if y is None else y, float)),
        len(v) - 1,
    )[-1]
    low = lambda x: [x[0] / 0.9, x[1] - 5, x[2]]
    for q, cols in ((nk, (0, 1, 2, 3)), (tr, (3, 4, 5))):
        c = base(q)
        c = c if V[c[0], 0] < V[c[-1], 0] else c[::-1]
        c = c if q == nk else c[::-1]
        g = q * 20 + (0 if q == nk else 5)
        side = lambda i: (
            (np.array([0, 0.10, 0.16]) if q == nk else np.array([0, -0.10, -0.16])) if i == 3 else 0
        )
        A = [put(V[i], src[i]) for i in c]
        B = [put(RING[i] + side(i)) for i in cols]
        T = [put(JAW[i] + side(i), low(JAW[i])) for i in cols]
        i = j = 0
        la, lb = [
            np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array([v[a] for a in L]), axis=0), axis=1))]
            for L in (A, B)
        ]
        la, lb = la / la[-1], lb / lb[-1]
        while i < len(A) - 1 or j < len(B) - 1:
            if j == len(B) - 1 or (i < len(A) - 1 and la[i + 1] <= lb[j + 1] + 1e-9):
                f.append([A[i], A[i + 1], B[j]])
                i += 1
            else:
                f.append([A[i], B[j + 1], B[j]])
                j += 1
        for i in range(len(B) - 1):
            f += [[B[i], B[i + 1], T[i + 1], T[i]]]
        while len(kd) < len(f):
            kd.append(q)
            gr.append(g)
    for i, p in enumerate(f):  # every facet looks outwards
        P = np.array([v[a] for a in p])
        n = np.cross(P[1] - P[0], P[2] - P[0])
        o = P.mean(0) - [0, 150, -4]
        f[i] = p if n @ (o * [1, 0.6, 1]) > 0 else p[::-1]
    N = {}
    for p in f:
        P = np.array([v[a] for a in p])
        n = np.cross(P[1] - P[0], P[2] - P[0])
        n /= np.linalg.norm(n)
        for a in p:
            N[a] = N.get(a, 0) + n
    under = [[put(np.array(v[a]) - 0.6 * N[a] / np.linalg.norm(N[a]), sr[a]) for a in p] for p in f]
    hide = {key(i) for p, d in zip(F, drop) if d for i in p}
    out = [p for p, d, k in zip(F, drop, kind) if not d and not (k == -2 and all(key(i) in hide for i in p))]
    ok = np.array(
        [not d and not (k == -2 and all(key(i) in hide for i in p)) for p, d, k in zip(F, drop, kind)]
    )
    return (
        np.array(v),
        np.array(sr),
        np.array(out + f + under, dtype=object),
        np.r_[kind[ok], kd, [-2] * len(under)].astype(int),
        np.r_[grp[ok], gr, [-2] * len(under)].astype(int),
    )


def whole():
    """Joins the half body, its mirror image, the planar head, hands and feet."""
    H, HF = head()
    e = np.load(FIG / "poly_ends.npz")
    hand = e["handV"]
    foot = e["footV"] * [TAPER[0, 1], 1, 1]
    for name in SIZE:
        z = np.load(FIG / f"poly_{name}.npz", allow_pickle=True)
        P = z["V"].copy()
        up = smooth((P[:, 1] - 155) / 4)
        P[:, 1] += 5 * up
        P[:, [0, 2]] = P[:, [0, 2]] * (1 - 0.10 * up)[:, None]
        P, SR, PF, PK, PG = neck(P, z["src"], z["poly"], z["kind"], z["group"])
        V, F, k, part, src, grp = [], [], [], [], [], []
        n = 0
        for i, (v, f, q, sr) in enumerate(
            ((P, PF, PK, SR), (hand, e["handF"], None, hand), (foot, e["footF"], None, foot))
        ):
            for s in (1, -1):
                V.append(v * [s, 1, 1])
                src.append(sr * [s, 1, 1])
                F += [[int(x) + n for x in (p if s > 0 else p[::-1])] for p in f]
                k.append(q if q is not None else np.full(len(f), -1))
                part.append(np.full(len(v), i))
                grp.append(PG if q is not None else np.full(len(f), -10 - i))
                n += len(v)
        V.append(H)
        src.append(H)
        F += [[int(x) + n for x in p] for p in HF]
        k.append(np.full(len(HF), -1))
        part.append(np.full(len(H), 3))
        grp.append(np.full(len(HF), -13))
        np.savez(
            FIG / f"poly_{name}_all.npz",
            V=np.concatenate(V),
            src=np.concatenate(src),
            F=np.array(F, dtype=object),
            kind=np.concatenate(k),
            part=np.concatenate(part),
            group=np.concatenate(grp),
        )
        print(name, sum(len(p) - 2 for p in F), "triangles in all")


if __name__ == "__main__":
    build()
    whole()
