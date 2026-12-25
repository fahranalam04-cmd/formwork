"""Lifts done on the floor, on a bench, or with his own weight."""

import numpy as np
from lifts import lift, both, down, lerp, unit, turned, soft, sk, mix, let_down, SOLE, full, blend
import lifts_first as first

REST = ("", 0.45, 0, 0)
J = sk.J
THIGH, SHANK = (float(np.linalg.norm(J[a] - J[b])) for a, b in (("hip", "knee"), ("knee", "ankle")))
KNEEL = let_down(dict(first.KNEEL), SOLE)  # on hands and knees, for lifts measured from the real floor


def put(
    q, joint, at
):  # shifts all of him (not his planted hands and feet) until this joint is at that place; None leaves a direction alone
    p = sk.solve(q)[1][joint]
    q["pelvis"] = tuple(float(a + (0 if b is None else b - c)) for a, b, c in zip(q["pelvis"], at, p))
    return q


FLESH = {
    "shank": 5.2,
    "fore": 5.5,
    "hand": 4.9,
    "upper": 6.4,
    "thigh": 10.4,
    "pelvis": 9.4,
    "chest": 7.8,
    "head": 6.2,
}  # how far his skin is from the joint underneath


def flat_hands(q):  # the same pose with its hands given as places, so they can stay planted
    R, P, _, _ = sk.solve(q)
    o = {k: v for k, v in q.items() if k[:3] != "arm" and k[:5] != "turns"}
    o["hold"] = 0
    for x, sg in (("L", 1), ("R", -1)):
        a, e, w = (P[f"{b}.{x}"] for b in ("upper", "fore", "hand"))
        d = unit(w - a)
        p = e - a
        p = p - d * (p @ d)
        o.update(
            {
                "hand" + x: tuple(w),
                "fingers" + x: tuple(R["hand." + x] @ [sg, 0, 0]),
                "palm" + x: tuple(R["hand." + x] @ [0, -1.0, 0]),
            }
        )
        o["elbow" + x] = tuple(unit(p)) if np.linalg.norm(p) > 1.5 else q.get("elbow" + x, (0.5 * sg, 0, -1))
    return o


def way(lead, *keys, drop=0.0, step=(0, 0.5, 0.34, 0.84), arms=(0.05, 1)):
    """Down to the floor in many small moments, none of them through it. keys: (when, pose, which hands stay planted on the way there: "", "L", "R", "LR"); the last is where the rep starts. Gives the via poses."""
    K = [(t, full(q), h) for t, q, h in keys]
    out = []
    for i in range(int(np.ceil(K[0][0] * lead - 1e-6)), lead):
        t = i / lead
        j = max(n for n in range(len(K) - 1) if t >= K[n][0] - 1e-6)
        (a, A, _), (b, B, h) = K[j], K[j + 1]
        v = min(1, max(0, (t - a) / (b - a)))
        q = blend(A, B, v, step, arms=arms)
        for x in h:
            A2, B2 = flat_hands(A), flat_hands(B)
            q.pop("turns" + x, None)
            q.update(
                {
                    k + x: tuple(mix(A2[k + x], B2[k + x], soft(0, 1, v)))
                    for k in ("hand", "elbow", "fingers", "palm")
                }
            )
        for _ in range(8):
            R, P, _, _ = sk.solve(q)
            tips = [
                1.4 + drop - float((P["hand." + x] + R["hand." + x] @ [a * sg, b, c])[1])
                for x, sg in (("L", 1), ("R", -1))
                if x not in h
                for a, b, c in (
                    (18.0, -1.0, 0),
                    (14.0, -5.5, 0),
                    (5.0, -4.0, 0),
                    (9.0, -3.5, 4.5),
                    (9.0, -3.5, -4.5),
                )
            ]
            low = max(
                tips
                + [
                    r + drop - P[k][1]
                    for b, r in FLESH.items()
                    for k in ([b] if b in P else [b + ".L", b + ".R"])
                    if not (b == "hand" and k[-1] in h)
                ]
            )
            if low < 0.1:
                break
            q["pelvis"] = (q["pelvis"][0], q["pelvis"][1] + low, q["pelvis"][2])
        out.append((t, q))
    return out


def raised(W, when, up):
    return [
        (t, {**q, "pelvis": tuple(np.array(q["pelvis"]) + [0, up, 0])} if abs(t - when) < 1e-6 else q)
        for t, q in W
    ]  # his fists close on the way past the floor


def toes(z, deg):
    a = np.radians(deg)
    return 1.45 + 1.25 * max(0, deg) / 70 + 8 * np.cos(a) + 13.2 * np.sin(a), z + 8 * np.sin(
        a
    ) - 13.2 * np.cos(a)  # the ankle, with the heel up by deg over a ball of the foot at z on the real floor


def dirs(x, *a):
    return tuple(
        tuple(np.array(down(d)) + [o, 0, 0]) for d, o in zip(a, x)
    )  # upper arm and forearm in the plane he faces


def played(parts, dense, step):
    """Moments that follow real time (a jump cannot ease in and out): parts are (name, seconds, written step). dense(t): how many moments a second there. Gives the beats, how many moments, and when u is."""
    T = sum(p[1] for p in parts)
    t = np.linspace(0, T, 4000)
    c = np.r_[0, np.cumsum([dense(x) for x in (t[1:] + t[:-1]) / 2]) * (t[1] - t[0])]
    n = int(round(c[-1] / step)) + 1
    c = c / c[-1]
    out = []
    at = 0
    for name, sec, line in parts:
        for i in range(round(sec * 60)):
            at += 1
            out.append((name if i == 0 else "", 1 / 60, float(np.interp(at / 60, t, c)), line))
    out[-1] = (*out[-1][:2], 1.0, out[-1][3])
    return out, n, lambda u: float(np.interp(u, c, t))


# ---- face down, in one straight line
def straight(
    shoulder, toe=70, wide=9, slack=0.9965
):  # from his toes to his shoulders (their height, how far forward), nothing sagging
    leg = (THIGH + SHANK) * slack
    up = J["shoulder"][1] - J["hip"][1]
    y, _ = toes(0, toe)
    far = leg + up
    back = np.sqrt(far**2 - (shoulder[0] - y) ** 2)
    return dict(
        tilt=(float(90 - np.degrees(np.arcsin((shoulder[0] - y) / far))), 0, 0),
        pelvis=(0, 0, 0),
        spine=(-3, 0, 0),
        neck=(2, 0, 0),
        hold=0,
        **both(foot=(wide, y, shoulder[1] - back), knee=(0.1, -1, 0), toe=(toe, 0)),
    )


def on_elbows(more, z=26, y=36.4, up=0.03):  # his elbows are under his shoulders and stay there
    q = {
        **more,
        **both(
            clav=(-2, 5),
            arm=((0.02, -1, 0.03), (-0.20, up, 1)),
            elbow=(0.3, 0, -1),
            fingers=-4,
            palm=(-1, -0.1, 0),
            grip=0.92,
        ),
    }
    return put(q, "upper.L", (None, y, z))


ELBOWS = on_elbows(
    dict(
        tilt=(99, 0, 0),
        pelvis=(0, 0, 0),
        spine=(2, 0, 0),
        neck=(-4, 0, 0),
        hold=0,
        **both(foot=(10, 17.5, -59), knee=(0.1, -1, 0.35), toe=(72, 0)),
    )
)
ONE_BACK = on_elbows(
    {**ELBOWS, **{k + "R": straight((36.4, 26), slack=0.988)[k + "R"] for k in ("foot", "knee", "toe")}}, z=20
)


def held_plank(u):
    q = straight((36.4, 26), slack=0.988)
    return on_elbows(
        {
            **q,
            "tilt": (q["tilt"][0] - 2, 0, 0),
            "spine": (lerp(8, 10, u), 0, 0),
            "neck": (lerp(-6, -7, u), 0, 0),
        }
    )  # his bottom tucked under a little, so his lower back is as flat as the rest


@lift(
    "plank",
    [("Line up", 1.0, 0, 1), ("Hold", 2.2, 1, 2), ("", 0.3, 1, 2), ("Breathe", 2.2, 0, 2), ("", 0.3, 0, 2)],
    dict(
        yaw=-26,
        pitch=-1,
        glow=0.7,
        of=dict(obliques=[-62, 2], glutes=[-68, 12]),
        box=[-30, 30, 0, 50, -108, 60],
        mat=[-42, -128, 42, 72],
    ),
    n=3,
    via=raised(
        way(20, (0.40, KNEEL, ""), (0.60, ELBOWS, ""), (0.78, ONE_BACK, "LR"), (1, held_plank(0), "LR")),
        0.5,
        2.5,
    ),
    lead=20,
    leadin=3.4,
    drop=0,
)
def plank(u):  # held: only a breath moves him, over arms and toes that stay where they are
    return held_plank(u)


# ---- on a bench
def pressing(
    u, out, inward=0.06
):  # out: which way the elbows go down. The forearms stay upright, so the wrists are always over the elbows
    a = np.radians(lerp(7, 94, u))
    return np.array([0, 1.0, 0]) * np.cos(a) + unit(out) * np.sin(a), (lerp(-inward, -0.03, u), 1, 0)


def on_bench(lean, hips, more):
    q = dict(
        tilt=(lean, 0, 0),
        spine=(2, 0, 0),
        neck=(6, 0, 0),
        pelvis=(0, 0, 0),
        hold=0,
        **both(foot=(21, 9.45, 4), knee=(0.5, 0.3, 1), toe=(0, 14)),
        **more,
    )
    return put(q, "thigh.L", (None, *hips))


def lies(u):
    up, fo = pressing(u, (0.80, 0, 0.52))
    return on_bench(
        -90,
        (54, -32),
        both(
            clav=(lerp(-3, -4, u), lerp(-7, -10, u)),
            arm=(tuple(up), fo),
            elbow=(1, -0.2, 0.3),
            fingers=-3,
            palm=(0, 0, 1),
            grip=0.97,
        ),
    )


def leans(u):
    up, fo = pressing(u, (0.86, -0.22, 0.42))
    return {
        **on_bench(
            -60,
            (53.6, -38.5),
            both(
                clav=(lerp(-3, -4, u), lerp(-7, -10, u)),
                arm=(tuple(up), fo),
                elbow=(1, -0.2, 0.3),
                fingers=-3,
                palm=(0, 0, 1),
                grip=0.97,
            ),
        ),
        "neck": (2, 0, 0),
    }


SITS = put(
    dict(
        tilt=(4, 0, 0),
        pelvis=(0, 0, 0),
        spine=(4, 0, 0),
        neck=(4, 0, 0),
        hold=0,
        **both(
            foot=(18, 9.45, 2),
            knee=(0.35, 0.3, 1),
            toe=(0, 10),
            clav=(-3, 4),
            arm=((0.16, -1, 0.30), (-0.12, 0.12, 1)),
            elbow=(0.4, 0, -1),
            fingers=0,
            palm=(-1, 0, 0),
            grip=0.97,
        ),
    ),
    "thigh.L",
    (None, 53.5, -32),
)
BELLS = [dict(kind="dumbbell", at="L"), dict(kind="dumbbell", at="R")]


@lift(
    "dumbbell-bench-press",
    [("Lower", 1.7, 1, 1), ("", 0.2, 1, 1), ("Press", 1.2, 0, 2), ("", 0.5, 0, 0)],
    dict(yaw=62, pitch=14, of={"chest": [118, 22], "front-delt": [118, 22]}, box=[-60, 60, 0, 128, -128, 22]),
    [dict(kind="bench", seat=[0, 45.7, -50], back=84, sit=34), *BELLS],
    n=10,
    via=[(0.40, SITS), (0.74, lies(0.96))],
    lead=18,
    leadin=3.4,
    drop=0,
)
def bench_press(u):
    return lies(u)


# ---- jumping
G = 981.0
AIR = 0.44
V0 = G * AIR / 2
DIP, PUSH, LAND, RISE = 0.62, 0.34, 0.30, 0.75
DEEP = -27.0
TOP = DEEP + V0 * PUSH / 2
T1, T2 = DIP + PUSH, DIP + PUSH + AIR
PARTS = [
    ("Dip", DIP, 0),
    ("Jump", PUSH + AIR, 1),
    ("Land softly", LAND + 0.12, 2),
    ("Stand", RISE, 0),
    ("", 0.5, 0),
]
JUMP, JN, jump_time = played(
    PARTS,
    lambda t: (
        1 + 1.6 * float(soft(DIP - 0.30, DIP, t)) * (1 - float(soft(T2 + LAND - 0.05, T2 + LAND + 0.3, t)))
    ),
    0.155,
)


def jump_height(t):  # how high his hips are, against standing
    if t < DIP:
        return DEEP * float(soft(0, DIP, t))
    if t < T1:
        s = t - DIP
        return DEEP + V0 / PUSH * s * s / 2
    if t < T2:
        s = t - T1
        return TOP + V0 * s - G * s * s / 2
    if t < T2 + LAND:
        s = LAND - (t - T2)
        return TOP - V0 * LAND / 2 + V0 / LAND * s * s / 2
    low = TOP - V0 * LAND / 2
    return low * (1 - float(soft(T2 + LAND + 0.12, T2 + LAND + 0.12 + RISE, t)))


@lift(
    "jump-squat",
    JUMP,
    dict(yaw=-48, pitch=4, box=[-56, 56, 0, 226, -46, 46], of=dict(glutes=-122)),
    n=JN,
    air=True,
    sides=True,
)
def jump_squat(u):
    t = jump_time(u)
    h = jump_height(t)
    k = min(1.0, max(0.0, -h / 45))
    s = lambda a, b: float(soft(a, b, t))
    fly = max(0.0, min(t, T2) - T1)
    up = h - TOP if T1 < t < T2 else 0.0
    heel = lerp(0, 56, s(T1 - 0.17, T1)) - 26 * s(T1 + 0.1, T2 - 0.02) - 30 * s(T2, T2 + 0.15)
    y, z = toes(10, heel)
    y += 1.55
    bend = 7 * np.sin(np.pi * fly / AIR) if fly else 0.0
    arm = (
        lerp(4, -20, s(0.05, DIP - 0.08))
        + 84 * gentle(DIP - 0.14, T1 + 0.20, t)
        - 14 * s(T1 + 0.2, T2 + LAND)
    )
    r = s(T2 + LAND - 0.05, T2 + LAND + RISE + 0.12)
    fore = arm + lerp(8, 26, s(0.05, DIP)) + 10 * gentle(DIP - 0.1, T1 + 0.2, t)
    arm, fore = lerp(arm, 4, r), lerp(fore, 12, r)
    return dict(
        pelvis=(0, h, -42 * k + 3 * s(T1 - 0.15, T1) * (1 - s(T2, T2 + 0.2))),
        tilt=(lerp(1, 48, k), 0, 0),
        spine=(-4, 0, 0),
        neck=(lerp(2, -24, k), 0, 0),
        hold=0,
        **both(
            foot=(15, y + up + bend, z - bend * 0.5),
            knee=(0.34, 0, 1),
            toe=(heel, 12),
            clav=(0, 2),
            arm=dirs((0.22, 0.10), arm, fore),
            elbow=(0.5, -0.2, -1),
            fingers=2,
            palm=(-1, 0, 0),
            grip=0.25,
        ),
    )


@lift(
    "incline-dumbbell-press",
    [("Lower", 1.7, 1, 1), ("", 0.2, 1, 1), ("Press", 1.2, 0, 2), ("", 0.5, 0, 0)],
    dict(yaw=58, pitch=8, of={"front-delt": [135, 12]}, box=[-60, 60, 0, 156, -122, 22]),
    [dict(kind="bench", seat=[0, 47, -48], tilt=33, back=84, sit=33), *BELLS],
    n=10,
    via=[(0.40, SITS), (0.74, leans(0.96))],
    lead=18,
    leadin=3.2,
    drop=0,
)
def incline_press(u):
    return leans(u)


# ---- on his back
HIPS = (11.3, -24)


def leg(
    q, x, thigh, knee, wide=9.0, turn_=0.0
):  # his thigh points this many degrees above straight ahead, his knee bends by the second number; the foot stays square to the shin
    P = sk.solve(full(q))[1]
    h = P["thigh." + x]
    sg = 1 if x == "L" else -1
    a, b = np.radians(thigh), np.radians(thigh - knee)
    q["foot" + x] = (
        sg * wide,
        float(h[1] + THIGH * np.sin(a) + SHANK * np.sin(b)),
        float(h[2] + (THIGH * np.cos(a) + SHANK * np.cos(b))),
    )
    q["knee" + x] = (sg * turn_, float(np.cos(a)), float(-np.sin(a)))
    q["toe" + x] = (float(np.degrees(b)) - 78, 4)
    return q


def supine(more, bend=3, chest=None):
    return dict(
        tilt=(-92, 0, 0),
        pelvis=(0, 0, 0),
        spine=(bend, 0, 0),
        neck=(-14, 0, 0),
        hold=0,
        **both(foot=(10, 50, 20)),
        **more,
    )


def overhead(a):
    return (
        0.0,
        float(np.sin(np.radians(a))),
        -float(np.cos(np.radians(a))),
    )  # an arm in the plane he lies in: 90 points at the ceiling, 0 past his head


SQUATS = dict(
    pelvis=(0, -56, -16),
    tilt=(34, 0, 0),
    spine=(14, 0, 0),
    neck=(-14, 0, 0),
    hold=0,
    **both(
        foot=(13, 9.45, 4),
        knee=(0.45, 0, 1),
        toe=(0, 14),
        clav=(0, 3),
        arm=((0.25, -1, 0.25), (0.10, -1, 0.45)),
        elbow=(0.8, 0, -1),
        fingers=4,
        palm=(-0.4, -1, 0),
        grip=0.2,
    ),
)
SAT = put(
    dict(
        tilt=(-24, 0, 0),
        pelvis=(0, 0, 0),
        spine=(16, 0, 0),
        neck=(4, 0, 0),
        hold=0,
        **both(
            foot=(13, 10.5, 24),
            knee=(0.25, 0.4, 1),
            toe=(0, 10),
            hand=(25, 6.7, -56),
            elbow=(0.6, 0.2, -1),
            fingers=(0.45, -0.1, 0.6),
            palm=(0, -1, 0),
            grip=0.08,
        ),
    ),
    "thigh.L",
    (None, 10, -24),
)  # on the floor with his hands behind him


def bug(u):
    s = float(np.sin(2 * np.pi * u)) if u not in (0, 0.5, 1) else 0.0
    a, b = (soft_there(u, 0), soft_there(u, 1))
    q = put({**supine({}, 3), "neck": (-22, 0, 0)}, "thigh.L", (None, *HIPS))
    arm = lambda w: (overhead(lerp(91, 13, w)),) * 2
    q.update(both(elbow=(1, 0, 0.2), fingers=2, palm=(-1, 0, 0), grip=0.1))
    q["armL"], q["armR"] = arm(a), arm(b)
    q["clavL"], q["clavR"] = (lerp(-3, 10, a), lerp(-10, -4, a)), (lerp(-3, 10, b), lerp(-10, -4, b))
    leg(q, "R", lerp(90, 5, a), lerp(90, 5, a), 9)
    leg(q, "L", lerp(90, 5, b), lerp(90, 5, b), 9)
    return q


def soft_there(u, second):
    v = u * 2 - second
    return float(1 - abs(2 * v - 1)) if 0 < v < 1 else 0.0  # out and back in one half of the rep


@lift(
    "dead-bug",
    [
        ("Stretch out", 1.5, 0.25, 1),
        ("", 0.15, 0.25, 1),
        ("Return", 1.2, 0.5, 2),
        ("", 0.2, 0.5, 2),
        ("Switch", 1.5, 0.75, 1),
        ("", 0.15, 0.75, 1),
        ("Return", 1.2, 1, 2),
        ("", 0.5, 1, 0),
    ],
    dict(yaw=72, pitch=30, box=[-40, 40, 0, 72, -128, 62], mat=[-40, -132, 40, 72]),
    n=25,
    via=way(20, (0.26, SQUATS, ""), (0.52, SAT, ""), (1, bug(0), "")),
    lead=20,
    leadin=3.4,
    drop=0,
    sides=True,
)
def dead_bug(u):
    return bug(u)


def crunch(u):
    q = supine({}, lerp(-1, 40, u))
    q["tilt"] = (-91 - lerp(0, 41, u), 0, 0)
    q["neck"] = (lerp(-21, -18, u), 0, 0)
    base = sk.solve(full(put(supine({}), "thigh.L", (None, *HIPS))))[1]["chest"]
    put(q, "chest", (None, base[1] + lerp(1.4, 0.5, u), base[2]))  # the back of his head stays on the mat
    for x in "LR":
        s = 3 if x == "L" else -3
        leg(q, x, lerp(92, 128, u) + s, lerp(94, 112, u) + 2 * s, 12, 0.16)
        q["toe" + x] = (q["toe" + x][0] - 8, 6)
    q.update(
        both(
            clav=(-3, 0),
            hand=(31, 5.6, base[2] + 36),
            elbow=(1, 0.25, 0),
            fingers=(0.12, -0.05, 1),
            palm=(0, -1, 0),
            grip=0.05,
        )
    )
    return q


@lift(
    "reverse-crunch",
    [("Curl up", 1.2, 1, 1), ("Squeeze", 0.35, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(yaw=62, pitch=22, box=[-38, 38, 0, 78, -112, 40], mat=[-40, -132, 40, 72]),
    n=9,
    via=way(20, (0.26, SQUATS, ""), (0.52, SAT, ""), (1, crunch(0), "")),
    lead=20,
    leadin=3.4,
    drop=0,
)
def reverse_crunch(u):
    return crunch(u)


# ---- hanging
def hang(u):
    q = dict(
        pelvis=(0, 17.4, -2),
        tilt=(lerp(3, -34, u), 0, 0),
        spine=(lerp(-3, 40, u), 0, 0),
        neck=(lerp(-4, 2, u), 0, 0),
        hold=1,
        **both(
            foot=(8, 24, -10),
            clav=(20, 2),
            hand=(29, first.BAR, 4),
            elbow=(0.8, -1, 0.25),
            fingers=(0, 1, 0.16),
            palm=(0, -0.16, 1),
            grip=0.97,
        ),
    )
    put(q, "upper.L", (None, lerp(162.6, 163.2, u), lerp(-3, -8, u)))
    for x in "LR":
        leg(q, x, lerp(-85, 48, u), lerp(12, 112, u), 8)
        q["toe" + x] = (lerp(36, 24, u), 3)
        q["knee" + x] = (0.08 * (1 if x == "L" else -1), 0.3, 1)
    return q


def lifted(k):  # standing under the bar, both arms going straight up in front of him together
    a = np.radians(lerp(4, 171, k))
    up = (0.17, -np.cos(a), np.sin(a))
    b = a + np.radians(lerp(14, 2, k))
    return dict(
        pelvis=(0, 0, -2),
        tilt=(1, 0, 0),
        spine=(-3, 0, 0),
        neck=(lerp(0, -10, k), 0, 0),
        hold=0,
        **both(
            foot=(10, 9.45, -5),
            knee=(0.1, 0, 1),
            toe=(0, 6),
            clav=(lerp(-2, 14, k), 2),
            arm=(up, (0.05, -np.cos(b), np.sin(b))),
            elbow=(0.8, -1, 0.25),
            fingers=4,
            palm=(0, -0.16, 1),
            grip=0.3,
        ),
    )


@lift(
    "hanging-knee-raise",
    [("Raise", 1.2, 1, 1), ("Hold", 0.3, 1, 1), ("Lower", 2.0, 0, 2), ("", 0.5, 0, 0)],
    dict(yaw=26, pitch=2, box=[-78, 56, -4, 240, -40, 50]),
    [dict(kind="frame", bar=[first.BAR, 4], wide=92)],
    n=11,
    via=[(0.30, lifted(0.40)), (0.66, lifted(1))],
    lead=16,
    leadin=2.4,
    drop=0,
)
def knee_raise(u):
    return hang(u)


# ---- on hands and knees
ALL4 = dict(
    tilt=(74, 0, 0),
    pelvis=(0, 0, 0),
    spine=(3, 0, 0),
    neck=(-2, 0, 0),
    hold=0,
    **both(
        foot=(9, 17.5, -65),
        knee=(0.05, -1, 0.35),
        toe=(72, 0),
        clav=(0, 2),
        arm=((0.03, -1, 0), (0.0, -1, 0.02)),
        elbow=(0.3, 0, -1),
        fingers=(0.12, -0.10, 1),
        palm=(0, -1, -0.1),
        grip=0.04,
    ),
)


def dog(u):
    a, b = soft_there(u, 0), soft_there(u, 1)
    q = put({**ALL4}, "thigh.L", (None, 48, -23))
    up = lambda w, sg: ((sg * 0.03, *down(lerp(0, 93, w))[1:]), (0.0, *down(lerp(1, 95, w))[1:]))
    q["armL"], q["armR"] = up(a, 1), up(b, -1)
    q["clavL"], q["clavR"] = (lerp(0, 12, a), 2), (lerp(0, 12, b), 2)
    for x, w in (("R", a), ("L", b)):
        if w:
            leg(q, x, lerp(270, 181, w), lerp(106, 3, w), 9)
            q["toe" + x] = (lerp(72, 86, w), 0)
            q["knee" + x] = (0, -1, 0.35 * (1 - w) + 0.02)
    return q


@lift(
    "bird-dog",
    [
        ("Reach out", 1.4, 0.25, 1),
        ("Hold", 0.5, 0.25, 2),
        ("Return", 1.2, 0.5, 2),
        ("Switch", 1.4, 0.75, 1),
        ("Hold", 0.5, 0.75, 2),
        ("Return", 1.2, 1, 2),
        ("", 0.5, 1, 0),
    ],
    dict(yaw=122, pitch=22, of=dict(abs=[30, -2]), box=[-38, 38, 0, 84, -112, 82], mat=[-40, -116, 40, 84]),
    n=25,
    via=way(16, (0.6, KNEEL, ""), (1, dog(0), "LR")),
    lead=16,
    leadin=2.6,
    drop=0,
    sides=True,
)
def bird_dog(u):
    return dog(u)


# ---- hip thrust: his upper back on the edge of a bench, a bar in the crease of his hips
EDGE, TOP_ = -16.0, 40.0


def pushed(u):
    f = np.radians(lerp(49, -1, u))
    c, s = np.cos(f), np.sin(f)
    q = dict(
        tilt=(-(90 - float(np.degrees(f))), 0, 0),
        pelvis=(0, 0, 0),
        spine=(0, 0, 0),
        neck=(lerp(16, 46, u), 0, 0),
        hold=0,
        **both(
            foot=(17, lerp(10.4, 9.7, u), EDGE + 79),
            knee=(0.24, 1, 0.3),
            toe=(0, 12),
            clav=(-3, 6),
            hand=(38, 40, 10),
            elbow=(1, lerp(0.05, -0.5, u), lerp(-0.2, -0.6, u)),
            fingers=(0, -0.45, 1),
            palm=(0, -1, -0.45),
            grip=0.95,
        ),
    )  # his elbows stay above the bench, not in it
    return hold_bar(put(q, "upper.L", (None, TOP_ + 12 * s + 8.9 * c, EDGE - 12 * c + 8.2 * s)))


def crease(P):  # just above the fold of his hips, square to his stomach and his thighs
    hip = (P["thigh.L"] + P["thigh.R"]) / 2
    t = unit((P["chest"] - P["spine1"]) * [0, 1, 1])
    th = unit(((P["shank.L"] + P["shank.R"]) / 2 - hip) * [0, 1, 1])
    b = unit(np.array([0, t[2], -t[1]]) * -1 + np.array([0, th[2], -th[1]]))
    return hip + b * 14.6


def hold_bar(q, at=None):
    b = crease(sk.solve(full(q))[1]) if at is None else np.array([0, *at])
    q.update(hold=1, **both(hand=(28, float(b[1]), float(b[2]))))
    return q  # just outside the pad


def rolled(
    u, J_, q, g
):  # it lies across his thighs, he rolls it back to the crease of his hips, then takes it up with them
    c = crease(J_)
    if u >= 0:
        return c, np.eye(3)
    w = float(soft(-0.52, -0.32, u))
    up = float(soft(-0.30, 0, u))
    return np.array([0, lerp(lerp(21.4, 22.6, w), c[1], up), lerp(lerp(40, 14.5, w), c[2], up)]), np.eye(3)


LOW = dict(
    pelvis=(0, -64, 4),
    tilt=(30, 0, 0),
    spine=(14, 0, 0),
    neck=(-14, 0, 0),
    hold=0,
    **both(
        foot=(13, 17.5, 4),
        knee=(0.5, 0, 1),
        toe=(34, 12),
        clav=(0, 0),
        arm=((0.40, -1, -0.25), (0.18, -1, 0.1)),
        elbow=(0.8, 0, -1),
        fingers=4,
        palm=(-0.4, -1, 0),
        grip=0.2,
    ),
)
LEGS_OUT = put(
    dict(
        tilt=(-20, 0, 0),
        pelvis=(0, 0, 0),
        spine=(14, 0, 0),
        neck=(8, 0, 0),
        hold=0,
        **both(
            foot=(10, 10.6, 93),
            knee=(0.05, 1, 0),
            toe=(-24, 4),
            clav=(0, 0),
            hand=(27, 6.7, 0),
            elbow=(0.8, 0.2, -1),
            fingers=(0.3, -0.1, 1),
            palm=(0, -1, 0),
            grip=0.08,
        ),
    ),
    "thigh.L",
    (None, 10, 11.5),
)
READY = hold_bar(
    {
        k: v
        for k, v in put(
            {**LEGS_OUT, "tilt": (-24, 0, 0), "spine": (20, 0, 0)}, "thigh.L", (None, 10, 11.5)
        ).items()
    }
    | both(fingers=(0, -0.45, 1), palm=(0, -1, -0.45), elbow=(1, 0.05, -0.2), grip=0.95),
    (22.6, 14.5),
)


@lift(
    "hip-thrust",
    [("Drive up", 1.1, 1, 1), ("Squeeze", 0.5, 1, 2), ("Lower", 1.6, 0, 2), ("", 0.45, 0, 0)],
    dict(yaw=76, pitch=2, glow=0.75, box=[-60, 60, 0, 84, -62, 90]),
    [
        dict(kind="barbell", at=rolled, load=[5, 5], **{"from": 0}),
        dict(kind="barpad", at=rolled, **{"from": 0}),
        dict(kind="flatbench", place=[0, TOP_ + 0.9, EDGE - 15], long=112, wide=30),
    ],
    n=10,
    via=raised(
        way(
            32,
            (0.17, LOW, ""),
            (0.30, {**LEGS_OUT, **both(foot=(13, 10.5, 50), knee=(0.2, 0.5, 1), toe=(0, 10))}, ""),
            (0.42, LEGS_OUT, "LR"),
            (0.52, {**LEGS_OUT}, "LR"),
            (0.70, READY, ""),
            (1, pushed(0), ""),
            step=(0.32, 0.88, 0.40, 1.0),
        ),
        0.25,
        -13.0,
    ),
    lead=32,
    leadin=4.8,
    drop=0,
)
def hip_thrust(u):
    return pushed(u)


# ---- on his side: his right side is down, he faces the page
LEG = (THIGH + SHANK) * 0.9975


def on_hip(q, x="L"):  # that hand rests on his hip
    R, P, _, _ = sk.solve(full(q))
    R = R["pelvis"]
    sg = 1 if x == "L" else -1
    g = lambda v: tuple(float(n) for n in R @ (np.array(v, float) * [sg, 1, 1]))
    q.pop("arm" + x, None)
    q.update(
        {
            "hand" + x: tuple(float(n) for n in P["pelvis"] + np.array(g((19.5, 13, 0)))),
            "elbow" + x: g((1, 0.1, -0.55)),
            "fingers" + x: g((-0.35, -0.55, 0.8)),
            "palm" + x: g((-1, -0.1, -0.35)),
            "grip" + x: 0.22,
            "clav" + x: (-2, 0),
        }
    )
    return q


def aside(
    q, x, y=None, z=0.0, rise=None, out=None
):  # a straight leg along x: either its ankle is this high, or it points this many degrees above level
    h = sk.solve(full(q))[1]["thigh." + x]
    a = np.arcsin(np.clip((y - h[1]) / LEG, -1, 1)) if rise is None else np.radians(rise)
    dz = z - h[2]
    r = np.sqrt(max(1.0, LEG**2 - dz**2))
    q["foot" + x] = (float(h[0] + r * np.cos(a)), float(h[1] + r * np.sin(a)), float(z))
    q["knee" + x] = (0, 0, 1)
    q["toe" + x] = (0, 0, 90 + float(np.degrees(a)) * (1 if out is None else out))
    return q


SIDE_SIT = put(
    dict(
        tilt=(8, 0, 34),
        pelvis=(0, 0, 0),
        spine=(4, 0, -8),
        neck=(0, 0, -14),
        hold=0,
        footL=(48, 17, 22),
        footR=(52, 17.4, 4),
        toeL=(40, 60, 0),
        toeR=(50, 70, 0),
        kneeL=(-0.1, 0.5, 1),
        kneeR=(-0.2, 0.1, 1),
        clavL=(0, 2),
        clavR=(8, 2),
        handR=(-40, 5.2, 2),
        elbowR=(-0.4, 0.3, -1),
        fingersR=(-1, -0.1, 0.5),
        palmR=(0, -1, 0),
        gripR=0.06,
        armL=((0.25, -1, 0.5), (-0.1, -0.3, 1)),
        elbowL=(0.8, 0, -0.6),
        fingersL=4,
        palmL=(-0.3, -1, 0),
        gripL=0.2,
    ),
    "thigh.R",
    (2, 11.5, -5),
)
FORE = (-0.62, 0.02, 0.78)  # his forearm lies turned a little toward his head, so its length can be seen


def on_elbow(q, x=-48.0, z=-4.0, y=35.6):
    q.update(
        armR=((0, -1, 0.02), FORE),
        elbowR=(-0.2, 0, -1),
        fingersR=-3,
        palmR=(0.1, -1, 0),
        gripR=0.12,
        clavR=(6, 4),
    )
    return put(q, "upper.R", (x, y, z))


def sideways(u, hips=True):
    q = on_elbow(
        dict(
            tilt=(0, 0, 71.5),
            pelvis=(0, 0, 0),
            spine=(-2, 0, lerp(0, -1.6, u)),
            neck=(2, 0, -6),
            hold=0,
            footL=(0, 0, 0),
            footR=(0, 0, 0),
        )
    )
    aside(q, "R", 11.4, -5)
    aside(q, "L", 20, -4)
    return on_hip(q)


def hips_down():
    q = on_elbow(
        dict(
            tilt=(0, 0, 58),
            pelvis=(0, 0, 0),
            spine=(0, 0, 6),
            neck=(2, 0, -8),
            hold=0,
            footL=(0, 0, 0),
            footR=(0, 0, 0),
            handL=(-14, 5.2, 26),
            elbowL=(-0.3, 0.6, -0.6),
            fingersL=(-0.5, -0.1, 1),
            palmL=(0, -1, 0),
            gripL=0.08,
            clavL=(0, 6),
        )
    )
    aside(q, "R", 11.4, -5)
    aside(q, "L", 20, -4)
    return q


@lift(
    "side-plank",
    [("Line up", 1.0, 0, 1), ("Hold", 2.2, 1, 2), ("", 0.3, 1, 2), ("Breathe", 2.2, 0, 2), ("", 0.3, 0, 2)],
    dict(
        yaw=28, pitch=6, of=dict(glutes=[-165, 8]), box=[-80, 100, 0, 122, -20, 34], mat=[-92, -40, 122, 48]
    ),
    n=3,
    via=way(26, (0.22, SQUATS, ""), (0.46, SIDE_SIT, ""), (0.72, hips_down(), ""), (1, sideways(0), "R")),
    lead=26,
    leadin=4.0,
    drop=0,
)
def side_plank(u):
    return sideways(u)


BESIDE = {**SIDE_SIT, "footL": (46, 17.5, 40), "footR": (50, 17.4, 26)}


def on_side(u):
    q = dict(
        tilt=(0, 0, 86),
        pelvis=(0, 0, 0),
        spine=(-2, 0, 0),
        neck=(8, 0, -8),
        hold=0,
        footL=(0, 0, 0),
        footR=(0, 0, 0),
        armR=((-0.50, -0.10, 0.86), (-0.62, 0.36, -0.70)),
        elbowR=(-1, 0, 0.3),
        fingersR=(-0.55, 0.75, -0.35),
        palmR=(0.25, 0.75, 0.6),
        gripR=0.15,
        clavR=(4, 8),
        clavL=(0, 8),
        handL=(-34, 6.2, 26),
        elbowL=(0.4, 0.8, -0.2),
        fingersL=(-1, -0.1, 0.5),
        palmL=(0, -1, 0),
        gripL=0.08,
    )
    put(q, "thigh.R", (0, 14.5, -5))
    aside(q, "R", 11, -5)
    aside(q, "L", rise=lerp(-8.5, 33, u), z=lerp(-5, -8, u))
    return q


@lift(
    "side-lying-leg-raise",
    [("Raise", 1.2, 1, 1), ("Hold", 0.3, 1, 1), ("Lower", 1.8, 0, 2), REST],
    dict(yaw=152, pitch=9, box=[-104, 92, 0, 84, -22, 34], mat=[-118, -40, 104, 44]),
    n=9,
    via=way(26, (0.22, SQUATS, ""), (0.46, SIDE_SIT, ""), (0.72, hips_down(), ""), (1, on_side(0), "")),
    lead=26,
    leadin=4.0,
    drop=0,
)
def leg_raise(u):
    return on_side(u)


def copenhagen(u, lean=85, left=None, right=None):
    q = on_elbow(
        dict(
            tilt=(0, 0, lean),
            pelvis=(0, 0, 0),
            spine=(-2, 0, lerp(0, -1.6, u)),
            neck=(2, 0, -8),
            hold=0,
            footL=(0, 0, 0),
            footR=(0, 0, 0),
        )
    )
    P = sk.solve(full(q))[1]
    h = P["thigh.L"]
    k = np.array([h[0] + np.sqrt(THIGH**2 - (h[1] - 47.6) ** 2 - 9), 47.6, h[2] + 3])
    q["footL"] = tuple(float(v) for v in k + np.array([0.10, -0.02, -0.995]) * SHANK)
    q["kneeL"] = (1, -0.2, 0.3)
    q["toeL"] = (90, 0, 90)
    if left:
        q["footL"], q["footR"] = left, right
        q["toeL"], q["toeR"], q["kneeL"], q["kneeR"] = (
            (30, 60, 40),
            (50, 60, 20),
            (0.2, 0.6, 1),
            (0.3, 0.1, 1),
        )
        return on_hip(q)
    h = P["thigh.R"]
    k = h + unit([0.62, -0.12, 0.78]) * THIGH
    q["footR"] = tuple(float(v) for v in k + unit([0.24, -0.41, -0.88]) * SHANK)
    q["kneeR"] = (0.5, 0.1, 1)
    q["toeR"] = (34, 24, 52)
    return on_hip(q)


ARM_ = float(np.linalg.norm(J["shoulder"] - J["elbow"]))


def hips_up(
    u,
):  # his elbow, his top knee and his lower foot stay where they are; his hips go down and come up between them
    T = copenhagen(1)
    _, P, _, _ = sk.solve(full(T))
    knee, foot, e = P["shank.L"], T["footR"], P["fore.R"]
    lean = lerp(68, 85, u)

    def made(dx):
        q = copenhagen(1, lean)
        y = np.sqrt(ARM_**2 - dx**2 - (P["upper.R"][2] - e[2]) ** 2)
        s = np.array([e[0] + dx, e[1] + y, P["upper.R"][2]])
        q["armR"] = (tuple(unit(e - s)), FORE)
        put(q, "upper.R", tuple(s))
        h = sk.solve(full(q))[1]["thigh.L"]
        return q, np.linalg.norm(knee - h) - np.linalg.norm(knee - P["thigh.L"])

    a, b = -4.0, 20.0
    for _ in range(24):
        m = (a + b) / 2
        a, b = (m, b) if made(m)[1] > 0 else (a, m)
    q = made(a)[0]
    h = sk.solve(full(q))[1]["thigh.L"]
    f = P["foot.L"]
    w = unit(f - h)
    q.update(footL=T["footL"], footR=foot, kneeL=tuple(unit((knee - h) - w * ((knee - h) @ w))))
    return on_hip(q)


@lift(
    "copenhagen-plank",
    [("Lift your hips", 1.3, 1, 1), ("Hold", 1.8, 1, 2), ("Lower", 1.4, 0, 2), ("", 0.4, 0, 0)],
    dict(yaw=28, pitch=6, box=[-80, 74, 0, 122, -62, 40], mat=[-92, -40, 40, 48]),
    [dict(kind="flatbench", place=[51, 42.7, -55], long=128, wide=28, along="z", inset=42)],
    n=7,
    via=way(
        26,
        (0.22, SQUATS, ""),
        (0.44, BESIDE, ""),
        (0.62, copenhagen(0, 58, (50.0, 21.0, 40.0), (54.0, 19.5, 24.0)), ""),
        (0.80, copenhagen(0, 66, (52.0, 60.0, 14.0), (60.0, 19.5, 26.0)), "R"),
        (1, hips_up(0), "R"),
    ),
    lead=26,
    leadin=4.0,
    drop=0,
)
def copenhagen_plank(u):
    return hips_up(u)


# ---- standing
def gentle(a, b, u):
    t = min(1.0, max(0.0, (u - a) / (b - a)))
    return t * t * (3 - 2 * t)


def swing(a, b, x=(0.16, 0.10)):
    return dirs(x, a, b)


def lunging(u):  # a long step, straight down, and back; first with his left foot, then with his right
    o, v = (0, u * 2) if u <= 0.5 else (1, u * 2 - 1)
    p, d_ = (
        (gentle(0, 0.28, v), gentle(0.28, 0.5, v))
        if v <= 0.5
        else (lambda w: (1 - gentle(0.30, 1, w), 1 - gentle(0, 0.66, w)))((v - 0.5) / 0.5)
    )
    fly = np.sin(np.pi * p) if 0 < p < 1 else 0.0
    heel = lerp(0, 24, p) + 32 * d_
    y, z = toes(6.2, heel)
    fy, fz = 11 + 7 * fly, lerp(-7, 74, p)
    q = dict(
        pelvis=(0, 0, 0),
        tilt=(lerp(1, 5, p) + 2 * d_, 0, 0),
        spine=(-4, 0, 0),
        neck=(lerp(2, -3, d_), 0, 0),
        hold=0,
        **both(clav=(-3, 0), elbow=(0.5, 0, -1), fingers=4, palm=(-1, 0, 0), grip=0.3),
    )
    F_, B = ("L", "R") if o == 0 else ("R", "L")
    sg = 1 if F_ == "L" else -1
    q.update(
        {
            "foot" + F_: (sg * 11.5, fy, fz),
            "foot" + B: (-sg * 11.5, y + 1.55, z),
            "toe" + F_: (-9 * fly, 5),
            "toe" + B: (heel, 5),
            "knee" + F_: (sg * lerp(0.1, 0.06, p), 0, 1),
            "knee" + B: (-sg * lerp(0.1, 0.05, p), -0.1 * p, 1),
            "arm" + F_: swing(lerp(5, -14, p), lerp(12, 14, p)),
            "arm" + B: swing(lerp(5, 16, p), lerp(12, 48, p)),
        }
    )
    q["armR"] = tuple((-a[0], a[1], a[2]) for a in q["armR"])
    put(q, "thigh.L", (None, lerp(lerp(93.2, 84, p), 51.5, d_), lerp(-5, 34, p) + 1.5 * d_))
    return q


@lift(
    "forward-lunge",
    [
        ("Step", 0.75, 0.14, 0),
        ("Lower", 1.1, 0.25, 1),
        ("", 0.15, 0.25, 1),
        ("Push back", 1.25, 0.5, 2),
        ("", 0.25, 0.5, 0),
        ("Switch", 0.75, 0.64, 0),
        ("Lower", 1.1, 0.75, 1),
        ("", 0.15, 0.75, 1),
        ("Push back", 1.25, 1, 2),
        REST[:2] + (1, 0),
    ],
    dict(yaw=78, pitch=4, box=[-34, 34, 0, 186, -36, 92], of=dict(glutes=122, hamstrings=132)),
    n=41,
    sides=True,
)
def forward_lunge(u):
    return lunging(u)


def sidestep(u):
    o, v = (1, u * 2) if u <= 0.5 else (-1, u * 2 - 1)
    w = v if v <= 0.5 else 1 - v
    p, s = (gentle(0, 0.28, w), gentle(0.20, 0.5, w))
    fly = np.sin(np.pi * p) if 0 < p < 1 else 0.0
    g = lambda x: (
        (x * 0.14, *(np.array(down(lerp(6, 62, s)))[1:])),
        (x * lerp(0.10, -0.42, s), *(np.array(down(lerp(14, 100, s)))[1:])),
    )
    q = dict(
        pelvis=(lerp(0, 32, p) + 28 * s, lerp(0, -8.5, p) - 27.5 * s, lerp(0, -2, p) - 17 * s),
        tilt=(lerp(2, 5, p) + 30 * s, 0, 0),
        spine=(-4, 0, 0),
        neck=(lerp(2, -19, s), 0, 0),
        hold=0,
        footL=(lerp(13, 79, p), 11 + 6 * fly, 0),
        footR=(-13, 11, 0),
        toeL=(0, lerp(11, 14, p)),
        toeR=(0, lerp(11, 9, p)),
        kneeL=(lerp(0.2, 0.38, p), 0, 1),
        kneeR=(lerp(-0.2, -0.1, p), 0, 1),
        clavL=(-2, lerp(0, 7, s)),
        clavR=(-2, lerp(0, 7, s)),
        elbowL=(0.8, -1, -0.3),
        elbowR=(-0.8, -1, -0.3),
        fingersL=2,
        fingersR=2,
        palmL=(-1, 0, 0),
        palmR=(1, 0, 0),
        gripL=0.25,
        gripR=0.25,
        armL=g(1),
        armR=g(-1),
    )
    if o > 0:
        return q
    m = {}  # the other side is the mirror image
    for k, a in q.items():
        j = k[:-1] + {"L": "R", "R": "L"}[k[-1]] if k[-1] in "LR" else k
        m[j] = (
            tuple((-b[0], *b[1:]) for b in a)
            if k[:3] == "arm"
            else (-a[0], *a[1:])
            if k[:-1] in ("foot", "knee", "elbow", "palm") or k == "pelvis"
            else a
        )
    return m


@lift(
    "lateral-lunge",
    [
        ("Step out", 0.75, 0.14, 0),
        ("Sit into it", 1.2, 0.25, 1),
        ("", 0.15, 0.25, 1),
        ("Push back", 1.4, 0.5, 2),
        ("", 0.25, 0.5, 0),
        ("Switch", 0.75, 0.64, 0),
        ("Sit into it", 1.2, 0.75, 1),
        ("", 0.15, 0.75, 1),
        ("Push back", 1.4, 1, 2),
        REST[:2] + (1, 0),
    ],
    dict(yaw=-14, pitch=4, box=[-92, 92, 0, 186, -40, 46], of=dict(glutes=-152)),
    n=41,
    sides=True,
)
def lateral_lunge(u):
    return sidestep(u)


# ---- kneeling, his ankles held
KNEE = -14.0


def nordic(
    u,
):  # one straight line from his knees to his head, tipping from the knee; his hands meet the floor and take his weight
    a = lerp(1, 71, u)
    r = np.radians(a)
    q = dict(
        tilt=(a, 0, 0),
        pelvis=(0, 0, 0),
        spine=(-2, 0, 0),
        neck=(lerp(0, -8, u), 0, 0),
        hold=0,
        **both(foot=(10, 17.9, KNEE - 40), knee=(0.02, -0.4, 1), toe=(72, 0), clav=(0, 3)),
    )
    hip = np.array([8.2 + (THIGH - 0.3) * np.cos(r), KNEE + (THIGH - 0.3) * np.sin(r)])
    put(q, "thigh.L", (None, *hip))
    P = sk.solve(full(q))[1]
    sh = P["upper.L"]
    at = np.array([25, 6.6, 76.8])
    free = np.array([21, sh[1] - 15, sh[2] + 27.0])
    w = float(soft(0.50, 0.86, u))
    h = free * (1 - w) + at * w
    q.update(
        both(
            hand=tuple(float(x) for x in h),
            elbow=tuple(unit([lerp(0.28, 0.7, w), lerp(-1, -0.35, w), lerp(-0.2, -0.5, w)])),
            fingers=tuple(unit([0.05, lerp(1, -0.16, w), lerp(0.45, 1, w)])),
            palm=tuple(unit([-0.1, lerp(-0.3, -1, w), lerp(1, -0.16, w)])),
            grip=0.06,
        )
    )
    return q


UPRIGHT = dict(nordic(0), footL=(10, 17.9, KNEE - 40))
ONE_KNEE = dict(
    tilt=(8, 0, 0),
    pelvis=(0, 0, 0),
    spine=(2, 0, 0),
    neck=(2, 0, 0),
    hold=0,
    footL=(10, 17.9, KNEE - 40),
    footR=(-12, 9.45, 26),
    toeL=(72, 0),
    toeR=(0, 6),
    kneeL=(0.02, -0.4, 1),
    kneeR=(-0.2, 0.3, 1),
    **both(
        clav=(-2, 2),
        arm=((0.18, -1, 0.25), (0.0, -0.5, 1)),
        elbow=(0.6, 0, -1),
        fingers=4,
        palm=(-0.6, -0.8, 0),
        grip=0.2,
    ),
)
put(ONE_KNEE, "thigh.L", (None, 49.9, KNEE))


def falling(
    T=4.0, touch=0.78
):  # one unbroken way down; the third step lights the moment his hands reach the floor
    b = []
    n = round(T * 60)
    down = False
    for i in range(n):
        u = float(soft(0, 1, (i + 1) / n))
        b.append(
            (
                "Lower slowly" if i == 0 else "Catch" if u >= touch and not down else "",
                1 / 60,
                u,
                2 if u >= touch else 1,
            )
        )
        down = u >= touch
    return b


@lift(
    "nordic-curl",
    [*falling(), ("", 0.15, 1, 2), ("Push back", 1.7, 0, 2), ("", 0.6, 0, 0)],
    dict(yaw=108, pitch=6, box=[-36, 36, 0, 146, -78, 104], mat=[-46, -92, 46, 112]),
    [dict(kind="anklehold", place=[0, 0, KNEE - 40])],
    n=21,
    via=way(16, (0.45, ONE_KNEE, ""), (1, nordic(0), "")),
    lead=16,
    leadin=2.4,
    drop=0,
)
def nordic_curl(u):
    return nordic(u)


# ---- calves and shins
HIGH = 14.0


def on_step(u):
    deg = lerp(-22, 44, u)
    y, z = toes(28, max(deg, 0))
    a = np.radians(deg)
    y, z = (
        (1.45 + 8 * np.cos(a) + 13.2 * np.sin(a), 28 + 8 * np.sin(a) - 13.2 * np.cos(a))
        if deg < 0
        else (y, z)
    )
    q = dict(
        pelvis=(0, 0, 0),
        tilt=(2, 0, 0),
        spine=(-4, 0, 0),
        neck=(2, 0, 0),
        hold=0,
        **both(
            foot=(10, HIGH + y, z),
            knee=(0.12, 0, 1),
            toe=(deg, 5),
            clav=(-3, 0),
            elbow=(0.6, 0, -1),
            fingers=4,
            palm=(-1, 0, 0),
            grip=0.34,
            arm=((0.22, -1, 0.02), (0.10, -1, 0.16)),
        ),
    )
    return put(q, "thigh.L", (None, HIGH + y + 83.1, lerp(17, 21, u)))


def climb(left, right, hips):  # on the way up onto the step; a foot is (height, place, tip)
    q = on_step(0.33)
    [
        q.update({"foot" + x: (10 if x == "L" else -10, f[0], f[1]), "toe" + x: (f[2], 5)})
        for x, f in (("L", left), ("R", right))
    ]
    return put(q, "thigh.L", (None, *hips))


FLAT = on_step(0.334)
UP_ = (FLAT["footL"][1], FLAT["footL"][2], 0)


@lift(
    "calf-raise",
    [("Rise", 1.1, 1, 1), ("Pause", 0.5, 1, 1), ("Lower", 1.8, 0, 2), ("Pause", 0.6, 0, 2)],
    dict(yaw=138, pitch=5, box=[-40, 40, 0, 206, -24, 66]),
    [dict(kind="calfblock", size=[84, HIGH, 40], place=[0, 0, 42])],
    n=9,
    via=way(
        16,
        (0.22, climb((30, 2, 12), (9.45, -4, 0), (90, -2)), ""),
        (0.45, climb((HIGH + 9.6, 18, 0), (9.45, -4, 0), (91.5, 8)), ""),
        (0.68, climb((HIGH + 9.6, 18, 0), (32, 6, 14), (105, 14)), ""),
        (0.82, FLAT, ""),
        (1, on_step(0), ""),
    ),
    lead=16,
    leadin=2.6,
    drop=0,
)
def calf_raise(u):
    return on_step(u)


AIR2, TOUCH = 0.25, 0.17
V2 = G * AIR2 / 2
HALF = AIR2 / 2 + TOUCH / 2
LOW2 = 0.3


def hop(
    u,
):  # u: 0 standing, .3 at the bottom of a landing, 1 at the top of a hop. The way down is the way up played backwards
    if u < LOW2:
        s = float(soft(0, 1, u / LOW2))
        t = 0.0
    else:
        s = 1.0
        t = (u - LOW2) / (1 - LOW2) * HALF
    off = 7.2
    c = TOUCH / 2
    h = off - V2 * c / 2 + V2 / c * t * t / 2 if t < c else off + V2 * (t - c) - G * (t - c) ** 2 / 2
    up = max(0.0, h - off) if t > c else 0.0
    k = min(1.0, t / c)
    heel = s * lerp(22, 46, k) - 14 * min(1, up / 5)
    y, z = toes(7, heel)
    h = h * s + (1 - s) * 0
    b = lerp(14, 74, s) + 8 * k * s
    return dict(
        pelvis=(0, h, lerp(0, 2.5, s)),
        tilt=(2, 0, 0),
        spine=(-4, 0, 0),
        neck=(2, 0, 0),
        hold=0,
        **both(
            foot=(11, y + 1.55 + up, z),
            knee=(0.18, 0, 1),
            toe=(heel, 7),
            clav=(lerp(-3, 1, s * k), 0),
            arm=dirs((0.20, 0.10), lerp(4, -16, s) + 12 * k * s, b),
            elbow=(0.5, 0, -1),
            fingers=2,
            palm=(-1, 0, 0),
            grip=0.5,
        ),
    )


def hops(n):
    b = []
    frame = lambda name, to, line: b.append((name, 1 / 60, to, line))
    steps = int(round(0.42 * 60))
    [frame("Get ready" if i == 0 else "", LOW2 * float(soft(0, 1, (i + 1) / steps)), 0) for i in range(steps)]
    T = 2 * HALF
    for i in range(int(round(n * T * 60))):
        p = ((i + 1) / 60) % T
        frame("Hop" if i == 0 else "", LOW2 + (1 - LOW2) * (1 - abs(2 * p / T - 1)), 1)
    steps = 30
    [
        frame("Rest" if i == 0 else "", b[-1][2] * 0 + LOW2 * (1 - float(soft(0, 1, (i + 1) / steps))), 2)
        for i in range(steps)
    ]
    b.append(("", 1.1, 0, 2))
    return b


@lift(
    "pogo-hop",
    hops(7),
    dict(yaw=-126, pitch=3, of=dict(shins=-40, quads=-50), box=[-42, 42, 0, 202, -30, 36]),
    n=13,
    air=True,
)
def pogo(u):
    return hop(u)


WALL = -25.0


def shins(u):
    a = np.radians(lerp(0, 33, u))
    heel = np.array([0, 9.8])
    y = 9.45 * np.cos(a) + 5.4 * np.sin(a)
    z = heel[1] + 5.4 * np.cos(a) - 9.45 * np.sin(a)
    q = dict(
        pelvis=(0, 0, 0),
        tilt=(-1, 0, 0),
        spine=(-3, 0, 0),
        neck=(5, 0, 0),
        hold=0,
        **both(
            foot=(11, y, z),
            knee=(0.12, 0, 1),
            toe=(-lerp(0, 33, u), 6),
            clav=(-3, -4),
            arm=((0.24, -1, 0.10), (0.08, -1, 0.24)),
            elbow=(0.6, 0, -1),
            fingers=4,
            palm=(-1, 0, -0.1),
            grip=0.3,
        ),
    )
    hz = WALL + 12.2
    return put(q, "thigh.L", (None, y + float(np.sqrt((LEG * 0.999) ** 2 - (hz - z) ** 2 - 4)), hz))


@lift(
    "tibialis-raise",
    [("Lift toes", 1.0, 1, 1), ("Hold", 0.35, 1, 1), ("Lower", 1.6, 0, 2), ("", 0.5, 0, 0)],
    dict(yaw=56, pitch=5, box=[-46, 46, 0, 190, -30, 40]),
    [dict(kind="wall", place=[0, 0, WALL], wide=72, high=500)],
    n=8,
    leadin=1.8,
    drop=0,
)
def tibialis_raise(u):
    return shins(u)


# ---- walking on his heels: a few small steps forward, a rest, and the same steps back
STEPS, FAR, UP = 6, 78.0, 27.0
A0, A1 = 0.09, 0.91


def heels(u):
    a = lerp(0, UP, float(soft(0, A0, u)) * (1 - float(soft(A1, 1, u))))
    w = min(1.0, max(0.0, (u - A0) / (A1 - A0)))
    ph = w * STEPS
    full_ = FAR / (STEPS - 1)
    foot, rise = {}, {}
    for i, x in enumerate(
        "LR"
    ):  # which foot, and how far it has come: half a step first and last, whole ones between
        z = r = 0.0
        for k in range(i, STEPS, 2):
            s = float(soft(k - 0.04, k + 1.04, ph))
            far = full_ * (1 if k == 0 or k == STEPS - 1 else 2)
            z += far * s * (1 / 1)
            r += np.sin(np.pi * s)
        foot[x], rise[x] = z, r
    end = max(foot.values()) if w == 1 else 0
    ramp = lambda q: q - np.sin(2 * np.pi * q) / (2 * np.pi) * 0.55
    pz = FAR * ramp(w)
    on = float(soft(0, 0.5, ph) * (1 - soft(STEPS - 0.5, STEPS, ph)))
    r_ = np.radians(a)
    side = -np.cos(np.pi * ph) * on
    ay = 11 * np.cos(r_) + 5.4 * np.sin(r_) + 0.1 * np.sin(r_)
    az = 5.4 * np.cos(r_) - 9.45 * np.sin(r_) - 5.4
    k = np.sin(np.pi * ph) * on
    q = dict(
        pelvis=(0, 0, 0),
        tilt=(1 + 1.5 * a / UP, 0, 0),
        spine=(-4, 0, 0),
        neck=(1, 0, 0),
        hold=0,
        **both(knee=(0.14, 0, 1), clav=(-3, 0), elbow=(0.5, 0, -1), fingers=4, palm=(-1, 0, 0), grip=0.34),
    )
    sw = float(np.interp(foot["L"] - foot["R"], [-full_ * 1.1, full_ * 1.1], [-1, 1]))
    for x, sg in (("L", 1), ("R", -1)):
        q["foot" + x] = (sg * 10.5, ay + 4.2 * rise[x], az + foot[x])
        q["toe" + x] = (-a, 8)
        q["arm" + x] = tuple(
            (sg * v[0], v[1], v[2]) for v in dirs((0.17, 0.10), 4 - sg * 15 * sw, 14 - sg * 17 * sw)
        )
    m = max(abs(pz - 5.5 - (az + foot[x]) + 0) for x in "LR" if rise[x] < 0.35) if w not in (0, 1) else 0
    put(q, "thigh.L", (None, ay + 82.6 - 1.0 * on, pz - 5.2 - 1.5 * a / UP))
    q["pelvis"] = (side * 2.2, *q["pelvis"][1:])
    return q


def strolls():
    out = []

    def go(name, a, b, sec, line, even=0.0):
        n = round(sec * 60)
        [
            out.append(
                (
                    name if i == 0 else "",
                    1 / 60,
                    a + (b - a) * (even * (i + 1) / n + (1 - even) * float(soft(0, 1, (i + 1) / n))),
                    line,
                )
            )
            for i in range(n)
        ]

    for a, b, c, d_, walk_ in ((0, A0, A1, 1, "Walk"), (1, A1, A0, 0, "Walk back")):
        go("Toes up", a, b, 0.7, 0)
        go(walk_, b, c, 2.9, 1, 1.0)
        go("Rest", c, d_, 0.6, 2)
        out.append(("", 0.7, d_, 2))
    return out


@lift("heel-walk", strolls(), dict(crop="legs", yaw=-50, pitch=4, box=[-36, 36, 0, 188, -22, 104]), n=40)
def heel_walk(u):
    return heels(u)
