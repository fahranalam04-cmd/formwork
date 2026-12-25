"""Lifts done sitting in a machine or on a chair: the ones where the seat, the pivot and the pads decide the pose.
Every machine is worked outward from its pivot. One angle moves his limb, the lever, the pad on it and the weights together, so they can never come apart."""

import numpy as np
from lifts import lift, both, down, lerp, unit, turned, soft, sk, full, blend, mix

J = sk.J
V = lambda *a: np.array(a, float)
t3 = lambda v: tuple(float(x) for x in v)
THIGH, SHANK = (float(np.linalg.norm(J[a] - J[b])) for a, b in (("hip", "knee"), ("knee", "ankle")))
FLAT = 9.45  # the ankle of a foot that stands on the floor
SINK = 8.6  # how far his hip joint is above the seat he sits on
STILL = np.eye(3)


def about(deg):  # a turn in the plane he faces: what hangs down swings forward
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, s], [0, -s, c]])


def put(q, joint, y, z):  # moves his hips until this joint is at that height and distance
    p = sk.solve(q)[1][joint]
    x0, y0, z0 = q["pelvis"]
    q["pelvis"] = (x0, float(y0 + y - p[1]), float(z0 + z - p[2]))
    return q


def body(tilt=0.0, spine=0.0, neck=0.0, **k):
    return dict(pelvis=(0, 0, 0), tilt=(tilt, 0, 0), spine=(spine, 0, 0), neck=(neck, 0, 0), hold=0, **k)


def legs(q, thigh, shank, out=3.0, point=0.0, only="LR"):
    """Places his feet from his hips down. thigh: degrees above level; shank: 0 hangs straight down, 90 points ahead; out: how far each leg turns away from the middle; point: toes pointed."""
    P = sk.solve(q)[1]
    a, b, c = np.radians([thigh, shank, out])
    for x in only:
        g = 1 if x == "L" else -1
        h = P["thigh." + x]
        f = V(g * np.sin(c), 0, np.cos(c))
        k = h + THIGH * (f * np.cos(a) + V(0, np.sin(a), 0))
        w = k + SHANK * (f * np.sin(b) - V(0, np.cos(b), 0))
        q["foot" + x], q["knee" + x], q["toe" + x] = t3(w), t3(unit(k - (h + w) / 2)), (point - shank, out)
    return q


def sitting(
    seat, z, more, tilt=0.0, spine=0.0, neck=0.0
):  # on a seat this high, his hip joints this far back
    return put(body(tilt, spine, neck, **more), "thigh.L", seat + SINK, z)


def drawn(m, up):
    return {
        **m,
        "sits": m["seat"],
        "seat": round(m["seat"] + up, 1),
    }  # his finished skin is higher than the smooth body his pose is worked out on: the pad that is drawn comes up to meet it


def on_floor(q, x, z, yaw=6):
    q.update(both(foot=(x, FLAT, z), knee=(0.12, 0.9, 0.6), toe=(0, yaw)))
    return q


AT_SIDES = both(
    clav=(-3, 0),
    arm=((0.16, -1, 0.10), (0.03, -1, 0.30)),
    elbow=(0.6, 0, -1),
    fingers=4,
    palm=(-1, 0, -0.1),
    grip=0.35,
)


def going_down(
    deep, back, x=13, z=0.0, lean=36, more=AT_SIDES
):  # half way between standing and sitting, his weight still over his feet
    return put(
        {**body(lean, -2, -14, **more), **both(foot=(x, FLAT, z), knee=(0.16, 0, 1), toe=(0, 7))},
        "thigh.L",
        deep,
        back,
    )


def rises(cm):
    return lambda u, J, q, g: (
        V(0, cm(u) if callable(cm) else cm * u, 0),
        STILL,
    )  # the weights go up with him


# ---- leg extension
KNEE = (61.0, 10.0)
EXT = dict(seat=50, pivot=KNEE, side=-1, back=12)
bend = lambda u: lerp(-9, 79, u)


def in_extension(u):
    q = sitting(
        EXT["seat"],
        KNEE[1] - THIGH,
        both(
            clav=(-4, -3),
            hand=(25, 54.5, -15),
            elbow=(0.55, 0, -1),
            fingers=(0, -0.94, 0.34),
            palm=(-1, 0, 0),
            grip=0.95,
        ),
        tilt=-12,
        spine=lerp(2, 0, u),
        neck=lerp(9, 7, u),
    )
    q["hold"] = 1
    return put(legs(q, 3.2, bend(u), 2.5, 14), "shank.L", *KNEE)


def extension_arm(u, J, q, g):
    return V(0, *KNEE), about(bend(u))


@lift(
    "leg-extension",
    [("Straighten", 1.2, 1, 1), ("Squeeze", 0.35, 1, 1), ("Lower", 1.9, 0, 2), ("", 0.45, 0, 0)],
    dict(yaw=-56, pitch=6, box=[-36, 67, 0, 173, -110, 66]),
    [
        dict(kind="machine", model="leg-extension", **drawn(EXT, 2.6)),
        dict(kind="lever", model="leg-extension", side=-1, at=extension_arm),
        dict(kind="stack", title="LEG EXTENSION", place=[42, -84], turn=180, stack=True, at=rises(22)),
    ],
    n=11,
    via=[(0.5, going_down(68, -24))],
    lead=12,
    leadin=2.1,
    drop=0,
)
def leg_extension(u):
    return in_extension(u)


# ---- on a chair
CHAIR = 46.0
chair = lambda up, lip=-1.5: dict(
    kind="seat", height=CHAIR + up, z=-38, lip=lip
)  # up: as in drawn(), lip: how far its front edge drops


def on_chair(more, tilt=0.0, spine=0.0, neck=0.0, feet=(13, 5)):
    return on_floor(sitting(CHAIR, -36, more, tilt, spine, neck), *feet)


ON_THIGHS = both(
    clav=(-4, 2),
    hand=(14, 62.6, -7),
    elbow=(0.8, 0, -1),
    fingers=(-0.1, -0.17, 1),
    palm=(0, -1, -0.17),
    grip=0.12,
)
SIT_DOWN = [(0.55, going_down(66, -27))]


@lift(
    "chin-tuck",
    [("Slide back", 1.3, 1, 1), ("Hold", 1.0, 1, 2), ("Relax", 1.4, 0, 2), ("", 0.6, 0, 0)],
    dict(crop="waist", yaw=-76, pitch=3, box=[-24, 24, 0, 134, -60, 26]),
    [chair(2.7)],
    n=7,
    via=SIT_DOWN,
    lead=11,
    leadin=2.0,
    drop=0,
)
def chin_tuck(u):  # his head stays level and glides back over his shoulders
    return on_chair(
        {**ON_THIGHS, **both(clav=(2, lerp(-7, -1, u)), hand=(16, 62.6, -16), elbow=(1, 0, -1))},
        lerp(0, 3, u),
        lerp(12, -9, u),
        lerp(-12, 6, u),
    )  # hands well back, so that his arms hang close to his sides


def mount(q, bone, side, hand=None, **ways):
    """Fixes an arm to a part of him: places and directions are given as they would be while he stands at rest, and go wherever that part goes."""
    R, P = sk.solve(q)[:2]
    o = {}
    if hand is not None:
        o["hand" + side] = t3(P[bone] + R[bone] @ (V(*hand) - sk.BONES[bone][0]))
    for k, v in ways.items():
        o[k + side] = t3(R[bone] @ V(*v))
    q.update(o)
    return q


sunk = lambda J, seat: (
    1 - float(soft(seat + 11, seat + 24, J["thigh.L"][1]))
)  # 0 while he stands, 1 once he sits
turn_y = lambda deg: sk.turn((0, 1, 0), deg)


# ---- seated leg curl
CURLK = (62.0, 12.0)
CUR = dict(seat=49.5, pivot=CURLK, side=-1, back=12, pad=(7.2, -10))
tuck = lambda u: lerp(72, -10, u)
HOLDS = (CURLK[0] + 26, CURLK[1] - 11)


def in_curl(thigh, shank, more, lean=0.0, point=10.0):
    q = sitting(
        CUR["seat"], CURLK[1] - THIGH, more, tilt=-9 + lean, spine=lerp(3, 5, lean / 10), neck=6 - lean
    )
    return legs(q, thigh, shank, 2.5, point)


ON_PAD = dict(
    both(
        clav=(-3, 3),
        hand=(17.5, *HOLDS),
        elbow=(0.7, -0.8, -0.4),
        fingers=(0, 0.22, 1),
        palm=(0, -1, 0.22),
        grip=0.95,
    )
)


def curl_arm(u, J, q, g):
    return V(0, *CURLK), about(tuck(u))


def curl_pad(u, J, q, g):  # the pad waits swung up out of the way until his legs are over the roller
    far = np.linalg.norm((J["foot.R"] - V(0, CURLK[0] - 9, CURLK[1] + 39))[1:]) if u == 0 else 0
    return V(0, *CURLK), about(-84 * float(soft(3, 26, far)))


@lift(
    "seated-leg-curl",
    [("Curl", 1.3, 1, 1), ("Squeeze", 0.35, 1, 1), ("Return", 1.9, 0, 2), ("", 0.45, 0, 0)],
    dict(yaw=-82, pitch=-3, box=[-36, 67, 0, 173, -110, 68]),
    [
        dict(kind="machine", model="leg-curl", **drawn(CUR, 2.6)),
        dict(kind="lever", model="leg-curl", side=-1, at=curl_arm),
        dict(
            kind="lever",
            model="thigh-pad",
            side=1,
            pad=CUR["pad"],
            hold=[HOLDS[0] - CURLK[0], HOLDS[1] - CURLK[1]],
            at=curl_pad,
            wait=0,
        ),
        dict(kind="stack", title="LEG CURL", place=[42, -84], turn=180, stack=True, at=rises(22)),
    ],
    n=11,
    via=[(0.34, going_down(67, -24)), (0.66, in_curl(34, 38, AT_SIDES, 4))],
    lead=16,
    leadin=2.9,
    drop=0,
)
def leg_curl(u):
    q = in_curl(4, tuck(u), ON_PAD, 1)
    q["hold"] = 1
    return q


# ---- inner thigh machine: each leg swings about a line straight up through its hip, and so does its pad
ADD = dict(seat=47, z=-33, thigh=1, shank=20)
WIDE, SHUT = 40.0, 9.0
HANDLE = both(
    clav=(-4, -1),
    hand=(27, 53.5, -21),
    elbow=(0.6, 0, -1),
    fingers=(0, -0.94, 0.34),
    palm=(-1, 0, 0),
    grip=0.95,
)


def in_adduction(out, more=HANDLE, hold=1):
    q = sitting(ADD["seat"], ADD["z"], more, tilt=-8, spine=1, neck=6)
    q["hold"] = hold
    return legs(q, ADD["thigh"], ADD["shank"], out, 18)


def knee_pad(x):
    g = 1 if x == "L" else -1

    def at(u, J, q, _):
        h, k = J["thigh." + x], J["shank." + x]
        out = (
            max(SHUT, float(np.degrees(np.arctan2(g * (k[0] - h[0]), k[2] - h[2]))))
            if sunk(J, ADD["seat"]) > 0.9
            else SHUT
        )
        return V(g * 9, 0, ADD["z"]), turn_y(g * out)

    return at


@lift(
    "adduction-machine",
    [("Squeeze", 1.2, 1, 1), ("Hold", 0.4, 1, 1), ("Open slowly", 1.9, 0, 2), ("", 0.45, 0, 0)],
    dict(yaw=-16, pitch=24, box=[-56, 83, 0, 173, -88, 44]),
    [
        dict(kind="machine", model="adduction", **drawn(ADD, 3.2)),
        dict(kind="lever", model="adduction", side=1, at=knee_pad("L"), wait=0),
        dict(kind="lever", model="adduction", side=-1, at=knee_pad("R"), wait=0),
        dict(kind="stack", title="INNER THIGH", place=[58, -62], turn=180, stack=True, at=rises(20)),
    ],
    n=9,
    via=[(0.40, going_down(64, -23, x=15)), (0.68, in_adduction(SHUT + 2, AT_SIDES, 0))],
    lead=15,
    leadin=2.7,
    drop=0,
)
def adduction(u):
    return in_adduction(lerp(WIDE, SHUT, u))


# ---- machine shoulder press: two separate arms, each on its own bearing behind and above a shoulder. They run outside his elbows, and because the bearings lean, his hands come together a little as they rise
PRESS = dict(seat=46, back=7)
AXLE = (37.0, 141.0, -92.0)
ARM = 66.0
SWING = 27.0
INWARD = 9.0


def lean_in(g):
    a = np.radians(g * INWARD)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def press_arm(g):
    def at(u, J=None, q=None, _=None):
        return V(g * AXLE[0], *AXLE[1:]), lean_in(g) @ about(lerp(-SWING, SWING - 4, u))

    return at


@lift(
    "machine-shoulder-press",
    [("Press", 1.2, 1, 1), ("Hold", 0.3, 1, 1), ("Lower", 1.9, 0, 2), ("", 0.45, 0, 0)],
    dict(crop="thigh", yaw=-18, pitch=16, of={"side-delt": [-101, 3]}, box=[-60, 60, 0, 184, -140, 24]),
    [
        dict(kind="machine", model="shoulder-press", axle=AXLE, lean=INWARD, **drawn(PRESS, 3.3)),
        dict(kind="lever", model="shoulder-press", side=1, reach=ARM, at=press_arm(1)),
        dict(kind="lever", model="shoulder-press", side=-1, reach=ARM, at=press_arm(-1)),
        dict(
            kind="stack",
            title="SHOULDER PRESS",
            place=[0, -115.5],
            top=156,
            turn=180,
            stack=True,
            at=rises(24),
        ),
    ],
    n=10,
    via=[(0.5, going_down(66, -27))],
    lead=11,
    leadin=2.1,
    drop=0,
)
def machine_press(u):  # his hands ride on the arms
    p, T = press_arm(1)(u)
    a = np.radians(INWARD)
    q = on_floor(
        sitting(
            PRESS["seat"],
            -37,
            both(
                clav=(lerp(-2, 13, u), 0),
                hand=t3(p + T @ V(0, 0, ARM)),
                elbow=(1, -1, lerp(0.25, 0.1, u)),
                fingers=(-np.sin(a), np.cos(a), -0.10),
                palm=(0, 0.10, 1),
                grip=0.97,
            ),
            tilt=lerp(-7, -16, u),
            spine=lerp(1, 19, u),
            neck=lerp(4, -3, u),
        ),
        15,
        5,
        9,
    )
    q["hold"] = 1
    return q


# ---- seated cable row
ROW = dict(seat=40, z=-34)
PULLEY = (66.0, 92.0)
THIGHS, SHINS = 11.0, 71.0


def row_hand(u):
    return lerp(77, 74, u), lerp(36, -14, u)


def rowing(u):
    y, z = row_hand(u)
    q = sitting(
        ROW["seat"],
        ROW["z"],
        both(
            clav=(lerp(-2, -5, u), lerp(16, -12, u)),
            hand=(5.6, y, z),
            elbow=(lerp(0.5, 0.42, u), lerp(-0.8, -0.35, u), lerp(-0.3, -1, u)),
            fingers=(-0.10, -0.04, 1),
            palm=(-1, 0, -0.10),
            grip=0.97,
        ),
        tilt=lerp(10, -3, u),
        spine=lerp(2, -7, u),
        neck=lerp(-10, 5, u),
    )
    q["hold"] = 1
    return legs(q, THIGHS, SHINS, 4, 9)


def row_grip(u, J, q, g):
    p = (g["L"][0] + g["R"][0]) / 2
    d = unit(V(0, *PULLEY) - p)
    T = np.stack([V(1, 0, 0), np.cross(d, V(1, 0, 0)), d], 1)
    return p - T[:, 1] * 1.8, T


def row_pull(u):
    return 3 + 0.8 * float(
        np.linalg.norm(V(*row_hand(u)) - PULLEY) - np.linalg.norm(V(*row_hand(0)) - PULLEY)
    )


_P = sk.solve(full(rowing(0)))[1]
FEET_AT = [round(float(v), 2) for v in _P["foot.L"]]


@lift(
    "seated-cable-row",
    [("Pull", 1.2, 1, 1), ("Squeeze", 0.35, 1, 1), ("Reach forward", 1.9, 0, 2), ("", 0.45, 0, 0)],
    dict(yaw=-122, pitch=7, box=[-30, 30, 0, 173, -57, 144]),
    [
        dict(kind="machine", model="row", pulley=PULLEY, foot=FEET_AT, pitch=9 - SHINS, **drawn(ROW, 3.8)),
        dict(kind="pull", model="row", pulley=PULLEY, at=row_grip),
        dict(kind="stack", title="SEATED ROW", place=[0, 118], turn=180, stack=True, at=rises(row_pull)),
    ],
    n=10,
    via=[
        (0.42, going_down(62, -24)),
        (0.70, legs(sitting(ROW["seat"], ROW["z"], AT_SIDES, 6, 2, -4), 30, 52, 4, 6)),
    ],
    lead=15,
    leadin=2.7,
    drop=0,
)
def cable_row(u):
    return rowing(u)


# ---- back extension: only his hips bend
HIPS = (84.0, 17.0)
LEAN = 44.0
PLATE = 24.0


def extended(
    bend, more
):  # his legs lie along the frame; bend: how far his body has gone down past a straight line
    q = put(body(LEAN + bend, -3, lerp(1, -3, bend / 60), **more), "thigh.L", *HIPS)
    q = legs(q, -90 - LEAN + 3, -LEAN - 3, -3, PLATE - LEAN - 3)
    q.update(both(toe=(PLATE, 5)))
    return q


ON_PLATE = {k: v for k, v in extended(0, both(elbow=(1, 0, 0))).items() if k[:4] in ("foot", "toeL", "toeR")}


def folded(q):  # arms crossed over his chest
    q.update(both(clav=(-1, 13), grip=0.12))
    mount(
        q,
        "chest",
        "R",
        (5.5, 135, 14.6),
        fingers=(1, 0.42, -0.30),
        palm=(-0.22, -0.1, -1),
        elbow=(-0.8, -0.9, 0.5),
    )
    return mount(
        q,
        "chest",
        "L",
        (-4.5, 131, 17.4),
        fingers=(-1, 0.42, -0.34),
        palm=(0.25, -0.1, -1),
        elbow=(0.8, -0.9, 0.5),
    )


@lift(
    "back-extension",
    [("Lower", 1.9, 1, 1), ("", 0.2, 1, 1), ("Raise", 1.4, 0, 2), ("", 0.6, 0, 2)],
    dict(yaw=-100, pitch=30, box=[-34, 34, 0, 160, -66, 84]),
    [dict(kind="machine", model="back-extension", hips=HIPS, lean=LEAN, plate=PLATE, foot=ON_PLATE["footL"])],
    n=11,
    via=[
        (
            0.36,
            put(
                {
                    **ON_PLATE,
                    **body(16, 0, -8, **AT_SIDES),
                    **both(knee=(0.1, 0, 1)),
                    "footR": (-12, FLAT, 1),
                    "toeR": (0, 6),
                },
                "thigh.L",
                88,
                -6,
            ),
        ),
        (0.68, put({**ON_PLATE, **body(20, 0, -8, **AT_SIDES), **both(knee=(0.1, 0, 1))}, "thigh.L", 92, -4)),
    ],
    lead=17,
    leadin=3.0,
    drop=0,
)
def back_extension(u):
    return folded(extended(lerp(0, 58, u), both(elbow=(1, 0, 0))))


# ---- seated calf raise: the balls of his feet stay on the step, the pad rides on his thighs
CALF = dict(seat=45, z=-23)
BALL = (17.0, 27.0)
PIVOT = (64.0, 80.0)
OVER = (8.5, 7.7)  # the pad meets his thigh this far behind the knee and this far above its middle


def in_calf(heel, more=None):
    q = sitting(
        CALF["seat"],
        CALF["z"],
        more
        or both(
            clav=(-3, 6),
            hand=(11, 80, 18),
            elbow=(0.55, -1, -0.3),
            fingers=(-0.2, 0.3, 1),
            palm=(-1, 0, -0.2),
            grip=0.9,
        ),
        4,
        2,
        -4,
    )
    a = np.radians(heel)
    y, z = BALL[0] + 7 * np.cos(a) + 12.8 * np.sin(a), BALL[1] + 7 * np.sin(a) - 12.8 * np.cos(a)
    q.update(both(foot=(12.5, y, z), knee=(0.05, 1, 0.5), toe=(heel, 3)))
    return q


heel = lambda u: lerp(-13, 34, u)


def calf_angle(q):
    P = sk.solve(full(q))[1]
    h, k = P["thigh.L"], P["shank.L"]
    dy, dz = unit((h - k)[1:])
    y, z = k[1] + dy * OVER[0] - dz * OVER[1], k[2] + dz * OVER[0] + dy * OVER[1]
    return float(
        np.degrees(np.arctan2(y - PIVOT[0], PIVOT[1] - z))
    )  # how far the lever points up when its pad lies on his thighs


START = in_calf(heel(0))
REACH = round(PIVOT[1] - sk.solve(full(START))[1]["shank.L"][2] + OVER[0], 1)
ON_ARM = (13.0, 19.0, 13.0 - REACH)


def calf_arm(u, J, q, g):  # held up on its catch until his feet are on the step
    far = max(np.linalg.norm(V(*q["foot" + x]) - START["foot" + x]) for x in "LR") if u == 0 else 0
    return V(0, *PIVOT), about(-calf_angle(in_calf(heel(u))) - 9 * float(soft(0.5, 14, far)))


@lift(
    "seated-calf-raise",
    [("Raise", 1.0, 1, 1), ("Squeeze", 0.35, 1, 1), ("Lower", 1.7, 0, 2), ("", 0.4, 0, 0)],
    dict(yaw=-124, pitch=7, box=[-40, 40, 0, 136, -58, 92]),
    [
        dict(
            kind="machine", model="calf-raise", pivot=PIVOT, step=[BALL[0] - 3.1, BALL[1]], **drawn(CALF, 4.9)
        ),
        dict(kind="lever", model="calf-raise", reach=REACH, hold=ON_ARM, at=calf_arm, wait=0),
    ],
    n=9,
    via=[(0.55, going_down(61, -18))],
    lead=12,
    leadin=2.3,
    drop=0,
)
def calf_raise(u):  # his hands ride on the lever
    q = in_calf(heel(u))
    T = about(-calf_angle(q))
    q.update(
        both(hand=t3(V(0, *PIVOT) + T @ V(*ON_ARM)), fingers=t3(T @ V(-0.2, 0.1, 1)), palm=(-1, 0, -0.2))
    )
    q["hold"] = 1
    return q


# ---- the front of the lower leg, on a chair
def on_heel(pitch, x, z, yaw=5):  # the back edge of his heel stays on the floor while the foot tips about it
    a = np.radians(-pitch)
    y, b = FLAT, 4.5
    return dict(
        foot=(x, y * np.cos(a) + b * np.sin(a), z - b + b * np.cos(a) - y * np.sin(a)), toe=(pitch, yaw)
    )


@lift(
    "seated-toe-raise",
    [("Lift toes", 0.9, 1, 1), ("Hold", 0.5, 1, 1), ("Lower", 1.5, 0, 2), ("", 0.45, 0, 0)],
    dict(crop="legs", yaw=-52, pitch=6, box=[-24, 24, 0, 134, -60, 30]),
    [chair(2.7)],
    n=8,
    via=SIT_DOWN,
    lead=11,
    leadin=2.0,
    drop=0,
)
def toe_raise(u):
    q = on_chair(ON_THIGHS, 3, 3, lerp(-2, 6, u))
    q.update(both(knee=(0.12, 0.9, 0.6)))
    for x, sg, z in (("L", 1, 5), ("R", -1, 15)):
        h = on_heel(lerp(0, -27, u), 14.5, z)
        q["foot" + x], q["toe" + x] = (
            (sg * h["foot"][0], *h["foot"][1:]),
            h["toe"],
        )  # one foot a little further forward, so both can be seen
    return q


ANCHOR = (5.0, 98.0)


def band_at(u, J, q, g):
    a = np.radians(q["toeL"][0])
    p = J["foot.L"] + V(0, -7 * np.cos(a) - 9.5 * np.sin(a), 9.5 * np.cos(a) - 7 * np.sin(a))
    return p, sk.turn((1, 0, 0), q["toeL"][0])


@lift(
    "band-ankle-pull",
    [("Pull toes back", 1.0, 1, 1), ("Hold", 0.4, 1, 1), ("Return", 1.7, 0, 2), ("", 0.45, 0, 0)],
    dict(crop="legs", yaw=52, pitch=8, box=[-24, 24, 0, 134, -60, 106]),
    [chair(2.2, -2.6), dict(kind="band", anchor=ANCHOR, at=band_at)],
    n=8,
    via=SIT_DOWN,
    lead=12,
    leadin=2.2,
    drop=0,
)
def ankle_pull(u):  # his heel stays where it is and only the foot tips
    q = on_chair(ON_THIGHS, 0, 4, 6)
    h = on_heel(lerp(4, -30, u), 13, 29, 3)
    q.update(footL=h["foot"], toeL=h["toe"], kneeL=(0.1, 1, 0.4), handL=(14, 62.6 - lerp(2.9, 0.5, u), -7))
    return q  # the straighter leg lies lower, and the hand on it


# ---- his own hand against his head: the head stays where it is, only his breath and the pressure change
BROW, NAPE, TEMPLE = (
    (0.6, 175.5, 9.6),
    (1.6, 167.5, -7.6),
    (7.9, 172.5, 0.4),
)  # on his forehead, on the back of his skull, just above his ear


def palm_on(q, x, spot, fingers, palm, elbow, off=2.6):
    g = 1 if x == "L" else -1
    m = V(g, 1, 1)
    f, p = unit(V(*fingers)), unit(V(*palm))
    return mount(
        q, "head", x, (V(*spot) - 8 * f - off * p) * m, fingers=f * m, palm=p * m, elbow=V(*elbow) * m
    )


def breath(u, more):
    b = float(soft(0, 1, u))
    return on_chair(more, 2, lerp(-1, -2.2, b), lerp(0, 1.2, b))


SMALL = [-30, 30, 0, 134, -60, 26]


@lift(
    "neck-press-front",
    [("Press gently", 2.0, 1, 1), ("Hold", 1.6, 1, 2), ("Relax", 1.8, 0, 2), ("", 0.7, 0, 0)],
    dict(crop="waist", yaw=-46, pitch=2, box=SMALL),
    [chair(3.4, -1.8)],
    n=5,
    via=SIT_DOWN,
    lead=12,
    leadin=2.3,
    drop=0,
)
def neck_front(u):
    q = breath(u, {**ON_THIGHS, "clavL": (0, 8), "gripL": lerp(0.10, 0.03, u)})
    return palm_on(q, "L", BROW, (-0.50, 0.84, -0.24), (0, -0.2, -1), (0.8, -1, 0.05))


@lift(
    "neck-press-back",
    [("Press gently", 2.0, 1, 1), ("Hold", 1.6, 1, 2), ("Relax", 1.8, 0, 2), ("", 0.7, 0, 0)],
    dict(crop="waist", yaw=-52, pitch=4, box=[-46, 46, 0, 134, -60, 26]),
    [chair(3.4, -1.8)],
    n=5,
    via=SIT_DOWN,
    lead=12,
    leadin=2.4,
    drop=0,
)
def neck_back(u):
    q = breath(u, dict(both(clav=(6, -3), grip=lerp(0.12, 0.08, u))))
    x, y, z = NAPE
    palm_on(q, "R", (x, y - 1.6, z), (-0.97, 0.22, -0.02), (-0.05, 0, 1), (1, -0.25, -0.1))
    return palm_on(
        q, "L", (x, y + 1.6, z - 2.2), (-0.97, 0.22, -0.02), (-0.05, 0, 1), (1, -0.25, -0.1)
    )  # one hand over the other, elbows wide


def on_side(x, u):
    o = "R" if x == "L" else "L"
    q = breath(u, {**ON_THIGHS, "clav" + x: (3, 2), "grip" + x: lerp(0.12, 0.05, u)})
    return palm_on(q, x, TEMPLE, (-0.07, 0.97, -0.20), (-1, -0.05, 0), (1, -0.7, 0.1))


@lift(
    "neck-press-side",
    [
        ("Press gently", 1.7, 0.15, 1),
        ("Hold", 1.3, 0.30, 1),
        ("Switch sides", 1.5, 0.5, 2),
        ("Press gently", 1.7, 0.65, 1),
        ("Hold", 1.3, 0.80, 1),
        ("Switch sides", 1.5, 1, 2),
        ("", 0.4, 1, 0),
    ],
    dict(crop="waist", yaw=-14, pitch=2, box=[-40, 40, 0, 134, -60, 26]),
    [chair(3.4, -1.8)],
    n=49,
    via=SIT_DOWN,
    lead=12,
    leadin=2.3,
    drop=0,
    sides=True,
)
def neck_side(u):  # his left hand, then his right
    h, t = ("L", u * 2) if u <= 0.5 else ("R", u * 2 - 1)
    o = "R" if h == "L" else "L"
    effort = float(soft(0, 0.3, t) * (1 - soft(0.45, 0.62, t)))
    v = float(np.clip((t - 0.55) / 0.45, 0, 1))
    q = on_side(h, effort)
    return blend(full(q), full(on_side(o, 0)), v, arms=(0, 1)) if v > 0 else q
