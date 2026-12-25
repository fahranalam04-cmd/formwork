"""TRIAL: put Meta's learned body (MHR, Apache 2.0) inside the sculpted figure, so its shoulders, learned from real people, move his muscles.
python ride.py fit     -> ride.npz: the learned body bent and scaled until it fills the figure, and which of its bones each muscle point follows"""

import json, sys, time, pathlib, numpy as np
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FIG = HERE.parent / "assets/figure"


class Later:  # PyTorch takes half a minute and hundreds of MB to load on a busy PC, and most tools only need the names in this file
    def __getattr__(s, name):
        import torch as t

        t.set_num_threads(4)
        globals()["torch"] = t
        return getattr(t, name)


torch = Later()
r = np.load(HERE.parent / "assets/rig.npz", allow_pickle=True)
PN = [str(x) for x in r["parameter_names"][:204]]
JN = [str(x) for x in r["joint_names"]]
ix = {k: i for i, k in enumerate(PN)}
small = np.load(HERE.parent / "assets/small.npz")
MF = small["faces"].astype(int)
MW = np.zeros((18439, 127), np.float32)
np.add.at(MW, (np.arange(18439)[:, None], small["skin_i"]), small["skin_w"])
K = json.load(open(FIG / "kinds.json"))


def model(correct=False):
    from mhr import MHR

    return MHR.from_files(HERE.parent / "assets", device="cpu", lod=1, wants_pose_correctives=correct)


def frames(S):  # each bone as a turn-and-scale matrix and a place
    t, q, s = S[..., :3], S[..., 3:7], S[..., 7:8]
    x, y, z, w = q.unbind(-1) if torch.is_tensor(q) else np.moveaxis(q, -1, 0)
    st = torch.stack if torch.is_tensor(q) else np.stack
    R = st(
        [
            1 - 2 * (y * y + z * z),
            2 * (x * y - z * w),
            2 * (x * z + y * w),
            2 * (x * y + z * w),
            1 - 2 * (x * x + z * z),
            2 * (y * z - x * w),
            2 * (x * z - y * w),
            2 * (y * z + x * w),
            1 - 2 * (x * x + y * y),
        ],
        -1,
    ).reshape(*q.shape[:-1], 3, 3)
    return R * s[..., None], t


def normals(V, F):
    n = np.zeros_like(V)
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3):
        np.add.at(n, F[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def fit():
    t0 = time.time()
    M = model()
    d = np.load(FIG / "figure.npz")
    V, F, kind = d["V"].astype(float), d["F"], d["kind"]
    A = json.load(open(FIG / "joints.json"))
    NV = normals(V, F)
    outer = ~np.isin(kind, [K.index(k) for k in ("deep", "bone", "cuff") if k in K])
    O = np.flatnonzero(outer)[::3]
    tree = cKDTree(V[O])
    J = [
        (f"{s}_{m}", np.array(A[k]) * [1 if s == "l" else -1, 1, 1], w)
        for s in "lr"
        for k, m, w in (
            ("shoulder", "uparm", 1),
            ("elbow", "lowarm", 1),
            ("wrist", "wrist", 1),
            ("hip", "upleg", 0.5),
            ("knee", "lowleg", 1),
            ("ankle", "foot", 1),
            ("ball", "ball", 0.5),
        )
    ] + [("c_neck", np.array(A["neck"]), 0.2), ("c_head", np.array(A["head"]), 0.3)]
    ji = torch.tensor([JN.index(a) for a, _, _ in J])
    jt = torch.tensor(np.stack([b for _, b, _ in J]), dtype=torch.float32)
    jw = torch.tensor([c for *_, c in J])[:, None]
    free = np.zeros(204, bool)
    for k, i in ix.items():
        free[i] = (
            k.startswith(("root", "spine", "neck_t", "neck_l", "neck_b", "head_"))
            or any(
                q in k
                for q in (
                    "clavicle",
                    "uparm",
                    "elbow",
                    "lowarm",
                    "wrist",
                    "upleg",
                    "knee_bend",
                    "lowleg",
                    "foot_bend",
                    "foot_lean0",
                    "ball_bend",
                )
            )
            or k
            in (
                "scale_spine_length",
                "scale_neck_length",
                "scale_shoulder_width",
                "scale_uparms",
                "scale_lowarms",
                "scale_hip_width",
                "scale_hip_height",
                "scale_hip_depth",
                "scale_uplegs",
                "scale_lowlegs",
                "scale_ankle_height",
                "scale_foot_length",
            )
        ) and "flexible" not in k
    free = torch.tensor(free, dtype=torch.float32)
    x = torch.zeros(1, 204)
    x[0, 1] = 0
    x.requires_grad_()
    c = torch.zeros(1, 45, requires_grad=True)
    opt = torch.optim.Adam([{"params": [x], "lr": 0.03}, {"params": [c], "lr": 0.04}])
    skip = (
        MW[
            :,
            [
                i
                for i, n in enumerate(JN)
                if any(
                    q in n
                    for q in ("index", "middle", "ring", "pinky", "thumb", "eye", "jaw", "teeth", "tongue")
                )
            ],
        ].sum(1)
        > 0.3
    )
    for it in range(420):
        P, S = M(c, x * free, None)
        lj = (jw * (S[0, ji, :3] - jt) ** 2).sum(1).mean()
        loss = lj + 0.15 * (c**2).mean() + 2 * ((x * free)[0, 6:136] ** 2).mean()
        if it > 120:
            if it % 15 == 1:
                p = P[0].detach().numpy().astype(float)
                dist, near = tree.query(p)
                near = O[near]
                pn = normals(p, MF)
                good = (dist < 7) & ((pn * NV[near]).sum(1) > 0.35) & ~skip
                gi = torch.tensor(np.flatnonzero(good))
                q = torch.tensor(V[near[good]], dtype=torch.float32)
                qn = torch.tensor(NV[near[good]], dtype=torch.float32)
            e = ((P[0, gi] - q) * qn).sum(1) - 0.2
            loss = (
                loss
                + 1.5 * torch.nn.functional.huber_loss(e, torch.zeros_like(e), delta=1.0)
                + 0.05 * ((P[0, gi] - q) ** 2).sum(1).mean()
            )
        opt.zero_grad()
        loss.backward()
        opt.step()
        if it in (120, 260, 419):
            print(
                it,
                f"{time.time() - t0:.0f}s",
                "joints off by",
                round(float((S[0, ji, :3] - jt).norm(dim=1).mean()), 2),
                "cm",
                "" if it <= 120 else f"skin off by {float(e.abs().mean()):.2f} cm",
            )
        if time.time() - t0 > 85:
            print("stopped at", it)
            break
    P, S = M(c, x * free, None)
    p = P[0].detach().numpy().astype(float)
    L = V[:, 0] > 0
    W = np.zeros((len(V), 127), np.float32)
    tr = cKDTree(p)
    dist, near = tr.query(V, k=8)
    a = 1 / (dist + 0.4) ** 2
    a[(np.sign(p[near][..., 0]) != np.sign(V[:, :1])) & (np.abs(V[:, :1]) > 2)] *= 0.02
    a /= a.sum(1, keepdims=True)
    for i in range(8):
        W += a[:, i : i + 1].astype(np.float32) * MW[near[:, i]]
    np.savez_compressed(
        FIG / "ride.npz",
        x=(x * free).detach().numpy(),
        c=c.detach().numpy(),
        S=S.detach().numpy()[0],
        P=p,
        W=W,
    )
    print("saved", f"{time.time() - t0:.0f}s")


if __name__ == "__main__" and "fit" in sys.argv:
    fit()


class Rider:
    def __init__(self):
        from scipy import sparse
        from scipy.sparse.csgraph import connected_components

        z = np.load(FIG / "ride.npz")
        d = np.load(FIG / "figure.npz")
        self.V, self.F, self.kind = d["V"].astype(float), d["F"], d["kind"]
        self.x, self.c, W = torch.tensor(z["x"]), torch.tensor(z["c"]), z["W"]
        self.M = model(True)
        n = len(self.V)
        soft = np.flatnonzero(~np.isin(self.kind, [K.index("bone"), K.index("skin")]))
        _, nb = cKDTree(self.V[soft]).query(self.V[soft], k=16, workers=4)
        X = W[soft]
        for _ in range(8):
            X = 0.3 * X + 0.7 * X[nb].mean(1)  # layers that lie on each other move together
        W[soft] = X
        e = np.concatenate([self.F[:, [0, 1]], self.F[:, [1, 2]]])
        _, lab = connected_components(
            sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False
        )
        b = self.kind == K.index("bone")
        self.solid = []  # every separate bone is one stiff piece: one movement for all of it
        for l in np.unique(lab[b]):
            m = np.flatnonzero((lab == l) & b)
            w = W[m].mean(0)
            W[m] = w
            self.solid.append(m)
        W[W < 0.004] = 0
        self.W = W / W.sum(1, keepdims=True)
        self.near = cKDTree(z["P"]).query(self.V, k=6)
        with torch.no_grad():
            _, S = self.M(self.c, self.x, None)
            self.R0, self.t0 = frames(S[0].numpy().astype(float))
            self.rest = self.offset(self.x)

    def offset(self, x):  # the learned small corrections for this pose, before the bones move
        with torch.no_grad():
            j = self.M.character_torch.model_parameters_to_joint_parameters(
                torch.nn.functional.pad(x, (0, 117))
            )
            return self.M.pose_correctives_model.forward(joint_parameters=j)[0].numpy().astype(float)

    def pose(self, change):
        x = self.x.clone()
        for k, v in change.items():
            x[0, ix[k]] = float(v)
        with torch.no_grad():
            _, S = self.M(self.c, x, None, apply_correctives=False)
        R, t = frames(S[0].numpy().astype(float))
        inv = np.linalg.inv(self.R0)
        A = R @ inv
        b = t - np.einsum("jab,jb->ja", A, self.t0)
        B = np.einsum("nj,jab->nab", self.W, A)
        T = self.W @ b
        dist, near = self.near
        g = 1 / (dist + 0.5) ** 2
        g /= g.sum(1, keepdims=True)
        D = np.einsum("nk,nkc->nc", g, (self.offset(x) - self.rest)[near]) * np.exp(-dist[:, :1] / 3)
        D = np.einsum("nab,nb->na", np.einsum("nj,jab->nab", self.W, self.R0), D)
        for m in self.solid:
            u, s, v = np.linalg.svd(B[m[0]])
            C = self.V[m].mean(0)
            q = B[m[0]] @ C + T[m[0]]
            B[m] = u @ v
            T[m] = q - (u @ v) @ C
            D[m] = 0
        return np.einsum("nab,nb->na", B, self.V + D) + T, S[0].numpy()


def real_rep():  # five real reps, shaken noise removed: every rep squeezed to the same length, then averaged
    d = np.load(ROOT / "ml/tracker/out/track/pulldown-ihmr-medium.npz")
    p = d["mhr_params"].astype(float)
    ker = np.hanning(9)
    ker /= ker.sum()
    p = np.apply_along_axis(lambda a: np.convolve(np.pad(a, 4, "edge"), ker, "valid"), 0, p)
    el = (p[:, ix["r_elbow_bend"]] + p[:, ix["l_elbow_bend"]]) / 2
    up = [i for i in range(3, len(el) - 3) if np.degrees(el[i]) < 45 <= np.degrees(el[i + 1])]
    Q = []
    for a, b in zip(up, up[1:]):
        t = np.linspace(a - 18, b - 18, 60, endpoint=False)
        Q.append(np.stack([np.interp(t, np.arange(len(p)), p[:, k]) for k in range(136)], 1))
    q = np.mean(Q, 0)
    out = []
    for f in q:  # both sides do the same thing: the average of left and right
        c = {
            k: f[i]
            for k, i in ix.items()
            if i < 136
            and i > 5
            and "flexible" not in k
            and not any(w in k for w in ("index", "middle", "ring", "pinky", "thumb"))
        }
        for k in list(c):
            if k.startswith("l_"):
                c[k] = c["r_" + k[2:]] = (c[k] + c["r_" + k[2:]]) / 2
            elif any(w in k for w in ("twist", "lean")):
                c[k] = 0
        out.append(c)
    return out
