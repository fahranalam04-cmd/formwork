"""TRIAL: the calm body does a real person's lat pulldown. python calmride.py -> calm_top.npz, calm_bottom.npz, and how far each muscle stretches"""

import sys, time, pathlib, numpy as np

t0 = time.time()
import ride
from scipy import sparse
from scipy.spatial import cKDTree

sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "check"))
import body as B

z = np.load(ride.FIG / "calm.npz")
R = ride.Rider()
P = np.load(ride.FIG / "ride.npz")["P"].astype(float)
V0, Q, own0 = z["BV"], z["BQ"], z["BK"].astype(int)
used = np.unique(Q)
re = np.zeros(len(V0), int)
re[used] = np.arange(len(used))
V, own = V0[used], own0[used]
F = re[np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])]
n = len(V)
e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
deg = np.bincount(e.ravel(), minlength=n)[:, None]
pn = ride.normals(P, ride.MF)
T = cKDTree(P)
MW = ride.MW.copy()  # fingers keep still here, so they follow the wrist; face parts follow the head
for j, k in enumerate(ride.JN):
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


def weights(X, N):
    d, i = T.query(X, k=12, workers=4)
    a = np.exp(-(((d - d[:, :1]) / 1.5) ** 2)) * np.clip(np.einsum("nc,nkc->nk", N, pn[i]) + 0.25, 0.001, 1)
    a /= a.sum(1, keepdims=True)
    return np.einsum("nk,nkj->nj", a.astype(np.float32), MW[i])


W = weights(V, ride.normals(V, F))
A = sparse.csr_matrix(
    (np.ones(2 * len(e), np.float32), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)
)
live = np.flatnonzero(W.max(0) > 0.02)
U = W[:, live]
A = sparse.diags((1 / deg[:, 0]).astype(np.float32)) @ A
print(len(live), "bones", n, "points", round(time.time() - t0), "s")
for _ in range(40):
    U = 0.4 * U + 0.6 * (A @ U)
W = np.zeros_like(W)
W[:, live] = U
print("weights", round(time.time() - t0), "s")
W[W < 0.003] = 0
W /= W.sum(1, keepdims=True)
fu = np.unique(z["F"][z["face"]])
FV = z["V"][fu]
FW = np.zeros((len(FV), 127), np.float32)
FW[:, ride.JN.index("c_head")] = 1
R.V, R.kind, R.W, R.solid = np.concatenate([V, FV]), None, np.concatenate([W, FW]), []
R.near = T.query(R.V, k=6, workers=4)
q = ride.real_rep()
el = np.array([c["l_elbow_bend"] for c in q])
vol = lambda X: np.einsum("ij,ij->i", X[F[:, 0]], np.cross(X[F[:, 1]], X[F[:, 2]])).sum() / 6
S = B.Shape(F, own, ride.K)
chest = own == ride.K.index("chest")
for name, c in (("top", q[int(el.argmin())]), ("bottom", q[int(el.argmax())])):
    X, _ = R.pose(c)
    X = X - X[:n][chest].mean(0) + [0, 138, 3]
    b = np.zeros_like(V0)
    b[used] = X[:n]
    f = np.zeros_like(z["V"], float)
    f[fu] = X[n:]
    np.savez(ride.FIG / f"calm_{name}.npz", X=b.astype(np.float32), Y=f.astype(np.float32))
    m = S.compare(V, X[:n])
    print(
        f"{name}: whole body volume {100 * vol(X[:n]) / vol(V):.0f}% | lats usually {m['lats'][1]:.2f}x, worst 5% {m['lats'][2]:.2f}x | still over the limit:",
        ", ".join(f"{k} {v[2]:.1f}x" for k, v in m.items() if v[1] > 1.35 or v[2] > 1.9) or "none",
    )
