"""Lifts done with weights in the hands or on a cable: curls, raises, rows, pulls, carries."""

import numpy as np
from lifts import lift, both, down, lerp, unit, turned, soft, sk
from lifts_first import REST, FEET, UPPER, WHOLE

V = lambda *a: np.array(a, float)
t3 = lambda v: tuple(float(x) for x in v)
SQUARE = dict(FEET, pelvis=(0, 0, 0), tilt=(1, 0, 0), neck=(2, 0, 0))  # standing evenly on both feet
LONG = sum(np.linalg.norm(sk.J[a] - sk.J[b]) for a, b in (("shoulder", "elbow"), ("elbow", "wrist")))


def straight(q, x, z, sides="LR", k=0.996):
    """Hands as far down as straight arms go, at this x and z. Returns the pose with its hands placed."""
    lo, hi = 0.0, 140.0
    for _ in range(16):
        y = (lo + hi) / 2
        p = {**q, **{"hand" + s: (x if s == "L" else -x, y, z) for s in sides}}
        R, J, _, m = sk.solve({**p})
        c = sides[0]
        Rh = m["grip"][c][1]
        want = V(*p["hand" + c]) - Rh @ (sk.GRIP * [1 if c == "L" else -1, 1, 1])
        if np.linalg.norm(want - J["upper." + c]) > LONG * k:
            lo = y
        else:
            hi = y
    return {**q, **{"hand" + s: (x if s == "L" else -x, hi, z) for s in sides}}


def dumbbells(**k):
    return [dict(kind="dumbbell", at="L", **k), dict(kind="dumbbell", at="R", **k)]


# ---- standing, dumbbells
@lift(
    "hammer-curl",
    [("Curl", 1.1, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-38, pitch=4, box=UPPER),
    dumbbells(),
    n=10,
)
def hammer(u):  # thumbs stay on top all the way, so the weights stand up like hammers
    f = V(*down(lerp(8, 130, u)))
    return dict(
        SQUARE,
        spine=(lerp(-3, -5, u), 0, 0),
        hold=1,
        **both(
            clav=(-5, -2),
            arm=((0.16, -1, lerp(-0.03, 0.07, u)), t3(f + [lerp(0.10, 0.16, u), 0, 0])),
            fingers=0,
            palm=(-1, 0, 0),
            grip=0.97,
        ),
    )


@lift(
    "front-raise",
    [("Raise", 1.15, 1, 1), ("Hold", 0.25, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(crop="thigh", yaw=-24, pitch=28, box=[-44, 44, 58, 186, -24, 78]),
    dumbbells(r=5.6, long=5.6),
    n=9,
)
def front_raise(u):
    a = lerp(19, 88, u)
    up = V(*down(a)) + [lerp(0.02, 0.03, u), 0, 0]
    fo = V(*down(a + 6)) + [-0.02, 0, 0]
    return dict(
        SQUARE,
        spine=(lerp(-3, -5, u), 0, 0),
        hold=1,
        **both(
            clav=(lerp(-5, 1, u), lerp(0, 5, u)),
            elbow=(1, lerp(0, -0.3, u), -0.3),
            fingers=0,
            arm=(t3(up), t3(fo)),
            palm=t3(V(*down(a - 88))),
            grip=0.97,
        ),
    )


HINGE = dict(
    pelvis=(0, -8.5, -22),
    tilt=(69, 0, 0),
    spine=(-13, 0, 0),
    neck=(-13, 0, 0),
    **both(foot=(13, 11, 0), knee=(0.15, 0, 1), toe=(0, 8)),
)


@lift(
    "reverse-fly",
    [("Raise", 1.1, 1, 1), ("Squeeze", 0.25, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(yaw=-128, pitch=22, box=[-80, 80, 0, 140, -50, 56]),
    dumbbells(r=5.6, long=5.6),
    n=9,
)
def reverse_fly(u):
    a = np.radians(lerp(7, 80, u))
    up = V(np.sin(a), -np.cos(a), 0.10)
    fo = up + [0, -0.10, 0.10]
    return dict(
        HINGE,
        hold=1,
        **both(
            clav=(-3, lerp(0, -13, u)),
            elbow=(lerp(1, 0.2, u), lerp(0, 1, u), -0.3),
            fingers=0,
            arm=(t3(up), t3(fo)),
            palm=(-float(np.cos(a)), -float(np.sin(a)), 0),
            grip=0.97,
        ),
    )


@lift(
    "shrug",
    [("Lift", 0.9, 1, 1), ("Hold", 0.4, 1, 1), ("Lower", 1.5, 0, 2), REST],
    dict(crop="thigh", yaw=-24, pitch=4, box=[-46, 46, 52, 188, -30, 34], of=dict(traps=-146)),
    dumbbells(r=7.4, long=10.5),
    n=7,
)
def shrug(u):
    return dict(
        SQUARE,
        spine=(-4, 0, 0),
        neck=(lerp(2, 4, u), 0, 0),
        hold=1,
        **both(
            clav=(lerp(-8, 23, u), 0),
            elbow=(0.6, 0, -1),
            fingers=0,
            palm=(-1, 0, 0),
            grip=0.97,
            arm=((lerp(0.24, 0.18, u), -1, 0), (0.17, -1, 0.06)),
        ),
    )


# ---- standing, barbell
@lift(
    "barbell-curl",
    [("Curl", 1.15, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-40, pitch=4, box=[-104, 104, 40, 186, -24, 50]),
    [dict(kind="barbell", at="both", load=[5, 5])],
    n=10,
)
def barbell_curl(u):
    a = lerp(16, 125, u)
    f = V(*down(a))
    return dict(
        SQUARE,
        spine=(lerp(-4, -5, u), 0, 0),
        hold=1,
        **both(
            clav=(-5, -2),
            arm=((0.10, -1, lerp(-0.02, 0.10, u)), t3(f + [0.10, 0, 0])),
            fingers=lerp(4, -8, u),
            palm=t3(V(*down(a + 90))),
            grip=0.97,
        ),
    )


@lift(
    "deadlift",
    [("Push the floor", 1.4, 1, 2), ("Stand", 0.35, 1, 2), ("Hinge down", 1.8, 0, 1), ("", 0.5, 0, 1)],
    dict(
        yaw=-52,
        pitch=4,
        box=[-108, 108, 0, 186, -62, 46],
        of={"glutes": -122, "hamstrings": -122, "lower-back": -122, "traps": [-146, 14]},
    ),
    [dict(kind="barbell", at="both", load=[20, 20])],
    n=11,
)
def deadlift(
    u,
):  # the bar goes straight up over the middle of his feet; hips and chest rise together, then the hips come through
    p = min(u / 0.6, 1.0)
    q = float(soft(0.35, 1.05, u)) / float(soft(0.35, 1.05, 1))
    return straight(
        dict(
            pelvis=(0, lerp(-36.2, -10, p) + 10 * q, lerp(-25, -21, p) + 21 * q),
            tilt=(lerp(62.5, 54, p) - 52 * q, 0, 0),
            spine=(lerp(-11, -5, u), 0, 0),
            neck=(lerp(-15, 2, u), 0, 0),
            hold=1,
            **both(
                foot=(12, 11, 0),
                knee=(lerp(0.34, 0.15, u), 0, 1),
                toe=(0, 9),
                clav=(-6, lerp(-1, -3, u)),
                elbow=(0.8, 0, -1),
                fingers=(0.10, -1, 0),
                palm=(0, 0, -1),
                grip=0.97,
            ),
        ),
        26,
        lerp(8, 11.5, float(soft(0.3, 1, u))),
    )


@lift(
    "barbell-row",
    [("Pull", 1.05, 1, 1), ("Squeeze", 0.25, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(yaw=-118, pitch=8, box=[-104, 104, 0, 150, -58, 50]),
    [dict(kind="barbell", at="both", load=20)],
    n=10,
)
def row(u):  # his back keeps the same angle; the bar travels from hanging arms to his stomach
    q = dict(
        pelvis=(0, -14, -25),
        tilt=(64, 0, 0),
        spine=(-14, 0, 0),
        neck=(-13, 0, 0),
        hold=1,
        **both(
            foot=(13, 11, 0),
            knee=(0.18, 0, 1),
            toe=(0, 9),
            clav=(-5, lerp(0, -13, u)),
            elbow=(lerp(0.55, 0.5, u), lerp(0.1, 1, u), -0.8),
            fingers=(0, -1, lerp(0.05, 0.25, u)),
            palm=(0, lerp(-0.05, -0.25, u), -1),
            grip=0.97,
        ),
    )
    y = straight({**q, "clavL": (-5, 0), "clavR": (-5, 0)}, 29, 19)["handL"][1]
    return dict(q, **both(hand=(lerp(29, 30, u), lerp(y, 90, u), lerp(19, 7, u))))


# ---- hanging
BAR = 226.0


@lift(
    "dead-hang",
    [("Hang and breathe", 2.2, 1, 1), ("Keep holding", 2.2, 0, 2), ("", 0.2, 0, 2)],
    dict(crop="thigh", yaw=156, pitch=2, box=[-66, 66, 8, 240, -40, 30]),
    [dict(kind="frame", bar=[BAR, 4])],
    n=4,
    leadin=1.9,
    drop=0,
    shades=3,
)
def hang(u):
    return dict(
        pelvis=(0, lerp(14.15, 14.0, u), 0),
        tilt=(2, 0, 0),
        spine=(lerp(-3, -5, u), 0, 0),
        neck=(lerp(-2, -3, u), 0, 0),
        hold=1,
        **both(
            clav=(lerp(19, 19.6, u), 2),
            hand=(27, BAR, 4),
            elbow=(0.8, -1, 0.3),
            fingers=(0, 1, 0.12),
            palm=(0, -0.12, 1),
            grip=0.97,
            knee=(0.14, 0, 1),
            toe=(44, 6),
        ),
        footL=(8.5, 42, -24),
        footR=(-8.5, 42, -24),
    )


# ---- cables. turn: which way the station stands from him (0 in front, 90 on his left, -90 on his right, 180 behind). px, pz: where its pulley is
def station(px, pz, turn, pulley, **k):
    a = np.radians(turn)
    return dict(
        kind="cable",
        x=round(px - 46.4 * float(np.sin(a)), 2),
        z=round(pz - 46.4 * float(np.cos(a)), 2),
        turn=turn,
        pulley=pulley,
        **k,
    )


def rope(px, pz, turn, pulley, knob):
    return [
        station(px, pz, turn, pulley, hold="rope", knob=knob, at="both"),
        dict(kind="grip", at="L"),
        dict(kind="grip", at="R"),
    ]


SPLIT = dict(
    footL=(11, 11, 14),
    footR=(-12, 14.5, -16),
    kneeL=(0.15, 0, 1),
    kneeR=(-0.15, 0, 1),
    toeL=(0, 5),
    toeR=(16, 9),
)
IDLE = dict(
    clavR=(-4, -3),
    armR=((-0.26, -1, -0.06), (-0.10, -1, 0.20)),
    elbowR=(-0.75, 0, -1),
    palmR=(1, 0, -0.2),
    fingersR=4,
    gripR=0.34,
)


@lift(
    "cable-lateral-raise",
    [("Raise", 1.1, 1, 1), ("Hold", 0.25, 1, 1), ("Lower", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-24, pitch=26, box=[-140, 84, 0, 226, -20, 46]),
    [station(-82, 26, -90, 42, hold="single", at="L")],
    n=10,
)
def cable_side(u):  # the cable crosses in front of him, from low on his right to his left hand
    a = np.radians(lerp(-13, 84, u))
    f = lerp(0.42, 0.26, u)
    up = V(np.sin(a), -np.cos(a), f)
    b = a + np.radians(lerp(-8, 2, u))
    fo = V(np.sin(b), -np.cos(b), f + 0.10)
    return dict(
        SQUARE,
        **IDLE,
        spine=(-4, 0, 0),
        hold="L",
        clavL=(lerp(-5, 3, u), lerp(6, 1, u)),
        elbowL=(lerp(0.8, 0.05, u), lerp(0, 0.35, u), -1),
        fingersL=0,
        armL=(t3(up), t3(fo)),
        palmL=(-float(np.cos(a)), -float(np.sin(a)), lerp(-0.5, 0, u)),
        gripL=0.97,
    )


@lift(
    "cable-fly",
    [("Bring together", 1.2, 1, 1), ("Squeeze", 0.3, 1, 1), ("Open", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-7, pitch=6, box=[-150, 146, 0, 226, -70, 50]),
    [
        station(112, -30, 150, 174, hold="single", at="L"),
        station(-112, -30, -150, 174, hold="single", at="R"),
    ],
    n=10,
)
def fly(
    u,
):  # like hugging a big tree: the elbows keep one small bend from start to end. The hands meet in front of the lower chest, so the arms never hide the muscle that is working
    o = np.radians(lerp(80, -1.5, u))
    f = o - np.radians(19)
    e = -np.radians(lerp(-3, 21, u))
    c = float(np.cos(e))
    return dict(
        SPLIT,
        pelvis=(0, -1.6, 0),
        tilt=(7, 0, 0),
        spine=(-6, 0, 0),
        neck=(0, 0, 0),
        hold=1,
        **both(
            clav=(-3, lerp(-9, 9, u)),
            elbow=(1, -0.2, -0.8),
            arm=(
                (float(np.sin(o)) * c, float(np.sin(e)), float(np.cos(o)) * c),
                (float(np.sin(f)) * c, float(np.sin(e)), float(np.cos(f)) * c),
            ),
            fingers=0,
            palm=(-float(np.cos(f)), 0, float(np.sin(f))),
            grip=0.97,
        ),
    )


@lift(
    "straight-arm-pulldown",
    [("Sweep down", 1.2, 1, 1), ("Squeeze", 0.3, 1, 1), ("Raise", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-122, pitch=5, box=[-40, 40, 0, 226, -40, 160]),
    [station(0, 92, 0, 203, hold="bar", hands=17, at="both")],
    n=11,
)
def sweep(u):  # only the shoulders move; the arms stay long
    a = lerp(103, 9, u)
    up = V(*down(a))
    fo = V(*down(a + 9))
    return dict(
        SQUARE,
        pelvis=(0, -4, lerp(-16, -10, u)),
        tilt=(lerp(34, 20, u), 0, 0),
        spine=(-6, 0, 0),
        neck=(lerp(-20, -5, u), 0, 0),
        hold=1,
        **both(
            foot=(13, 11, 2),
            clav=(lerp(0, -7, u), lerp(0, -2, u)),
            elbow=(1, 0.2, -0.4),
            arm=(t3(up + [0.03, 0, 0]), t3(fo + [0.0, 0, 0])),
            fingers=lerp(-4, 6, u),
            palm=t3(V(*down(a - 86))),
            grip=0.97,
        ),
    )


@lift(
    "face-pull",
    [("Pull", 1.15, 1, 1), ("Squeeze", 0.35, 1, 1), ("Return", 1.8, 0, 2), REST],
    dict(crop="thigh", yaw=-142, pitch=8, box=[-48, 48, 0, 226, -26, 200]),
    rope(0, 138, 0, 168, 1),
    n=11,
)
def face_pull(u):  # elbows go out and stay high, the hands finish beside his ears
    s = float(soft(0, 1, u))
    q = dict(SPLIT, pelvis=(0, -1.6, -2), tilt=(-1, 0, 0), spine=(-4, 0, 0), neck=(2, 0, 0), hold=1)
    o = np.radians(lerp(8, 92, u))
    up = V(np.sin(o), lerp(0.10, 0.06, u), np.cos(o))
    g = np.radians(lerp(-4, -12, u))
    r = np.radians(lerp(6, 46, u**1.3))
    fo = V(np.sin(g) * np.cos(r), np.sin(r), np.cos(g) * np.cos(r))
    return dict(
        q,
        **both(
            clav=(lerp(1, 5, u), lerp(9, -12, u)),
            elbow=(1, 0.2, -0.5),
            arm=(t3(up), t3(fo)),
            fingers=0,
            palm=(-1, lerp(-0.45, 0, u), lerp(0, 0.25, u)),
            grip=0.97,
        ),
    )


def overhead_ext(u):  # the upper arms stay beside his head and a little behind his face; only the elbows open
    a = lerp(160, 153, u)
    f = lerp(270, 156, u)
    return dict(
        SPLIT,
        pelvis=(0, -2, 4),
        tilt=(12, 0, 0),
        spine=(-3, 0, 0),
        neck=(6, 0, 0),
        hold=1,
        **both(
            clav=(12, 2),
            elbow=(0.35, 0, 1),
            arm=(
                t3(V(*down(a)) + [lerp(0.10, -0.02, u), 0, 0]),
                t3(V(*down(f)) + [lerp(-0.28, -0.10, u), 0, 0]),
            ),
            fingers=0,
            palm=(-1, 0, 0),
            grip=0.97,
        ),
    )


OVER = rope(0, -104, 180, 176, -1)
OVER[0]["wait"] = 6  # he reaches up to the rope with long arms, then bends his elbows
lift(
    "overhead-cable-extension",
    [("Straighten", 1.2, 1, 1), ("Squeeze", 0.3, 1, 1), ("Bend", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=24, pitch=4, box=[-40, 40, 0, 226, -166, 60]),
    OVER,
    n=10,
    via=[
        (
            0.34,
            dict(
                overhead_ext(1),
                **both(
                    clav=(0, 3),
                    elbow=(1, -0.2, -0.3),
                    arm=((0.30, 0.05, 1), (-0.05, 0.45, 1)),
                    fingers=0,
                    palm=(-1, 0, 0),
                    grip=0.4,
                ),
            ),
        ),
        (0.667, overhead_ext(1)),
    ],
    leadin=2.2,
)(overhead_ext)


def two(u, J, q, g):
    x = g["R"][0] - g["L"][0]
    return (g["L"][0] + g["R"][0]) / 2, turned(x)  # one handle, both hands on it


def fists(
    c, out, P, apart=4.7
):  # both hands round one upright handle at c, right hand on top. out: where the fists point. The handle stands square to the cable from P
    w = unit(V(*P) - c)
    ax = unit(V(0, 1, 0) - w * w[1])
    d = unit(out - ax * (out @ ax))
    n = np.cross(ax, d)
    return dict(
        hold=1,
        handL=t3(c - ax * apart),
        handR=t3(c + ax * apart),
        fingersL=t3(d),
        fingersR=t3(d),
        palmL=t3(-n),
        palmR=t3(n),
        gripL=0.96,
        gripR=0.96,
    )


CHOP = (-104, 196, 86)


def reach(
    q, y, tip, P, bend=17
):  # the one handle at height y in front of his chest, where both elbows keep the same small bend
    J = sk.solve({**sk.STAND, **q})[1]
    a, b = J["upper.L"], J["upper.R"]
    m = (a + b) / 2
    e = unit((a - b) * [1, 0, 1])
    o = unit(np.cross(a - b, V(0, 1, 0)) * [1, 0, 1])
    far = LONG * np.cos(np.radians(bend / 2))

    def need(r, side):
        h = fists(V(m[0], y, m[2]) + o * r + e * side, o + V(0, tip, 0), P)
        g = sk.solve({**sk.STAND, **q, **h})
        return h, [
            np.linalg.norm(
                V(*h["hand" + k]) - g[3]["grip"][k][1] @ (sk.GRIP * [n, 1, 1]) - g[1]["upper." + k]
            )
            for k, n in (("L", 1), ("R", -1))
        ]

    left, right = -30.0, 30.0
    for _ in range(9):
        side = (left + right) / 2
        lo, hi = 5.0, 80.0
        for _ in range(11):
            r = (lo + hi) / 2
            h, n = need(r, side)
            lo, hi = (r, hi) if max(n) < far else (lo, r)
        if n[0] > n[1]:
            left = side  # the left arm is the longer one: go to the left
        else:
            right = side
    return h


@lift(
    "cable-woodchop",
    [("Chop across", 1.15, 1, 1), ("Hold", 0.25, 1, 1), ("Return", 1.9, 0, 2), REST],
    dict(yaw=-2, pitch=6, box=[-164, 60, 0, 222, -30, 100]),
    [station(CHOP[0], CHOP[2], -90, CHOP[1], hold="wide", at=two)],
    n=12,
)
def chop(
    u,
):  # hips and chest turn as one block, the arms stay long and only pass the turn on. His back foot turns on its ball with the heel up, as on a real floor: round the heel, the front of the foot would sweep over the ground
    y = lerp(-34, 46, u)
    yaw, heel = lerp(26, -14, u), 30 * float(soft(0, 0.8, u))
    t0, t, h = np.radians(26), np.radians(yaw), np.radians(heel)
    ball = V(-19 - 13.2 * np.sin(t0), 0, 13.2 * np.cos(t0))
    d = 13.2 * np.cos(h) - 8 * np.sin(h)
    foot = (
        ball[0] + d * np.sin(t),
        3.0 + 1.25 * heel / 70 + 8 * np.cos(h) + 13.2 * np.sin(h),
        ball[2] - d * np.cos(t),
    )
    q = dict(
        pelvis=(lerp(-4, 5, u), lerp(-3, -9, u), 0),
        tilt=(lerp(2, 12, u), y * 0.6, 0),
        spine=(0, y * 0.5, 0),
        neck=(lerp(-4, 0, u), lerp(-8, 4, u), 0),
        footL=(19, 11, 0),
        footR=tuple(float(v) for v in foot),
        toeL=(0, lerp(4, 24, u)),
        toeR=(heel, yaw),
        kneeL=(0.3, 0, 1),
        kneeR=(lerp(-0.35, 0.15, u), 0, 1),
        elbowL=(0.6, -1, -0.2),
        elbowR=(-0.6, -1, -0.2),
        clavL=(0, lerp(8, 5, u)),
        clavR=(0, lerp(5, 8, u)),
    )
    return dict(q, **reach(q, lerp(152, 98, u), lerp(0.35, -0.65, u), CHOP))


PALLOF = (
    -150,
    126,
    38,
)  # a long step away from the station, so the weights hang from the cable before he presses


def pallof(u, x=0.0, turn=0.0):  # the cable pulls sideways and nothing but his arms moves
    return dict(
        fists(V(x + 1.5 * u, lerp(123, 127, u), lerp(24, 55, u)), V(0, lerp(0.25, 0, u), 1), PALLOF),
        pelvis=(0, -5, -2),
        tilt=(4, turn * 0.4, 0),
        spine=(-5, turn * 0.6, 0),
        neck=(0, 0, 0),
        **both(
            foot=(17, 11, 0), knee=(0.3, 0, 1), toe=(0, 12), clav=(-4, lerp(0, 9, u)), elbow=(0.8, -1, -0.3)
        ),
    )


TAKE = V(-32, 124, 26)
FAR = float(
    np.linalg.norm(V(*PALLOF) - TAKE)
)  # he takes the handle on that side and brings it to his chest: that already lifts the weights


def press(u):
    return pallof(u)


lift(
    "pallof-press",
    [("Press out", 1.2, 1, 1), ("Hold", 0.7, 1, 1), ("Bring back", 1.4, 0, 2), REST],
    dict(crop="thigh", yaw=36, pitch=7, box=[-196, 34, 0, 214, -30, 72]),
    [
        station(
            PALLOF[0],
            PALLOF[2],
            -90,
            PALLOF[1],
            hold="wide",
            at=two,
            wait=6,
            rest=dict(y=126, z=round(46.4 - FAR, 2)),
        )
    ],
    n=9,
    via=[(0.667, pallof(0.06, -32.0, -24.0))],
    leadin=2.2,
)(press)


# ---- on a bench. The bench stands where he can walk up to it: behind him to sit on, or at his side
BENCH = 46.0


def sit(lean):
    return dict(
        pelvis=(0, BENCH - 84.5, -40),
        tilt=(lean - 6, 0, 0),
        spine=(8, 0, 0),
        neck=(-8, 0, 0),
        **both(foot=(15, 9.45, 4), knee=(0.10, 1, 0.4), toe=(0, 8)),
    )


def rest_arm(q, s, elbow, wrist):  # upper arm and forearm that put the forearm on his thigh
    J = sk.solve({**sk.STAND, **q})[1]
    k = 1 if s == "L" else -1
    e, w = V(*elbow) * [k, 1, 1], V(*wrist) * [k, 1, 1]
    return t3(e - J["upper." + s]), t3(w - e)


def seated(u, up):
    q = sit(36)
    q.update(both(clav=(-2, 9)))
    bend = lerp(46, -44, u) if up else lerp(-44, 40, u)
    P = (0, 1, 0) if up else (0, -1, 0)
    o = dict(
        q,
        hold="L",
        armL=rest_arm(q, "L", (17, 66, -21), (14.5, 65.5, 7.5)),
        elbowL=(1, 0, -0.6),
        fingersL=bend,
        palmL=P,
        gripL=0.97,
    )
    o.update(
        armR=rest_arm(q, "R", (31, 76.5, -38), (17, 65.4, -17)),
        elbowR=(-1, 0, -0.6),
        fingersR=5,
        palmR=(0, -1, 0),
        gripR=0.07,
    )
    return o


WRIST = dict(crop="thigh", yaw=38, pitch=14, box=[-30, 30, 0, 138, -128, 34])
SITDOWN = [
    (
        0.55,
        dict(
            sit(44),
            pelvis=(0, -17, -26),
            tilt=(42, 0, 0),
            spine=(-2, 0, 0),
            neck=(-16, 0, 0),
            **both(hand=(27, 72, 14), elbow=(1, 0, -1), fingers=(-0.05, -1, 0.4), palm=(-1, 0, 0), grip=0.4),
        ),
    )
]
SEAT = dict(kind="bench", seat=[0, BENCH + 2.4, -39], sit=13, back=87)


@lift(
    "wrist-curl",
    [("Curl up", 0.9, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.5, 0, 2), REST],
    WRIST,
    [dict(kind="dumbbell", at="L", r=5, long=4.6), SEAT],
    n=8,
    via=SITDOWN,
    lead=11,
    leadin=2.1,
    drop=0,
)
def wrist_curl(u):
    return seated(u, True)


@lift(
    "reverse-wrist-curl",
    [("Lift", 0.9, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.5, 0, 2), REST],
    WRIST,
    [dict(kind="dumbbell", at="L", r=4.6, long=4), SEAT],
    n=8,
    via=SITDOWN,
    lead=11,
    leadin=2.1,
    drop=0,
)
def reverse_wrist_curl(u):
    return seated(u, False)


@lift(
    "dumbbell-row",
    [("Pull", 1.1, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(yaw=130, pitch=22, box=[-62, 24, 0, 136, -90, 50]),
    [
        dict(kind="dumbbell", at="L", r=7.4, long=8.6),
        dict(kind="bench", seat=[-44, 46.8, 16], sit=36, back=80),
    ],
    n=10,
    lead=12,
    leadin=2.3,
    drop=0,
    via=[
        (
            0.5,
            dict(
                pelvis=(-20, -10, -28),
                tilt=(48, 0, 0),
                spine=(-2, 0, 0),
                neck=(-18, 0, 0),
                footL=(-10, 9.45, -14),
                footR=(-24, 9.45, -14),
                toeL=(0, 8),
                toeR=(0, 4),
                hold=0,
                handR=(-42, 53, 24),
                elbowR=(-0.6, 0, -1),
                fingersR=(0, -0.3, 1),
                palmR=(0, -1, -0.3),
                gripR=0.1,
                handL=(6, 55, 10),
                elbowL=(1, 0, -1),
                fingersL=(0, -1, 0.2),
                palmL=(-1, 0, 0),
                gripL=0.9,
            ),
        )
    ],
)
def db_row(
    u,
):  # one knee and one hand on the bench, back flat, shoulders level. The upper arm swings back until it lies along his ribs; the forearm only hangs
    a = lerp(5, -94, u)
    up = V(*down(a)) + [lerp(0.08, 0.20, u), 0, 0]
    fo = V(*down(lerp(7, 4, u))) + [lerp(0.04, 0.20, u), 0, 0]
    return dict(
        pelvis=(-26, -6, -29),
        tilt=(75, 0, 0),
        spine=(-4, 0, 0),
        neck=(-26, 0, 0),
        hold="L",
        footL=(-10, 9.45, -26),
        kneeL=(0.15, 0, 1),
        toeL=(0, 8),
        footR=(-41, 50.5, -73),
        kneeR=(-0.1, -1, 0.3),
        toeR=(82, 0),
        clavR=(-2, 6),
        handR=(-43, 53, 20),
        elbowR=(-0.6, 0, -1),
        fingersR=(0, -0.3, 1),
        palmR=(0, -1, -0.3),
        gripR=0.06,
        armL=(t3(up), t3(fo)),
        elbowL=(0.2, 1, -0.6),
        fingersL=0,
        palmL=(-1, 0, 0),
        gripL=0.97,
        clavL=(lerp(0, -2, u), lerp(8, -10, u)),
    )


# ---- walking with a weight. He walks on the spot and the floor goes by under him, exactly as fast as his standing foot moves back
STRIDE, KEYS, SECONDS, OFF = (
    82.0,
    24,
    1.16,
    0.62,
)  # cm and moments in two steps, how long they take, and the part of a stride a foot is on the floor


def pivot(y, z, ry, rz, deg):
    a = np.radians(deg)
    return y + ry * np.cos(a) - rz * np.sin(a), z + ry * np.sin(a) + rz * np.cos(
        a
    )  # where the ankle is with the foot tipped by deg over a point of its sole


def planted(
    t,
):  # height, place and tip of the ankle while the foot is down, t after the heel lands: heel, whole foot, ball of the foot
    z = 0.29 * STRIDE - STRIDE * t
    heel = -17 * (1 - float(soft(-0.09, 0.10, t))) / (1 - float(soft(-0.09, 0.10, 0)))
    up = 36 * float(soft(0.36, 0.76, t)) / float(soft(0.36, 0.76, OFF))
    return V(
        *(pivot(SOLE_, z - 5.5, 9.45, 5.5, heel) if t < 0.2 else pivot(3, z + 13.2, 8, -13.2, up)),
        heel if t < 0.2 else up,
    )


SOLE_ = 1.55


def ankle(t):  # the same foot all the way round; in the air it leaves and lands at the speed of the floor
    t %= 1.0
    if t <= OFF:
        return planted(t)
    h = 1 - OFF
    s = (t - OFF) / h
    e = 1e-3
    a, b = planted(OFF), planted(0.0)
    va = (a - planted(OFF - e)) / e * h
    vb = (planted(e) - b) / e * h
    p = (
        (2 * s**3 - 3 * s**2 + 1) * a
        + (s**3 - 2 * s**2 + s) * va * [1.0, 1, 0.5]
        + (3 * s**2 - 2 * s**3) * b
        + (s**3 - s**2) * vb * [0.4, 1, 0.3]
    )
    return p + [2.2 * np.sin(np.pi * s) ** 2, 0, 0]


def gait(t):  # t: strides since his left heel landed
    w = lambda k, at=0.0: float(np.cos(2 * np.pi * k * (t - at)))
    L, R = ankle(t), ankle(t + 0.5)
    yaw = -4.5 * w(1)
    drop_ = 2.0 * w(1, 0.22)
    return dict(
        pelvis=(1.7 * w(1, 0.30), -1.1 + 1.6 * w(2, 0.27), -0.5),
        tilt=(2.5, yaw, drop_),
        spine=(-5 + 0.6 * w(2, 0.1), -1.25 * yaw, -drop_),
        neck=(2, 0.25 * yaw, 0),
        footL=(9.5, L[0], L[1]),
        footR=(-9.5, R[0], R[1]),
        toeL=(L[2], 6),
        toeR=(R[2], 6),
        kneeL=(0.12, 0, 1),
        kneeR=(-0.12, 0, 1),
    )


def loaded(t, s):  # a straight arm with a heavy weight: it hangs, and hardly swings
    k = 1 if s == "L" else -1
    a = -k * float(np.cos(2 * np.pi * (t - 0.06))) * 0.035
    return {
        "clav" + s: (-5, -5),
        "arm" + s: ((k * 0.28, -1, a), (k * 0.20, -1, a + 0.05)),
        "elbow" + s: (k * 0.6, 0, -1),
        "fingers" + s: 0,
        "palm" + s: (-k, 0, 0),
        "grip" + s: 0.97,
    }


def swinging(t, s):  # an empty arm swings with the opposite leg
    k = 1 if s == "L" else -1
    a = -k * float(np.cos(2 * np.pi * (t - 0.04)))
    return {
        "clav" + s: (-4, -3 + 2 * a),
        "arm" + s: ((k * 0.22, -1, 0.02 + 0.27 * a), (k * 0.10, -1, 0.30 + 0.33 * a)),
        "elbow" + s: (k * 0.5, 0, -1),
        "fingers" + s: 3,
        "palm" + s: (-k, 0, -0.15),
        "grip" + s: 0.36,
    }


FROM = 0.30  # the rep starts with his left foot flat under him and the right one coming through: the way a first step begins


def carry(sides):
    arm = lambda t: {
        **(loaded if "L" in sides else swinging)(t, "L"),
        **(loaded if "R" in sides else swinging)(t, "R"),
    }

    def f(u):
        t = FROM + u * (KEYS + 1) / KEYS
        return dict(gait(t), hold=0, **arm(t))

    empty = (
        dict(
            handR=(-19, 60, 24),
            elbowR=(-1, -0.2, -0.6),
            fingersR=(0.25, -0.45, 1),
            palmR=(0, -1, -0.45),
            gripR=0.14,
        )
        if sides == "L"
        else {}
    )
    pick = dict(
        pelvis=(0, -43, -25),
        tilt=(50, 0, 0),
        spine=(-2, 0, 0),
        neck=(-24, 0, 0),
        hold=1,
        **{
            **both(
                foot=(13, 11, 0),
                knee=(0.22, 0, 1),
                toe=(0, 9),
                clav=(-6, 4),
                hand=(30, 9.2, 8),
                elbow=(0.8, 0, -1),
                fingers=(0, -1, 0),
                palm=(-1, 0, 0),
                grip=0.97,
            ),
            **empty,
        },
    )
    stand = dict(SQUARE, spine=(-5, 0, 0), hold=0, **arm(0.25))
    return f, [(7 / 16, pick), (12 / 16, stand), (15 / 16, f(-1 / (KEYS + 1)))]


def strides(what):
    T = round(SECONDS * 60)
    return [
        (what if i == 0 else "", 1 / 60, i / T * KEYS / (KEYS + 1), 1) for i in range(T + 1)
    ]  # one screen at a time, so the pace never changes


def walking(name, sides, see, **k):
    f, via = carry(sides)
    lift(
        name,
        strides("Walk"),
        dict(see, walk=STRIDE, keys=KEYS),
        [dict(kind="dumbbell", at=s, wait=7, **k) for s in sides],
        n=KEYS + 2,
        via=via,
        lead=16,
        leadin=3.4,
        shades=8,
    )(f)


walking(
    "farmer-carry",
    "LR",
    dict(yaw=-38, pitch=4, box=[-46, 46, 0, 186, -50, 50], of=dict(traps=-148)),
    r=7.7,
    long=12,
)
walking("suitcase-carry", "L", dict(yaw=34, pitch=4, box=[-46, 46, 0, 186, -50, 50]), r=7.7, long=12)
