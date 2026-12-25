"""Front crawl. From CMU 126_11 (one swimmer, on dry land): the arms, how they follow each other, and the roll of the shoulders.
Ours, because a man lying on a bench cannot do them: the depth of the pull, the bent arm over the water, the fuller roll, the kick, and the head that turns to breathe. Numbers: docs/research/front-crawl.md
Why: the butterfly that was here up to 23 December had still legs and a still head. "No one really swims like that.\""""

import numpy as np, mocap as mc
from mocap import sk, unit
from sports_moves import CMU, soft, full

A, T, M = 1496, 270, 30  # the most even stroke of the recording: its two ends are within a centimetre
ROLL, HIPS = 50.0, 25.0  # how far his shoulders and his hips turn to each side
KICKS, THIGH, KNEE = (
    3,
    (19.0, 7.0),
    (17.0, 15.0),
)  # of each leg to a stroke, six in all; how far his thigh points down, and how far his knee bends: the middle and the swing, in degrees
TURN, OUT = (
    82.0,
    (0.57, 0.69, 0.84, 0.95),
)  # how far from straight down his face turns to breathe, and when in the stroke: starts, out, starts back, down again


def ang(a, b):
    return np.degrees(np.arccos(np.clip((a * b).sum(-1), -1, 1)))


def about(v, a):
    return np.einsum("nab,nb->na", mc.ax(2, a), v)  # turned about the line he swims along


def toward(a, b, w):  # directions a brought part of the way to directions b
    x = np.cross(a, b)
    s = np.linalg.norm(x, axis=-1, keepdims=True)
    q = np.arctan2(s, (a * b).sum(-1, keepdims=True)) * np.reshape(w, (-1, 1))
    e = x / np.maximum(s, 1e-6)
    return a * np.cos(q) + np.cross(e, a) * np.sin(q)


def bump(t, a, b, c, d):
    return np.array([soft(a, b, x) * (1 - soft(c, d, x)) for x in t])


def clip():
    c = mc.amc(CMU / "126_11.amc", CMU / "126.asf").smooth(7)
    d = unit((c.P["neck"] - c.P["pelvis"]).mean(0) * [1, 0, 1])
    c = c.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(d[0], d[2])))))
    mid = c.P["pelvis"][A : A + T].mean(0) * [1, 0, 1]
    i = np.arange(A, A + T + 1)
    w = np.array([soft(0, 1, (x - (A + T - M)) / M) for x in i])
    P = {k: (x[i] * (1 - w)[:, None] + x[i - T] * w[:, None]) - mid for k, x in c.P.items()}
    G = {
        k: np.stack([sk.slerp(x[j], x[j - T], q) if q > 1e-3 else x[j] for j, q in zip(i, w)])
        for k, x in c.G.items()
    }
    n = len(i)
    t = np.arange(n) / T
    # the roll: the shape of his own, taken further. Everything above the hips turns with the shoulders, the hips follow by about half
    sh = np.degrees(np.arcsin(unit(P["shoulder.L"] - P["shoulder.R"])[:, 1]))
    hp = np.degrees(np.arcsin(unit(P["hip.L"] - P["hip.R"])[:, 1]))
    f = np.fft.rfft(sh[:-1])
    f[4:] = 0
    s = np.fft.irfft(f, T)
    s = np.r_[s, s[:1]]
    s = (s - s.mean()) / np.abs(s - s.mean()).max()
    more, less = ROLL * s - sh, HIPS * np.roll(s[:-1], 6)[np.arange(n) % T] - hp
    root, up = (
        P["pelvis"],
        [
            k
            for k in P
            if k.split(".")[0] in ("chest", "neck", "head", "clav", "shoulder", "elbow", "wrist", "hand")
        ],
    )
    for k in up:
        P[k] = root + about(P[k] - root, more)
    for k in ("chest", "head", *(f"{b}.{x}" for b in ("clav", "upper", "fore", "hand") for x in "LR")):
        G[k] = mc.ax(2, more) @ G[k]
    G["pelvis"] = mc.ax(2, less) @ G["pelvis"]
    for x in "LR":
        P["hip." + x] = root + about(P["hip." + x] - root, less)
    # the arms, stage by stage. p runs from 0 (the hand goes in) to 1 over one stroke of that arm
    go_in = {}
    for x in "LR":
        z = (P["wrist." + x] - P["shoulder." + x])[:-1, 2]
        f = np.fft.rfft(z)
        f[4:] = 0
        go_in[x] = int(np.argmax(np.fft.irfft(f, T)))
    first = (go_in["L"] + ((go_in["R"] - go_in["L"]) % T - T / 2) / 2) % T
    go_in = dict(L=first, R=(first + T / 2) % T)
    beat = {x: np.pi / 2 - 2 * np.pi * KICKS * first / T + (np.pi if x == "L" else 0) for x in "LR"}
    ph = {}  # one hand goes in exactly half a stroke after the other, and as it does the opposite foot kicks down
    for x, sg in (("L", 1), ("R", -1)):
        p = ph[x] = ((np.arange(n) - go_in[x]) / T) % 1
        S = P["shoulder." + x]
        U, F = (unit(P[f"{b}.{x}"] - P[f"{a}.{x}"]) for a, b in (("shoulder", "elbow"), ("elbow", "wrist")))
        lu, lf = (
            np.linalg.norm(P[f"{b}.{x}"] - P[f"{a}.{x}"], axis=1).mean()
            for a, b in (("shoulder", "elbow"), ("elbow", "wrist"))
        )
        UP = [
            (0, 0.10, -0.10, 1),
            (0.20, 0.06, -0.16, 1),
            (0.34, 0.42, -0.42, 0.80),
            (0.46, 0.52, -0.80, 0.20),
            (0.58, 0.28, -0.55, -0.75),
            (0.66, 0.20, -0.02, -1),
            (0.76, 0.55, 0.62, -0.55),
            (0.86, 0.52, 0.66, 0.45),
            (0.94, 0.24, 0.24, 0.95),
        ]  # upper arm: (when, out to his side, up, ahead)
        FO = [
            (0, 0.02, -0.20, 1),
            (0.20, 0.02, -0.26, 1),
            (0.34, -0.10, -0.95, 0.42),
            (0.46, -0.42, -0.90, -0.10),
            (0.58, -0.10, -0.80, -0.62),
            (0.66, 0.06, -0.14, -1),
            (0.76, 0.22, -0.92, -0.30),
            (0.86, 0.06, -0.70, 0.72),
            (0.94, 0, -0.36, 0.94),
        ]  # forearm

        def path(K):
            q = np.array([r[0] for r in K])
            V = unit(np.array([r[1:] for r in K], float)) * [sg, 1, 1]
            from scipy.interpolate import CubicSpline

            c_ = CubicSpline(np.r_[q, 1], np.r_[V, V[:1]], bc_type="periodic")
            return unit(c_(p))

        U, F = toward(U, path(UP), np.full(n, 0.88)), toward(F, path(FO), np.full(n, 0.94))
        P["elbow." + x] = S + U * lu
        P["wrist." + x] = P["elbow." + x] + F * lf
        P["hand." + x] = P["wrist." + x] + F * lf * 0.3
    # the head: he looks straight down and a little ahead, however far the shoulders roll. Once a stroke his face turns to the right, out of the water, as that arm leaves it
    r = ph["R"]
    face = -TURN * bump(r, *OUT)
    base = np.stack([[1.0, 0, 0], [0, 0.26, 0.966], [0, -0.966, 0.26]], 1)
    lift = -15 * bump(r, OUT[0] - 0.02, OUT[1], OUT[2], OUT[3] + 0.02) + 5
    G["head"] = (
        mc.ax(0, lift) @ mc.ax(2, face + 0.10 * ROLL * s) @ base
    )  # the crown comes up a little with the breath and goes down again after it
    c = mc.Clip(P, G, c.fps)
    c.centre = np.zeros(3)
    c.free = False
    c.hips = HIPS * np.roll(s[:-1], 6)[np.arange(n) % T]
    c.beat = beat
    return c, ph, face, s


PALM = [
    (0, 0, -1, 0),
    (0.17, 0, -1, -0.15),
    (0.32, 0, -0.25, -1),
    (0.50, 0, -0.1, -1),
    (0.59, -0.1, 0.75, -0.6),
    (0.66, -0.7, 0.7, -0.1),
    (0.76, -0.5, 0.05, -0.85),
    (0.86, -0.1, -0.7, -0.7),
    (0.94, 0, -1, -0.3),
]  # which way the palm looks: down, then back against the water, up as the arm comes out behind him, in, and down again


def palm(p, sg):
    k = np.array([r[0] for r in PALM] + [1.0])
    V = unit(np.array([r[1:] for r in PALM] + [PALM[0][1:]], float))
    i = min(int(np.searchsorted(k, p, "right")) - 1, len(k) - 2)
    u = (p - k[i]) / (k[i + 1] - k[i])
    u = u * u * (3 - 2 * u)
    return unit(V[i] * (1 - u) + V[i + 1] * u) * [sg, 1, 1]


def leg(
    c, x, side
):  # which way his thigh and his shank point at this moment. The thigh leads, the bent knee follows and straightens as the foot whips down, and the leg comes up nearly straight
    w = 2 * np.pi * KICKS * x / T + c.beat[side]
    th = np.radians(THIGH[0] - THIGH[1] * np.cos(w + 0.9))
    kn = np.radians(KNEE[0] + KNEE[1] * np.cos(w + 0.15))
    R = mc.ax(2, np.array(0.5 * float(np.interp(x, np.arange(c.n), c.hips))))
    a = lambda q: R @ np.array([0, -np.sin(q), -np.cos(q)])
    return a(th), a(th - kn)


if __name__ == "__main__":
    c, ph, face, s = clip()
    print("face out", [round(float(x) / T, 2) for x in np.where(face < -45)[0][[0, -1]]])
    for x in "LR":
        w = c.P["wrist." + x] - c.P["shoulder." + x]
        e = 180 - ang(
            unit(c.P["elbow." + x] - c.P["shoulder." + x]), -unit(c.P["wrist." + x] - c.P["elbow." + x])
        )
        print(
            x,
            "in at",
            round(int(np.argmin(ph[x])) / T, 2),
            "wrist deepest",
            w[:, 1].min().round(),
            "highest",
            w[:, 1].max().round(),
            "bend",
            e.min().round(),
            e.max().round(),
        )
