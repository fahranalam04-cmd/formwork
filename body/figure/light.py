"""How much open space each point sees, so grooves and armpits stay dark.   python light.py name ...  (reads name.v.bin, writes name.ao.bin)"""

import sys, numpy as np, pathlib
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/figure"
F = np.fromfile(OUT / "f.bin", np.uint32).reshape(-1, 3).astype(np.int64)


def normals(V):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(b - a, c - a)
    n = np.zeros_like(V)
    for k in range(3):
        np.add.at(n, F[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def bake(name, rays=40):
    V = np.fromfile(OUT / f"{name}.v.bin", np.float32).reshape(-1, 3).astype(np.float64)
    N = normals(V)
    ground = np.array([[-300, -0.2, -300], [300, -0.2, -300], [300, -0.2, 300], [-300, -0.2, 300]])
    T = np.concatenate([V[F], ground[[[0, 2, 1], [0, 3, 2]]]]).astype(np.float32)
    s = rtcs.EmbreeScene()
    TriangleMesh(s, T)
    rng = np.random.default_rng(1)
    far = np.zeros(len(V))
    near = np.zeros(len(V))
    up = np.where(np.abs(N[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    t = np.cross(up, N)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(N, t)
    O = (V + N * 0.06).astype(np.float32)
    for i in range(rays):
        r = np.sqrt((i + rng.random(len(V))) / rays)
        p = 2 * np.pi * (i * 0.618034 + rng.random(len(V)) * 0.3)
        D = (
            t * (r * np.cos(p))[:, None] + b * (r * np.sin(p))[:, None] + N * np.sqrt(1 - r * r)[:, None]
        ).astype(np.float32)
        hit = s.run(O, D, query="DISTANCE")
        far += np.clip(hit / 70, 0, 1) ** 0.6
        near += np.clip(hit / 3.5, 0, 1)
    A = np.stack([far / rays, near / rays], 1)
    from scipy import sparse

    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    M = sparse.csr_matrix(
        (np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V), len(V))
    )
    M.data[:] = 1
    M = sparse.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    A = 0.5 * A + 0.5 * (M @ A)
    (np.clip(A, 0, 1) * 255).astype(np.uint8).tofile(OUT / f"{name}.ao.bin")
    print(name, A.mean(0).round(2))


for n in sys.argv[1:]:
    bake(n)
