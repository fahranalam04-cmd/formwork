"""A volleyball spike, STAGED from two real recordings, because no free recording of a spike was found (docs/research/more-sports-motion.md).
Run-up, two-foot jump and landing: CMU 124_06 ("basketball lay-up"), mirrored so that the last two steps are a right-hander's.
Both arms and the turn of the trunk while he is in the air: Tennis-MoCap jarua_Remate (a smash, CC BY-SA 3.0). The open hand is ours."""

import numpy as np, mocap as mc, tennis
from mocap import sk, unit
from sports_moves import RAW, soft

A, OFF, HIT, B = 262, 368, 404, 500
D_HIT = 217  # he starts | leaves the floor | meets the ball | stands again (120 a second), and the hit in the smash (100 a second)
REACH, LIFT = (
    0.92,
    14.0,
)  # how far his arm is straightened at the hit, and how much higher than the lay-up he jumps (cm)
HIPS, TRUNK = 0.30, 0.50  # how much of the smash his hips and trunk take over
ARM = ("clav", "shoulder", "elbow", "wrist", "hand")
FAR = 0.42  # how much of his forward flight is taken away
TURN, DOWN = 0.22, 456  # how much of his spin in the air is kept, and when he is down


def straight(
    b,
):  # in the lay-up he spins half round in the air and lands with his back to the net. A spiker lands facing it
    v = b.P["hip.L"] - b.P["hip.R"]
    h = np.degrees(np.unwrap(np.arctan2(-v[:, 2], v[:, 0])))
    d = np.zeros(b.n)
    d[OFF:] = -(1 - TURN) * (h[np.minimum(np.arange(OFF, b.n), DOWN)] - h[OFF])
    print("he turned", round(h[DOWN] - h[OFF]), "degrees in the air, keeps", round(TURN * (h[DOWN] - h[OFF])))
    R = mc.ax(1, d)
    c = b.P["pelvis"][np.minimum(np.arange(b.n), DOWN)] * [1, 0, 1]
    from scipy.ndimage import gaussian_filter1d

    z = b.P["pelvis"][:, 2]
    far = np.zeros(b.n)
    far[OFF:] = FAR * (z[np.minimum(np.arange(OFF, b.n), DOWN)] - z[OFF])
    c0 = np.stack(
        [0 * far, 0 * far, gaussian_filter1d(far, 4)], 1
    )  # and he travels less in the air than a man running at a basket
    return mc.Clip(
        {k: np.einsum("nab,nb->na", R, x - c) + c - c0 for k, x in b.P.items()},
        {k: R @ x for k, x in b.G.items()},
        b.fps,
    )


def high(
    d, i, x, n
):  # a spiker meets the ball with a straighter arm than a man with a racket: around the hit the right arm reaches up
    return (
        turned(
            d,
            unit(np.array([-0.10, 1.0, 0.16 if n == "elbow" else 0.30])),
            REACH * np.exp(-(((i - HIT) / 11.0) ** 2)),
        )
        if x == "R" and n in ("elbow", "wrist")
        else d
    )


def turned(a, c, t):  # direction a brought part of the way to direction c
    x = np.cross(a, c)
    q = np.arctan2(np.linalg.norm(x), a @ c) * t
    e = unit(x) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0, 0])
    return a * np.cos(q) + np.cross(e, a) * np.sin(q)


def clip():
    b = (
        mc.amc(RAW / "cmu-asfamc/124_06.amc", RAW / "cmu-asfamc/124.asf")
        .smooth(12, wrist=16, hand=16, elbow=14)
        .flip()
    )
    go = b.P["pelvis"][HIT] - b.P["pelvis"][300]
    b = straight(b.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(go[0], go[2]))))))
    s = tennis.load("jarua_Remate").smooth(12, wrist=16, hand=16, elbow=14)
    v = s.P["wrist.R"][D_HIT + 3] - s.P["wrist.R"][D_HIT - 3]
    s = s.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(v[0], v[2])))))
    P = {k: v.copy() for k, v in b.P.items()}
    G = {k: v.copy() for k, v in b.G.items()}
    for i in range(
        b.n
    ):  # the arms keep the directions in space they had in the smash, turned so that both hit the same way
        w = float(soft(OFF + 2, OFF + 24, i) * (1 - soft(HIT + 24, HIT + 62, i)))
        if w <= 0:
            continue
        j = D_HIT + (i - HIT) * s.fps / b.fps
        q = int(j)
        u = j - q
        p = lambda k: s.P[k][q] * (1 - u) + s.P[k][q + 1] * u
        g = lambda k: sk.slerp(s.G[k][q], s.G[k][q + 1], u)
        Rp, Rc0 = b.G["pelvis"][i], b.G["chest"][i]
        G["pelvis"][i] = sk.slerp(Rp, g("pelvis"), w * HIPS)
        turn = G["pelvis"][i] @ Rp.T
        Rc = sk.slerp(turn @ Rc0, g("chest"), w * TRUNK)
        G["chest"][i] = Rc
        G["head"][i] = sk.slerp(Rc @ Rc0.T @ b.G["head"][i], g("head"), w * 0.5)
        T = Rc @ Rc0.T
        for k in ("chest", "neck", "head"):
            P[k][i] = P["pelvis"][i] + T @ (b.P[k][i] - b.P["pelvis"][i])
        for x in "LR":
            at = P["pelvis"][i] + T @ (b.P["clav." + x][i] - b.P["pelvis"][i])
            P["clav." + x][i] = at
            for m, n in zip(ARM, ARM[1:]):
                l = b.P[f"{n}.{x}"][i] - b.P[f"{m}.{x}"][i]
                at = at + turned(
                    T @ unit(l),
                    high(unit(p(f"{n}.{x}") - p(f"{m}.{x}")), i, x, n),
                    w * (0.5 if n == "shoulder" else 1),
                ) * np.linalg.norm(l)
                P[f"{n}.{x}"][i] = at
            for k in ("upper.", "fore.", "hand."):
                G[k + x][i] = sk.slerp(T @ b.G[k + x][i], g(k + x), w)
    s_ = np.clip((np.arange(b.n) - OFF) / (456 - OFF), 0, 1)
    up = np.stack([0 * s_, LIFT * 4 * s_ * (1 - s_), 0 * s_], 1)
    return mc.Clip({k: v + up for k, v in P.items()}, G, b.fps)


def hand(
    c,
):  # the open hand: it lies along the forearm, palm the way the straightening elbow drives it, and folds over at the wrist as the ball leaves
    H = {}
    for x, sg in (("L", 1), ("R", -1)):
        up, fo = unit(c.P["elbow." + x] - c.P["shoulder." + x]), unit(c.P["wrist." + x] - c.P["elbow." + x])
        h = np.cross(up, fo)
        push = -np.cross(h, fo)
        bend = np.linalg.norm(h, axis=1)
        H[x] = (fo, push, bend)
    return H
