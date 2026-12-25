"""python body/check/plates.py [selftest]   the faceted figure in every pose the page uses: nothing balloons, nothing jumps, he has a V-taper, both sides match"""

import sys, pathlib, numpy as np

D = pathlib.Path(__file__).resolve().parents[1] / "assets/poly/medium"
N = [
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
    "serratus",
    "outer-hip",
]
from scipy.spatial import cKDTree

O = D.parents[1] / "figure"
tri = np.fromfile(D / "f.bin", np.uint32).reshape(-1, 3)
zone = np.fromfile(D / "zone.bin", np.uint8)[tri[:, 0]]
used = tri.size
side = np.fromfile(D / "side.bin", np.int8)[tri[:, 0]]
T = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
load = lambda n: np.fromfile(D / f"{n}.v.bin", np.float32).reshape(-1, 3)[:used].astype(float)
area = lambda X: (
    np.linalg.norm(np.cross(X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]]), axis=1) / 2
)
SRC = {
    n: np.fromfile(O / f"{n}.v.bin", np.float32).reshape(-1, 3)
    for n in ["stand_hero"] + [f"{s}_{u:g}" for s in ("sit", "pulldown") for u in T]
}
near = cKDTree(SRC["stand_hero"]).query(load("stand_hero"))[1]
SRC = {
    n: x[near].astype(float) for n, x in SRC.items()
}  # the motion he follows: swinging an arm fast is fine, a plate popping off that motion is not


def check(P):
    bad = []
    most = 0
    a0 = area(P["stand_hero"])
    for n, X in P.items():
        a = area(X)
        for k, m in enumerate(N):
            q = zone == k
            r = a[q].sum() / a0[q].sum()
            if not 0.78 < r < 1.3:
                bad.append(f"{m} changes size to {r:.2f}x in {n}")
            if m in ("lats", "chest", "quads", "biceps") and n.startswith("pulldown"):
                l, g = (a[q & (side == s)].sum() for s in (-1, 1))
                if abs(l / g - 1) > 0.08:
                    bad.append(f"left and right {m} differ by {100 * abs(l / g - 1):.0f}% in {n}")
        if not np.isfinite(X).all():
            bad.append(f"broken points in {n}")
    for s in ("sit", "pulldown"):
        L = [P[f"{s}_{u:g}"] - SRC[f"{s}_{u:g}"] for u in T]
        J = [
            np.linalg.norm(b - (a + c) / 2, axis=1) for a, b, c in zip(L, L[1:], L[2:])
        ]  # how far a pose is from halfway between its neighbours
        for i, d in enumerate(J):
            j = d > 2.5
            most = max(most, float(np.quantile(d, 0.999)))
            if j.mean() > 0.002:
                bad.append(f"{100 * j.mean():.1f}% of him jumps at {s} {T[i + 1]}")
    X = P["stand_hero"]
    trunk = np.isin(
        zone, [N.index(k) for k in ("lats", "obliques", "abs", "chest", "lower-back", "serratus")]
    )
    w = lambda y: np.ptp(
        X[tri[trunk]].reshape(-1, 3)[np.abs(X[tri[trunk]].reshape(-1, 3)[:, 1] - y) < 4][:, 0]
    )
    top, waist = max(w(y) for y in range(120, 138, 2)), min(w(y) for y in range(102, 112, 2))
    if not 1.45 < top / waist < 2.3:
        bad.append(f"no V-taper: chest {top:.0f} cm, waist {waist:.0f} cm")
    return bad, top, waist, most


P = {n: load(n) for n in ["stand_hero"] + [f"{s}_{u:g}" for s in ("sit", "pulldown") for u in T]}
bad, top, waist, most = check(P)
print(
    f"plates: {len(P)} poses, chest {top:.0f} cm, waist {waist:.0f} cm, biggest pop {most:.1f} cm, {len(bad)} faults"
)
[print("  BAD", b) for b in bad[:12]]
if "selftest" in sys.argv:
    v = np.unique(tri[zone == N.index("lats")])
    Q = {k: x.copy() for k, x in P.items()}
    Q["pulldown_0.5"][v] = Q["pulldown_0.5"][v].mean(0) + 1.4 * (
        Q["pulldown_0.5"][v] - Q["pulldown_0.5"][v].mean(0)
    )
    R = {k: x.copy() for k, x in P.items()}
    t = np.isin(np.arange(used), np.unique(tri[(zone == 7) | (zone == 8)]))
    R["stand_hero"][t, 0] *= 1.5
    S = {k: x.copy() for k, x in P.items()}
    S["pulldown_0.6"][:, 0] += 6
    res = [
        any("lats changes" in b for b in check(Q)[0]),
        any("V-taper" in b for b in check(R)[0]),
        any("jumps" in b for b in check(S)[0]),
    ]
    print("selftest: notices ballooning, a wide stomach, a jump:", res)
    bad += [] if all(res) else ["selftest"]
sys.exit(bool(bad))
