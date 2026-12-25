# welds each piece, then splits it into the separate muscles inside it
import numpy as np, sys
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from read import load


def split():
    out = []
    for i, (v, f) in enumerate(load()):
        if i in (79, 81):
            continue  # the trapezius is in the file twice
        key = np.round(v * 2000).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.ravel()
        v = v[first]
        f = inv[f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
        e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]])
        n, lab = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(v), len(v))), directed=False)
        for c in range(n):
            m = lab == c
            g = f[m[f[:, 0]]]
            if len(g) < 12:
                continue
            to = np.cumsum(m) - 1
            out.append((i, v[m], to[g]))
    return out


if __name__ == "__main__":
    P = split()
    print(len(P))
    for k, (i, v, f) in enumerate(P):
        c = (v.min(0) + v.max(0)) / 2
        s = np.ptp(v, 0)
        if i < 46 and s.max() > 5 and c[0] > -0.5 and c[1] < 152:
            print(
                f"{k:3d} from {i:2d} f{len(f):5d} mid {c[0]:6.1f}{c[1]:7.1f}{c[2]:6.1f} size {s[0]:5.1f}{s[1]:6.1f}{s[2]:6.1f}"
            )
