"""The faceted figure does a real person's lat pulldown.
python polyride.py weights -> poly_w.npz: which bones every spot of the closed body follows (once)
python polyride.py         -> polypose_<size>_<top|bottom>.npz, and how far the plates of each muscle stretch"""

import sys, time, pathlib, numpy as np

t0 = time.time()
import ride, poly
from scipy import sparse
from scipy.spatial import cKDTree

FIG = ride.FIG
P = np.load(FIG / "ride.npz")["P"].astype(float)
T = cKDTree(P)
pn = ride.normals(P, ride.MF)
MW = ride.MW.copy()
for j, k in enumerate(ride.JN):  # fingers follow the wrist, face parts follow the head
    to = next(
        (
            q
            for w, q in (
                (("index", "middle", "ring", "pinky", "thumb"), k[:2] + "wrist"),
                (("eye", "jaw", "teeth", "tongue"), "c_head"),
            )
            if any(v in k for v in w)
        ),
        None,
    )
    if to and to in ride.JN:
        MW[:, ride.JN.index(to)] += MW[:, j]
        MW[:, j] = 0


def weights():
    z = np.load(FIG / "calm.npz")
    Q = z["AQ"]
    used = np.unique(Q)
    re = np.zeros(len(z["AV"]), int)
    re[used] = np.arange(len(used))
    V = z["AV"][used].astype(float)
    F = re[np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])]
    n = len(V)
    N = ride.normals(V, F)
    d, i = T.query(V, k=12, workers=4)
    a = np.exp(-(((d - d[:, :1]) / 1.5) ** 2)) * np.clip(np.einsum("nc,nkc->nk", N, pn[i]) + 0.25, 0.001, 1)
    a /= a.sum(1, keepdims=True)
    W = np.einsum("nk,nkj->nj", a.astype(np.float32), MW[i])
    live = np.flatnonzero(W.max(0) > 0.02)
    U = W[:, live]
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    A = sparse.csr_matrix(
        (np.ones(2 * len(e), np.float32), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)
    )
    A = sparse.diags((1 / np.maximum(np.bincount(e.ravel(), minlength=n), 1)).astype(np.float32)) @ A
    for _ in range(40):
        U = 0.4 * U + 0.6 * (A @ U)
    np.savez(FIG / "poly_w.npz", V=poly.taper(V, poly.arms(V, N)).astype(np.float32), W=U, live=live)
    print("weights for", n, "points", round(time.time() - t0), "s")


def tris(F):
    t = [(p[0], p[i], p[i + 1]) for p in F for i in range(1, len(p) - 1)]
    return np.array(t), np.concatenate([[k] * (len(p) - 2) for k, p in enumerate(F)])


HOLD = {
    k: 1.0
    for k in (
        "biceps",
        "triceps",
        "forearms",
        "quads",
        "hamstrings",
        "adductors",
        "abductors",
        "calves",
        "shins",
    )
}  # these ride their bone; trunk plates may slide
try:  # the settling rounds, compiled: the same sums as the numpy lines in slide(), about 30 times faster
    from numba import njit

    @njit(cache=True)
    def settle(Y, X, i, j, low, high, wc, ti, tj, slack, wt, w, back, rounds, fold, least, N, sure):
        n, m, D = len(Y), len(i), np.zeros_like(Y)
        for _ in range(rounds):
            D[:] = 0
            for e in range(m):
                a, b = i[e], j[e]
                x, y, z = Y[b, 0] - Y[a, 0], Y[b, 1] - Y[a, 1], Y[b, 2] - Y[a, 2]
                l = max(np.sqrt(x * x + y * y + z * z), 1e-6)
                want = min(max(l, low[e]), high[e])
                if want != l:
                    c = (l - want) / l / (w[a] + w[b])
                    p, q = wc[a] * c, wc[b] * c
                    D[a, 0] += p * x
                    D[a, 1] += p * y
                    D[a, 2] += p * z
                    D[b, 0] -= q * x
                    D[b, 1] -= q * y
                    D[b, 2] -= q * z
            Y += D
            D[:] = 0
            for e in range(len(ti)):
                a, b = ti[e], tj[e]
                x, y, z = Y[b, 0] - Y[a, 0], Y[b, 1] - Y[a, 1], Y[b, 2] - Y[a, 2]
                l = max(np.sqrt(x * x + y * y + z * z), 1e-6)
                if l > slack[e]:
                    c = (l - slack[e]) / l * 0.35 / (w[a] + w[b])
                    p, q = wt[a] * c, wt[b] * c
                    D[a, 0] += p * x
                    D[a, 1] += p * y
                    D[a, 2] += p * z
                    D[b, 0] -= q * x
                    D[b, 1] -= q * y
                    D[b, 2] -= q * z
            for e in range(
                len(fold)
            ):  # a muscle bunches up or lies flat, it never folds in on itself: an edge that has sunk below the plates on either side of it is pushed back out
                e1, e2, e3, e4, f1, f2 = (
                    fold[e, 0],
                    fold[e, 1],
                    fold[e, 2],
                    fold[e, 3],
                    fold[e, 4],
                    fold[e, 5],
                )
                mid = (Y[e1] + Y[e2] + Y[e3] + Y[e4]) / 4
                far = Y[f2] - Y[f1]
                at = min(max(((mid - Y[f1]) * far).sum() / max((far * far).sum(), 1e-6), 0.15), 0.85)
                gap = least[e] - ((mid - Y[f1] - far * at) * N[e]).sum()
                if gap > 0:
                    sum_ = (w[e1] + w[e2] + w[e3] + w[e4]) / 4 + w[f1] * (1 - at) ** 2 + w[f2] * at * at
                    go = min(gap, 3.0) * 0.30 * sure[e] / sum_
                    for q_ in (e1, e2, e3, e4):
                        Y[q_] += N[e] * (go * w[q_])
                    Y[f1] -= N[e] * (go * w[f1] * (1 - at))
                    Y[f2] -= N[e] * (go * w[f2] * at)
            for a in range(n):
                for k in range(3):
                    v = Y[a, k] + D[a, k]
                    Y[a, k] = v + (X[a, k] - v) * back[a]
except ImportError:
    settle = None
KEPT = {}


def links(
    V, F, kind, src
):  # which corners hold on to which: the same for every pose of the same figure, so it is worked out once
    k = (id(V), id(F), id(kind), id(src))
    if k in KEPT:
        return KEPT[k][0]
    n = len(V)
    hold = np.ones(n)
    plate = np.zeros(n, bool)
    I, J = [], []
    m = np.zeros(n, int) - 9
    for p, k in zip(F, kind):
        if k < 0:
            continue
        p = np.asarray(p, int)
        hold[p] = HOLD.get(
            ride.K[k], 0.035 if ride.K[k] not in ("front-delt", "side-delt", "rear-delt") else 0.12
        )
        plate[p] = True
        m[p] = k
        a, b = np.triu_indices(len(p), 1)
        I.append(p[a])
        J.append(p[b])
    e = np.unique(np.sort(np.stack([np.concatenate(I), np.concatenate(J)], 1), 1), axis=0)
    own = set(map(tuple, e))
    more = np.array(
        [
            q
            for q in cKDTree(V).query_pairs(13.0, output_type="ndarray")
            if plate[q[0]] and m[q[0]] == m[q[1]] and hold[q[0]] < 1 and tuple(sorted(q)) not in own
        ]
    ).reshape(-1, 2)
    soft = np.r_[np.zeros(len(e), bool), np.ones(len(more), bool)]
    e = np.concatenate([e, more])
    i, j = e.T
    L = np.linalg.norm(V[i] - V[j], axis=1)
    ok = L > 0.05
    i, j, L, soft = i[ok], j[ok], L[ok], soft[ok]
    pec = m[i] == ride.K.index("chest")
    lo, hi = (
        np.where(pec, np.where(soft, 0.80, 0.86), np.where(soft, 0.90, 0.95)),
        np.where(soft, 1.08, 1.05),
    )  # the chest shortens a good deal when the arms come together   # `soft`: neighbours in the same muscle, so a sheet of plates bends but never crumples
    key = np.unique(np.round(src[plate], 3), axis=0, return_inverse=True)[1].ravel()
    idx = np.flatnonzero(plate)
    ti, tj = [], []
    for g in np.split(np.argsort(key, kind="stable"), np.cumsum(np.bincount(key))[:-1]):
        for a in range(len(g)):
            for b in range(a + 1, len(g)):
                ti.append(idx[g[a]])
                tj.append(idx[g[b]])
    ti, tj = np.array(ti, int), np.array(tj, int)
    side = np.isin(m, [ride.K.index(k) for k in ("lats", "serratus")])
    arm = np.isin(
        m, [ride.K.index(k) for k in ("triceps", "biceps", "rear-delt", "front-delt", "side-delt", "chest")]
    )
    slack = np.where((side[ti] & arm[tj]) | (side[tj] & arm[ti]), 3.2, 0.75)  # the armpit has room to open
    w = 1 / (0.02 + hold * 4)
    cnt = np.maximum(np.bincount(np.r_[i, j], minlength=n), 1)
    ct = np.maximum(np.bincount(np.r_[ti, tj], minlength=n), 1)
    mat = lambda a, b, c: sparse.csr_matrix(
        (np.r_[w[a] / c[a], -w[b] / c[b]], (np.r_[a, b], np.r_[np.arange(len(a)), np.arange(len(a))])),
        (n, len(a)),
    )
    S1, S2 = mat(i, j, cnt), mat(ti, tj, ct)
    KEPT[k] = (n, hold, plate, i, j, L, lo, hi, ti, tj, slack, w, cnt, ct, S1, S2), (V, F, kind, src)
    return KEPT[k][0]


FOLDS = {}


def folds(V, F, kind, src):
    """Every edge between two plates of the same muscle: its four corners (each plate has its own), the farthest corner of either plate, and how far the edge may sink below them (as far as when he stands)."""
    k = (id(V), id(F), id(kind), id(src))
    if k in FOLDS:
        return FOLDS[k][0]
    key = np.unique(np.round(src, 3), axis=0, return_inverse=True)[1].ravel()
    E = {}
    for f, (p, q) in enumerate(zip(F, kind)):
        if q >= 0:
            for a, b in zip(p, list(p[1:]) + [p[0]]):
                E.setdefault((min(key[a], key[b]), max(key[a], key[b])), []).append((f, int(a), int(b)))
    N0 = np.zeros((len(F), 3))
    for f, p in enumerate(F):
        c = V[np.asarray(p, int)]
        c = c - c.mean(0)
        u = np.cross(c, np.roll(c, -1, 0)).sum(0)
        N0[f] = u / max(np.linalg.norm(u), 1e-9)
    out, least, pair = [], [], []
    for v in E.values():
        if len(v) != 2 or v[0][0] == v[1][0] or kind[v[0][0]] != kind[v[1][0]]:
            continue
        (f, a, b), (g, c, d) = v
        m = (V[a] + V[b]) / 2
        u = V[b] - V[a]
        u = u / max(np.linalg.norm(u), 1e-9)
        far = lambda p: max((int(q) for q in p), key=lambda q: np.linalg.norm(np.cross(V[q] - m, u)))
        x, y = far(F[f]), far(F[g])
        n = N0[f] + N0[g]
        n = n / max(np.linalg.norm(n), 1e-9)
        r = V[y] - V[x]
        t = np.clip((m - V[x]) @ r / max(r @ r, 1e-6), 0.15, 0.85)
        out.append([a, b, c, d, x, y])
        least.append(min(float((m - V[x] - r * t) @ n), 0.0) - 0.12)
        pair.append((f, g))
    FOLDS[k] = (np.array(out, np.int64), np.array(least), np.array(pair), N0), (V, F, kind, src)
    return FOLDS[k][0]


FRONT = (
    "chest",
    "front-delt",
    "side-delt",
)  # these are looked at again when they come out folded (sportpage.py, unfold)
BACK = (
    "lats",
    "upper-back",
    "traps",
    "lower-back",
    "rear-delt",
)  # and these may fold: on the back a plate slides under the one above it, as those muscles really do. Forced apart, they put a crease across his back
is_one = lambda kind, names: np.isin(np.asarray(kind), [ride.K.index(n) for n in names])
BENT = {}


def bent(V, F, kind, src, Y):
    """How far chest and shoulders fold in on themselves: the average angle by which its plates turn inward beyond how they lie when he stands (12 degrees are free), large plates counting for more."""
    k = (id(V), id(F), id(kind), id(src))
    pair = folds(V, F, kind, src)[2]

    def look(X):
        n, mid = np.zeros((len(F), 3)), np.zeros((len(F), 3))
        for f, p in enumerate(F):
            c = X[np.asarray(p, int)]
            mid[f] = c.mean(0)
            c = c - mid[f]
            n[f] = np.cross(c, np.roll(c, -1, 0)).sum(0)
        size = np.linalg.norm(n, axis=1)
        n /= np.maximum(size, 1e-9)[:, None]
        a, b = pair.T
        way = mid[b] - mid[a]
        side = np.sign((n[b] * way).sum(1) - (n[a] * way).sum(1))
        return np.degrees(np.arccos(np.clip((n[a] * n[b]).sum(1), -1, 1))) * side, np.minimum(
            size[a], size[b]
        )

    if k not in BENT:
        BENT[k] = look(V), (V, F, kind, src)
    (rest, w), t, q = BENT[k][0], look(Y)[0], np.asarray(kind)[pair[:, 0]]
    deep = np.maximum(np.minimum(rest, 0) - t - 12, 0) * w
    m = len(ride.K)
    return np.where(
        is_one(range(m), FRONT), np.bincount(q, deep, m)[:m] / np.maximum(np.bincount(q, w, m)[:m], 1e-9), 0
    )


def outward(V, F, kind, src, R):
    """Which way is out at each of those edges in this pose: how it lay when he stands, turned with the body."""
    e, _, pair, N0 = folds(V, F, kind, src)
    n = (
        np.einsum("nab,nb->na", R[e[:, 0]], N0[pair[:, 0]])
        + np.einsum("nab,nb->na", R[e[:, 1]], N0[pair[:, 0]])
        + np.einsum("nab,nb->na", R[e[:, 2]], N0[pair[:, 1]])
        + np.einsum("nab,nb->na", R[e[:, 3]], N0[pair[:, 1]])
    )
    l = np.linalg.norm(n, axis=1)
    return n / np.maximum(l, 1e-9)[:, None], sure_of(
        np.linalg.norm(N0[pair[:, 0]] + N0[pair[:, 1]], axis=1) / 2, l / 4
    ) * arms_low(V, kind, F, R, e, pair) * ~is_one(kind, BACK)[pair[:, 0]]


def arms_low(V, kind, F, R, e, pair):
    """1 while that side's upper arm is below shoulder height or a little over it, 0 once it points well overhead: up there chest, shoulder and back really do bunch up, and the rule would only pull them into spikes. The chest still needs it some way further up than the back does."""
    k = np.asarray(kind)
    at = lambda names: np.unique(
        np.concatenate(
            [np.asarray(F[f], int) for f in np.flatnonzero(np.isin(k, [ride.K.index(n) for n in names]))]
        )
    )
    mean = lambda i: (lambda u: u / max(np.linalg.norm(u), 1e-9))((-R[i][:, :, 1]).mean(0))
    trunk = mean(at(["abs"]))
    arm = at(["biceps"])
    out = np.ones(len(e))
    top = np.isin(
        k[pair[:, 0]],
        [
            ride.K.index(n)
            for n in (
                "chest",
                "front-delt",
                "side-delt",
                "rear-delt",
                "lats",
                "serratus",
                "traps",
                "upper-back",
                "triceps",
                "biceps",
            )
        ],
    )
    x = V[e[:, 0], 0]
    for side in (1, -1):
        up = np.degrees(np.arccos(np.clip(mean(arm[V[arm, 0] * side > 0]) @ trunk, -1, 1)))
        on = top & (x * side > 0)
        out[on] = np.where(
            k[pair[:, 0]][on] == ride.K.index("chest"),
            np.clip((150 - up) / 24, 0, 1),
            np.clip((128 - up) / 26, 0, 1),
        )
    return out


def sure_of(flat, l):
    return (
        np.clip((flat - 0.5) / 0.2, 0, 1) * np.clip((l / np.maximum(flat, 1e-6) - 0.74) / 0.16, 0, 1)
    )  # how far that can be trusted: not where two plates lie back to back even when he stands, nor where the corners of one plate no longer agree, as with an arm overhead


def slide(V, X, F, kind, part, src, rounds=500, begin=None, R=None, cling=0):
    """Plates do not stretch: every plate keeps its size to within a few per cent and slides instead. The dark layer underneath still stretches, so no hole opens."""
    n, hold, plate, i, j, L, lo, hi, ti, tj, slack, w, cnt, ct, S1, S2 = links(V, F, kind, src)
    Y = X.copy() if begin is None else begin.copy()
    if settle:
        settle(
            Y,
            X,
            i,
            j,
            L * lo,
            L * hi,
            w / cnt * 3.2,
            ti,
            tj,
            slack,
            w / ct,
            w,
            np.maximum(hold, cling) * 0.25 * plate,
            rounds,
            *(
                (folds(V, F, kind, src)[0], folds(V, F, kind, src)[1], *outward(V, F, kind, src, R))
                if R is not None
                else (np.zeros((0, 6), np.int64), np.zeros(0), np.zeros((0, 3)), np.zeros(0))
            ),
        )
    for it in range(0 if settle else rounds):
        d = Y[j] - Y[i]
        l = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
        want = np.clip(l, lo * L, hi * L)
        c = ((l - want) / l / (w[i] + w[j]))[:, None] * d
        Y += 3.2 * (S1 @ c)
        d = Y[tj] - Y[ti]
        l = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
        c = (np.maximum(l - slack, 0) / l * 0.35 / (w[ti] + w[tj]))[:, None] * d
        Y += S2 @ c
        Y += (X - Y) * (hold * 0.25)[:, None] * (plate[:, None])
    # the dark layer sits just under the plates and joins them up
    N = np.zeros_like(Y)
    for p, k in zip(F, kind):
        if k >= 0:
            p = np.asarray(p, int)
            q = Y[p] - Y[p].mean(0)
            f = np.cross(q, np.roll(q, -1, 0)).sum(0)
            N[p] += f
    ks = np.unique(np.round(src, 3), axis=0, return_inverse=True)[1].ravel()
    g = ks[plate]
    c = np.maximum(np.bincount(g, minlength=ks.max() + 1), 1)[:, None]
    MY = np.stack([np.bincount(g, Y[plate][:, x], ks.max() + 1) for x in range(3)], 1) / c
    MN = np.stack([np.bincount(g, N[plate][:, x], ks.max() + 1) for x in range(3)], 1)
    MN /= np.maximum(np.linalg.norm(MN, axis=1, keepdims=True), 1e-9)
    under = np.zeros(n, bool)
    for p, k in zip(F, kind):
        if k == -2:
            under[np.asarray(p, int)] = True
    Y[~plate] = X[~plate]
    Y[under] = (MY - 0.6 * MN)[ks[under]]
    return Y


def pose():
    w = np.load(FIG / "poly_w.npz")
    tree = cKDTree(w["V"])
    R = ride.Rider()
    q = ride.real_rep()
    el = np.array([c["l_elbow_bend"] for c in q])
    for size in [s for s in poly.SIZE if len(sys.argv) < 2 or s in sys.argv]:
        z = np.load(FIG / f"poly_{size}_all.npz", allow_pickle=True)
        V, F, kind, part = z["V"].astype(float), z["F"], z["kind"].astype(int), z["part"]
        d, i = tree.query(z["src"], k=6)
        a = 1 / (d + 0.3) ** 2
        a /= a.sum(1, keepdims=True)
        U = np.einsum("nk,nkj->nj", a, w["W"][i])
        W = np.zeros((len(V), 127))
        W[:, w["live"]] = U
        side = np.where(V[:, 0] > 0, 0, 1)
        for p, names in ((1, ("l_wrist", "r_wrist")), (2, ("l_foot", "r_foot")), (3, ("c_head", "c_head"))):
            for s in (0, 1):
                m = (part == p) & (side == s)
                W[m] = 0
                W[m, ride.JN.index(names[s])] = 1
        W[W < 0.003] = 0
        W /= W.sum(1, keepdims=True)
        R.V, R.kind, R.W, R.solid = V, None, W, []
        R.near = T.query(V, k=6, workers=4)
        t, own = tris(F)
        A0 = lambda X: np.linalg.norm(np.cross(X[t[:, 1]] - X[t[:, 0]], X[t[:, 2]] - X[t[:, 0]]), axis=1) / 2
        base = A0(V)
        chest = np.unique(t[kind[own] == ride.K.index("chest")])
        for name, c in (("top", q[int(el.argmin())]), ("bottom", q[int(el.argmax())])):
            X, _ = R.pose(c)
            X = slide(V, X, F, kind, part, z["src"])
            X = X - X[chest].mean(0) + [0, 138, 3]
            np.savez(FIG / f"polypose_{size}_{name}.npz", V=X, F=F, kind=kind)
            now = A0(X)
            r = {
                ride.K[k]: now[(kind[own] == k)].sum() / base[(kind[own] == k)].sum()
                for k in np.unique(kind)
                if k >= 0
            }
            print(
                size,
                name,
                "surface of the lats",
                f"{r['lats']:.2f}x",
                "| most changed:",
                ", ".join(
                    f"{k} {v:.2f}x" for k, v in sorted(r.items(), key=lambda x: -abs(np.log(x[1])))[:5]
                ),
                round(time.time() - t0),
                "s",
            )


if __name__ == "__main__":
    weights() if "weights" in sys.argv else pose()
