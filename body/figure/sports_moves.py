"""python sports_moves.py badminton golf ...   every sport he can perform, from a real recording to a file the page plays (assets/poly/medium/moves).
Three parts, one after the other: from standing into the ready position | the movement | back to the ready position, so it can go round again."""

import sys, json, csv, pathlib, numpy as np
import mocap as mc
from mocap import sk, unit, d

RAW = pathlib.Path(__file__).resolve().parent.parent / "assets/motion/raw"
soft = lambda a, b, u: (lambda t: t * t * t * (t * (t * 6 - 15) + 10))(min(1.0, max(0.0, (u - a) / (b - a))))
mix = lambda a, b, t: tuple(np.array(a, float) * (1 - t) + np.array(b, float) * t)
HERO = dict(
    clavL=(-1, -4),
    clavR=(-1, -4),
    handL=(29.5, 86.5, 1.5),
    handR=(-29.5, 86.5, 1.5),
    palmL=(-0.96, 0, -0.25),
    palmR=(0.96, 0, -0.25),
    fingersL=(-0.06, -1, 0.16),
    fingersR=(0.06, -1, 0.16),
    gripL=0.34,
    gripR=0.34,
    pelvis=(1.2, 0, 0),
    spine=(-6, 3, 3),
    neck=(3, -4, -1),
    tilt=(1, -2, -2),
)  # how he stands on the page
near = lambda a, b: a + (b - a + 180) % 360 - 180


def blend(A, B, u, step=(0, 0.5, 0.34, 0.84), lift=5.0, arms=(0.05, 1)):
    """Part of the way from one pose to another, the way a person gets there: feet one after the other, joints turning, nothing stretching."""
    c = {}
    R = sk.slerp(sk.euler(*A["tilt"]), sk.euler(*B["tilt"]), soft(0, 1, u))
    c["tilt"] = d(R)
    c["spine"] = mix(A["spine"], B["spine"], soft(0, 1, u))
    c["neck"] = mix(A["neck"], B["neck"], soft(0, 0.9, u))
    c["pelvis"] = mix(A["pelvis"], B["pelvis"], soft(0, 1, u))
    wide = max(np.linalg.norm((np.array(A["foot" + x]) - B["foot" + x])[[0, 2]]) for x in "LR")
    c["pelvis"] = (c["pelvis"][0], c["pelvis"][1] - min(4.5, wide * 0.09) * np.sin(np.pi * u), c["pelvis"][2])
    a = soft(*arms, u)
    ta, tb = sk.arm_turns(A), sk.arm_turns(B)
    for i, x in enumerate("LR"):
        s0, s1 = step[2 * i], step[2 * i + 1]
        w = soft(s0, s1, u)
        f = mix(A["foot" + x], B["foot" + x], w)
        far = np.linalg.norm(np.array(A["foot" + x]) - np.array(B["foot" + x]))
        c["foot" + x] = (f[0], f[1] + min(lift, far * 0.35) * np.sin(np.pi * w), f[2])
        ya, yb = A["toe" + x][1], B["toe" + x][1]
        c["toe" + x] = (
            A["toe" + x][0] * (1 - w) + B["toe" + x][0] * w + min(12, far * 0.5) * np.sin(np.pi * w),
            ya + (near(ya, yb) - ya) * w,
            (*A["toe" + x], 0)[2] * (1 - w) + (*B["toe" + x], 0)[2] * w,
        )
        c["knee" + x] = tuple(
            unit(np.array(mix(unit(np.array(A["knee" + x], float)), unit(np.array(B["knee" + x], float)), w)))
        )
        c["clav" + x] = mix(A["clav" + x], B["clav" + x], a)
        c["turns" + x] = [sk.slerp(p, q, a) for p, q in zip(ta[x], tb[x])]
        c["grip" + x] = A["grip" + x] * (1 - a) + B["grip" + x] * a
    c["hold"] = 0
    c["flex"] = {}
    return c


full = lambda s: {**sk.STAND, **s}


def walk(A, B, u, n=2):  # further than one step: n steps with each foot, his weight going over them
    c = blend(A, B, u)
    fr = {
        "L": [0] + [(j + 0.5) / (n - 0.5) for j in range(n)],
        "R": [0] + [min(1, (j + 1) / (n - 0.5)) for j in range(n)],
    }
    far = np.linalg.norm(np.array(A["footL"]) - B["footL"])
    mid = np.zeros(3)
    a0 = (np.array(A["footL"], float) + A["footR"]) / 2
    b0 = (np.array(B["footL"], float) + B["footR"]) / 2
    slot = 1 / (2 * n)
    for i, x in enumerate("LR"):
        g = 0
        up = 0
        tip = 0
        for j in range(n):
            t0 = (2 * j + i) * slot
            w = soft(max(0, t0 - 0.12 * slot), min(1, t0 + 1.12 * slot), u)
            g += (fr[x][j + 1] - fr[x][j]) * w
            h = np.sin(np.pi * w) * min(1, (fr[x][j + 1] - fr[x][j]) * far / 25)
            up += 8 * h
            tip += 14 * h
        f = np.array(mix(A["foot" + x], B["foot" + x], g))
        f[1] += up
        c["foot" + x] = tuple(f)
        mid += f / 2
        ya, yb = A["toe" + x][1], B["toe" + x][1]
        c["toe" + x] = (
            A["toe" + x][0] * (1 - g) + B["toe" + x][0] * g + tip,
            ya + (near(ya, yb) - ya) * g,
            (*A["toe" + x], 0)[2] * (1 - g) + (*B["toe" + x], 0)[2] * g,
        )
    p = np.array(mix(A["pelvis"], B["pelvis"], soft(0, 1, u)))
    t = soft(0, 1, u)
    lean = np.array(A["pelvis"]) * [1, 0, 1] - a0 * [1, 0, 1]
    lean2 = np.array(B["pelvis"]) * [1, 0, 1] - b0 * [1, 0, 1]
    m = 0.55 * mid + 0.45 * (a0 + (b0 - a0) * u)
    m = mix(a0, m, min(1, u / 0.12))
    m = mix(m, b0, max(0, (u - 0.88) / 0.12))
    q = np.array(m) + lean * (1 - t) + lean2 * t
    c["pelvis"] = (q[0], p[1] - 5 * np.sin(np.pi * u) ** 0.6, q[2])
    return c


def spread(tracks, fps, n, least=0.22):
    """Where to take the n moments, so fast parts get more of them. tracks: joints (frames, 3) whose speed matters. Gives the frames, and how far along the moments every frame is."""
    v = np.max([np.linalg.norm(np.gradient(t, axis=0), axis=1) * fps for t in tracks], axis=0)
    v = np.convolve(np.pad(v, 4, "edge"), np.hanning(11)[1:-1] / np.hanning(11)[1:-1].sum(), "valid")
    w = np.maximum(v / v.max(), least) ** 0.72
    s = np.r_[0, np.cumsum((w[1:] + w[:-1]) / 2)]
    s = s / s[-1] * (n - 1)
    return np.interp(np.arange(n), s, np.arange(len(s))), s


def pack(
    name,
    c,
    play,
    *,
    start=8,
    back=9,
    speed=1.0,
    tool=None,
    beats=(),
    ball=None,
    view=None,
    tall=None,
    tracks=("wrist.L", "wrist.R", "ankle.L", "ankle.R", "elbow.R", "elbow.L"),
    extra_tracks=(),
    change=None,
    draft=False,
    step_in=(0, 0.5, 0.34, 0.84),
    step_back=(0.1, 0.62, 0.4, 0.95),
    steps=(1, 1),
    loop=False,
    cues=None,
    does=None,
    again=None,
    stepin=None,
    follow=None,
    given=None,
    way_back=None,
    least=0.22,
    arms_in=(0.05, 1),
    extra=None,
    clock=None,
    rig=None,
    **kw,
):
    fr, s = spread([c.P[k] for k in tracks] + list(extra_tracks), c.fps, play, least)
    S = given(fr) if given else [full(q) for q in mc.specs(c, fr, **kw)]
    if change:
        [change(q, f) for q, f in zip(S, fr)]
    if QUICK:
        sp, floor = None, 0.0
    else:
        import sportpage as sp

        floor = sp.BODY.pose(HERO)[0][:, 1].min()
    H = full(HERO)
    H["pelvis"] = tuple(np.array(H["pelvis"]) - [0, floor, 0])
    for x in "LR":
        H["foot" + x] = tuple(np.array(H["foot" + x], float) - [0, floor, 0])
        H["hand" + x] = tuple(np.array(H["hand" + x]) - [0, floor, 0])
    lead = [
        (walk(H, S[0], u, steps[0]) if steps[0] > 1 else blend(H, S[0], u, step_in, arms=arms_in))
        for u in np.linspace(0, 1, start + 1)
    ][:-1]
    tail = (
        []
        if loop
        else [
            way_back(S[-1], S[0], u, lambda a, b, v: blend(a, b, v, step_back))
            if way_back
            else walk(S[-1], S[0], u, steps[1])
            if steps[1] > 1
            else blend(S[-1], S[0], u, step_back)
            for u in np.linspace(0, 1, back + 1)
        ][1:]
    )
    A = lead + S + tail
    hold, hips, carry = [], [], []
    if QUICK:
        return sketch(name, A, tool, ball, view, start, play, s)
    X = sp.surface(A)
    X[0] = np.fromfile(sp.FIG / "stand_hero.v.bin", np.float32).reshape(-1, 3).astype(float)
    for q in A:
        R_, J, _, miss = sk.solve(q)
        hips.append(np.round(J["pelvis"], 1).tolist())
        if tool:
            hold.append(np.round(np.concatenate(tool(miss["grip"], J, q)), 2).tolist())
        if ball and "carry" in ball:
            carry.append(np.round(ball["carry"](R_, J, q), 2).tolist())
    now = np.arange(len(s)) / c.fps / speed if clock is None else np.asarray(clock)
    T = np.arange(0, now[-1] + 1e-6, 1 / 60)
    warp = np.round(np.interp(T, now, s), 3).tolist()
    sec = lambda t: round(float(np.interp(t * c.fps, np.arange(len(s)), now)), 3)
    extra = {**(extra or {}), **(rig(A, H, fr, start) if rig else {})}
    k = lambda t: float(np.interp(t * c.fps, np.arange(len(s)), s))
    E = dict(
        ready=start,
        finish=start + play - 1,
        warp=warp,
        hips=hips,
        beats=[[sec(t), n] for t, n in beats],
        view=view,
        tall=tall,
        loop=loop,
        **{
            q: v
            for q, v in dict(
                cues=cues and [[sec(t), *n] for t, *n in cues],
                does=does,
                again=again,
                stepin=stepin,
                follow=follow,
            ).items()
            if v
        },
        **({"tool": tool.kind, "hold": hold} if tool else {}),
        **(extra or {}),
    )
    if ball:
        E["ball"] = {
            q: (np.round(v, 2).tolist() if isinstance(v, (np.ndarray, list, tuple)) else v)
            for q, v in ball.items()
            if q != "carry"
        }
        E["ball"].update({"carry": carry} if carry else {})
    Y, _ = sp.make(name, X, E, shades=9, same=(start, len(X) - 1))
    np.save(sp.OUT / "stand.npy", Y[0]) if not (sp.OUT / "stand.npy").exists() else None
    if tool and tool.kind not in ("golf", "baseball"):
        import subprocess

        subprocess.run(
            [sys.executable, str(pathlib.Path(__file__).with_name("clearstick.py")), name], check=True
        )  # carry the racket round him, not through him
    return sp, E, Y, A


QUICK = False


def sketch(
    name, A, tool, ball, view, start, play, s, z=175
):  # the solved poses as sticks, in a couple of seconds
    from PIL import Image, ImageDraw

    pick = np.unique(
        np.r_[
            0,
            start // 3,
            2 * start // 3,
            np.linspace(start, start + play - 1, 16).astype(int),
            np.linspace(start + play - 1, len(A) - 1, 6).astype(int),
        ]
    )
    n = 13
    rows = -(-len(pick) // n)
    o = Image.new("RGB", (z * n, z * 2 * rows), "#101216")
    D = ImageDraw.Draw(o)
    L = [("pelvis", "chest"), ("chest", "neck"), ("neck", "head")] + [
        (f"{a}.{x}", f"{b}.{x}")
        for x in "LR"
        for a, b in (
            ("clav", "upper"),
            ("upper", "fore"),
            ("fore", "hand"),
            ("thigh", "shank"),
            ("shank", "foot"),
            ("foot", "toes"),
        )
    ]
    for i, k in enumerate(pick):
        R_, J, _, m = sk.solve(A[k])
        bad = {a: v for a, v in m.items() if a != "grip" and v > 4}
        for r, y in enumerate((view["yaw"], view["yaw"] + 90)):
            e = np.array([np.cos(np.radians(y)), 0, -np.sin(np.radians(y))])
            u = lambda p: (
                z * (i % n + 0.5) + (p - view["at"]) @ e * z / 330,
                z * (i // n * 2 + r + 0.86) - p[1] * z / 330,
            )
            for a, b in L:
                D.line(
                    [u(J[a]), u(J[b])],
                    fill="#ff8f8f" if a[-2:] == ".R" else "#8fc7ff" if a[-2:] == ".L" else "#fff",
                    width=3,
                )
            for x in "LR":
                h = J["hand." + x]
                D.line(
                    [u(h), u(h + R_["hand." + x] @ np.array([12.0 if x == "L" else -12.0, 0, 0]))],
                    fill="#ddd",
                    width=2,
                )
            if tool:
                t0, t1, f = tool(m["grip"], J, A[k])
                t1 = t0 + unit(t1 - t0) * (72 if tool.kind == "baseball" else 66)
                D.line([u(t0), u(t1)], fill="#ffe08a", width=2)
                D.line([u(t1), u(t1 + unit(f - t0) * 12)], fill="#7dffb0", width=2)
            if ball:
                p = np.array(ball["carry"](R_, J, A[k]) if "carry" in ball else ball["point"])
                q = ball["r"] * z / 330
                c = u(p)
                D.ellipse([c[0] - q, c[1] - q, c[0] + q, c[1] + q], outline="#fff")
            D.text(
                (z * (i % n) + 3, z * (i // n * 2 + r) + 3),
                f"{k}" + (" " + str(bad) if bad else ""),
                fill="#aaa",
            )
    o.save(f"{QUICK}/q_{name}.jpg", quality=92)
    print(name, "sketched", len(A), "moments")
    return A


class Hold:  # a stick in the right (or both) hands: along this way, seen from the hand, with its face this way
    def __init__(s, kind, along, face, side="R"):
        s.kind, s.a, s.f, s.side = kind, unit(np.array(along, float)), unit(np.array(face, float)), side

    loose = None  # how it lies across his palm while nothing is happening, in degrees; it settles into the hitting grip for the swing

    def __call__(s, grip, J, q=None):
        o, R = grip[s.side]
        t = None if s.loose is None else np.radians((q or {}).get("lean", s.loose))
        a = s.a if t is None else np.array([-np.sin(t), 0, np.cos(t)])
        return o - R @ a * 6, o + R @ a * 60, o - R @ a * 6 + R @ s.f * 20


def badminton():
    c, t = mc.suit(RAW / "multisensebadminton/Sub14_forehand_clear.npz")
    c = c.cut(55382, 55382 + 172).smooth(9, wrist=14, hand=14, elbow=12, upper=12, fore=14)
    c = c.face(18, 0)
    R = c.G["hand.R"]
    best = None
    for tilt in (
        55,
    ):  # how the grip lies across his palm: whichever makes the racket face the way he hits, as high as he can reach
        a = np.array([-np.sin(np.radians(tilt)), 0, np.cos(np.radians(tilt))])
        tip = c.P["wrist.R"] + R @ (a * 62) + R @ np.array([-9, -2, 0.0])
        v = np.linalg.norm(np.gradient(tip, axis=0), axis=1) * c.fps / 100
        h = 73
        best = max(
            best or (-1,),
            (tip[h][1], tilt, h, v[h], (R[h] @ [0, -1, 0]).round(2).tolist(), tip[h].round().tolist()),
        )
    print("racket:", best)
    h, tilt = best[2], best[1]
    return c, h, tilt


def spot(c, f, tool, up, **kw):  # where the middle of the racket face (or the club head) is at this moment
    q = full(mc.specs(c, [f], **kw)[0])
    _, J, _, m = sk.solve(q)
    o, y, z = tool(m["grip"], J)
    return o + unit(y - o) * up, unit(y - o), unit(z - o)


def do_badminton():
    c, h, tilt = badminton()
    aim = np.radians(18)
    T = Hold(
        "badminton",
        (-np.sin(np.radians(tilt)), 0, np.cos(np.radians(tilt))),
        c.G["hand.R"][h].T @ np.array([np.sin(aim), -0.12, np.cos(aim)]),
    )
    g = {"L": 0.25, "R": 0.92}
    at, along, face = spot(c, h, T, 54, grip=g)
    a = np.radians(18)
    fwd = np.array([np.sin(a), 0, np.cos(a)])
    print("meets it at", at.round(), "racket points", along.round(2), "face", face.round(2))
    f = c.fps
    sp_ = 0.85
    tip = np.stack([c.P["wrist.R"][i] + c.G["hand.R"][i] @ (T.a * 50) for i in range(c.n)])
    T.loose = 5.0
    lean = lambda q, i: q.__setitem__(
        "lean", float(np.interp(i, [0, 50, 69, 73, 118, 171], [5, 5, 50, 55, 55, 5]))
    )
    return pack(
        "badminton",
        c,
        30,
        speed=sp_,
        change=lean,
        tool=T,
        grip=g,
        extra_tracks=[tip * 0.55],
        beats=[(0, "Turn"), ((h - 14) / f, "Swing"), ((h + 7) / f, "Recover")],
        does="Overhead clear",
        cues=[(h / f - 0.26, "swing"), (h / f, "hit")],
        view=dict(at=[0, 124, 0], yaw=38, pitch=3, h=300),
        tall=dict(at=[0, 110, 0], yaw=38, pitch=3, h=560),
        ball=dict(
            kind="shuttle",
            at=round(h / f / sp_, 3),
            point=at,
            **{"in": fwd * -210 + [0, -430, 0]},
            out=fwd * 2300 + [0, 1050, 0],
            drag=2.2,
            fall=1,
            lead=0.55,
            gone=0.75,
            r=3,
        ),
    )


class Club:  # lies in both hands; on the way in it is carried by the leading one
    def __init__(s, first, kind="golf", long=None):
        import golf as g

        s.g, s.kind, s.long = g, kind, long or g.LONG
        R, J, _, m = sk.solve(first)
        o, r = m["grip"]["L"]
        b, d_, f = first["club"]
        s.rel = (r.T @ (b - o), r.T @ d_, r.T @ f)

    def __call__(s, grip, J, q):
        if "club" in q:
            b, a, f = q["club"]
        else:
            o, r = grip["L"]
            b, a, f = o + r @ s.rel[0], r @ s.rel[1], r @ s.rel[2]
            low = b[1] + a[1] * (s.long + 4)
            if low < 0.8:
                flat = unit(np.array([a[0], 0, a[2]]))
                y = max(-1, (0.8 - b[1]) / (s.long + 4))
                a = flat * np.sqrt(1 - y * y) + np.array([0, y, 0])
        return b, b + a * 60, b + f * 20


CMU = RAW / "cmu-asfamc"
yaw = lambda a: np.array([np.sin(np.radians(a)), 0, np.cos(np.radians(a))])


def hands(x, side):  # the middle of the palm, and the way it faces
    R_, J = x
    sg = 1 if side == "L" else -1
    r = R_["hand." + side]
    return J["hand." + side] + r @ np.array([9.0 * sg, -1.5, 0]), r @ np.array([0, -1.0, 0])


def do_basketball():
    a, hit, b, way = 350, 409, 486, 38
    c = mc.amc(CMU / "124_05.amc", CMU / "124.asf").smooth(10, wrist=14, hand=14).face(way, 409).cut(a, b)
    c.free = True
    h = hit - a
    f = c.fps
    v = 0.78
    c.centre = (c.P["ankle.L"][h] + c.P["ankle.R"][h]) / 2
    hold = lambda q, _: None
    fwd = yaw(way)
    up = np.array([0, 1.0, 0])

    def shoot(
        q, i
    ):  # he threw nothing in the recording, so the shooting hand is ours: under and behind the ball going up, then folding over as it leaves
        w = float(soft(h - 34, h - 14, i))
        t = float(soft(h - 7, h + 9, i))
        drop, rest = float(soft(h + 4, h + 26, i)), float(soft(h + 36, h + 74, i))
        side = yaw(way + 90)
        q["ball"] = float(soft(h - 32, h - 14, i))
        if w <= 0:
            return
        for k, x0, x1 in (
            ("palmR", unit(0.62 * fwd + 0.78 * up), unit(0.80 * fwd - 0.60 * up)),
            ("fingersR", unit(0.70 * up - 0.56 * fwd + yaw(way + 90) * 0.08), unit(0.62 * fwd + 0.78 * up)),
        ):
            q[k] = tuple(unit((1 - w) * np.array(q[k]) + w * unit((1 - t) * x0 + t * x1)))
        # he threw nothing, so he let his arms fly open. A shooter keeps the arm up with the wrist dropped until the ball is in; only the hand that steadied it comes down
        ray = lambda el, sg: unit(
            np.cos(np.radians(el)) * fwd + np.sin(np.radians(el)) * up + side * 0.2 * sg
        )
        for s, sg, w0, d0, d1, U, F in (
            ("R", -1, soft(h + 22, h + 38, i), h + 34, h + 77, (64, 56), (80, 72)),
            ("L", 1, soft(h + 8, h + 26, i), h + 18, h + 74, (46, -70), (66, -34)),
        ):
            g = float(soft(d0, d1, i))
            q["arm" + s] = tuple(
                tuple(unit((1 - w0) * np.array(q["arm" + s][n]) + w0 * ray(e0 + (e1 - e0) * g, sg)))
                for n, (e0, e1) in enumerate((U, F))
            )
        q["palmR"] = tuple(
            unit(
                (1 - rest) * ((1 - drop) * np.array(q["palmR"]) + drop * unit(0.34 * fwd - 0.94 * up))
                + rest * unit(0.34 * fwd - 0.94 * up)
            )
        )
        q["fingersR"] = tuple(
            unit(
                (1 - rest) * ((1 - drop) * np.array(q["fingersR"]) + drop * unit(0.94 * fwd + 0.34 * up))
                + rest * unit(0.94 * fwd + 0.34 * up)
            )
        )
        q["palmL"] = tuple(unit((1 - rest) * np.array(q["palmL"]) + rest * unit(-side - 0.1 * fwd)))
        q["fingersL"] = tuple(unit((1 - rest) * np.array(q["fingersL"]) + rest * np.array(q["armL"][1])))

    def carry(R_, J, q=None):
        (l, ln), (r, rn) = hands((R_, J), "L"), hands((R_, J), "R")
        m = (l + ln * 14 + r + rn * 14) / 2
        w = (q or {}).get("ball", 0.0)
        return m * (1 - w) + (r + rn * 13.5) * w

    Q = full(mc.specs(c, [h], grip=0.22)[0])
    shoot(Q, h)
    R_, J, _, _ = sk.solve(Q)
    p = carry(R_, J, Q)
    print("lets go at", p.round())
    return pack(
        "basketball",
        c,
        28,
        start=9,
        back=10,
        speed=v,
        grip=0.22,
        change=shoot,
        beats=[(0, "Gather"), ((372 - a) / f, "Rise"), (h / f, "Release")],
        cues=[(h / f - 0.3, "swing"), (h / f, "release"), ((452 - a) / f, "step")],
        does="Jump shot",
        view=dict(at=[0, 128, 0], yaw=-8, pitch=2, h=318),
        tall=dict(at=[0, 118, 0], yaw=-8, pitch=2, h=600),
        ball=dict(
            kind="basketball",
            at=round(h / f / v, 3),
            point=p,
            carry=carry,
            out=fwd * 470 * v + [0, 560 * v, 0],
            drag=0,
            fall=v * v,
            gone=1.15,
            spin=-9,
            r=12,
        ),
    )


def do_football():
    a, hit, b, way = 218, 301, 382, 34
    c = mc.amc(CMU / "10_05.amc", CMU / "10.asf").smooth(10, ball=16, ankle=16, foot=16)
    w = c.P["ball.R"][hit + 3] - c.P["ball.R"][hit - 3]
    c = c.spin(mc.ax(1, np.array(way - np.degrees(np.arctan2(w[0], w[2]))))).cut(a, b)
    c.free = True
    h = hit - a
    f = c.fps
    v = 0.8
    go = c.P["ankle.L"][h] - (c.P["hip.L"][0] + c.P["hip.R"][0]) / 2
    c.centre = (c.P["ankle.L"][h] - unit(go * [1, 0, 1]) * 48) * [1, 0, 1]
    fwd = yaw(way)
    R_, J, _, _ = sk.solve(full(mc.specs(c, [h], grip=0.3)[0]))
    toe = J["toes.R"]
    p = toe * [1, 0, 1] + fwd * 13 + [0, 11, 0]
    print("foot at contact", toe.round(), "standing foot", J["foot.L"].round())
    return pack(
        "football",
        c,
        32,
        start=13,
        back=15,
        speed=v,
        grip=0.3,
        steps=(2, 3),
        again=2.4,
        stepin=2.0,
        follow=0.6,
        tracks=("ankle.L", "ankle.R", "ball.R", "wrist.L", "wrist.R"),
        beats=[(0, "Run up"), ((h - 24) / f, "Strike"), ((h + 9) / f, "Follow through")],
        cues=[((279 - a) / f, "step"), (h / f - 0.34, "swing"), (h / f, "hit")],
        does="Instep kick",
        view=dict(at=[0, 100, 0], yaw=-8, pitch=4, h=322),
        tall=dict(at=[0, 98, 0], yaw=-8, pitch=4, h=560),
        ball=dict(
            kind="football",
            at=round(h / f / v, 3),
            point=p,
            out=fwd * 2100 + [0, 620, 0],
            drag=0.4,
            fall=0.7,
            gone=0.4,
            spin=-14,
            r=11,
        ),
    )


def do_tennis():
    import tennis as t

    a, hit, b, way = 2196, 2335, 2432, 32
    c = t.load("cferrero_Servicio")
    for x, g in (("L", -90.0), ("R", 90.0)):
        c.G["hand." + x] = c.G["hand." + x] @ mc.ax(2, np.array(g))
    c = c.smooth(10, wrist=16, hand=16, fore=16, elbow=14).face(way, 2350).cut(a, b)
    c.free = True
    h = hit - a
    f = c.fps
    v = 0.75
    fwd = yaw(way)
    g = {"L": 0.25, "R": 0.92}
    up = c.P["wrist.L"][:, 1]
    let = int(np.argmax(np.gradient(up)[:h])) + 5
    r = c.G["hand.R"]
    T = Hold("tennis", r[h].T @ unit(np.array([0, 1, 0]) + fwd * 0.10), r[h].T @ (fwd + [0, -0.18, 0]))
    tip = np.stack([c.P["wrist.R"][i] + r[i] @ (T.a * 50) for i in range(c.n)])
    print(
        "racket in his hand",
        T.a.round(2),
        "speed",
        (np.linalg.norm(np.gradient(tip, axis=0), axis=1) * f / 100)[h - 6 : h + 7].round(),
        "toss leaves at",
        let + a,
    )
    at, along, face = spot(c, h, T, 54, grip=g)
    carry = lambda R_, J, *_: (lambda m: m[0] + m[1] * 5)(hands((R_, J), "L"))
    R_, J, _, _ = sk.solve(full(mc.specs(c, [let], grip=g)[0]))
    p0 = carry(R_, J)
    s = (let - h) / f / v
    fall = v * v
    vin = (p0 - at + np.array([0, 0.5 * 981 * fall * s * s, 0])) / s
    print("toss from", p0.round(), "to", at.round(), "racket", along.round(2), "face", face.round(2))
    return pack(
        "tennis",
        c,
        32,
        start=9,
        back=10,
        speed=v,
        tool=T,
        grip=g,
        extra_tracks=[tip * 0.5],
        beats=[(0, "Toss"), ((h - 24) / f, "Swing up"), ((h + 8) / f, "Land")],
        cues=[(h / f - 0.3, "swing"), (h / f, "hit"), ((h + 24) / f, "step")],
        does="Serve",
        again=1.9,
        view=dict(at=[0, 140, 0], yaw=-14, pitch=2, h=354),
        tall=dict(at=[0, 118, 0], yaw=-14, pitch=2, h=600),
        ball=dict(
            kind="tennis",
            at=round(h / f / v, 3),
            point=at,
            carry=carry,
            toss=round(let / f / v, 3),
            **{"in": vin},
            out=fwd * 3200 + [0, -330, 0],
            drag=0.3,
            fall=fall,
            gone=0.5,
            spin=20,
            r=3.35,
        ),
    )


def do_running():
    c = mc.amc(CMU / "09_01.amc", CMU / "09.asf").smooth(12, ankle=16, ball=16, foot=16, shank=16)
    a, T, m = 34, 88, 26
    go = (c.P["pelvis"][-1] - c.P["pelvis"][0]) / (c.n - 1) * [1, 0, 1]
    c = c.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(go[0], go[2])))))
    go = (c.P["pelvis"][a + T] - c.P["pelvis"][a]) / T * [1, 0, 1]
    line = np.arange(c.n)[:, None] * go
    P = {k: v - line for k, v in c.P.items()}
    G = c.G
    i = np.arange(a, a + T + 1)
    w = np.array([soft(0, 1, (x - (a + T - m)) / m) for x in i])
    print("speed", np.linalg.norm(go) * c.fps / 100, "m/s, stride", T / c.fps, "s")
    c = mc.Clip(
        {k: v[i] * (1 - w)[:, None] + v[np.maximum(i - T, 0)] * w[:, None] for k, v in P.items()},
        {
            k: np.stack([sk.slerp(v[j], v[max(0, j - T)], q) if q > 1e-3 else v[j] for j, q in zip(i, w)])
            for k, v in G.items()
        },
        c.fps,
    )
    c.free = True
    c.centre = c.P["pelvis"].mean(0)
    y = {x: c.P["ankle." + x][:, 1] for x in "LR"}
    land = sorted(int(np.argmin(y[x] + 0)) for x in "LR")
    v = 0.62
    print("lands", land)
    return pack(
        "running",
        c,
        33,
        start=9,
        speed=v,
        grip=0.62,
        loop=True,
        tracks=("ankle.L", "ankle.R", "knee.L", "knee.R", "wrist.L", "wrist.R"),
        beats=[(0, "Stride")],
        cues=[(q / c.fps, "step") for q in land],
        does="Running stride",
        stepin=1.5,
        view=dict(at=[0, 104, 0], yaw=-52, pitch=3, h=262),
        tall=dict(at=[0, 95, 0], yaw=-52, pitch=3, h=470),
    )


_R, _P = sk.solve(full(HERO))[:2]


def roll(
    q,
):  # how far each upper arm is turned about its own length, against how it hangs beside him. A shoulder gives about 90 degrees
    R, J, _, _ = sk.solve(q)
    o = {}
    for x in "LR":
        a0 = unit(_R["chest"].T @ (_P["fore." + x] - _P["upper." + x]))
        t = (R["chest"].T @ R["upper." + x]) @ (_R["chest"].T @ _R["upper." + x]).T
        a1 = t @ a0
        v = np.cross(a0, a1)
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        T = (np.eye(3) + K + K @ K / (1 + a0 @ a1 + 1e-9)).T @ t
        o[x] = float(
            np.degrees(np.arctan2(((T - T.T)[[2, 0, 1], [1, 2, 0]] / 2) @ a0, (np.trace(T) - 1) / 2))
        )
    return o


def do_climbing():  # recorded on a playground climbing frame. The holds, and the wall they are bolted to, are ours: every hand and foot that stops moving in the recording gets one
    a, T, m = 2210, 538, 58
    lean = np.radians(20)
    c = mc.amc(CMU / "01_11.amc", CMU / "01.asf").smooth(7, wrist=10, hand=9)
    h = (c.P["hip.L"] - c.P["hip.R"])[2150:2860].mean(0)
    c = c.spin(mc.ax(1, np.array(-np.degrees(np.arctan2(-h[2], h[0])))))
    RISE = 72.0
    o = c.P["pelvis"][2150] * [1, 0, 1] + [2, 0, 12]
    up = np.array([0, np.cos(lean), -np.sin(lean)])
    rise = up * RISE
    i = np.arange(a, a + T + 1)
    w = np.array([soft(0, 1, (x - (a + T - m)) / m) for x in i])
    line = lambda x: (
        ((np.asarray(x, float) - a) / T)[..., None] * rise
    )  # the end runs into the beginning, one hold higher; the wall slides past at a steady speed
    P = {
        k: (v[i] - line(i)) * (1 - w)[:, None] + (v[i - T] - line(i - T)) * w[:, None] for k, v in c.P.items()
    }
    G = {
        k: np.stack([sk.slerp(v[j], v[j - T], q) if q > 1e-3 else v[j] for j, q in zip(i, w)])
        for k, v in c.G.items()
    }
    c = mc.Clip({k: v - o for k, v in P.items()}, G, c.fps)
    c.centre = np.zeros(3)
    f = c.fps
    leg = np.median(
        np.linalg.norm(c.P["knee.L"] - c.P["hip.L"], axis=1)
        + np.linalg.norm(c.P["ankle.L"] - c.P["knee.L"], axis=1)
    )
    k = mc.LEG / leg
    low = np.mean([np.quantile(c.P["ankle." + x][:, 1], 0.04) for x in "LR"])
    drop = mc.BO["foot.L"][0][1] - low * k
    LIFT = 16.0
    put = lambda p: np.array(p, float) * k + [0, LIFT, 0]
    Z0 = 85.0 * k
    print("scale", round(k, 3))
    wall = lambda y: Z0 - (y - LIFT) * np.tan(lean)
    R_ = rise * k
    # each hold: where it is on the wall (sideways, height) for the first round, from which moment to which he is on it, and how many rounds up it belongs
    H = {
        "handL": [(24, 126, -400, 2438, 0), (24, 126, 2487, 9999, 1)],
        "handR": [(-19, 127, -400, 2340, 0), (-19, 127, 2391, 9999, 1)],
        "footL": [(17, 23, -400, 2500, 0), (26, -4, 2583, 2700, 1), (17, 23, 2746, 9999, 1)],
        "footR": [(-14, 26, -400, 2522, 0), (-14, 26, 2666, 9999, 1)],
    }
    # nobody climbs a ladder: every round the holds sit further left or right, higher or lower (cm), and his weight goes with them. The same recording three times over, three different ways up
    N = 3
    SIDE = {"handL": (17, -11, 4), "handR": (7, -17, -1), "footL": (13, -8, 9), "footR": (1, -20, 5)}
    HIGH = {"handL": (3, -5, 4), "handR": (-5, 4, 1), "footL": (-3, 4, 0), "footR": (4, -3, 2)}

    def hold(n, x, y, r, g):
        q = put([x, y, 0])
        g %= N
        q = q + [SIDE[n][g], HIGH[n][g], 0]
        q[2] = wall(q[1])
        return (
            q + r * R_
        )  # a point on the wall itself, in the world that does not move. g: which round it belongs to

    def side(n, x):  # how far to the side the hold he is on lies, at any moment of the three rounds
        g, t = int(x // T), a + x % T
        v = 0.0
        w = 0.0
        for _, _, t0, t1, r in H[n]:
            e = 13 if n[0] == "h" else 22
            k_ = soft(t0 - e, t0, t) * (1 - soft(t1, t1 + e, t))
            v += k_ * SIDE[n][(g + r) % N]
            w += k_
        return v / w if w > 0.02 else None

    from scipy.ndimage import gaussian_filter1d

    L_ = []
    for n in H:
        v = np.array([np.nan if (q := side(n, x)) is None else q for x in range(N * T)], float)
        ok = ~np.isnan(v)
        L_.append(np.interp(np.arange(N * T), np.flatnonzero(ok), v[ok]))
    sway = gaussian_filter1d(np.mean(L_, 0), 26, mode="wrap")
    sw = lambda x: float(np.interp(x % (N * T), np.arange(N * T), sway, period=N * T))
    print("sways", sway.min().round(1), sway.max().round(1))

    def at(
        n, x, free
    ):  # the limb goes where the recording takes it, and stays exactly on its hold while it is there
        g, t = int(min(x, N * T - 1e-6) // T), a + x - T * int(min(x, N * T - 1e-6) // T)
        p, on = np.array(free, float) + [sw(x), 0, 0], 0.0
        for x_, y, t0, t1, r in H[n]:
            q = hold(n, x_, y, r, g + r)
            q = q + (np.array([0, 0, -8.5]) if n[0] == "h" else np.array([0, 1.5, -17.0]))
            e = 13 if n[0] == "h" else 22
            k_ = soft(t0 - e, t0, t) * (1 - soft(t1, t1 + e, t))
            p = p * (1 - k_) + (q - R_ * (t - a) / T) * k_
            on = max(on, k_)
        return p, on

    TURN = None  # how far his chest opens towards a hand that is close beside him
    OUT = None  # which way each elbow points, so no shoulder is ever rolled further than it goes

    def given(fr):
        S = [full(q) for q in mc.specs(c, [min(x, N * T - 1e-6) % T for x in fr], grip=0.62, floor=low)]
        for q, X_ in zip(S, fr):
            x = min(X_, N * T - 1e-6) % T
            j = min(int(x), c.n - 2)
            u = x - j
            raw = lambda n: put(c.P[n][j] * (1 - u) + c.P[n][j + 1] * u)
            q["pelvis"] = tuple(np.array(q["pelvis"]) + [sw(X_), LIFT - drop, 0])
            q["hold"] = True
            q["tilt"] = tuple(
                np.array(q["tilt"], float)
                + [0, 0 if TURN is None else np.interp(X_ % (N * T), *TURN, period=N * T), 0]
            )
            for s, sg in (("L", 1), ("R", -1)):
                q.pop("arm" + s)
                el = np.array(q["elbow" + s])
                q["elbow" + s] = tuple(
                    unit(el + [0.35 * sg, -0.1, -0.1])
                    if OUT is None
                    else unit(
                        np.array(
                            [
                                np.interp(X_ % (N * T), OUT[0], OUT[1][s][:, k_], period=N * T)
                                for k_ in range(3)
                            ]
                        )
                    )
                )
                p, on = at("hand" + s, X_, raw("wrist." + s) + [0, 6, 5])
                q["hand" + s] = tuple(p)
                q["grip" + s] = 0.34 + 0.30 * on
                th = 20.0
                for _ in range(
                    4
                ):  # the wrist only bends so far: high holds are hung from, low ones pushed down on
                    q["fingers" + s] = (0, np.cos(np.radians(th)), np.sin(np.radians(th)))
                    q["palm" + s] = (0, -np.sin(np.radians(th)), np.cos(np.radians(th)))
                    _, J, _, _ = sk.solve(q)
                    fo = unit(J["hand." + s] - J["fore." + s])
                    th = 0.5 * th + 0.5 * float(np.clip(40 - np.degrees(np.arctan2(fo[1], fo[2])), 16, 96))
                p, on = at("foot" + s, X_, raw("ankle." + s))
                q["foot" + s] = tuple(p)
                q["toe" + s] = (34 - 26 * on, 14 + 8 * on)
                q["knee" + s] = tuple(unit(np.array(q["knee" + s]) + [0.45 * sg, 0.1, 0]))
            for _ in range(
                8
            ):  # never further from any hold than his limbs are long: his weight goes towards the one he cannot reach
                _, J, _, miss = sk.solve(q)
                far = {k_: miss.get(k_, 0) for k_ in ("foot.L", "foot.R", "hand.L", "hand.R")}
                k_ = max(far, key=far.get)
                if far[k_] < 0.4:
                    break
                q["pelvis"] = tuple(
                    np.array(q["pelvis"])
                    + unit(
                        np.array(q[k_.replace(".", "")])
                        - J[("thigh." if k_[0] == "f" else "upper.") + k_[-1]]
                    )
                    * far[k_]
                    * (1.03 if k_[0] == "f" else 0.7)
                )
        return S

    seen = pathlib.Path(__file__).resolve().parents[1] / "assets/poly/climb_reach.npz"
    key = str((sorted(SIDE.items()), sorted(HIGH.items()), T, N))
    old = np.load(seen) if seen.exists() else None  # the search takes minutes: kept until a hold moves
    if old is not None and str(old["key"]) == key:
        X9 = old["X"]
        TURN = (X9, old["turn"])
        OUT = (X9, {s: old[s] for s in "LR"})
    else:
        X9 = np.arange(0, N * T, 9.0)
        S9 = given(X9)
        WAYS = lambda sg: [
            unit(np.array([x * sg, y, z]))
            for x, y, z in (
                (0.5, -1, -0.25),
                (1, -0.3, -0.2),
                (1, -0.9, 0.1),
                (0.2, -1, 0.3),
                (1, 0.25, -0.3),
                (0, -1, -0.7),
                (0.6, -0.5, -1),
            )
        ]

        def worst(q, dy):
            q = {**q, "tilt": tuple(np.array(q["tilt"], float) + [0, dy, 0])}
            return max(
                min(abs(roll({**q, "elbow" + s: tuple(c_)})[s]) for c_ in [q["elbow" + s]] + WAYS(sg)[:4])
                for s, sg in (("L", 1), ("R", -1))
            )

        need = np.array(
            [
                0.0
                if worst(q, 0) < 80
                else min(
                    (0, -10, 10, -20, 20, -30, 30), key=lambda dy: max(0, worst(q, dy) - 78) + 0.5 * abs(dy)
                )
                for q in S9
            ]
        )
        TURN = (X9, gaussian_filter1d(need, 1.6, mode="wrap"))
        print("chest opens by", TURN[1].min().round(), TURN[1].max().round())
        S9 = given(X9)
        OUT = (
            X9,
            {},
        )  # for every moment, the elbow that rolls the shoulder least, without darting from one place to another
        for s, sg in (("L", 1), ("R", -1)):
            far = lambda p, q: np.degrees(np.arccos(np.clip(np.asarray(p) @ np.asarray(q), -1, 1)))
            ways = WAYS(sg)
            cost, vec = [], []
            for q in S9:
                own = unit(np.array(q["elbow" + s], float))
                C_ = [own] + ways
                vec.append(C_)
                cost.append(
                    [
                        max(0.0, abs(roll({**q, "elbow" + s: tuple(c_)})[s]) - 72) + 0.12 * far(c_, own)
                        for c_ in C_
                    ]
                )
            best = [np.array(cost[0])]
            back = []
            for i_ in range(1, len(S9)):
                step_ = best[-1][:, None] + np.array(
                    [[0.35 * far(p, q) for q in vec[i_]] for p in vec[i_ - 1]]
                )
                back.append(step_.argmin(0))
                best.append(step_.min(0) + cost[i_])
            way = [int(best[-1].argmin())]
            for b_ in reversed(back):
                way.append(int(b_[way[-1]]))
            OUT[1][s] = gaussian_filter1d(
                np.array([v[w_] for v, w_ in zip(vec, reversed(way))]), 0.9, axis=0, mode="wrap"
            )
    np.savez(seen, key=key, X=X9, turn=TURN[1], **OUT[1])
    r_ = [roll(q) for q in given(X9)]
    print("arms rolled at most", {s: round(max(abs(r[s]) for r in r_)) for s in "LR"})
    spots, where = [], {}
    for g in range(N):  # hands: where he takes them. Feet: under his toes, wherever they come to rest
        for n in ("handL", "handR"):
            where[n, g] = len(spots)
            spots.append([n, *np.round(hold(n, *H[n][0][:2], 0, g) + R_ * g, 2).tolist()])
        for n, t in (("footL", 2380), ("footL", 2650), ("footR", 2400)):
            x = g * T + t - a
            _, J, _, _ = sk.solve(given([x])[0])
            spots.append([n, *np.round(J["toes." + n[-1]] + R_ * x / T, 2).tolist()])
    ALL = given(np.arange(0, N * T, 9))
    M_ = [sk.solve(q)[3] for q in ALL]
    print(
        "furthest from a hold",
        {k_: round(max(m_.get(k_, 0) for m_ in M_), 1) for k_ in ("hand.L", "hand.R", "foot.L", "foot.R")},
    )
    c3 = mc.Clip(
        {k: np.concatenate([x[:T]] * N + [x[T : T + 1]]) for k, x in c.P.items()},
        {k: np.concatenate([x[:T]] * N + [x[T : T + 1]]) for k, x in c.G.items()},
        c.fps,
    )
    c3.centre = c.centre
    ts = lambda t, g: (t - a + g * T) / f
    grabs = [
        [round(ts(t, g), 3), where[n, (g + 1) % N], (g + 1) // N]
        for g in range(N)
        for t, n in ((2389, "handR"), (2486, "handL"))
    ]
    return pack(
        "climbing",
        c3,
        44 * N,
        start=11,
        speed=1.0,
        given=given,
        loop=True,
        least=0.34,
        step_in=(0.30, 0.68, 0.56, 0.98),
        arms_in=(0, 0.56),
        extra=dict(
            wall=dict(
                z=round(Z0 + LIFT * np.tan(lean), 2),
                lean=20,
                rise=round(RISE * k * N, 3),
                rounds=N,
                holds=spots,
                grabs=grabs,
            )
        ),
        beats=[(0, "Up and right"), (T / f, "Across to the left"), (2 * T / f, "Straight up")],
        cues=sorted(
            [
                (ts(t, g), n)
                for g in range(N)
                for t, n in ((2389, "hold"), (2486, "hold"), (2582, "toe"), (2665, "toe"), (2744, "toe"))
            ]
        ),
        does="Overhanging wall",
        stepin=2.1,
        view=dict(at=[0, 120, 20], yaw=-140, pitch=2, h=330),
        tall=dict(at=[0, 120, 20], yaw=-140, pitch=2, h=470),
    )


STANDS = dict(
    head=(1.0, 167.9, -1.9),
    chest=(1.0, 131.0, -1.5),
    **{"clav.L": (19.0, 146.0, -3.0), "clav.R": (-17.0, 146.0, -3.0)},
)  # where helmet, pads and caps sit on him as he stands on the page


def worn(
    A, H, parts
):  # how each piece he wears moves with its bone: place and turn, from the way he stands on the page
    from scipy.spatial.transform import Rotation as Rot

    R0, P0, _, _ = sk.solve(H)
    o = {}
    for p in parts:
        L = []
        for q in A:
            R, P, _, _ = sk.solve(q)
            T = R[p] @ R0[p].T
            at = P[p] + T @ (np.array(STANDS[p]) - P0[p])
            w = Rot.from_matrix(T).as_quat()
            w = -w if L and np.dot(w, L[-1][3:]) < 0 else w
            L.append([*np.round(at, 2).tolist(), *np.round(w, 4).tolist()])
        o[p] = L
    return o


def do_gridiron():
    import gridiron as g
    from scipy.ndimage import gaussian_filter1d
    from scipy.spatial.transform import Rotation as Rot

    c = g.carrier()
    n, f = c.n, c.fps
    KICK = (290.0, 2.2)
    HITS = [
        (42, -30, (-28, 179.06), KICK),
        (122, -50, (-34, 355.06), KICK),
    ]  # frame, turn, place: found by gridiron.find so that shoulder meets chest and nobody passes through anybody
    z = c.P["pelvis"][:, 2]
    Z = gaussian_filter1d(np.r_[np.full(120, z[0]), z, np.full(120, z[-1])], 26)[120:-120]
    Z = Z - Z[0]
    Z = Z / Z[-1] * (z[-1] - z[0])
    L = float(Z[-1])
    print("runs", round(L), "cm")  # the ground is carried past underneath him, so the camera can stay close
    frames = np.arange(n)
    slow = np.minimum.reduce([1 - 0.52 * np.exp(-(((frames - h - 7) / 15.0) ** 2)) for h, *_ in HITS])
    v = 0.86 * slow
    clock = np.r_[0, np.cumsum(1 / f / ((v[1:] + v[:-1]) / 2))]
    mid = np.array([4, 0, 6.0])

    def given(fr):
        S = g.runner(c, fr)
        for q, x in zip(S, fr):
            off = np.array([0, 0, np.interp(x, frames, Z)]) + mid
            for k_ in ("pelvis", "footL", "footR"):
                q[k_] = tuple(np.array(q[k_]) - off)
        return S

    c.centre = np.zeros(3)
    land = []
    for x in "LR":
        a = c.P["ankle." + x]
        sp = np.linalg.norm(np.gradient(a, axis=0), axis=1) * f
        still = (sp < 75) & (a[:, 1] < 13)
        land += [int(i) for i in np.flatnonzero(still[1:] & ~still[:-1]) if sp[max(0, i - 14)] > 160]
    land = sorted(land)
    land = [a for i, a in enumerate(land) if i == 0 or a - land[i - 1] > 10]
    print("feet land at", land)

    def rig(A, H, fr, start):
        go = [0.0] * start + np.interp(fr, frames, Z).tolist() + [L] * (len(A) - start - len(fr))
        ball = []
        for q in A:
            R, P, _, _ = sk.solve(q)
            e, w = P["fore.L"], P["hand.L"]
            a = unit(w - e)
            inn = P["chest"] + R["chest"] @ np.array([0, 4.0, 6.0]) - (e + w) / 2
            inn = unit(inn - a * (inn @ a))
            y = unit(a * 0.96 + inn * 0.10 + np.array([0, 0.12, 0]))
            zz = unit(np.cross(y, inn))
            xx = np.cross(y, zz)
            o_ = e + a * 16.5 + inn * 9.2 + np.array([0, 0.8, 0])
            w_ = Rot.from_matrix(np.stack([xx, y, zz], 1)).as_quat()
            w_ = -w_ if ball and np.dot(w_, ball[-1][3:]) < 0 else w_
            ball.append([*np.round(o_, 2).tolist(), *np.round(w_, 4).tolist()])
        return dict(
            go=np.round(go, 2).tolist(),
            step=round(L, 2),
            wear=worn(A, H, ["head"]),
            oval=ball,
            real=[0.0] * start
            + np.round(np.array(fr) / f, 4).tolist()
            + [round((n - 1) / f, 4)] * (len(A) - start - len(fr)),
        )

    men = [
        dict(at=round(h / f, 4), x=p[0] - mid[0], z=round(p[1] - mid[2], 2), turn=180 + phi)
        for h, phi, p, _ in HITS
    ]
    out = pack(
        "gridiron",
        c,
        50,
        start=11,
        back=10,
        given=given,
        clock=clock,
        rig=rig,
        grip=0.45,
        tracks=("ankle.L", "ankle.R", "wrist.R", "elbow.R", "chest"),
        arms_in=(0.1, 0.9),
        beats=[
            (0, "Run"),
            ((HITS[0][0] - 8) / f, "Shoulder down"),
            (150 / f, "Break free"),
            (225 / f, "Stop"),
        ],
        cues=[(a / f, "step") for a in land if all(abs(a - h) > 6 for h, *_ in HITS)]
        + [(h / f, "pads") for h, *_ in HITS]
        + [((h + 54) / f, "fall") for h, *_ in HITS],
        extra=dict(cast="gridiron_b", men=men, mark=round(float(clock[HITS[0][0]]), 3)),
        does="Run into contact",
        stepin=1.8,
        again=2.3,
        view=dict(at=[0, 95, 0], yaw=70, pitch=3, h=330),
        tall=dict(at=[0, 95, 0], yaw=70, pitch=3, h=560),
    )
    if QUICK:
        return out
    sp, *_ = out
    U = [-0.9, 0, 0.035, 0.07, 0.105, 0.14, 0.18, 0.22, 0.27, 0.32, 0.38, 0.46, 0.58, 0.74, 0.95, 1.2]
    D = [g.defender(u, KICK) for u in U]
    H = full(HERO)
    X = []
    for u, q in zip(U, D):  # nobody sinks into the ground
        for _ in range(3):
            b = sp.BODY.pose(q)[0]
            y = b[:, 1].min()
            if y > -0.25 and (u < 0.4 or y < 0.6):
                break
            for k_ in ("pelvis", "footL", "footR"):
                q[k_] = tuple(np.array(q[k_]) - [0, y, 0])
        X.append(sp.BODY.pose(q)[0])
    fl = sp.BODY.pose(HERO)[0][:, 1].min()
    H["pelvis"] = tuple(np.array(H["pelvis"]) - [0, fl, 0])
    sp.make("gridiron_b", X, dict(real=U, wear=worn(D, H, ["head", "chest", "clav.L", "clav.R"])), shades=6)
    return out


def cast(
    name, sp, D, real, parts
):  # somebody else in the scene: his poses, when each happens, and what he wears
    H = full(HERO)
    X = []
    for q in D:
        for _ in range(3):
            b = sp.BODY.pose(q)[0]
            y = b[:, 1].min()
            if y > -0.25:
                break
            for k_ in ("pelvis", "footL", "footR"):
                q[k_] = tuple(np.array(q[k_]) - [0, y, 0])
        X.append(sp.BODY.pose(q)[0])
    fl = sp.BODY.pose(HERO)[0][:, 1].min()
    H["pelvis"] = tuple(np.array(H["pelvis"]) - [0, fl, 0])
    sp.make(name, X, dict(real=real, wear=worn(D, H, parts)), shades=6)


def do_baseball():
    import batting as g

    c, Q, ball, miss = g.poses(np.arange(g.A, g.B + 1))
    print("reach", round(max(miss), 1), "ball", ball.round(1))
    h = g.HIT - g.A
    tip = np.array([q["club"][0] + q["club"][1] * g.LONG for q in Q])
    cc = c.cut(g.A, g.B + 1)
    f = c.fps
    v = 0.72
    print(
        "end of the bat",
        (np.linalg.norm(np.gradient(tip, axis=0), axis=1) * f / 100)[h - 8 : h + 9 : 2].round(),
        "m/s",
    )
    air = 0.66
    fall = 0.5
    S2, real, hand = g.pitcher()
    at_ = np.array([ball[0], 0, ball[2] - 30 + 1844.0])
    let = at_ + mc.ax(1, np.array(180.0)) @ hand
    e = (1 - np.exp(0.12 * air)) / 0.12
    vin = (let - ball + [0, 0.5 * 981 * fall * air * air, 0]) / e
    print("pitch from", let.round(), "speed", np.linalg.norm(vin).round(), "arrives on", vin.round())
    men = [
        dict(
            at=round(h / f - air * v - (g.THROW - g.PF) / 120, 4),
            x=round(at_[0], 1),
            z=round(at_[2], 1),
            turn=180,
        )
    ]
    n = g.B - g.A
    rig = lambda A, H, fr, start: dict(
        wear=worn(A, H, ["head"]),
        real=[0.0] * start
        + np.round(np.array(fr) / f, 4).tolist()
        + [round(n / f, 4)] * (len(A) - start - len(fr)),
    )
    out = pack(
        "baseball",
        cc,
        38,
        start=9,
        back=12,
        speed=v,
        given=lambda fr: g.poses(np.array(fr) + g.A)[1],
        way_back=g.back,
        tool=Club(Q[0], "baseball", g.LONG),
        extra_tracks=[tip * 0.4],
        beats=[
            (0, "Pitch"),
            ((290 - g.A) / f, "Step"),
            ((318 - g.A) / f, "Swing"),
            ((h + 9) / f, "Follow through"),
        ],
        cues=[((320 - g.A) / f, "step"), (h / f - 0.22, "swing"), (h / f, "hit")],
        does="Batting swing",
        again=2.2,
        rig=rig,
        extra=dict(cast="baseball_b", men=men),
        view=dict(at=[0, 112, 0], yaw=-84, pitch=3, h=300),
        tall=dict(at=[0, 110, 0], yaw=-84, pitch=3, h=560),
        ball=dict(
            kind="baseball",
            at=round(h / f / v, 3),
            point=ball,
            **{"in": vin},
            out=[0, 1500, 3300],
            drag=0.12,
            fall=fall,
            lead=air,
            gone=0.5,
            spin=-20,
            r=3.7,
        ),
    )
    if QUICK:
        return out
    cast("baseball_b", out[0], S2, real, ["head"])
    return out


def do_volleyball():
    import spiking as g

    c = g.clip()
    H = g.hand(c)
    a, b, f, h = g.A, g.B, c.fps, g.HIT - g.A
    v = 0.74
    w = c.P["wrist.R"][g.HIT + 4] - c.P["wrist.R"][g.HIT - 4]
    way = np.degrees(np.arctan2(w[0], w[2]))
    print("hand moves", (w * f / 8 / 100).round(1), "m/s, towards", way.round())
    way = np.clip(way, -14, 14)
    c = c.cut(a, b)
    c.free = True
    c.centre = c.P["pelvis"][h] * [1, 0, 1] - np.array([0, 0, 118.0])
    fwd = yaw(way)
    up = np.array([0, 1.0, 0])

    def open_(q, i):
        w = float(soft(g.OFF - a + 2, g.OFF - a + 22, i) * (1 - soft(h + 26, h + 58, i)))
        snap = np.radians(np.interp(i, [0, h - 16, h - 5, h + 3, h + 11, h + 30], [0, -24, -20, 24, 40, 12]))
        land(q, i)
        if w <= 0:
            return
        for x in "LR":
            fo = unit(np.array(q["arm" + x][1]))
            j = min(int(i) + a, len(H[x][0]) - 1)
            u = min(1.0, H[x][2][j] / 0.55)
            p = unit(H[x][1][j]) * u + fwd * (1 - u) + (fwd * 0.8 if x == "R" and i > h - 12 else 0)
            p = unit(p - fo * (p @ fo))
            k_ = snap if x == "R" else np.radians(-14)
            fi = unit(fo * np.cos(k_) + p * np.sin(k_))
            p = unit(p * np.cos(k_) - fo * np.sin(k_))
            for n, t in (("fingers", fi), ("palm", p)):
                q[n + x] = tuple(unit((1 - w) * np.array(q[n + x]) + w * t))
            q["grip" + x] = (1 - w) * 0.3 + w * 0.10

    def land(
        q, i
    ):  # where the two recordings meet, his arms would swing behind him and out again. He comes down with both in front of him, for balance
        g = float(soft(h + 24, h + 52, i))
        e = float(soft(h + 62, c.n - 4, i))
        side = yaw(way + 90)
        if g <= 0:
            return
        for x, sg, U, F in (("R", -1, (-48, -66), (-6, -30)), ("L", 1, (-40, -62), (4, -26))):
            up_, fo = (
                unit(
                    np.cos(np.radians(a_ + (b_ - a_) * e)) * fwd
                    + np.sin(np.radians(a_ + (b_ - a_) * e)) * up
                    + side * sg * k_
                )
                for (a_, b_), k_ in ((U, 0.42), (F, 0.10))
            )
            A_ = q["arm" + x]
            q["arm" + x] = (
                tuple(unit((1 - g) * np.array(A_[0]) + g * up_)),
                tuple(unit((1 - g) * np.array(A_[1]) + g * fo)),
            )
            q["fingers" + x] = tuple(unit((1 - g) * np.array(q["fingers" + x]) + g * fo))
            q["palm" + x] = tuple(
                unit((1 - g) * np.array(q["palm" + x]) + g * unit(-sg * side * 0.7 - up * 0.6))
            )

    Q = full(mc.specs(c, [h], grip=0.3)[0])
    open_(Q, h)
    R_, J, _, _ = sk.solve(Q)
    m, n = hands((R_, J), "R")
    at = m + n * 11.5
    print(
        "meets the ball at",
        at.round(),
        "shoulder",
        J["upper.R"].round(),
        "feet",
        J["foot.L"].round(),
        "pelvis",
        J["pelvis"].round(),
        "palm",
        n.round(2),
        "elbow",
        J["fore.R"].round(),
    )
    clock = np.cumsum(np.r_[0, 1 / np.interp(np.arange(c.n - 1), [0, 30], [0.34, 1])]) / f / v
    push = np.zeros((c.n, 3))
    push[:, 0] = np.cumsum(
        9.0 * np.exp(-np.arange(c.n) / 9.0)
    )  # he gathers speed in the first steps, and those get more moments
    lead = 1.15
    fall = v * v
    set_ = at * [0, 0, 1] + np.array([-330.0, 205, 6])
    vin = (set_ - at + [0, 0.5 * 981 * fall * lead * lead, 0]) / (
        (1 - np.exp(0.25 * lead)) / 0.25
    )  # a set: thrown up from beside the net, coming down where he meets it
    return pack(
        "volleyball",
        c,
        40,
        start=11,
        back=17,
        speed=v,
        grip=0.3,
        change=open_,
        steps=(2, 4),
        again=3.0,
        stepin=2.0,
        tracks=("wrist.R", "wrist.L", "ankle.L", "ankle.R", "pelvis"),
        extra_tracks=(push,),
        clock=clock,
        beats=[
            (0, "Run up"),
            ((352 - a) / f, "Jump"),
            ((g.HIT - 14 - a) / f, "Hit"),
            ((g.HIT + 22 - a) / f, "Land"),
        ],
        cues=[
            ((302 - a) / f, "step"),
            ((336 - a) / f, "step"),
            ((350 - a) / f, "step"),
            (h / f - 0.24, "swing"),
            (h / f, "hit"),
            ((459 - a) / f, "step"),
        ],
        does="Spike",
        view=dict(at=[0, 150, 40], yaw=-150, pitch=4, h=380),
        tall=dict(at=[0, 130, 40], yaw=-150, pitch=4, h=640),
        ball=dict(
            kind="volleyball",
            at=round(float(clock[h]), 3),
            point=at,
            **{"in": vin},
            out=fwd * 1700 + [0, -420, 0],
            drag=0.25,
            fall=fall,
            lead=lead,
            gone=0.5,
            spin=9,
            r=10.5,
        ),
    )


BAG_R = 18.0  # the punch bag: 36 cm across, hung from a beam. On the page it is pushed by whatever touches it


def bagged(
    c, fr, Q, reach, peaks
):  # reach(R, J) -> {name: (middle, radius)} of what does the hitting. Hangs the bag so that every blow lands, and says when each one arrives
    T = [reach(*sk.solve(q)[:2]) for q in Q]
    at = [T[p][n][0] for p, n in peaks]
    r = T[0][peaks[0][1]][1]
    x = float(np.mean([a[0] for a in at]))
    z = min(a[2] + np.sqrt(max(0, (BAG_R + r) ** 2 - (a[0] - x) ** 2)) for a in at) - 3.5
    when = []
    for p, n in peaks:
        i = p
        while i > 0 and np.hypot(T[i - 1][n][0][0] - x, T[i - 1][n][0][2] - z) < BAG_R + r and p - i < 14:
            i -= 1
        when.append(i)
    print(
        "bag at",
        round(x, 1),
        round(z, 1),
        "lands",
        [(w, np.round(T[p][n][0]).tolist()) for w, (p, n) in zip(when, peaks)],
    )
    return [round(x, 1), round(z, 1)], when


def touching(reach):
    return lambda A, H, fr, start: (
        lambda L: dict(
            touch={n: dict(r=L[0][n][1], at=[np.round(l[n][0], 2).tolist() for l in L]) for n in L[0]}
        )
    )([reach(*sk.solve(q)[:2]) for q in A])


def inhand(A, parts):  # something that covers the hand: place and turn of the hand itself
    from scipy.spatial.transform import Rotation as Rot

    o = {}
    for p in parts:
        L = []
        for q in A:
            R, J, _, _ = sk.solve(q)
            w = Rot.from_matrix(R[p]).as_quat()
            w = -w if L and np.dot(w, L[-1][3:]) < 0 else w
            L.append([*np.round(J[p], 2).tolist(), *np.round(w, 4).tolist()])
        o[p] = L
    return o


def do_boxing():
    a, b, v = 694, 872, 0.82
    c = mc.amc(CMU / "14_02.amc", CMU / "14.asf").smooth(12, wrist=18, hand=18, elbow=16).flip()
    go = lambda h, x: (lambda q: np.degrees(np.arctan2(q[0], q[2])))(
        c.P["wrist." + x][h] - c.P["shoulder." + x][h]
    )
    c = c.spin(mc.ax(1, np.array(-(go(715, "L") + go(753, "R")) / 2))).cut(a, b)
    c.free = True
    f = c.fps
    c.centre = np.array([4.0, 0, -4])
    arm = {
        x: np.linalg.norm(c.P["elbow." + x] - c.P["shoulder." + x], axis=1).mean()
        + np.linalg.norm(c.P["wrist." + x] - c.P["elbow." + x], axis=1).mean()
        for x in "LR"
    }

    def fist(q, i):  # the wrist is straight behind the fist, the palm turns down as the arm goes out
        j = min(int(i), c.n - 2)
        for x, sg in (("L", 1), ("R", -1)):
            fo = unit(np.array(q["arm" + x][1]))
            e = np.linalg.norm(c.P["wrist." + x][j] - c.P["shoulder." + x][j]) / arm[x]
            w = soft(0.62, 0.95, e)
            p = np.array([-sg * (1 - w), -0.25 - 0.75 * w, 0.0])
            p = unit(p - fo * (p @ fo))
            q["fingers" + x], q["palm" + x], q["grip" + x] = tuple(fo), tuple(p), 0.8

    reach = lambda R, J: {
        x: (J["hand." + x] + R["hand." + x] @ np.array([10.0 * sg, 0, 0]), 9.5)
        for x, sg in (("L", 1), ("R", -1))
    }
    ALL = np.arange(c.n - 1)
    Q = [full(q) for q in mc.specs(c, ALL, grip=0.8)]
    [fist(q, i) for q, i in zip(Q, ALL)]
    bag, when = bagged(c, ALL, Q, reach, [(715 - a, "L"), (754 - a, "R"), (792 - a, "L")])
    T = touching(reach)
    return pack(
        "boxing",
        c,
        40,
        start=9,
        back=9,
        speed=v,
        grip=0.8,
        change=fist,
        beats=[(0, "Jab"), ((734 - a) / f, "Cross"), ((774 - a) / f, "Jab"), ((806 - a) / f, "Guard")],
        cues=[(w / f, "hit") for w in when] + [((836 - a) / f, "step")],
        does="Jab, cross, jab",
        again=1.4,
        rig=lambda A, H, fr, s: {**T(A, H, fr, s), "wear": inhand(A, ["hand.L", "hand.R"])},
        extra=dict(bag=bag, mark=round(when[0] / f / v, 3)),
        view=dict(at=[0, 110, 20], yaw=-78, pitch=3, h=300),
        tall=dict(at=[0, 110, 20], yaw=-78, pitch=3, h=520),
    )


def accad(name):  # 30 pictures a second: filled in smoothly to 120
    from scipy.interpolate import CubicSpline

    J_ = {"pelvis": "Hips", "chest": "Spine1", "neck": "Neck", "head": "Head"}
    G_ = {"pelvis": "Hips", "chest": "Spine1", "head": "Head"}
    for s, w in (("L", "Left"), ("R", "Right")):
        J_.update(
            {
                f"clav.{s}": w + "Shoulder",
                f"shoulder.{s}": w + "Arm",
                f"elbow.{s}": w + "ForeArm",
                f"wrist.{s}": w + "Hand",
                f"hand.{s}": w + "Hand>",
                f"hip.{s}": w + "UpLeg",
                f"knee.{s}": w + "Leg",
                f"ankle.{s}": w + "Foot",
                f"ball.{s}": w + "ToeBase",
            }
        )
        G_.update(
            {
                f"clav.{s}": w + "Shoulder",
                f"upper.{s}": w + "Arm",
                f"fore.{s}": w + "ForeArm",
                f"hand.{s}": w + "Hand",
                f"thigh.{s}": w + "UpLeg",
                f"shank.{s}": w + "Leg",
                f"foot.{s}": w + "Foot",
            }
        )
    c = mc.bvh(RAW / f"accad/{name}.bvh", dict(P=J_, G=G_))
    t = np.arange(0, c.n - 1 + 1e-6, 0.25)
    P = {k: CubicSpline(np.arange(c.n), v)(t) for k, v in c.P.items()}
    G = {
        k: np.stack(
            [
                sk.slerp(v[min(int(x), c.n - 2)], v[min(int(x), c.n - 2) + 1], x - min(int(x), c.n - 2))
                for x in t
            ]
        )
        for k, v in c.G.items()
    }
    fr = lambda x, y: (lambda x, y: np.stack([x, y, np.cross(x, y)], -1))(
        unit(x), unit(y - unit(x) * np.sum(y * unit(x), 1, keepdims=True))
    )
    G["pelvis"] = fr(P["hip.L"] - P["hip.R"], P["chest"] - P["pelvis"])
    G["chest"] = fr(P["shoulder.L"] - P["shoulder.R"], P["neck"] - P["chest"])
    up = P["head"] - P["neck"]
    G["head"] = fr(
        G["chest"][:, :, 0], up
    )  # the file keeps its joints turned its own way, so his turns are read off where the joints are
    for s in "LR":
        f_ = unit(P["ball." + s] - P["ankle." + s])
        G["foot." + s] = fr(
            np.cross(P["knee." + s] - P["ankle." + s], f_),
            np.cross(f_, np.cross(P["knee." + s] - P["ankle." + s], f_)),
        )
    return mc.Clip(P, G, c.fps * 4)


def do_kick():  # a combination by one fighter: kicking.py puts the recordings together
    import kicking as g

    r = g.Round(accad, full)
    S = [sk.solve(q)[:2] for q in r.poses(np.arange(r.n))]
    f = g.FPS
    bag = [0.0, 87.0]
    when = g.arrive(r, S, bag, BAG_R + 7)
    frames = np.arange(r.n)
    v = 0.88 * (1 - 0.45 * np.max([np.exp(-(((frames - w) / 12.0) ** 2)) for w in when], axis=0))
    clock = np.r_[0, np.cumsum(1 / f / ((v[1:] + v[:-1]) / 2))]
    early = lambda w, s: float(np.interp(clock[w] - s, clock, frames))
    b = r.begin
    steps = g.lands(S, clock)
    print(
        "lands on the bag at",
        [round(float(clock[w]), 2) for w in when],
        "of",
        round(float(clock[-1]), 2),
        "s, overall",
        round(r.n / f / float(clock[-1]), 2),
        "of real speed; feet at",
        [round(float(clock[w]), 2) for w in steps],
    )

    def rig(A, H, fr, start):
        at = {x: [] for x in "RL"}
        G = [0] * start + list(fr) + [r.n - 1] * (len(A) - start - len(fr))
        for q, m in zip(A, G):
            R, J = sk.solve(q)[:2]
            [at[x].append(np.round(g.reach(R, J, x, r.ball(m)), 2).tolist()) for x in at]
        return dict(touch={"foot." + x: dict(r=7.0, at=at[x]) for x in at})

    names = [n for _, _, n, _ in r.blows]
    starts = [b[1] + 26, b[2] + 38, b[3] + 42, b[4] + 40]
    return pack(
        "martial-arts",
        g.Spots([J for _, J in S]),
        104,
        start=9,
        back=12,
        given=lambda fr: r.poses(fr),
        clock=clock,
        rig=rig,
        tracks=("ankle.L", "ankle.R", "knee.L", "knee.R", "wrist.L", "wrist.R"),
        beats=[(0, "Guard")] + [(s / f, n) for s, n in zip(starts, names)] + [((b[5] + 40) / f, "Guard")],
        cues=sorted(
            [(early(w, 0.2) / f, "swing") for w in when]
            + [(w / f, "hit", s) for w, s in zip(when, (0.7, 0.85, 0.85, 1.0))]
            + [(w / f, "step") for w in steps]
            + [(when[-1] / f, "shout")]
        ),
        does="Kicking combination",
        again=1.8,
        extra=dict(bag=bag, mark=round(float(clock[when[0]]), 3)),
        view=dict(at=[0, 105, 10], yaw=80, pitch=3, h=300),
        tall=dict(at=[0, 105, 10], yaw=80, pitch=3, h=560),
    )


def do_swimming():  # front crawl: crawl.py puts the stroke together
    import crawl as cr

    c, ph, face, roll = cr.clip()
    T, f, v, HIPS = cr.T, c.fps, 1.15, 92.0
    low = float(np.median(c.P["pelvis"][:, 1]))
    at_ = lambda b: mc.BO[b][0]
    Lt, Ls = (
        np.linalg.norm(at_(a + ".L") - at_(b + ".L")) for a, b in (("shank", "thigh"), ("foot", "shank"))
    )

    def given(fr):  # face down in the water: hips just under the surface, feet pointed, flat hands
        S = [full(q) for q in mc.specs(c, fr, grip=0.10, floor=low)]
        for q, x in zip(S, fr):
            q["hold"] = True
            dy = HIPS - q["pelvis"][1] - mc.J["pelvis"][1]
            q["pelvis"] = tuple(np.array(q["pelvis"]) + [0, dy, 0])
            R0 = sk.euler(*q["tilt"])
            front = R0 @ np.array([0, 0, 1.0])
            for s, sg in (("L", 1), ("R", -1)):
                th, l = cr.leg(c, x, s)
                hip = np.array(q["pelvis"]) + mc.J["pelvis"] + R0 @ (at_("thigh." + s) - mc.J["pelvis"])
                q["foot" + s] = tuple(
                    hip + th * Lt * 0.998 + l * Ls * 0.998
                )  # not from specs: there no foot may go under the floor, and that is what kept the legs of the first swimmer still
                q["toe" + s] = (float(np.degrees(np.arctan2(-l[2], -l[1])) % 360 + 58), 8.0)
                bend = np.clip(np.linalg.norm(np.cross(th, l)) / 0.30, 0, 1)
                kn = th * Lt - (th * Lt + l * Ls) / 2
                q["knee" + s] = tuple(unit(unit(kn) * bend + front * (1.15 - bend)))
                fo = unit(np.array(q["arm" + s][1]))
                p = float(np.interp(x, np.arange(c.n), np.unwrap(ph[s] * 2 * np.pi)) / (2 * np.pi) % 1)
                w = cr.palm(p, sg)
                w = w - fo * (w @ fo)
                q["fingers" + s] = tuple(fo)
                q["palm" + s] = tuple(unit(w))
                q["grip" + s] = 0.07
        return S

    into = {s: int(np.argmin(ph[s][:T])) for s in "LR"}
    fine = np.arange(0, T + 1, 2)
    tips = [sk.solve(q)[:2] for q in given(fine)]
    wet = {}
    for s, sg in (("L", 1), ("R", -1)):
        y = (
            np.array([(J["hand." + s] + R["hand." + s] @ np.array([10.0 * sg, 0, 0]))[1] for R, J in tips])
            - 99
        )
        i = int(np.where((y[:-1] > 0) & (y[1:] <= 0))[0][0])
        wet[s] = float(
            fine[i] + 2 * y[i] / (y[i] - y[i + 1])
        )  # when each hand meets the water, which is what is heard
    Q = given(np.arange(0, T, 6))
    X = [sk.solve(q)[1] for q in Q]
    print(
        "hands go in at",
        {s: round(k / f / v, 2) for s, k in into.items()},
        "face out",
        [round(float(x) / f / v, 2) for x in np.where(face < -45)[0][[0, -1]]],
        "height of",
        {
            k: [int(min(j[k][1] for j in X)), int(max(j[k][1] for j in X))]
            for k in ("head", "chest", "pelvis", "hand.L", "hand.R", "fore.R", "foot.L", "foot.R", "toes.L")
        },
    )
    stage = lambda s, p: ((into[s] + p * T) % T) / f
    return pack(
        "swimming",
        c,
        44,
        start=12,
        speed=v,
        given=given,
        loop=True,
        step_in=(0.12, 0.80, 0.24, 0.92),
        beats=sorted(
            [(0, "Pull"), (stage("L", 0), "Reach"), (stage("R", 0.66), "Breathe"), (stage("R", 0), "Reach")]
        ),
        cues=sorted(
            [(wet["L"] / f, "hit"), (wet["R"] / f, "hit"), (float(np.where(face < -45)[0][0]) / f, "breath")]
        ),
        does="Front crawl",
        stepin=2.2,
        rig=touching(
            lambda R, J: {
                **{
                    "hand." + x: (J["hand." + x] + R["hand." + x] @ np.array([10.0 * sg, 0, 0]), 4.0)
                    for x, sg in (("L", 1), ("R", -1))
                },
                **{"foot." + x: (J["toes." + x], 5.0) for x in "LR"},
            }
        ),
        extra=dict(speed=150 * v, enter=round(wet["L"] / f / v, 3)),
        view=dict(at=[0, 95, 20], yaw=-52, pitch=12, h=300),
        tall=dict(at=[0, 95, 20], yaw=-52, pitch=12, h=520),
    )


def do_golf():
    import golf as g

    c, Q, ball, bend, miss = g.poses(np.arange(g.A, g.B + 1))
    print("reach", max(miss), "wrists", max(bend["L"]), max(bend["R"]))
    h = g.HIT - g.A
    tip = np.array([q["club"][0] + q["club"][1] * g.LONG for q in Q])
    cc = c.cut(g.A, g.B + 1)
    f = c.fps
    v = 0.8
    return pack(
        "golf",
        cc,
        32,
        speed=v,
        given=lambda fr: g.poses(np.array(fr) + g.A)[1],
        way_back=g.back,
        tool=Club(Q[0]),
        extra_tracks=[tip * 0.45],
        beats=[(0, "Turn back"), ((284 - g.A) / f, "Swing down"), ((h + 5) / f, "Finish")],
        cues=[(h / f - 0.3, "swing"), (h / f, "hit")],
        view=dict(at=[4, 112, 10], yaw=6, pitch=3, h=300),
        tall=dict(at=[4, 110, 10], yaw=6, pitch=3, h=560),
        ball=dict(
            kind="golf",
            at=round(h / f / v, 3),
            point=ball,
            out=[4300, 1150, -120],
            drag=0.5,
            fall=1,
            gone=0.6,
            spin=-40,
            r=2.14,
        ),
    )


if __name__ == "__main__":
    if "look" in sys.argv:
        c, h, tilt = badminton()
        mc.sticks(c, np.r_[np.linspace(0, h, 6), np.linspace(h, c.n - 1, 5)[1:]].astype(int), sys.argv[-1])
    else:
        if "quick" in sys.argv:
            i = sys.argv.index("quick")
            QUICK = sys.argv[i + 1]
            del sys.argv[i : i + 2]
        for n in sys.argv[1:]:
            globals()["do_" + n]()
