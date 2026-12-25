"""Fits our movement maths (skeleton.py) to the new figure, so every pose written for it works here too.

python rig.py bones      -> bones.json for Blender, in the figure's own standing-at-rest pose
"""

import json, sys, pathlib
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "assets/figure"
sys.path.insert(0, str(HERE.parent / "character"))
import skeleton as sk
from skeleton import unit, turn, quat, qmul, FINGERS, ORDER

A = {k: np.array(v) for k, v in json.load(open(OUT / "joints.json")).items()}
d0 = np.load(OUT / "figure.npz")
along, palm = d0["along"], d0["palm"]
HAND = [f"{f}{i}" for f in FINGERS for i in (1, 2, 3, 4)] + ["knuckles"]


def flat():
    """The same body with its arms held straight out: the starting pose skeleton.py thinks in."""
    J = dict(sk.J)
    old = dict(sk.J)
    for k in (
        "pelvis",
        "spine1",
        "spine2",
        "chest",
        "neck",
        "head",
        "top",
        "clav",
        "shoulder",
        "hip",
        "knee",
        "ankle",
        "ball",
        "toe",
    ):
        J[k] = A[k].astype(float)
    J["elbow"] = J["shoulder"] + unit(old["elbow"] - old["shoulder"]) * np.linalg.norm(
        A["elbow"] - A["shoulder"]
    )
    J["wrist"] = J["elbow"] + unit(old["wrist"] - old["elbow"]) * np.linalg.norm(A["wrist"] - A["elbow"])
    R = np.stack([along, palm, np.cross(along, palm)], 1)
    T = np.stack([[1, 0, 0], [0, -1, 0], np.cross([1, 0, 0], [0, -1, 0])], 1).astype(float)
    for k in HAND:
        J[k] = J["wrist"] + T @ R.T @ (A[k] - A["wrist"])
    return J


sk.J = flat()
sk.BONES = sk.bones(sk.J)
mir = lambda v: (-v[0], v[1], v[2])
u, f = unit(A["elbow"] - A["shoulder"]), unit(A["wrist"] - A["elbow"])
pole = -(f - u * (f @ u))
ft = lambda s: (s * A["ankle"][0], A["ankle"][1], A["ankle"][2])
kn = unit(A["knee"] - (A["hip"] + A["ankle"]) / 2)
REST = dict(
    pelvis=(0, 0, 0),
    tilt=(0, 0, 0),
    spine=(0, 0, 0),
    neck=(0, 0, 0),
    clavL=(0, 0),
    clavR=(0, 0),
    armL=(tuple(u), tuple(f)),
    armR=(mir(u), mir(f)),
    elbowL=tuple(pole),
    elbowR=mir(pole),
    fingersL=tuple(along),
    fingersR=mir(along),
    palmL=tuple(palm),
    palmR=mir(palm),
    gripL=0,
    gripR=0,
    hold=0,
    footL=ft(1),
    footR=ft(-1),
    kneeL=tuple(kn),
    kneeR=mir(kn),
    toeL=(0, 0),
    toeR=(0, 0),
    flex={},
)
R0, P0, T0, _ = sk.solve(REST)


class Body:
    def __init__(self):
        d = np.load(OUT / "figure.npz")
        self.V = d["V"].astype(float)
        self.F = d["F"]
        self.kind = d["kind"]
        self.side = d["side"]
        self.part = d["part"]
        w = np.load(OUT / "weights.npz")
        self.W = w["W"]
        self.t = {}
        for k in ORDER:
            if k.startswith(("upper", "fore")):
                a = P0[k]
                b = P0["fore" + k[5:] if k.startswith("upper") else "hand" + k[4:]]
                self.t[k] = np.clip(((self.V - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)

    def pose(self, spec):
        R, P, twist, miss = sk.solve(spec)
        n = len(self.V)
        real = np.zeros((n, 4))
        dual = np.zeros((n, 4))
        D = {k: R[k] @ R0[k].T for k in ORDER}
        Q = dict(zip(ORDER, quat(np.stack([D[k] for k in ORDER]))))
        ref = Q["chest"]
        for i, k in enumerate(ORDER):
            w = self.W[:, i]
            on = w > 1e-4
            if not on.any():
                continue
            q = np.broadcast_to(Q[k], (on.sum(), 4))
            o, p = P0[k], P[k]
            if k in twist:
                ang, ax, where = twist[k]
                ang = (ang - T0[k][0] + 180) % 360 - 180
                f = self.t[k][on]
                ease = f * f * (3 - 2 * f)
                a = np.radians((ease - 1) * ang if where == "start" else ease * ang) / 2
                q = qmul(np.concatenate([np.cos(a)[:, None], np.sin(a)[:, None] * ax], 1), q)
            q = np.where((q @ ref)[:, None] < 0, -q, q)
            r = q[:, 1:]
            ro = o + 2 * np.cross(r, np.cross(r, np.broadcast_to(o, r.shape)) + q[:, :1] * o)
            tr = p - ro
            dd = 0.5 * qmul(np.concatenate([np.zeros((len(tr), 1)), tr], 1), q)
            real[on] += w[on, None] * q
            dual[on] += w[on, None] * dd
        L = np.linalg.norm(real, axis=1, keepdims=True)
        real /= L
        dual /= L
        dual -= real * (real * dual).sum(1, keepdims=True)
        r, w = real[:, 1:], real[:, :1]
        V = (
            self.V
            + 2 * np.cross(r, np.cross(r, self.V) + w * self.V)
            + 2 * (w * dual[:, 1:] - dual[:, :1] * r + np.cross(r, dual[:, 1:]))
        )
        return V, miss


def weights():
    """Hands the wrap's pulls to every muscle point, then settles them along each muscle so nothing tears."""
    d = np.load(OUT / "figure.npz")
    V, F, part, kind = d["V"].astype(float), d["F"], d["part"], d["kind"]
    w = np.load(OUT / "wrap.npz")
    ok = w["W"].sum(1) > 1e-3
    t = cKDTree(w["P"][ok])
    dist, idx = t.query(V, k=6)
    a = 1 / (dist + 0.15) ** 2
    a /= a.sum(1, keepdims=True)
    W = np.einsum("nk,nkb->nb", a, w["W"][ok][idx])
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    M = sparse.csr_matrix(
        (np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V), len(V))
    )
    M.data[:] = 1
    M = sparse.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    # one hand is measured, the other is its mirror image
    h = (kind == sk_skin) & (np.abs(V[:, 0]) > 20) & (V[:, 1] > 60)
    L = h & (V[:, 0] > 0)
    swap = [
        ORDER.index(k[:-1] + {"L": "R", "R": "L"}[k[-1]]) if k.endswith((".L", ".R")) else i
        for i, k in enumerate(ORDER)
    ]
    g = np.array([k.endswith(".R") and not k.startswith(("thigh", "shank", "foot", "toes")) for k in ORDER])
    wr = np.where(g, w["W"], 0)
    good = wr.sum(1) > 0.5
    tr = cKDTree(w["P"][good])
    dist, idx = tr.query(V[L] * [-1, 1, 1], k=5)
    a = 1 / (dist + 0.08) ** 2
    a /= a.sum(1, keepdims=True)
    W[L] = np.einsum("nk,nkb->nb", a, wr[good][idx])[:, swap]
    R = h & (V[:, 0] < 0)
    dist, idx = tr.query(V[R], k=5)
    a = 1 / (dist + 0.08) ** 2
    a /= a.sum(1, keepdims=True)
    W[R] = np.einsum("nk,nkb->nb", a, wr[good][idx])
    soft = kind != sk_skin
    # layers that lie on each other must move together, or the lower one shows through: settle the pulls across neighbours in space, not only along the surface
    ids = np.flatnonzero(soft)
    _, nb = cKDTree(V[ids]).query(V[ids], k=18, workers=3)
    X = W[ids]
    for _ in range(9):
        X = 0.3 * X + 0.7 * X[nb].mean(1)
    W[ids] = X
    for _ in range(3):
        W[soft] = 0.5 * W[soft] + 0.5 * (M @ W)[soft]
    # the skull is one solid thing: it follows the head bone alone, easing into the neck under the jaw
    hd, nk = ORDER.index("head"), ORDER.index("neck")
    q = (kind == sk_skin) & (V[:, 1] > 150)
    lift = (V[q, 1] + 0.30 * V[q, 2] - 155.5) / 4.5
    t = np.clip(lift, 0, 1)
    t = t * t * (3 - 2 * t)
    W[q] = 0
    W[q, hd] = 0.55 + 0.45 * t
    W[q, nk] = 0.45 - 0.45 * t
    W[W < 0.004] = 0
    W /= W.sum(1, keepdims=True)
    np.savez_compressed(OUT / "weights.npz", W=W.astype(np.float32))
    print("weights", W.shape, "most bones on one point", int((W > 0).sum(1).max()))


sk_skin = json.load(open(OUT / "kinds.json")).index("skin")
if __name__ == "__main__":
    if "bones" in sys.argv:
        end = {}
        for k in ORDER:
            a, b, par = sk.BONES[k]
            end[k] = (P0[k].tolist(), (P0[k] + R0[k] @ (b - a)).tolist(), par)
        json.dump(end, open(OUT / "bones.json", "w"))
        for k, j in (
            ("fore.L", "elbow"),
            ("hand.L", "wrist"),
            ("shank.L", "knee"),
            ("foot.L", "ankle"),
            ("index3.L", "index3"),
            ("thumb3.L", "thumb3"),
            ("head", "head"),
        ):
            print(k, P0[k].round(1), "should be", A[j].round(1))
    if "weights" in sys.argv:
        weights()
