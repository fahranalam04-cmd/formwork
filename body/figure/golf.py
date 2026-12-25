"""The golf swing. The recording has his body but no club, so the club comes from his leading hand and the plane he swings in; both hands are then closed round it."""

import numpy as np
import mocap as mc
from mocap import sk, unit
from scipy.interpolate import PchipInterpolator as Pchip
from scipy.ndimage import gaussian_filter1d as blur
from sports_moves import RAW, full

X_, LONG, TOP, GAP, TILT, DOWN = (
    np.array([1.0, 0, 0]),
    108.0,
    7.0,
    9.6,
    np.radians(48),
    np.array([0, -0.878, 0.478]),
)  # towards the target | the club | where the top hand sits | how far the hands are apart | how it lies across the palm | the way the plane slopes
A, HIT, B = 132, 331, 412  # standing over the ball | contact | the end of the finish
off = lambda s: np.array([sk.GRIP[0] * s, sk.GRIP[1], sk.GRIP[2]])


def hand(
    C, face, sg
):  # which way the fingers and the palm go, for a hand closed round a club lying along C with its face this way
    return np.sin(TILT) * C + np.cos(TILT) * np.cross(face, C), -sg * face


def swing():
    k = mc.RAW_GOLF if hasattr(mc, "RAW_GOLF") else RAW / "cmu-asfamc"
    c = mc.amc(k / "64_01.amc", k / "64.asf").smooth(10, wrist=16, hand=14, fore=14).face(0, 100)
    n = c.n
    f = np.arange(n)
    a = np.radians(40)
    aL = np.array([np.sin(a), 0, np.cos(a)])
    d = c.G["hand.L"] @ aL
    phi = np.degrees(np.unwrap(np.arctan2(d[:, 0], -d[:, 1])))
    phi -= round(phi[HIT] / 360) * 360
    still = f < 152
    phi = phi - phi[HIT]
    more = Pchip(
        [0, 150, 185, 235, 285, 306, 318, HIT, 352, 385, n],
        [-phi[145], -phi[145], 8, -14, -20, -34, -30, 0, 14, 22, 22],
    )(f)
    phi = blur(phi + more, 2.5)
    phi -= Pchip([0, 150, 175, HIT - 14, HIT, HIT + 14, n], [phi[140], phi[140], 0, 0, phi[HIT], 0, 0])(f)
    out = Pchip([0, 170, 250, 300, HIT, 352, 372, 395, n], [0, 0, 4, 0, 0, 0, -10, -24, -26])(f)
    P = np.radians(phi)[:, None]
    C = np.cos(P) * DOWN + np.sin(P) * X_
    N = unit(np.cross(X_, DOWN))
    O = np.radians(out)[:, None]
    C = unit(C * np.cos(O) + N * np.sin(O))
    return c, C, phi


def poses(frames):
    c, C, phi = swing()
    every = np.arange(A - 6, min(c.n - 1, B + 6))
    S = [full(q) for q in mc.specs(c, every, neck=0.8)]
    mid, fore = [], []
    for q in S:
        R, J, _, m = sk.solve(q)
        g = m["grip"]
        mid.append((g["L"][0] + g["R"][0]) / 2)
        fore.append([unit(J["hand." + x] - J["fore." + x]) for x in "LR"])
    mid = blur(np.array(mid), 1.5, axis=0)
    fore = blur(np.array(fore), 1.5, axis=0)
    D = C[every]
    i = lambda f: int(np.clip(f - every[0], 0, len(every) - 1))
    reach = LONG - TOP - GAP / 2
    tip = mid + D * reach
    # the ball sits where the club reaches at contact; the hands give a few centimetres so that the club just brushes the grass there, and rests behind the ball beforehand
    y0 = 1.2
    h = i(HIT)
    ball = np.array([tip[h][0], 2.14, tip[h][2]])
    give = np.zeros_like(mid)
    fix = lambda f, to: to - tip[i(f)]
    a0, a1 = fix(HIT, ball + [-2.3, y0 - 2.14, 0]), fix(A, ball + [-3.4, y0 - 2.14, 0])
    w1 = np.exp(-(((every - HIT) / 15.0) ** 2))[:, None]
    w0 = 1 - Pchip([every[0], 158, 196, every[-1]], [0, 0, 1, 1])(every)[:, None]
    give = a0 * w1 + a1 * w0
    mid = mid + give
    tip = mid + D * reach
    low = np.maximum(0, y0 - tip[:, 1])
    mid[:, 1] += blur(low, 2) * 1.0
    tip = mid + D * reach
    w = Pchip([every[0], HIT - 20, HIT + 20, HIT + 32, every[-1]], [0.72, 0.7, 0.62, 0.5, 0.42])(every)[
        :, None
    ]
    v = w * fore[:, 0] + (1 - w) * fore[:, 1]
    v = v - D * np.sum(v * D, 1)[:, None]
    sure = (np.exp(-(((every - HIT) / 9.0) ** 2)) + (every < 165) * 1.0)[:, None]
    v = v + 1.2 * sure * np.cross(X_, D)
    v = unit(blur(unit(v), 3, axis=0))
    v = unit(v - D * np.sum(v * D, 1)[:, None])
    face = np.cross(D, v)
    res = []
    bend = {"L": [], "R": []}
    miss = []
    at = lambda T, f: T[i(int(f))] * (1 - f % 1) + T[min(len(T) - 1, i(int(f)) + 1)] * (f % 1)
    for f in frames:
        q = full(mc.specs(c, [f], neck=0.8)[0])
        d, m = unit(at(D, f)), at(mid, f)
        fc = at(face, f)
        fc = unit(fc - d * (fc @ d))
        q.pop("armL")
        q.pop("armR")
        q["hold"] = True
        for x, sg, u in (("L", 1, -GAP / 2), ("R", -1, GAP / 2)):
            q["fingers" + x], q["palm" + x] = map(tuple, hand(d, fc, sg))
            q["hand" + x] = tuple(m + d * u)
            q["grip" + x] = 0.95
        R, J, _, ms = sk.solve(q)
        miss.append(max([v for k_, v in ms.items() if k_.startswith("hand")] + [0]))
        [
            bend[x].append(
                np.degrees(
                    np.arccos(
                        np.clip(
                            unit(J["hand." + x] - J["fore." + x]) @ unit(np.array(q["fingers" + x])), -1, 1
                        )
                    )
                )
            )
            for x in "LR"
        ]
        q["club"] = (m - d * (TOP + GAP / 2), d, fc)
        q["J"] = J
        res.append(q)
    return c, res, ball, bend, miss


def hold(q, m, d, fc):  # both hands closed round a club whose middle of the grip is at m
    d = unit(np.array(d, float))
    fc = unit(fc - d * (fc @ d))
    [q.pop(k, None) for k in ("armL", "armR", "turnsL", "turnsR", "J")]
    q["hold"] = True
    for x, sg, u in (("L", 1, -GAP / 2), ("R", -1, GAP / 2)):
        q["fingers" + x], q["palm" + x] = map(tuple, hand(d, fc, sg))
        q["hand" + x] = tuple(m + d * u)
        q["grip" + x] = 0.95
    q["club"] = (m - d * (TOP + GAP / 2), d, fc)
    return q


def back(
    a, b, u, blend
):  # from the finish to standing over the ball again: the club comes down in front of him, always in both hands
    q = blend(a, b, u)
    fr = lambda s: (lambda r: (r[0]["chest"], r[1]["chest"]))(sk.solve(s))
    R, J, _, _ = sk.solve(q)
    K = []
    for s in (a, b):
        Rc, Jc = fr(s)
        o, d, f = s["club"]
        K.append([Rc.T @ (o + d * (TOP + GAP / 2) - Jc), Rc.T @ d, Rc.T @ f])
    t = u * u * u * (u * (u * 6 - 15) + 10)
    at = lambda i, *mid: Pchip([0, 0.34, 0.68, 1], np.array([K[0][i], *mid, K[1][i]]))(t)
    m = at(0, (6, -4, 36), (2, -22, 42))
    d = unit(at(1, (-0.30, 0.80, 0.50), (0, 0.05, 1.0)))
    f = at(2, (1, 0, 0.1), (1, 0, 0))
    Rc, Jc = R["chest"], J["chest"]
    for x in "LR":
        q["elbow" + x] = tuple(unit(J["fore." + x] - (J["upper." + x] + J["hand." + x]) / 2))
    return hold(q, Jc + Rc @ m, Rc @ d, Rc @ f)


def near(a, b, p):  # how close a stick from a to b comes to a point
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(a + t * (b - a) - p)


if __name__ == "__main__":
    import sys
    from PIL import Image, ImageDraw

    F = [A, 165, 185, 205, 230, 262, 290, 305, 315, 322, 327, HIT, 335, 341, 350, 360, 372, 390, 410, 434]
    c, Q, ball, bend, miss = poses(F)
    z = 230
    o = Image.new("RGB", (z * 10, z * 4), "#101216")
    D = ImageDraw.Draw(o)
    L = [("pelvis", "chest"), ("chest", "neck"), ("neck", "head")] + [
        (f"{a}.{s}", f"{b}.{s}")
        for s in "LR"
        for a, b in (
            ("clav", "upper"),
            ("upper", "fore"),
            ("fore", "hand"),
            ("thigh", "shank"),
            ("shank", "foot"),
            ("foot", "toes"),
        )
    ]
    print("ball", ball.round(1))
    for i, (f, q) in enumerate(zip(F, Q)):
        J, (b, d, fc) = q["J"], q["club"]
        head = J["head"] + np.array([0, 9, 2.0])
        print(
            f,
            "tip",
            (b + d * LONG).round().tolist(),
            "face",
            fc.round(1).tolist(),
            "to head",
            near(b, b + d * LONG, head).round(),
            "chest",
            near(b + d * 30, b + d * LONG, J["chest"]).round(),
            "wrists",
            round(bend["L"][i]),
            round(bend["R"][i]),
            "miss",
            round(miss[i], 1),
        )
        for r, y in enumerate((0, 90)):
            e = np.array([np.cos(np.radians(y)), 0, -np.sin(np.radians(y))])
            u = lambda p: (z * (i % 10 + 0.5) + p @ e * z / 330, z * (i // 10 * 2 + r + 0.9) - p[1] * z / 330)
            for m, n in L:
                D.line(
                    [u(J[m]), u(J[n])],
                    fill="#ff8f8f" if m[-2:] == ".R" else "#8fc7ff" if m[-2:] == ".L" else "#fff",
                    width=3,
                )
            D.line([u(b), u(b + d * LONG)], fill="#ffe08a", width=2)
            D.line([u(b + d * LONG), u(b + d * LONG + fc * 12)], fill="#7dffb0", width=3)
            D.ellipse([*(np.array(u(ball)) - 2), *(np.array(u(ball)) + 2)], fill="#fff")
            D.ellipse([*(np.array(u(head)) - 8), *(np.array(u(head)) + 8)], outline="#fff")
            D.text((z * (i % 10) + 4, z * (i // 10 * 2 + r) + 4), str(f), fill="#aaa")
    o.save(sys.argv[1], quality=92)
