"""The first lifts: one of each kind of thing he trains with (dumbbells, a barbell, his own weight, a bar overhead, a cable)."""

import numpy as np
from lifts import lift, both, down, lerp, unit, turned, soft, sk

REST = ("", 0.45, 0, 0)
FEET = dict(**both(foot=(13, 11, 0), knee=(0.18, 0, 1), toe=(0, 9)))
UPPER = [-52, 52, 62, 186, -30, 52]
WHOLE = [-62, 62, 0, 192, -52, 46]


@lift(
    "dumbbell-curl",
    [("Curl", 1.1, 1, 1), ("Squeeze", 0.3, 1, 1), ("Lower", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-32, pitch=4, box=UPPER),
    [dict(kind="dumbbell", at="L"), dict(kind="dumbbell", at="R")],
    n=10,
)
def curl(u):  # the upper arm stays at his side; only the elbow bends, and the palm turns up on the way
    a = lerp(8, 134, u)
    f = np.array(down(a))
    s = float(soft(0, 0.55, u))
    n = np.array(down(a + 90)) * s + np.array([-1.0, 0, 0]) * (1 - s)
    return dict(
        FEET,
        spine=(lerp(-3, -5, u), 0, 0),
        neck=(2, 0, 0),
        hold=1,
        **both(
            clav=(-5, -2),
            arm=((0.16, -1, lerp(-0.03, 0.07, u)), tuple(f + [0.13, 0, 0])),
            fingers=lerp(2, -6, u),
            palm=tuple(n),
            grip=0.97,
        ),
    )


@lift(
    "lateral-raise",
    [("Raise", 1.1, 1, 1), ("Hold", 0.25, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(crop="thigh", yaw=-55, pitch=30, box=[-88, 88, 66, 186, -20, 30]),
    [dict(kind="dumbbell", at="L"), dict(kind="dumbbell", at="R")],
    n=9,
)
def raise_side(u):
    a = np.radians(lerp(11, 86, u))
    up = np.array([np.sin(a), -np.cos(a), 0.17])
    fo = up + [0, 0.02, 0.18]
    return dict(
        FEET,
        spine=(-4, 0, 0),
        hold=1,
        **both(
            clav=(lerp(-5, 4, u), 0),
            elbow=(0.05, lerp(-0.2, 0.35, u), -1),
            fingers=0,
            arm=(tuple(up), tuple(fo)),
            palm=(-float(np.cos(a)), -float(np.sin(a)), 0),
            grip=0.97,
        ),
    )


@lift(
    "overhead-press",
    [("Press", 1.2, 1, 1), ("Hold", 0.3, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(
        crop="thigh",
        yaw=-22,
        pitch=12,
        box=[-104, 104, 0, 238, -24, 30],
        of={"side-delt": [-134, 14], "triceps": [-122, 8]},
    ),
    [dict(kind="barbell", at="both", load=10)],
    n=10,
)
def press(u):  # the bar goes round his face and ends over the middle of his feet
    return dict(
        FEET,
        spine=(lerp(-6, -3, u), 0, 0),
        neck=(lerp(-6, 4, u), 0, 0),
        hold=1,
        **both(
            clav=(lerp(-1, 17, u), 0),
            hand=(lerp(29, 27, u), lerp(149, 211.4, u), lerp(15, 1, u) + 6 * np.sin(np.pi * u)),
            elbow=(lerp(0.45, 1, u), -1, lerp(0.5, 0.2, u)),
            fingers=(0, 1, -0.14),
            palm=(0, 0.14, 1),
            grip=0.97,
        ),
    )


def squat_down(u, deep=-47):
    return dict(
        pelvis=(0, lerp(0, deep, u), lerp(0, -19, u)),
        tilt=(lerp(1, 34, u), 0, 0),
        spine=(lerp(-4, -7, u), 0, 0),
        neck=(lerp(2, -20, u), 0, 0),
        **both(foot=(17, 11, -1), knee=(0.46, 0, 1), toe=(0, 17)),
    )


@lift(
    "bodyweight-squat",
    [("Sit down", 1.7, 1, 1), ("", 0.15, 1, 1), ("Stand up", 1.1, 0, 2), REST],
    dict(yaw=-52, pitch=5, box=WHOLE, of=dict(glutes=-122)),
    n=10,
)
def squat(u):
    return dict(
        squat_down(u),
        hold=0,
        **both(
            clav=(lerp(-4, 0, u), lerp(-2, 9, u)),
            arm=(
                tuple(np.array(down(lerp(6, 56, u))) + [lerp(0.18, 0.10, u), 0, 0]),
                tuple(np.array(down(lerp(12, 76, u))) + [lerp(0.08, -0.05, u), 0, 0]),
            ),
            elbow=(0.5, -1, -0.4),
            fingers=2,
            palm=(-1, -0.12, 0),
            grip=0.16,
        ),
    )


def on_back(u, J, q, g):
    c = (J["upper.L"] + J["upper.R"]) / 2
    return c + np.array([0, 7.5, -10.5]), np.eye(3)  # the bar lies across the back of his shoulders


@lift(
    "back-squat",
    [("Sit down", 1.8, 1, 1), ("", 0.15, 1, 1), ("Stand up", 1.2, 0, 2), REST],
    dict(yaw=-64, pitch=4, box=[-108, 108, 0, 186, -50, 50], of=dict(glutes=-118)),
    [dict(kind="barbell", at=on_back, load=[20, 20]), dict(kind="rack", z=78, hook=146)],
    n=10,
)
def back_squat(u):
    q = squat_down(u, -45)
    a = np.radians(q["tilt"][0] + q["spine"][0] * 0.8)
    lean = lambda v: (
        v[0],
        float(v[1] * np.cos(a) - v[2] * np.sin(a)),
        float(v[1] * np.sin(a) + v[2] * np.cos(a)),
    )
    return dict(
        q,
        hold=0,
        **both(
            clav=(2, -10),
            arm=(lean((0.62, -1, -0.42)), lean((0.26, 1, -0.10))),
            elbow=(0.4, -1, -0.6),
            fingers=lean((0.10, 1, -0.35)),
            palm=lean((0, 0.35, 1)),
            grip=0.95,
        ),
    )


@lift(
    "romanian-deadlift",
    [("Hinge", 1.8, 1, 1), ("", 0.15, 1, 1), ("Stand tall", 1.2, 0, 2), REST],
    dict(yaw=-112, pitch=4, box=[-108, 108, 0, 186, -58, 50]),
    [dict(kind="barbell", at="both", load=20)],
    n=10,
)
def rdl(u):  # hips go back, shins stay upright, the bar slides down his thighs
    a = lambda z: (0.10, -1, z)
    return dict(
        pelvis=(0, lerp(0, -8.5, u), lerp(0, -22, u)),
        tilt=(lerp(2, 64, u), 0, 0),
        spine=(lerp(-5, -4, u), 0, 0),
        neck=(lerp(2, -22, u), 0, 0),
        hold=1,
        **both(
            foot=(13, 11, 0),
            knee=(0.15, 0, 1),
            toe=(0, 8),
            clav=(-6, 1),
            arm=(a(lerp(0.17, -0.09, u)), a(lerp(0.24, -0.05, u))),
            elbow=(0.6, 0, -1),
            fingers=0,
            palm=(0, 0, -1),
            grip=0.97,
        ),
    )


def tip(z, deg):
    a = np.radians(deg)
    return 3 + 8 * np.cos(a) + 13.2 * np.sin(a), z + 8 * np.sin(a) - 13.2 * np.cos(
        a
    )  # where the ankle is with the heel up by deg over a ball of the foot at z


def prone(shoulder, more):  # one straight line from the ankles to the shoulders, that high off the floor
    J = sk.J
    leg = (np.linalg.norm(J["hip"] - J["knee"]) + np.linalg.norm(J["knee"] - J["ankle"])) * 0.9985
    up_ = J["shoulder"][1] - J["hip"][1]
    far = leg + up_
    z0 = (
        34 - np.sqrt(far**2 - (59.4 - 12.4) ** 2) + 3
    )  # the feet are where his legs are straight with his shoulders over his hands
    y, z = tip(z0 - 7, 70)
    T = np.pi / 2 - np.arcsin((shoulder - y) / far)
    c, s = np.cos(T), np.sin(T)
    h = J["pelvis"] - [0, J["hip"][1], J["hip"][2]]
    return {
        **dict(
            pelvis=(
                0,
                y + leg * c + h[1] * c - h[2] * s - J["pelvis"][1],
                z + leg * s + h[1] * s + h[2] * c - J["pelvis"][2],
            ),
            tilt=(float(np.degrees(T)), 0, 0),
            spine=(-3, 0, 0),
            neck=(3, 0, 0),
            **both(foot=(9, y, z), knee=(0.1, -1, 0), toe=(70, 0)),
        ),
        **more,
    }


KNEEL = dict(
    pelvis=(0, -48, -18),
    tilt=(78, 0, 0),
    spine=(7, 0, 0),
    neck=(-6, 0, 0),
    hold=0,
    **both(
        foot=(10, 19, -59),
        knee=(0.1, -1, 0.35),
        toe=(72, 0),
        hand=(24, 9.3, 33),
        elbow=(0.6, 0.1, -1),
        fingers=(0.30, -0.18, 1),
        palm=(0, -1, -0.18),
        grip=0.04,
    ),
)  # on hands and knees, on the way down


@lift(
    "push-up",
    [("Lower", 1.5, 1, 1), ("", 0.15, 1, 1), ("Push up", 1.0, 0, 2), REST],
    dict(
        yaw=-36,
        pitch=1,
        box=[-42, 42, 0, 76, -118, 56],
        mat=[-40, -138, 40, 62],
        glow=0.38,
        of={"triceps": [-140, 12], "front-delt": [-24, 4]},
    ),
    n=9,
    via=[(0.5, KNEEL)],
    lead=14,
    leadin=2.4,
    plant=True,
)
def pushup(u):
    return prone(
        lerp(59.4, 23, u),
        dict(
            hold=0,
            **both(
                clav=(-2, lerp(9, -11, u)),
                hand=(lerp(24, 24.5, u), 9.3, 34),
                elbow=(lerp(0.45, 0.75, u), lerp(0, 0.35, u), -1),
                fingers=(0.30, -0.18, 1),
                palm=(0, -1, -0.18),
                grip=0.04,
            ),
        ),
    )


BAR = 226.0


@lift(
    "pull-up",
    [("Pull", 1.3, 1, 1), ("Hold", 0.25, 1, 1), ("Lower", 1.9, 0, 2), REST],
    dict(crop="thigh", yaw=-158, pitch=2, box=[-66, 66, 30, 240, -40, 30]),
    [dict(kind="frame", bar=[BAR, 4])],
    n=10,
    leadin=1.9,
    drop=0,
)
def pullup(u):  # he hangs from a bar that does not move, chest up to it, legs crossed behind him
    return dict(
        pelvis=(0, lerp(17.25, 62, u), lerp(-2, -14, u)),
        tilt=(lerp(4, -4, u), 0, 0),
        spine=(lerp(-4, -13, u), 0, 0),
        neck=(lerp(-8, -14, u), 0, 0),
        hold=1,
        **both(
            clav=(lerp(20, -6, u), lerp(2, -10, u)),
            hand=(38, BAR, 4),
            elbow=(lerp(0.8, 0.6, u), -1, lerp(0.25, -0.2, u)),
            fingers=(0, 1, 0.16),
            palm=(0, -0.16, 1),
            grip=0.97,
        ),
        footL=(9, lerp(28, 74, u) + 8, lerp(-24, -40, u)),
        footR=(-7, lerp(28, 74, u) + 14, lerp(-31, -47, u)),
        kneeL=(0.15, -0.2, 1),
        kneeR=(-0.15, -0.2, 1),
        toeL=(48, 4),
        toeR=(52, -4),
    )


@lift(
    "single-arm-pushdown",
    [("Push down", 1.0, 1, 2), ("Squeeze", 0.3, 1, 2), ("Return", 1.8, 0, 2), ("", 0.45, 0, 1)],
    dict(crop="thigh", yaw=-128, pitch=4, box=[-62, 40, 40, 222, -30, 62]),
    [dict(kind="cable", pulley=203, hold="single", at="R")],
    n=9,
)
def pushdown(u):  # the elbow is pinned to his side, only the forearm moves
    a = lerp(112, 14, u)
    f = np.array(down(a))
    p = np.array(down(a + 90))
    return dict(
        tilt=(8, 0, 0),
        pelvis=(0, -0.6, -4),
        spine=(-6, 0, 0),
        neck=(2, 0, 0),
        hold="R",
        clavR=(-5, -3),
        clavL=(-3, -4),
        armR=((-0.12, -1, lerp(0.12, 0.03, u)), tuple(f + [lerp(0.12, -0.02, u), 0, 0])),
        elbowR=(-0.1, 0.15, -1),
        fingersR=lerp(4, 10, u),
        palmR=(0, float(-p[1]), float(-p[2])),
        gripR=0.97,
        armL=((0.30, -1, -0.10), (0.06, -1, 0.22)),
        elbowL=(0.75, 0, -1),
        palmL=(-1, 0, -0.2),
        fingersL=4,
        gripL=0.34,
        footL=(13, 11, 4),
        footR=(-13, 11, -8),
        kneeL=(0.18, 0, 1),
        kneeR=(-0.18, 0, 1),
        toeL=(0, 7),
        toeR=(0, 9),
    )
