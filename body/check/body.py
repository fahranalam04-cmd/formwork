"""Does his body behave like a body? Every rule here is a mistake that once reached the owner.
python body/check/body.py           -> checks the figure
python body/check/body.py selftest  -> checks the checks: each one is fed a body it must reject and a body it must accept"""

import json, sys, pathlib, numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import proportions as P

FIG = P.FIG
POSES = ["sit_0.3", "sit_0.6", "pulldown_0", "pulldown_0.4", "pulldown_1", "climb_0", "climb_1"]
LIMIT = dict(volume=0.12, middle=1.35, worst=1.9, bone=1.06, ribs=0.04, step=9.0)


# muscle keeps its volume; a lat reaches roughly a third longer with the arms up (our own reading of fibre studies, to be confirmed); bone does not stretch at all; the ribcage keeps its width
class Shape:
    def __init__(self, F, group, names):
        self.parts = {}
        for i, k in enumerate(names):
            f = F[(group[F] == i).all(1)]
            if len(f) < 50:
                continue
            u, c = np.unique(
                np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1),
                axis=0,
                return_counts=True,
            )
            self.parts[k] = (f, u, bool((c == 1).mean() < 0.0005))

    def compare(self, S, T):
        out = {}
        for k, (f, u, closed) in self.parts.items():
            vol = lambda V: abs(
                np.einsum(
                    "ij,ij->i",
                    V[f[:, 0]] - V[f[0, 0]],
                    np.cross(V[f[:, 1]] - V[f[0, 0]], V[f[:, 2]] - V[f[0, 0]]),
                ).sum()
            )
            l = np.linalg.norm(T[u[:, 0]] - T[u[:, 1]], axis=1) / np.maximum(
                np.linalg.norm(S[u[:, 0]] - S[u[:, 1]], axis=1), 1e-6
            )
            out[k] = (vol(T) / vol(S) if closed else None, float(np.median(l)), float(np.percentile(l, 95)))
        return out


def faults(cmp):
    bad = []
    for k, (v, mid, worst) in cmp.items():
        if k in ("skin", "deep"):
            continue
        if k == "bone":
            if worst > LIMIT["bone"]:
                bad.append(f"bones stretch {worst:.2f}x")
            continue
        if v is not None and abs(v - 1) > LIMIT["volume"]:
            bad.append(f"{k} changes size to {100 * v:.0f}%")
        if mid > LIMIT["middle"] or worst > LIMIT["worst"]:
            bad.append(f"{k} stretches {mid:.2f}x (worst parts {worst:.1f}x)")
    return bad


def check():
    d = np.load(FIG / "figure.npz")
    K = json.load(open(FIG / "kinds.json"))
    L = lambda n: np.fromfile(FIG / f"{n}.v.bin", np.float32).reshape(-1, 3).astype(float)
    S = Shape(d["F"], d["kind"].astype(int), K)
    A = L("stand_hero")
    total = 0
    for n in POSES:
        b = faults(S.compare(A, L(n)))
        total += len(b)
        print(
            ("FAIL " if b else "pass ") + f"{n:13}",
            "; ".join(b[:6]) + (f" ... and {len(b) - 6} more" if len(b) > 6 else ""),
        )
    for a in ("sit", "pulldown", "climb"):
        N = [n for n in [f"{a}_{t / 20:g}" for t in range(21)] if (FIG / f"{n}.v.bin").exists()]
        J = [
            np.linalg.norm(L(q) - L(p), axis=1).max()
            / ((float(q.split("_")[1]) - float(p.split("_")[1])) * 10)
            for p, q in zip(N, N[1:])
        ]
        r = max(J) / np.median(J)
        ok = r < 3
        total += not ok
        print(("pass " if ok else "FAIL ") + f"{a}: busiest step is {r:.1f}x the usual one")
    z = P.judge(P.measure(*P.figure()), say=False)
    b = [f"{k} {v:+.1f}" for k, v in z.items() if abs(v) > 2.5]
    total += len(b)
    print(("FAIL " if b else "pass ") + "proportions   ", "; ".join(b))
    return total


def dummy(**change):
    """A made-up man built from ovals, whose measurements are exactly the survey's averages. `change` multiplies chosen ones."""
    A, _ = P.men()
    H = 178.0
    a = {k: float((v / A["stature"]).mean() * H) for k, v in A.items() if k != "stature"}
    for k, v in change.items():
        a[k] *= v
    t = np.linspace(0, 2 * np.pi, 72, endpoint=False)

    def oval(c, girth, wide=None):  # points of an oval with this girth (and width, if given)
        lo, hi = 1.0, 80.0
        w = wide or girth / np.pi
        for _ in range(30):
            m = (lo + hi) / 2
            e, f = w / 2, m / 2
            lo, hi = (
                (m, hi) if np.pi * (3 * (e + f) - np.sqrt((3 * e + f) * (e + 3 * f))) < girth else (lo, m)
            )
        return np.stack([c[0] + w / 2 * np.cos(t), np.full(72, c[1]), c[2] + lo / 2 * np.sin(t)], 1)

    sh = np.array([a["bideltoidbreadth"] / 2 - 5, a["acromialheight"] - 3.2, 0])
    el = sh - [0, a["shoulderelbowlength"] - 5.8, 0]
    wr = el - [0, a["radialestylionlength"], 0]
    hip = np.array([8.5, a["trochanterionheight"], 0])
    kn = np.array([8.5, a["kneeheightmidpatella"], 0])
    an = np.array([8.5, 8, 0])
    V, part = [], []
    put = lambda Q, k: (V.append(Q), part.extend([k] * len(Q)))
    wide = np.ptp(
        oval([0, 0, 0], a["chestcircumference"], a["chestdepth"])[:, 2]
    )  # how wide a chest of this girth and depth must be
    for y in np.arange(hip[1] - 10, sh[1] + 1, 0.5):
        k = np.clip((y - hip[1] - 12) / 14, 0, 1)
        put(
            oval(
                [0, y, 0],
                a["waistcircumference"] * (1 - k) + a["chestcircumference"] * k,
                a["waistbreadth"] * (1 - k) + wide * k,
            ),
            0,
        )
    for y in np.arange(sh[1] + 1, H - 21, 0.5):
        put(oval([0, y, 0], a["neckcircumference"]), 0)
    for y in np.arange(H - 21, H + 0.1, 0.5):
        e = np.sqrt(max(1e-4, 1 - max(0, (y - H + 7) / 7) ** 2))
        put(
            np.stack(
                [a["headbreadth"] / 2 * np.cos(t) * e, np.full(72, y), a["headlength"] / 2 * np.sin(t) * e], 1
            ),
            3,
        )
    for s in (1, -1):
        for y in np.arange(wr[1] - 18, sh[1], 0.5):
            k = (sh[1] - y) / (sh[1] - el[1])
            put(
                oval(
                    [s * sh[0], y, 0],
                    31.4
                    if k < 0.3
                    else a["bicepscircumferenceflexed"] / 1.08
                    if k < 1
                    else a["forearmcircumferenceflexed"] / 1.04,
                ),
                1 if s > 0 else 4,
            )
        for y in np.arange(0, hip[1] + 2, 0.5):
            put(
                oval(
                    [s * (a["hipbreadth"] / 2 - a["thighcircumference"] / np.pi / 2), y, 0],
                    a["thighcircumference"] if y > kn[1] + 3 else a["calfcircumference"],
                ),
                2 if s > 0 else 5,
            )
    V, part = np.concatenate(V), np.array(part)
    x = a["hipbreadth"] / 2 - a["thighcircumference"] / np.pi / 2
    hip[0] = kn[0] = an[0] = x
    return (
        V,
        dict(shoulder=sh, elbow=el, wrist=wr, hip=hip, knee=kn, ankle=an),
        part == 1,
        part == 2,
        part == 0,
        part == 3,
        (part == 2) | (part == 5),
    )


def selftest():
    import trimesh

    n = bad = 0

    def must(ok, what):
        nonlocal n, bad
        n += 1
        bad += not ok
        print(("pass " if ok else "FAIL ") + what)

    m = trimesh.creation.capsule(height=20, radius=3, count=[32, 32])
    V, F = np.asarray(m.vertices), np.asarray(m.faces)
    g = np.zeros(len(V), int)
    S = Shape(F, g, ["lats"])
    B = Shape(F, g, ["bone"])
    R = trimesh.transformations.rotation_matrix(1.1, [1, 2, 3])[:3, :3]
    must(not faults(S.compare(V, V @ R.T + 40)), "a muscle that only moves and turns is accepted")
    must(
        not faults(S.compare(V, V * [1 / np.sqrt(1.2), 1 / np.sqrt(1.2), 1.2])),
        "a muscle that gets 20% longer and thinner is accepted",
    )
    must(bool(faults(S.compare(V, V * 1.12))), "a muscle that balloons is caught")
    must(
        bool(faults(S.compare(V, V * [0.55, 0.55, 3.3]))),
        "a muscle pulled like chewing gum is caught, though its volume is right",
    )
    must(bool(faults(B.compare(V, V * [1, 1, 1.15]))), "a bone that stretches is caught")
    o = Shape(F[:-400], g, ["lats"]).parts["lats"][2]
    must(not o, "an open sheet is recognised, so its volume is never quoted")
    z = P.judge(P.measure(*dummy()), say=False)
    off = {k: round(v, 1) for k, v in z.items() if abs(v) > 1.2}
    must(not off, f"an exactly average man is accepted {off or ''}")
    for k, f in (
        ("shoulderelbowlength", 0.88),
        ("radialestylionlength", 0.85),
        ("neckcircumference", 1.2),
        ("headlength", 1.15),
        ("hipbreadth", 1.15),
        ("waistcircumference", 1.2),
        ("calfcircumference", 1.25),
    ):
        z = P.judge(P.measure(*dummy(**{k: f})), say=False)
        must(abs(z[k]) > 2.2, f"a man whose {k} is {f:g}x normal is caught ({z[k]:+.1f})")
    return bad


if __name__ == "__main__":
    r = selftest() if "selftest" in sys.argv else check()
    print(f"\n{'PASS' if not r else f'FAIL {r}'}")
    sys.exit(bool(r))
