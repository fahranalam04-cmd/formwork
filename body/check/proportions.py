"""Measures a standing body the way the US Army's 2012 survey (ANSUR II, 4,082 men, public domain) measured real ones, and says how unusual each measurement is.
python body/check/proportions.py            -> checks the figure in stand_hero
The comparison group is the survey's lean, broad-chested men, because the figure is meant to be one of them."""

import csv, functools, json, sys, pathlib, numpy as np
from scipy.spatial import ConvexHull

ROOT = pathlib.Path(__file__).resolve().parents[2]
FIG = ROOT / "body/assets/figure"


@functools.lru_cache(1)
def men():
    with open(ROOT / "body/assets/reference/ansur2/male.csv", encoding="latin-1") as f:
        R = list(csv.DictReader(f))
    A = {
        k: np.array([float(r[k]) for r in R]) / 10
        for k in R[0]
        if k not in ("subjectid",) and R[0][k].replace(".", "").isdigit()
    }
    ratio, belly = A["chestcircumference"] / A["waistcircumference"], A["waistcircumference"] / A["stature"]
    fit = (ratio > 1.2) & (belly < 0.47)
    return {k: v[fit] for k, v in A.items()}, int(fit.sum())


def tape(P):  # a tape measure pulled round a slice
    if len(P) < 8:
        return np.nan
    h = ConvexHull(P)
    Q = P[h.vertices]
    return np.linalg.norm(Q - np.roll(Q, 1, 0), axis=1).sum()


def slab(V, y, t=0.6):
    return V[np.abs(V[:, 1] - y) < t]


def round_limb(V, a, b, lo, hi, big=True):  # largest girth round a limb between two joints
    u = (b - a) / np.linalg.norm(b - a)
    L = np.linalg.norm(b - a)
    e = np.cross(u, [0, 0, 1.0])
    e /= np.linalg.norm(e)
    f = np.cross(u, e)
    s = (V - a) @ u
    g = []
    for t in np.linspace(lo, hi, 12):
        P = V[np.abs(s - t * L) < 0.5]
        P = P[np.hypot((P - a) @ e, (P - a) @ f) < 12]
        g.append(tape(np.stack([(P - a) @ e, (P - a) @ f], 1)))
    return np.nanmax(g) if big else np.nanmin(g)


def measure(V, J, arm, leg, trunk, head, legs=None):
    """V points, J joints (cm, y up, faces +z); arm/leg/trunk/head: masks (left side for limbs)."""
    m = {}
    top, low = V[:, 1].max(), V[:, 1].min()
    m["stature"] = top - low
    T = V[trunk]
    sh, el, wr, hip, kn, an = (
        np.array(J[k], float) for k in ("shoulder", "elbow", "wrist", "hip", "knee", "ankle")
    )
    y = lambda v: v - low
    m["biacromialbreadth"] = None
    bd = V[(arm | trunk) & (np.abs(V[:, 1] - (sh[1] - 4)) < 6)]
    m["bideltoidbreadth"] = 2 * np.abs(bd[:, 0]).max()
    c = T[np.abs(T[:, 1] - (sh[1] - 11)) < 0.6]
    m["chestdepth"] = np.ptp(c[:, 2])
    m["chestcircumference"] = tape(c[:, [0, 2]])
    ys = np.linspace(hip[1] + 8, sh[1] - 22, 24)
    W = [tape(slab(T, h)[:, [0, 2]]) for h in ys]
    i = int(np.nanargmin(W))
    m["waistcircumference"] = W[i]
    m["waistbreadth"] = np.ptp(slab(T, ys[i])[:, 0])
    LT = V[trunk | (leg if legs is None else legs)]
    H = [
        np.ptp(LT[np.abs(LT[:, 1] - h) < 0.6][:, 0])
        if (LT[np.abs(LT[:, 1] - h) < 0.6][:, 0] < 0).any()
        else 0
        for h in np.linspace(hip[1] - 8, hip[1] + 6, 10)
    ]
    m["hipbreadth"] = max(H)
    m["kneeheightmidpatella"] = y(kn[1])
    m["shoulderelbowlength"] = np.linalg.norm(sh - el) + 3.2 + 2.6
    m["radialestylionlength"] = np.linalg.norm(wr - el)
    m["acromialheight"] = y(sh[1]) + 3.2
    Lg, Ar = V[leg], V[arm]
    m["thighcircumference"] = round_limb(Lg, hip, kn, 0.22, 0.4)
    m["calfcircumference"] = round_limb(Lg, kn, an, 0.15, 0.5)
    m["bicepscircumferenceflexed"] = round_limb(Ar, sh, el, 0.45, 0.85) * 1.08
    m["forearmcircumferenceflexed"] = round_limb(Ar, el, wr, 0.05, 0.35) * 1.04
    h = V[head]
    h = h[h[:, 1] > top - 14]
    m["headbreadth"] = np.ptp(h[(np.abs(h[:, 1] - (top - 7)) < 3)][:, 0])
    m["headlength"] = np.ptp(h[:, 2])
    n = V[trunk & (np.abs(V[:, 0]) < 9)]
    N = [tape(slab(n, v)[:, [0, 2]]) for v in np.linspace(sh[1] + 6, top - 23, 10)]
    m["neckcircumference"] = np.nanmin(N)
    return {k: float(v) for k, v in m.items() if v is not None}


def judge(m, say=True):
    A, n = men()
    s = m["stature"]
    out = {}
    if say:
        print(
            f"compared with {n} lean, broad-chested men; everything scaled to height\n{'measure':28}{'him':>7}{'typical':>9}{'spread':>8}{'off by':>8}"
        )
    for k, v in m.items():
        if k == "stature" or k not in A:
            continue
        r = A[k] / A["stature"] * 100
        z = (v / s * 100 - r.mean()) / r.std()
        out[k] = z
        if say:
            print(
                f"{k:28}{v / s * 100:7.1f}{r.mean():9.1f}{r.std():8.2f}{z:+8.1f}{'   <-- outside normal' if abs(z) > 2.5 else ''}"
            )
    return out


def figure(pose="stand_hero"):
    d = np.load(FIG / "figure.npz")
    K = json.load(open(FIG / "kinds.json"))
    V = np.fromfile(FIG / f"{pose}.v.bin", np.float32).reshape(-1, 3).astype(float)
    J = json.load(open(FIG / "poses.json"))[pose]["joints"]
    W = np.load(FIG / "weights.npz")["W"]
    sys.path.insert(0, str(ROOT / "body/character"))
    from skeleton import ORDER

    g = lambda *p: (
        W[
            :,
            [
                i
                for i, k in enumerate(ORDER)
                if k.startswith(p) and (p[0] in ("pelvis",) or not k.endswith(".R"))
            ],
        ].sum(1)
        > 0.5
    )
    key = lambda *c: next(J[k] for k in c if k in J)
    j = dict(
        shoulder=key("upper.L", "upper"),
        elbow=key("fore.L", "fore"),
        wrist=key("hand.L", "hand"),
        hip=key("thigh.L", "thigh"),
        knee=key("shank.L", "shank"),
        ankle=key("foot.L", "foot"),
    )
    arms = (
        W[
            :,
            [
                i
                for i, k in enumerate(ORDER)
                if k.startswith(
                    ("upper", "fore", "hand", "thumb", "index", "middle", "ring", "little", "pinky")
                )
            ],
        ].sum(1)
        > 0.5
    )
    legs = (
        W[:, [i for i, k in enumerate(ORDER) if k.startswith(("thigh", "shank", "foot", "toe"))]].sum(1) > 0.5
    )
    L = V[:, 0] > 0
    head = W[:, ORDER.index("head")] > 0.5
    trunkish = np.isin(
        d["kind"],
        [
            K.index(k)
            for k in (
                "chest",
                "lats",
                "serratus",
                "upper-back",
                "traps",
                "cuff",
                "obliques",
                "abs",
                "bone",
                "deep",
            )
            if k in K
        ],
    )
    arms &= ~trunkish
    return V, j, arms & L, legs & L, ~arms & ~legs & ~head, head, legs


def learned(
    model, coeffs, params
):  # the same measurements on Meta's MHR body, to test this ruler on a body whose proportions came from real scans
    import torch

    with torch.no_grad():
        V, S = model(coeffs, params, None)
    V, S = V[0].numpy().astype(float), S[0].numpy()
    r = np.load(ROOT / "body/assets/rig.npz", allow_pickle=True)
    N = [str(x) for x in r["joint_names"]]
    at = lambda n: S[N.index(n), :3].astype(float)
    d = np.load(ROOT / "body/assets/small.npz")
    W = np.zeros((len(V), len(N)))
    np.add.at(W, (np.arange(len(V))[:, None], d["skin_i"]), d["skin_w"])
    has = lambda *w: W[:, [i for i, k in enumerate(N) if any(x in k for x in w)]].sum(1) > 0.5
    arms, legs, head = (
        has("uparm", "lowarm", "wrist", "index", "middle", "ring", "pinky", "thumb"),
        has("upleg", "lowleg", "foot", "talocrural", "subtalar", "tarsal", "ball"),
        has("head", "jaw", "eye", "teeth", "tongue"),
    )
    L = V[:, 0] > 0
    return (
        V,
        dict(
            shoulder=at("l_uparm"),
            elbow=at("l_lowarm"),
            wrist=at("l_wrist"),
            hip=at("l_upleg"),
            knee=at("l_lowleg"),
            ankle=at("l_foot"),
        ),
        arms & L,
        legs & L,
        ~arms & ~legs & ~head,
        head,
        legs,
    )


if __name__ == "__main__":
    z = judge(measure(*figure(*sys.argv[1:2])))
    bad = [k for k, v in z.items() if abs(v) > 2.5]
    print("\n" + (f"FAIL {len(bad)} outside normal: " + ", ".join(bad) if bad else "PASS"))
    sys.exit(bool(bad))
