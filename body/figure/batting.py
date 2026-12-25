"""The batting swing. The recording (CMU 124_07, "baseball swing") has his body but no bat, so the bat is ours: held up behind his shoulder, dragged through flat, square to the pitch when it meets the ball, and round behind his other shoulder.
He bats right-handed: the pitcher is along +z, home plate is on his -x side."""

import numpy as np
import mocap as mc, golf as g
from mocap import sk, unit
from scipy.interpolate import PchipInterpolator as Pchip
from scipy.ndimage import gaussian_filter1d as blur
from sports_moves import RAW, full

A, HIT, B, LONG = 100, 339, 392, 84.0
# which way the bat points, frame by frame: turned round him (0 back to the catcher, 90 over the plate, 180 at the pitcher) and raised above level
KEYS = np.array(
    [
        [80, -30, 60],
        [180, -32, 58],
        [250, -30, 60],
        [300, -36, 62],
        [315, -24, 56],
        [323, 0, 36],
        [329, 26, 12],
        [334, 58, -6],
        [HIT, 95, -13],
        [343, 128, -10],
        [348, 172, 2],
        [354, 222, 18],
        [361, 268, 26],
        [370, 310, 14],
        [380, 330, -8],
        [394, 336, -18],
        [420, 336, -18],
    ],
    float,
)


def way(f):
    y, e = np.radians(Pchip(KEYS[:, 0], KEYS[:, 1])(f)), np.radians(Pchip(KEYS[:, 0], KEYS[:, 2])(f))
    return np.stack([-np.sin(y) * np.cos(e), np.sin(e), -np.cos(y) * np.cos(e)], -1)


def clip():
    c = mc.amc(RAW / "cmu-asfamc/124_07.amc", RAW / "cmu-asfamc/124.asf").smooth(
        10, wrist=14, hand=14, fore=14
    )
    c.centre = (c.P["ankle.L"][330] + c.P["ankle.R"][330]) / 2 * [1, 0, 1]
    return c


def rolls(
    c, every, mid, D, v, u
):  # how far round the bat his hands have turned: at every moment the grip his arms reach most easily, changing smoothly
    pick = np.arange(0, len(every), 4)
    T = np.radians(np.arange(-100, 101, 12))
    cost = np.zeros((len(pick), len(T)))
    for a, i in enumerate(pick):
        q0 = full(mc.specs(c, [every[i]], neck=0.9)[0])
        for b, t in enumerate(T):
            w = v[i] * np.cos(t) + u[i] * np.sin(t)
            q = g.hold(dict(q0), mid[i], D[i], np.cross(D[i], w))
            R, J, _, m = sk.solve(q)
            bend = [
                np.degrees(
                    np.arccos(
                        np.clip(
                            unit(J["hand." + x] - J["fore." + x]) @ unit(np.array(q["fingers" + x])), -1, 1
                        )
                    )
                )
                for x in "LR"
            ]
            cost[a, b] = sum(x * x for k, x in m.items() if k.startswith("hand")) + sum(
                (max(0, x - 25) / 9) ** 2 for x in bend
            )
    step = ((T[:, None] - T[None]) / np.radians(14)) ** 2 * 2.0
    tot, back_ = cost[0], []
    for a in range(1, len(pick)):
        z = tot[None] + step
        back_.append(z.argmin(1))
        tot = cost[a] + z.min(1)
    k = [int(tot.argmin())]
    [k.append(int(b[k[-1]])) for b in reversed(back_)]
    k = k[::-1]
    print("hands: worst cost", round(max(cost[a, j] for a, j in enumerate(k)), 1))
    return blur(np.interp(np.arange(len(every)), pick, T[k]), 3.0)


SEEN = {}


def path():
    if SEEN:
        return SEEN["x"]
    c = clip()
    every = np.arange(A - 6, B + 7)
    S = [full(q) for q in mc.specs(c, every, neck=0.9)]
    mid, fore, free = [], [], []
    for q in S:
        R, J, _, m = sk.solve(q)
        G = m["grip"]
        mid.append((G["L"][0] + G["R"][0]) / 2)
        fore.append([unit(J["hand." + x] - J["fore." + x]) for x in "LR"])
        free.append((R["chest"], J["chest"]))
    D = way(every)
    mid, fore = blur(np.array(mid), 2.0, axis=0), blur(np.array(fore), 2.0, axis=0)
    i = lambda f: int(np.clip(f - every[0], 0, len(every) - 1))
    push = Pchip(
        [every[0], 300, 326, HIT, 356, 372, every[-1]],
        np.array(
            [[-4, 3, -2], [-4, 3, -2], [-6, -3, 0], [-7, -5, 6], [2, 0, 6], [6, 2, 2], [6, 2, 2]], float
        ),
    )(every)
    mid = mid + push  # he is broader than the player, so his hands go round his chest and not through it
    v = fore[:, 0] + fore[:, 1]
    v = unit(v - D * np.sum(v * D, 1)[:, None])
    u = np.cross(D, v)
    turn = rolls(c, every, mid, D, v, u)[:, None]
    v = v * np.cos(turn) + u * np.sin(turn)
    face = np.cross(D, v)
    for _ in range(4):  # where an arm is too short for the bat, both hands come in towards that shoulder
        fix = np.zeros_like(mid)
        for a, q in enumerate(mc.specs(c, every, neck=0.9)):
            q = g.hold(full(q), mid[a], D[a], face[a])
            R, J, _, m = sk.solve(q)
            for x in "LR":
                fix[a] += unit(J["upper." + x] - J["hand." + x]) * 1.15 * max(0, m.get("hand." + x, 0) - 0.3)
        mid = mid + blur(fix, 2.2, axis=0) * 1.1
    h = i(HIT)
    ball = mid[h] + D[h] * (LONG - 17 - g.TOP - g.GAP / 2)
    SEEN["x"] = c, every, i, mid, D, face, ball
    return SEEN["x"]


def poses(frames):
    c, every, i, mid, D, face, ball = path()
    res, miss = [], []
    at = lambda T, f: T[i(int(f))] * (1 - f % 1) + T[min(len(T) - 1, i(int(f)) + 1)] * (f % 1)
    for f in frames:
        q = full(mc.specs(c, [f], neck=0.9)[0])
        q = g.hold(q, at(mid, f), at(D, f), at(face, f))
        R, J, _, ms = sk.solve(q)
        miss.append(max([x for k_, x in ms.items() if k_.startswith("hand")] + [0]))
        q["J"] = J
        res.append(q)
    return c, res, ball, miss


def back(
    a, b, u, blend
):  # from the finish to the stance: the bat comes up in front of him, always in both hands
    q = blend(a, b, u)
    fr = lambda s: (lambda r: (r[0]["chest"], r[1]["chest"]))(sk.solve(s))
    R, J, _, _ = sk.solve(q)
    K = []
    for s in (a, b):
        Rc, Jc = fr(s)
        o, d, f = s["club"]
        K.append([Rc.T @ (o + d * (g.TOP + g.GAP / 2) - Jc), Rc.T @ d, Rc.T @ f])
    t = u * u * u * (u * (u * 6 - 15) + 10)
    at = lambda i, *m: Pchip([0, 0.30, 0.66, 1], np.array([K[0][i], *m, K[1][i]]))(t)
    m = at(0, (10, 8, 34), (-6, 4, 36))
    d = unit(at(1, (0.35, 0.85, 0.30), (-0.05, 1, 0.10)))
    f = at(2, (1, 0, -0.2), (1, 0, 0))
    Rc, Jc = R["chest"], J["chest"]
    for x in "LR":
        q["elbow" + x] = tuple(unit(J["fore." + x] - (J["upper." + x] + J["hand." + x]) / 2))
    return g.hold(q, Jc + Rc @ m, Rc @ d, Rc @ f)


PF, THROW, PEND = (
    262,
    436,
    546,
)  # the pitch (CMU 124_01, "baseball pitch"): he waits | the ball leaves | the end


def pitcher():  # his poses, when each happens (seconds after he starts), and where the ball leaves his hand. He throws towards +z from above the origin
    c = mc.amc(RAW / "cmu-asfamc/124_01.amc", RAW / "cmu-asfamc/124.asf").smooth(
        12, wrist=16, hand=16, elbow=14
    )
    w = c.P["wrist.R"][THROW + 2] - c.P["wrist.R"][THROW - 4]
    c = c.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(w[0], w[2])))))
    c.centre = c.P["ankle.R"][320] * [1, 0, 1]
    F = np.r_[
        236,
        PF,
        282,
        298,
        312,
        326,
        340,
        354,
        368,
        382,
        394,
        404,
        412,
        419,
        425,
        430,
        THROW,
        442,
        449,
        457,
        468,
        482,
        500,
        520,
        PEND,
    ]
    S = [full(q) for q in mc.specs(c, F, grip=0.5)]
    R, J, _, _ = sk.solve(full(mc.specs(c, [THROW], grip=0.5)[0]))
    return (
        S,
        np.r_[-0.9, (F[1:] - PF) / c.fps].round(4).tolist(),
        J["hand.R"] + R["hand.R"] @ np.array([-12.0, -5, 0]),
    )
