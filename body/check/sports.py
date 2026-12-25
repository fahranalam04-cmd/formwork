"""python body/check/sports.py [selftest] [name ...]   every recorded sport, exactly as the page plays it: nothing balloons, nothing jumps, feet stay on the floor, he starts from where he stands, and the racket or club never goes through him or the floor"""

import sys, os, json, pathlib, numpy as np

D = pathlib.Path(__file__).resolve().parents[1] / "assets/poly/medium"
M = pathlib.Path(os.environ.get("MOVES", D / "moves"))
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
h = np.fromfile(M / "expand.bin", np.uint32, 4)
n, m, V = map(int, h[:3])
corner = np.fromfile(M / "expand.bin", np.uint32, n, offset=16)
tri = np.fromfile(D / "f.bin", np.uint32).reshape(-1, 3)
tri = tri[(tri < n).all(1)]
TRI = corner[tri]


def zones():  # the muscle every triangle belongs to, read the same way plates.py reads it
    src = (
        open(pathlib.Path(__file__).with_name("plates.py"), encoding="utf8")
        .read()
        .split("\ndef check(P):")[0]
    )
    g = {"__file__": str(pathlib.Path(__file__).with_name("plates.py")), "__name__": "x"}
    exec(compare(src), g)
    return g["zone"], g["tri"]


compare = lambda s: s.replace("sys.exit", "print")
Z, T0 = zones()
TR = corner[T0]
area = lambda X: np.linalg.norm(np.cross(X[TR[:, 1]] - X[TR[:, 0]], X[TR[:, 2]] - X[TR[:, 0]]), axis=1) / 2
S0 = np.load(M / "stand.npy")
A0 = area(S0)
FOOT = {s: np.where((S0[:, 1] < 7) & (S0[:, 0] * k > 0))[0] for s, k in (("left", 1), ("right", -1))}
HEAD = np.where(S0[:, 1] > 160)[0]
cap = float(S0[:, 1].max())


def load(k):
    return np.fromfile(M / f"{k}.bin", np.int16).reshape(-1, V, 3) / 64.0, json.load(open(M / f"{k}.json"))


def curve(a, b, c, d, t):
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)


def at(X, k):
    i = int(np.clip(np.floor(k), 0, len(X) - 2))
    g = lambda j: X[np.clip(j, 0, len(X) - 1)]
    return curve(g(i - 1), g(i), g(i + 1), g(i + 2), k - i)


def pierced(x, p, q):  # how many of these straight lines pass through his skin
    A, B, C = x[TRI[:, 0]], x[TRI[:, 1]], x[TRI[:, 2]]
    e, f = B - A, C - A
    n_ = []
    for o, d_ in zip(p, q - p):
        h_ = np.cross(d_, f)
        k = (e * h_).sum(1)
        k = np.where(np.abs(k) < 1e-9, np.inf, k)
        s_ = o - A
        u = (s_ * h_).sum(1) / k
        g = np.cross(s_, e)
        v = (g @ d_) / k
        t = (f * g).sum(1) / k
        n_.append(int(((u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0) & (t < 1)).sum()))
    return n_


def stick(
    H, L, kind
):  # the racket or club as lines: its length from just past his hands, and the frame round the strings
    o = H[:3]
    y = H[3:6] - o
    y = y / np.linalg.norm(y)
    z = H[6:9] - o
    z = z - y * (z @ y)
    z = z / np.linalg.norm(z)
    w = np.cross(y, z)
    r = {"badminton": 9.5, "tennis": 12.5}.get(kind, 0)
    l = {"badminton": 12, "tennis": 16.5}.get(kind, 0)
    a = [o + y * (30 if kind == "golf" else 24)]
    b = [o + y * L]
    m = o + y * (L - l)
    if r:
        c = [m + w * r * np.cos(t) + y * l * np.sin(t) for t in np.linspace(0, 2 * np.pi, 9)]
        a += c[:-1]
        b += c[1:]
    return np.array(a), np.array(b)


LIMIT = {
    "gridiron": 3.4,
    "climbing": 1.8,
    "martial-arts": 2.4,
    "volleyball": 2.7,
}  # movements that are honestly quick from end to end: a runner's foot swings through at 7 metres a second, a climber's foot cuts loose, a kicking leg drops as fast as it went up, and an arm that has just spiked is still slowing down


def crash():  # American football: how close every two bodies come, all the way through
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "figure"))
    import gridiron as g, re

    c = g.carrier()
    src = (pathlib.Path(g.__file__).parent / "sports_moves.py").read_text(encoding="utf8")
    K = eval(re.search(r"KICK = (\([^)]*\))", src)[1])
    H = eval(re.search(r"HITS = (\[.*?\n    \])", src, re.S)[1], {"KICK": K})
    out = []
    for t in np.arange(0, 2.4, 0.05):
        f = t * g.FPS
        A = [("the runner", g.capsules(g.runner(c, [f])[0]))] + [
            (
                f"man {i + 1}",
                g.capsules(g.defender((f - h) / g.FPS, k), 180 + turn, np.array([p[0], 0, p[1]])),
            )
            for i, (h, turn, p, k) in enumerate(H)
        ]
        for i in range(3):
            for j in range(i):
                o, x, y = g.gap(A[j][1], A[i][1])
                out.append((f"{A[j][0]} and {A[i][0]}", t, o, x, y))
    return out


def check(name, X, d):
    bad = []
    worst = (0, "", 0)
    for i, x in enumerate(X):
        a = area(x)
        for k, z in enumerate(N):
            q = Z == k
            r = a[q].sum() / A0[q].sum()
            lim = (
                (0.6, 1.62) if z in ("serratus", "neck", "adductors", "traps") else (0.70, 1.42)
            )  # small ones round the armpit, neck and groin really do open and close
            if abs(np.log(r)) > worst[0]:
                worst = (abs(np.log(r)), z, r)
            if not lim[0] < r < lim[1]:
                bad.append(f"{z} changes size to {r:.2f}x at moment {i}")
    if (
        "ready" not in d
    ):  # somebody else in the scene: he only has to keep his size and stay out of the ground
        low = X[:, :, 1].min(1)
        return bad + ([f"a foot is {-low.min():.1f} cm under the floor"] if low.min() < -2.2 else []), dict(
            stretch=f"{worst[1]} {worst[2]:.2f}x", lowest=round(float(low.min()), 1)
        )
    if np.abs(X[0] - S0).max() > 0.6:
        bad.append(f"does not start from how he stands: {np.abs(X[0] - S0).max():.1f} cm off")
    low = X[:, :, 1].min(1)
    if low.min() < -2.2:
        bad.append(f"a foot is {-low.min():.1f} cm under the floor at moment {int(low.argmin())}")
    a, b = d["ready"], d["finish"]
    W = np.array(d["warp"])
    F = np.stack([at(X, k).astype(np.float64 if len(W) < 400 else np.float32) for k in np.r_[a + W]])
    F = (
        F
        if "go" not in d
        else F
        + np.interp(a + W, np.arange(len(d["go"])), d["go"])[:, None, None] * np.array([0, 0, 1.0], F.dtype)
    )
    v = np.linalg.norm(np.diff(F, axis=0), axis=2)
    j = np.linalg.norm(F[1:-1] - (F[:-2] + F[2:]) / 2, axis=2)
    pop = float(np.quantile(j, 0.9995, axis=1).max())  # between two screens, 1/60 s apart
    hits = [t for t in [d.get("ball", {}).get("at")] if t is not None] + [
        t for t, n, *_ in d.get("cues") or [] if n == "hit" and "touch" in d
    ]
    calm = (
        np.all([np.abs(np.arange(1, len(j) + 1) / 60 - t) > 0.3 for t in hits], axis=0)
        if hits
        else np.ones(len(j), bool)
    )
    still = float(
        np.quantile(j, 0.9995, axis=1)[calm].max()
    )  # away from the hit nothing should be that sudden
    if (
        name == "swimming"
    ):  # the first swimmer's legs lay still. Each foot has to travel up and down at least 30 cm, three times a stroke, one leg against the other
        K = [np.array(d["touch"]["foot." + s]["at"])[d["ready"] : d["finish"] + 1, 1] for s in "LR"]
        ups = [int((np.diff(np.sign(k - k.mean())) > 0).sum()) for k in K]
        far = min(np.ptp(k) for k in K)
        each = float(np.corrcoef(*K)[0, 1])
        if far < 30 or min(ups) < 2 or max(ups) > 4 or each > -0.5:
            bad.append(f"the legs do not kick: they travel {far:.0f} cm, {ups} times, together {each:.1f}")
    if still > LIMIT.get(name, 1.6):
        i_ = int(np.where(calm, np.quantile(j, 0.9995, axis=1), 0).argmax())
        v_ = int(j[i_].argmax())
        bad.append(
            f"something jumps {still:.1f} cm between two frames while he is moving calmly ({N[Z[v_]] if Z[v_] < len(N) else 'skin'} at {F[i_ + 1][v_].round().astype(int).tolist()}, {(i_ + 1) / 60:.2f} s in)"
        )
    if pop > 5.5:
        bad.append(
            f"something jumps {pop:.1f} cm between two frames, {int(np.quantile(j, 0.9995, axis=1).argmax()) / 60:.2f} s in"
        )
    wob = np.quantile(np.linalg.norm(X[1:-1] - (X[:-2] + X[2:]) / 2, axis=2), 0.5, axis=1)
    w_ = float(wob.max())  # the whole of him thrown off his path for one moment
    if w_ > 9:
        bad.append(f"he jumps {w_:.0f} cm off his path at moment {int(wob.argmax()) + 1}")
    end = (
        X[-1] - X[a] if not d.get("gym") else at(X, a + W[-1]) - at(X, a + W[0])
    )  # a lift plays the same moments up and down
    if np.abs(end).max() > 1.0:
        bad.append(f"does not come back to where the movement starts: {np.abs(end).max():.1f} cm off")
    slide = 0
    if not d["loop"]:
        for s, f in FOOT.items():
            c = F[:, f].mean(1)
            down = F[:, f, 1].min(1) < 1.0
            flat = F[:, f, 1].max(1) < 11
            u = np.linalg.norm(np.diff(c[:, [0, 2]], axis=0), axis=1)
            q = down[1:] & down[:-1] & flat[1:] & flat[:-1]
            run = 0
            far = 0
            for i, on in enumerate(q):
                run = run + u[i] if on else 0
                far = max(far, run)
            slide = max(slide, far)
        if slide > 26:
            bad.append(f"a flat foot slides {slide:.0f} cm")
    gap = under = None
    if d.get("tool"):
        H = np.array(d["hold"])
        L = {"golf": 108, "badminton": 67, "tennis": 68, "baseball": 84}[d["tool"]]
        o = H[:, :3]
        y = H[:, 3:6] - o
        y /= np.linalg.norm(y, axis=1, keepdims=True)
        use = range(a, len(X))
        P = np.stack([o + y * q for q in np.linspace(30, L, 24)], 1)
        gap = min(np.linalg.norm(X[i][HEAD].mean(0) - P[i], axis=1).min() for i in use)
        under = float((o + y * L)[a:, 1].min())
        if gap < 12.5:
            g_ = [np.linalg.norm(X[i][HEAD].mean(0) - P[i], axis=1).min() for i in range(len(X))]
            bad.append(
                f"the {d['tool']} stick goes through his head ({gap:.0f} cm from its middle) at moments {[i for i in use if g_[i] < 12.5]}"
            )
        thru = [
            i for i in range(max(1, int(a * 0.45)), len(X)) if sum(pierced(X[i], *stick(H[i], L, d["tool"])))
        ]
        if thru:
            bad.append(f"the {d['tool']} stick goes through his body at moments {thru}")
        if under < -1.5:
            bad.append(f"the end of the stick is {-under:.1f} cm under the floor")
    if d.get("tool") == "baseball":  # the bat really meets the ball
        k = a + float(W[min(len(W) - 1, round(d["ball"]["at"] * 60))])
        q = np.array(d["hold"])
        q = at(q, k)
        y = q[3:6] - q[:3]
        y /= np.linalg.norm(y)
        r = np.array(d["ball"]["point"]) - q[:3]
        o = float(np.linalg.norm(r - y * (r @ y)))
        if_ = r @ y
        if o > 9 or not 55 < if_ < 84:
            bad.append(f"the bat misses the ball: {o:.0f} cm off its middle, {if_:.0f} cm along it")
    if d.get("gym"):
        import lifts

        bad += lifts.check(X, d) + lifts.shown(name, X, d, sys.modules[__name__])
    if d.get("bag"):  # every blow lands, and nothing but what is hitting goes into the bag
        bx, bz = d["bag"]
        T = {q: np.array(o["at"]) for q, o in d["touch"].items()}
        r = {q: o["r"] for q, o in d["touch"].items()}
        near = {
            q: min(np.hypot(p[0] - bx, p[2] - bz) for p in v[a : b + 1]) - 18 - r[q] for q, v in T.items()
        }
        bad += [f"{q} never reaches the bag ({v:.0f} cm short)" for q, v in near.items() if v > 0] + [
            f"{q} goes {-v:.0f} cm into the bag" for q, v in near.items() if v < -20
        ]
        for i in range(a, b + 1):
            free = np.ones(V, bool)
            for q, v in T.items():
                free &= np.linalg.norm(X[i] - v[i], axis=1) > r[q] + 16
            x = X[i][free & (X[i][:, 1] > 66) & (X[i][:, 1] < 190)]
            deep = 18 - np.hypot(x[:, 0] - bx, x[:, 2] - bz).min()
            if deep > 4:
                bad.append(f"his body goes {deep:.0f} cm into the bag at moment {i}")
                break
    if name == "volleyball":  # over the net and never into it
        w_y = np.arctan2(d["ball"]["out"][0], d["ball"]["out"][2])
        p = np.array(d["ball"]["point"])
        f_ = np.array([np.sin(w_y), 0, np.cos(w_y)])
        net = p @ f_ + 105
        ahead = max(float((x[x[:, 1] > 143] @ f_).max()) for x in X[a:] if (x[:, 1] > 143).any())
        foot_ = max(float((x[x[:, 1] < 20] @ f_).max()) for x in X[a:] if (x[:, 1] < 20).any())
        if ahead > net - 4:
            bad.append(f"he goes {ahead - net:.0f} cm through the net")
        if foot_ > net:
            bad.append(f"his foot lands {foot_ - net:.0f} cm past the net")
        if p[1] < 258:
            bad.append(f"he meets the ball only {p[1]:.0f} cm up, under a 243 cm net")
        print("  net", round(net), "furthest", round(ahead), "foot", round(foot_), "ball", p[1])
    if name == "gridiron":
        m = crash()
        bad += [
            f"{p} pass {-g:.0f} cm into each other, {t:.2f} s in ({x} and {y})"
            for p, t, g, x, y in m
            if g < -9
        ] + (
            [
                "the runner never really touches " + p
                for p in {q[0] for q in m if "runner" in q[0]}
                if min(q[2] for q in m if q[0] == p) > 1
            ]
        )
    return bad, dict(
        stretch=f"{worst[1]} {worst[2]:.2f}x",
        pop=round(pop, 1),
        calm=round(still, 2),
        path=round(w_, 1),
        lowest=round(float(low.min()), 1),
        slide=round(float(slide)),
        head=gap and round(float(gap)),
        tip=under and round(under, 1),
    )


if __name__ == "__main__":
    want = [a for a in sys.argv[1:] if a != "selftest"] or sorted(
        p.stem for p in M.glob("*.json") if p.stem != "pulldown_keys"
    )
    faults = 0
    for k in want:
        X, d = load(k)
        bad, info = check(k, X, d)
        faults += len(bad)
        print(f"{k}: {len(X)} moments, {len(bad)} faults", info)
        [print("  BAD", b) for b in bad[:8]]
    if "selftest" in sys.argv:  # each fault made on purpose must be noticed
        k = "golf" if "golf" in want else want[0]
        X, d = load(k)
        q = np.unique(TR[Z == N.index("lats")])
        B = X.copy()
        c = B[20][q].mean(0)
        B[20][q] = c + 1.35 * (B[20][q] - c)
        J = X.copy()
        J[24] += [0, 0, 40]
        U = X.copy()
        U[:, :, 1] -= 4
        O = X.copy()
        O[0] += 3
        E = X.copy()
        E[-1] += 3
        HB = json.loads(json.dumps(d))
        i = d["ready"] + 6
        hd = X[i][HEAD].mean(0)
        HC = json.loads(json.dumps(d))
        if d.get("tool"):
            h_ = HB["hold"][i]
            dr = hd - np.array(h_[:3])
            h_[3:6] = (np.array(h_[:3]) + dr / np.linalg.norm(dr) * 60).tolist()
            g_ = HC["hold"][i]
            dc = X[i][np.unique(TR[Z == N.index("abs")])].mean(0)
            w_ = np.array([0.6, 0.1, 0.8])
            g_[:3] = (dc + w_ * 60).tolist()
            g_[3:6] = (dc + w_).tolist()
            g_[6:9] = (
                dc + w_ * 60 + [0, 20, 0]
            ).tolist()  # held out in front of his stomach and pointed straight at it
        miss = [
            n_
            for n_, (x, e, w) in dict(
                balloon=(B, d, "changes size"),
                jump=(J, d, "jumps"),
                floor=(U, d, "under the floor"),
                start=(O, d, "does not start"),
                end=(E, d, "does not come back"),
                **(
                    dict(head=(X, HB, "through his head"), body=(X, HC, "through his body"))
                    if d.get("tool")
                    else {}
                ),
            ).items()
            if not any(w in b for b in check(k, x, e)[0])
        ]
        print(
            "selftest:",
            "every fault made on purpose was noticed" if not miss else f"BAD did not notice {miss}",
        )
        faults += len(miss)

        # the same for lifts: a seat or bench too low or too high, a bar that tips, feet off the floor
        def low(name, dy, word, kind="gear", skin=0):
            X, d = load(name)
            X = X.copy()
            X[d["ready"] :, :, 1] += skin
            for g in d["gear"]:
                if g["kind"] in ("machine", "seat"):
                    c = "height" if "height" in g else "seat"
                    g[c] = g[c] + dy
                elif g["kind"] == "bench":
                    g["seat"] = [g["seat"][0], g["seat"][1] + dy, g["seat"][2]]
            import lifts

            return any(word in b for b in lifts.check(X, d))

        T = {
            "a seat 5 cm too low": low("leg-extension", -5, "hovers"),
            "a seat 9 cm too high": low("leg-extension", 9, "sinks"),
            "a bench 8 cm too low": low("dumbbell-bench-press", -8, "hovers"),
            "a bench 9 cm too high": low("dumbbell-bench-press", 9, "sinks"),
            "feet 4 cm off the floor": low("back-squat", 0, "floats", skin=4),
        }
        gone = [k for k, v in T.items() if not v]
        print(
            "selftest of lifts:", "every fault made on purpose was noticed" if not gone else f"MISSED {gone}"
        )
        faults += len(gone)
    sys.exit(bool(faults))
