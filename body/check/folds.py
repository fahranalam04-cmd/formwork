"""python body/check/folds.py [move ...]      does any muscle fold in on itself?

He is made of flat plates. Two plates of one muscle that share an edge should bulge outward, or lie as they do when he stands.
In the first chest fly the plates turned inward as his arms closed, and the chest looked creased like paper.

For every moment: how far each shared edge bends inward past the way it lies at rest (12 degrees are free), weighted by the size of the plates.
That gives one number a muscle: the average inward bend. LIMIT is what still looks right in pictures; HARD holds the few movements that are
allowed more, each looked at one by one, with the reason beside it.

Only chest and shoulders are held to it. On the back a plate slides under the one above it, as the muscles there do; when they were forced
apart as well, a crease ran across his back and the wing swelled to 1.5 times its size. So the back has a rule of its own: GROW."""

import sys, os, json, pathlib, numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1] / "assets"
M = pathlib.Path(os.environ.get("MOVES", ROOT / "poly/medium/moves"))
NAMES = "chest front-delt side-delt rear-delt biceps triceps forearms abs obliques lats traps upper-back lower-back glutes quads adductors hamstrings calves shins neck serratus outer-hip".split()
FREE = 12
LIMIT = dict(chest=10)
HARD = {
    (
        "dead-bug",
        "chest",
    ): 16,  # one arm stretched past his head as he lies there: the outer strip of the chest goes up with it (looked at from the side the page shows)
    ("golf", "chest"): 12,
    ("climbing", "chest"): 11,
}  # one arm across the body, for a tenth of a second; hidden behind that arm
GROW = dict(lats=1.35)  # how much larger than standing a muscle may get: 1.27 is the most in a clean movement
z = np.load(ROOT / "figure/poly_medium_all.npz", allow_pickle=True)
F, kind = [np.asarray(p, int) for p in z["F"]], z["kind"].astype(int)
NAMES += [f"part {i}" for i in range(len(NAMES), kind.max() + 1)]  # head, hands, feet, shorts
same = np.unique(np.round(z["src"], 3), axis=0, return_inverse=True)[1].ravel()
edges = {}
for f, p in enumerate(F):
    if kind[f] >= 0:
        for a, b in zip(p, np.roll(p, -1)):
            edges.setdefault(tuple(sorted((same[a], same[b]))), []).append(f)
PAIRS = np.array([v for v in edges.values() if len(v) == 2 and v[0] != v[1] and kind[v[0]] == kind[v[1]]])
A, B = PAIRS.T
K = kind[A]
most = max(map(len, F))
PAD = np.array([[*p, *[p[-1]] * (most - len(p))] for p in F])
COUNT = np.array([len(p) for p in F])
REAL = np.arange(most)[None, :, None] < COUNT[:, None, None]


def bend(X):
    """the angle at every shared edge (+ bulges out, - folds in), the size of each plate, and where it is"""
    Q = X[PAD]
    mid = (Q * REAL).sum(1) / COUNT[:, None]
    q = Q - mid[:, None]
    n = np.cross(q, np.roll(q, -1, 1)).sum(1)
    size = np.linalg.norm(n, axis=1)
    n /= np.maximum(size, 1e-9)[:, None]
    way = mid[B] - mid[A]
    side = np.sign((n[B] * way).sum(1) - (n[A] * way).sum(1))
    return np.degrees(np.arccos(np.clip((n[A] * n[B]).sum(1), -1, 1))) * side, size / 2, mid


REST, SIZE, _ = bend(np.load(M / "stand.npy").astype(float))
W = np.minimum(SIZE[A], SIZE[B])


def load(name):
    d = json.load(open(M / f"{name}.json"))
    return np.fromfile(M / f"{name}.bin", np.int16).reshape(d["keys"], -1, 3) / 64.0


def folding(X):
    """for each muscle: (score, moment, worst edge in degrees, where)"""
    worst = {}
    for i, x in enumerate(X):
        t, _, mid = bend(x)
        deep = np.maximum(np.minimum(REST, 0) - t - FREE, 0) * W
        for q in np.unique(K):
            on = K == q
            s = deep[on].sum() / W[on].sum()
            if s > worst.get(q, (-1,))[0]:
                j = np.argmax(deep[on])
                worst[q] = s, i, float(t[on][j]), mid[A][on][j].round().astype(int).tolist()
    return {NAMES[q]: v for q, v in worst.items()}


def grown(X):
    return {
        m: max(
            (
                (bend(x)[1][kind == NAMES.index(m)].sum() / SIZE[kind == NAMES.index(m)].sum(), i)
                for i, x in enumerate(X)
            )
        )
        for m in GROW
    }


if __name__ == "__main__":
    a = sys.argv[1:]
    show = "show" in a
    want = [n for n in a if n not in ("show", "selftest")] or (
        [] if a == ["selftest"] else sorted(p.stem for p in M.glob("*.json") if p.stem != "pulldown_keys")
    )
    bad = 0
    table = []
    for name in want:
        X = load(name)
        for muscle, (s, i) in grown(X).items():
            if s > GROW[muscle]:
                bad += 1
                print(
                    f"BAD {name}: the {muscle} swell to {s:.2f} times their size (limit {GROW[muscle]}), moment {i}"
                )
        for muscle, (s, i, t, at) in folding(X).items():
            top = HARD.get((name, muscle), LIMIT.get(muscle))
            table.append((s, name, muscle, i, t, at))
            if top is not None and s > top:
                bad += 1
                print(
                    f"BAD {name}: the {muscle} folds in, {s:.1f} (limit {top}), moment {i}, worst edge {t:.0f} degrees at {at}"
                )
    for s, name, muscle, i, t, at in sorted(table, reverse=True)[: 60 if show else 0]:
        print(f"{s:5.1f}  {name:26s}{muscle:12s} moment {i:3d}  worst edge {t:.0f} degrees at {at}")
    if "selftest" in a:  # the first chest fly, as he saw it, must still be caught
        s = folding(np.load(pathlib.Path(__file__).parent / "first_fly.npz")["X"] / 64.0)["chest"][0]
        if s <= LIMIT["chest"] * 1.5:
            bad += 1
            print(f"BAD the first chest fly scores only {s:.1f}")
        else:
            print(f"ok  the first chest fly is still caught: {s:.1f}, limit {LIMIT['chest']}")
        s = grown(np.load(pathlib.Path(__file__).parent / "creased_back.npz")["X"] / 64.0)["lats"][0]
        if s <= GROW["lats"]:
            bad += 1
            print(f"BAD the creased back grows only {s:.2f} times")
        else:
            print(f"ok  the creased back is caught: {s:.2f} times its size, limit {GROW['lats']}")
    print(f"{len(want)} movements, {bad} folded or swollen")
    sys.exit(bool(bad))
