"""TRIAL: the same man, less carved. The muscles become one closed body with a thin skin over it, and every area is softened by its own amount. His face is untouched.
python calm.py            -> calm.npz (version 2: lightly softened, version 3: natural)
blender -b -P calm.py     -> body/check/calm_<version>_<view>.png"""

import sys, pathlib, json, time, numpy as np

HERE = pathlib.Path(__file__).resolve().parent
FIG = HERE.parent / "assets/figure"
OUT = HERE.parent / "check"
STEP = 0.3


def nets(f):  # the surface where f = 0, as a smooth mesh (surface nets)
    s = f > 0
    X, Y, Z = f.shape
    cell = np.zeros((X - 1, Y - 1, Z - 1), np.uint8)
    corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    for i, j, k in corner:
        cell += s[i : X - 1 + i, j : Y - 1 + j, k : Z - 1 + k]
    c = np.argwhere((cell > 0) & (cell < 8))
    idx = -np.ones(cell.shape, np.int32)
    idx[tuple(c.T)] = np.arange(len(c))
    p = np.zeros((len(c), 3))
    n = np.zeros(len(c))
    for a in range(8):
        for ax in range(3):
            if corner[a][ax]:
                continue
            b = list(corner[a])
            b[ax] = 1
            fa = f[tuple((c + corner[a]).T)]
            fb = f[tuple((c + b).T)]
            x = (fa > 0) != (fb > 0)
            t = fa[x] / (fa[x] - fb[x])
            q = np.repeat(np.array(corner[a], float)[None], x.sum(), 0)
            q[:, ax] = t
            p[x] += q
            n[x] += 1
    V = c + p / n[:, None]
    Q = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        d = np.moveaxis(s, ax, 0)
        e = np.moveaxis(d[1:] != d[:-1], 0, ax)
        g = np.argwhere(e)
        g = g[(g[:, u] > 0) & (g[:, v] > 0) & (g[:, u] < f.shape[u] - 1) & (g[:, v] < f.shape[v] - 1)]
        o = np.zeros((4, 3), int)
        o[1, u] = o[2, u] = o[2, v] = o[3, v] = -1
        q = np.stack([idx[tuple((g + k).T)] for k in o], 1)
        flip = s[tuple(g.T)]
        q[~flip] = q[~flip][:, ::-1]
        Q.append(q)
    return V, np.concatenate(Q)


# KEEP: how much detail stays INSIDE each muscle (1 = every string, 0 = one smooth form). LINE: how clear the border AROUND it is. Smooth inside, clear between: that is what tells the groups apart
KEEP = {
    "chest": 0.50,
    "front-delt": 0.60,
    "side-delt": 0.60,
    "rear-delt": 0.60,
    "biceps": 0.62,
    "triceps": 0.66,
    "forearms": 0.52,
    "abs": 0.84,
    "obliques": 0.46,
    "lats": 0.44,
    "traps": 0.46,
    "upper-back": 0.52,
    "lower-back": 0.52,
    "glutes": 0.36,
    "quads": 0.66,
    "adductors": 0.34,
    "hamstrings": 0.56,
    "calves": 0.66,
    "shins": 0.46,
    "neck": 0.34,
    "serratus": 0.74,
    "outer-hip": 0.34,
    "bone": 0.30,
    "deep": 0.15,
    "cuff": 0.30,
    "skin": 1.0,
}
LINE = {
    **{k: 1.0 for k in KEEP},
    "neck": 0.45,
    "adductors": 0.55,
    "outer-hip": 0.55,
    "shins": 0.7,
    "serratus": 0.8,
    "bone": 0.6,
    "deep": 0.4,
    "cuff": 0.5,
    "skin": 0.0,
}


def prepare():
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree

    t0 = time.time()
    d = np.load(FIG / "figure.npz")
    V, F, kind = d["V"].astype(float), d["F"], d["kind"].astype(int)
    K = json.load(open(FIG / "kinds.json"))
    P = np.load(FIG / "ride.npz")["P"].astype(float)
    MF = np.load(HERE.parent / "assets/small.npz")["faces"].astype(int)
    lo = np.array([-40.0, -4, -21])
    shape = np.ceil((np.array([40.0, 185, 21]) - lo) / STEP).astype(int)
    GAP = 0.34

    def dots(X, T):  # points spread over the surface, close enough together to leave no holes
        a, b, c = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]
        n = (
            np.ceil(
                np.maximum(
                    np.linalg.norm(a - b, axis=1),
                    np.maximum(np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)),
                )
                / (STEP * 0.8)
            )
            .astype(int)
            .clip(1, 14)
        )
        out = []
        for m in np.unique(n):
            q = n == m
            i, j = np.meshgrid(np.arange(m + 1), np.arange(m + 1))
            ok = i + j <= m
            u, v = i[ok] / m, j[ok] / m
            out.append(
                (
                    a[q][:, None] * (1 - u - v)[None, :, None]
                    + b[q][:, None] * u[None, :, None]
                    + c[q][:, None] * v[None, :, None]
                ).reshape(-1, 3)
            )
        return np.concatenate(out)

    hand = ((P[:, 1] < 90) & (np.abs(P[:, 0]) > 22)) | (P[:, 1] < 11)
    keep = ~hand[MF].any(1)
    fn = np.cross(P[MF[:, 1]] - P[MF[:, 0]], P[MF[:, 2]] - P[MF[:, 0]])
    pn = np.zeros_like(P)
    [np.add.at(pn, MF[:, i], fn) for i in range(3)]
    pn /= np.maximum(np.linalg.norm(pn, axis=1, keepdims=True), 1e-9)
    D = np.concatenate([dots(V, F), dots(P - pn * 1.1, MF[keep])])
    D = D[
        np.unique(
            np.round((D - lo) / 0.14).astype(np.int64) @ np.array([1, 4096, 4096 * 4096]), return_index=True
        )[1]
    ]
    g = np.zeros(shape, bool)
    g[tuple(np.round((D - lo) / STEP).astype(int).T)] = True
    far = nd.distance_transform_edt(~g).astype(np.float32) * STEP
    lab, _ = nd.label(far > GAP)
    outer = lab == lab[0, 0, 0]
    BALL = 1.3
    lab, _ = nd.label(far > BALL)
    reach = (
        nd.distance_transform_edt(lab != lab[0, 0, 0]).astype(np.float32) * STEP <= BALL + 0.15
    )  # what a 2.6 cm ball can touch from outside is outside; the air behind the chest is not
    X, Y = np.meshgrid(lo[0] + STEP * np.arange(shape[0]), lo[1] + STEP * np.arange(shape[1]), indexing="ij")
    fine = ((Y < 92) & (np.abs(X) > 20)) | (Y < 10)
    outer &= reach | fine[..., None]
    edge = nd.binary_dilation(outer, iterations=4) & (far < GAP + 1.2)
    at = np.argwhere(edge)
    dist, _ = cKDTree(D).query(at * STEP + lo, workers=4)
    E = np.where(outer, 1.0, -1.0).astype(np.float32)
    E[tuple(at.T)] = dist - GAP
    E = np.where(outer | (E < 0), E, -0.05)
    wide = np.clip(
        (nd.distance_transform_edt(E > 0) - nd.distance_transform_edt(E <= 0)).astype(np.float32) * STEP,
        -5,
        5,
    )
    sharp = np.where(
        outer, np.where(E < 0.9, E, wide), np.minimum(E, wide + 0.3)
    )  # solid all the way through: a hollow behind a muscle would cave in when softened
    print("solid", round(time.time() - t0), "s")
    L = [nd.gaussian_filter(sharp, q / STEP) for q in (0.26, 0.75, 1.35, 2.1)]
    print("softened", round(time.time() - t0), "s")
    zone = np.argwhere(np.abs(wide) < 1.6)
    under = np.isin(kind, [K.index(k) for k in ("bone", "deep", "cuff")])
    seen = np.flatnonzero(
        nd.map_coordinates(sharp, ((V - lo) / STEP).T, order=1) > np.where(under, -GAP - 0.15, -1.0)
    )
    T = cKDTree(V[seen])
    kk = kind[seen]  # only what lies at the surface counts, not the ribs behind a muscle
    own = kk[T.query(zone * STEP + lo, workers=4)[1]]
    table = np.array([KEEP[k] for k in K])
    a = np.zeros(shape, np.float32)
    b = np.zeros(shape, np.float32)
    a[tuple(zone.T)] = table[own]
    b[tuple(zone.T)] = 1
    amount = nd.gaussian_filter(a, 1.1 / STEP) / np.maximum(nd.gaussian_filter(b, 1.1 / STEP), 1e-3)
    amount = np.where(amount > 0.93, 1, amount)
    top = np.zeros(shape, np.float32)
    second = np.zeros(shape, np.float32)
    who = np.zeros(shape, np.int16)
    total = np.zeros(
        shape, np.float32
    )  # borders as clean curves: every group spreads a little, the strongest one owns the spot, and a line runs where two are equal
    for q, k in enumerate(K):
        m = zone[own == q]
        if k == "bone":
            m = m[
                m[:, 1] * STEP + lo[1] < 98
            ]  # knees, hips and ankles show; bits of spine and shoulder blade do not
        if k in ("deep", "cuff") or not len(m):
            continue
        u = np.maximum(m.min(0) - 10, 0)
        v = np.minimum(m.max(0) + 11, shape)
        g = np.zeros(v - u, np.float32)
        g[tuple((m - u).T)] = 1
        g = nd.gaussian_filter(g, (1.15 if k == "bone" else 0.95) / STEP, truncate=3) * (
            0.8 if k == "bone" else 1
        )
        at = tuple(slice(a, b) for a, b in zip(u, v))
        T1, T2, W1 = top[at], second[at], who[at]
        win = g > T1
        T2[:] = np.where(win, T1, np.maximum(T2, g))
        W1[win] = q
        T1[:] = np.maximum(T1, g)
        total[at] += g
    line = np.exp(-(((top - second) / np.maximum(total, 1e-3) / 0.30) ** 2)) * (total > 0.05)
    t = np.array([LINE[k] for k in K], np.float32)[who]
    line = nd.gaussian_filter(line, 0.2 / STEP) * nd.gaussian_filter(t, 0.8 / STEP)
    print("borders", round(time.time() - t0), "s")
    out = dict(V=V, F=F, kind=kind)
    face = (kind == K.index("skin")) & (V[:, 1] > 150)
    out["face"] = face[F].all(1)
    FT = cKDTree(V[face])
    for name, lift, deep in (("A", 0.0, 0.17), ("B", 0.16, 0.30)):
        s = np.clip((1 - np.clip(amount + lift, 0, 1)) * 3, 0, 2.999)
        i = s.astype(int)
        w = s - i
        f = sum(np.where(i == q, L[q] * (1 - w) + L[q + 1] * w, 0) for q in range(3))
        f = f + deep * line * 1.6
        X, Q = nets(-f)
        cave = -nd.map_coordinates(L[3], X.T, order=1)
        cave = cave - np.median(cave) - deep * 0.9 * nd.map_coordinates(line, X.T, order=1)
        X = X * STEP + lo
        tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
        n = np.zeros_like(X)
        c = np.cross(X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]])
        [np.add.at(n, tri[:, q], c) for q in range(3)]
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        dive = np.clip((X[:, 1] - 151) / 7, 0, 1)
        near = FT.query(X, workers=4)[0]
        X = X - n * (0.5 * dive)[:, None]
        under = (near < 1.0) & (X[:, 1] > 158)
        Q = Q[~under[Q].all(1)]
        out.update(
            {
                name + "V": X,
                name + "Q": Q,
                name + "C": cave,
                name + "K": who[tuple(np.round((X - lo) / STEP).astype(int).T)],
            }
        )
        print(name, len(X), round(time.time() - t0), "s")
    np.savez(FIG / "calm.npz", **out)


def render():
    import bpy
    from mathutils import Vector

    t0 = time.time()
    z = np.load(FIG / "calm.npz")
    K = json.load(open(FIG / "kinds.json"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    up = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) / 100

    def mesh(name, v, f, own, cave=None, soft=0):
        u = np.unique(f)
        r = np.zeros(len(v), int)
        r[u] = np.arange(len(u))
        v, f, own = v[u], r[f], own[u]
        m = bpy.data.meshes.new(name)
        m.from_pydata(up(v).tolist(), [], f.tolist())
        m.update()
        a = np.isin(own, lit).astype(float)
        e = np.zeros(len(m.edges) * 2, int)
        m.edges.foreach_get("vertices", e)
        e = e.reshape(-1, 2)
        n = len(v)
        deg = np.maximum(np.bincount(e.ravel(), minlength=n), 1)
        for _ in range(soft):
            a = (
                0.4 * a
                + 0.6 * (np.bincount(e[:, 0], a[e[:, 1]], n) + np.bincount(e[:, 1], a[e[:, 0]], n)) / deg
            )
        a = np.clip((a - 0.44) / 0.12, 0, 1) if soft else a
        c = np.ones(n) if cave is None else np.maximum(np.clip(1 + cave[u] * 2.2, 0.38, 1.2), 0.84 * a)
        for k, x in (("lit", a), ("cave", c)):
            q = m.attributes.new(k, "FLOAT", "POINT")
            q.data.foreach_set("value", x.astype(np.float32))
        m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool))
        o = bpy.data.objects.new(name, m)
        S.collection.objects.link(o)
        if soft:
            q = o.modifiers.new("s", "SMOOTH")
            q.iterations = 3
        return o

    lit = [K.index(sys.argv[sys.argv.index("lit") + 1])] if "lit" in sys.argv else []
    O = {"1": [mesh("1", z["V"], z["F"], z["kind"])]}
    for k, n in (("2", "A"), ("3", "B")):
        O[k] = [
            mesh(k, z[n + "V"], z[n + "Q"], z[n + "K"], z[n + "C"], 6),
            mesh(k + "f", z["V"], z["F"][z["face"]], z["kind"]),
        ]
    views = [("front", 1, O), ("back", -1, O)]
    pull = []
    for n in ("top", "bottom"):
        if (FIG / f"calm_{n}.npz").exists() and "pull" in sys.argv:
            q = np.load(FIG / f"calm_{n}.npz")
            pull.append(n)
            views.append(
                (
                    n,
                    -1,
                    {
                        "3": [
                            mesh("p" + n, q["X"].astype(float), z["BQ"], z["BK"], z["BC"], 6),
                            mesh("f" + n, q["Y"].astype(float), z["F"][z["face"]], z["kind"]),
                        ]
                    },
                )
            )
    M = bpy.data.materials.new("cast")
    M.use_nodes = True
    N = M.node_tree
    b = N.nodes["Principled BSDF"]
    at = N.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "lit"
    mx = N.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs[6].default_value = (0.050, 0.054, 0.062, 1)
    mx.inputs[7].default_value = (0.74, 0.75, 0.76, 1)
    N.links.new(at.outputs["Fac"], mx.inputs[0])
    cv = N.nodes.new("ShaderNodeAttribute")
    cv.attribute_name = "cave"
    ml = N.nodes.new("ShaderNodeVectorMath")
    ml.operation = "SCALE"
    N.links.new(mx.outputs[2], ml.inputs[0])
    N.links.new(cv.outputs["Fac"], ml.inputs["Scale"])
    N.links.new(ml.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.44
    for o in S.objects:
        o.data.materials.append(M)
    w = bpy.data.worlds.new("w")
    S.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.008, 0.010, 0.015, 1)

    def lamp(at, to, size, power, col=(1, 1, 1)):
        l = bpy.data.lights.new("l", "AREA")
        l.size = size
        l.energy = power
        l.color = col
        o = bpy.data.objects.new("l", l)
        o.location = at
        o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        S.collection.objects.link(o)
        return o

    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    S.collection.objects.link(cam)
    S.camera = cam
    cam.data.lens = 85
    S.render.engine = "BLENDER_EEVEE"
    S.render.resolution_x, S.render.resolution_y = 640, 1080
    S.view_settings.view_transform = "AgX"
    for view, s, O in views:
        L = [
            lamp((-1.6 * s, -2.2 * s, 2.7), (0, 0, 1.35), 1.0, 170),
            lamp((1.7 * s, 1.5 * s, 2.0), (0, 0, 1.3), 0.7, 95, (0.80, 0.88, 1)),
            lamp((-1.8 * s, 1.4 * s, 1.7), (0, 0, 1.2), 0.7, 60, (0.80, 0.88, 1)),
        ]
        far = view in pull
        cam.location = (1.05 * s, -4.05 * s, 1.30) if not far else (-0.35, 3.75, 1.62)
        cam.rotation_euler = (
            (Vector((0, 0, 1.10 if not far else 1.52)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        )
        for k, objs in O.items():
            for o in S.objects:
                if o.type == "MESH":
                    o.hide_render = o not in objs
            S.render.filepath = str(OUT / f"calm_{k}_{view}.png")
            bpy.ops.render.render(write_still=True)
        for l in L:
            bpy.data.objects.remove(l)
    print("done", round(time.time() - t0), "s")


if "bpy" in sys.modules or "blender" in sys.argv[0].lower():
    render()
else:
    prepare()
