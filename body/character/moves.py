"""The exercises and sport moments, written as a few key poses each, then packed for the page.

Each move is: how he gets into position (from standing), then one repetition from start to finish. The page plays the
repetition forwards and backwards, so only one direction is stored.   python moves.py [move ...] [--out name]   (no names = all; "sport:tennis" is one sport moment)
"""

import sys, time
from skeleton import *
from pack import write
import sports

SPORTS, VIEWS = sports.SPORTS, getattr(sports, "VIEWS", {})

UP, L1, L2 = 13, None, None
lerp = lambda a, b, t: a + (b - a) * t


def blend(a, b, t):
    """Halfway between two pose dictionaries."""
    a, b = {**STAND, **a}, {**STAND, **b}
    out = {}
    for k in {**a, **b}:
        x, y = a.get(k), b.get(k)
        if k == "flex":
            out[k] = {m: lerp(x.get(m, 0), y.get(m, 0), t) for m in {**x, **y}}
        elif k in ("hold",):
            out[k] = y if t > 0.5 else x
        elif x is None or y is None:
            out[k] = y if y is not None else x
        elif np.ndim(x) != np.ndim(y):
            out[k] = y if t > 0.5 else x
        else:
            out[k] = np.array(x, float) + (np.array(y, float) - np.array(x, float)) * t
    return out


def both(**k):
    """Write a left-side pose once and mirror it: hand=(x, y, z) becomes handL and handR."""
    out = {}
    for name, v in k.items():
        mirrored = name in ("hand", "elbow", "fingers", "palm", "foot", "knee") and np.ndim(v)
        out[name + "L"] = v
        out[name + "R"] = (-v[0], v[1], v[2]) if mirrored else v
    return out


def arms(up, fore, sg):
    f = lambda v: (sg * v[0], v[1], v[2])
    return (f(up), f(fore))


def in_plane(deg):
    a = np.radians(deg)
    return np.array([0, -np.cos(a), np.sin(a)])  # 0 = hanging down, 90 = straight ahead, 180 = up


# ---------- exercises: u goes 0 (start) to 1 (finish)
def pushdown(u):  # right arm, elbow pinned to the side, only the forearm moves
    a = lerp(118, 13, u)
    up = np.array([-0.10, -1, lerp(0.10, 0.02, u)])
    return dict(
        tilt=(11, 0, 0),
        pelvis=(0, -1.0, -5),
        spine=(-7, 0, 0),
        neck=(2, 0, 0),
        clavR=(-4, -3),
        clavL=(-2, -4),
        armR=(up, in_plane(a) + [lerp(0.10, -0.02, u), 0, 0]),
        elbowR=(-0.1, 0.15, -1),
        fingersR=lerp(4, 10, u),
        palmR=(0, *(-in_plane(a + 90))[1:]),
        gripR=0.97,
        hold="R",
        handL=(26, 90, 2),
        palmL=(-1, 0, -0.2),
        fingersL=(-0.1, -1, 0.25),
        gripL=0.3,
        footL=(12, 11, 3),
        footR=(-12, 11, -9),
        toeL=(0, 5),
        toeR=(0, 6),
        flex={"triceps.R": lerp(0.1, 0.85, u), "forearms.R": 0.15},
    )


def pulldown(u):  # seated, wide bar from arms-long to the top of the chest
    y = lerp(168.8, 108, u)
    lean = lerp(-7, -17, u)
    return dict(
        pelvis=(0, -38.6, 1),
        tilt=(lean, 0, 0),
        spine=(lerp(0, -7, u), 0, 0),
        neck=(lerp(2, 10, u), 0, 0),
        **both(
            clav=(lerp(17, -9, u), lerp(2, -10, u)),
            hand=(38, y, lerp(12, 14, u)),
            elbow=(lerp(0.7, 0.42, u), -1, lerp(0.2, -0.18, u)),
            fingers=(lerp(0.12, -0.10, u), 1, lerp(0.05, 0.12, u)),
            palm=(0, -0.05, 1),
            grip=0.97,
        ),
        hold=1,
        **both(foot=(15, 11, 37), knee=(0.12, 1, 0.4), toe=(0, 6)),
        flex={
            "lats": lerp(0.1, 0.8, u),
            "upper-back": lerp(0, 0.4, u),
            "biceps": lerp(0, 0.5, u),
            "rear-delt": lerp(0, 0.3, u),
        },
    )


def curl(u):
    a = lerp(12, 138, u)
    f = in_plane(a)
    s = min(u / 0.5, 1)
    s = s * s * (3 - 2 * s)
    n = in_plane(a + 90) * s + np.array([-1, 0, 0]) * (1 - s)
    m = n * [-1, 1, 1]
    o = lerp(0.15, 0.13, s)
    return dict(
        spine=(-1, 0, 0),
        **both(clav=(-6, 0), elbow=(0.12, -0.1, -1), fingers=lerp(2, -6, u), grip=0.97),
        armL=arms((o, -1, lerp(-0.02, 0.10, u)), f + [0.12, 0, 0], 1),
        armR=arms((o, -1, lerp(-0.02, 0.10, u)), f + [0.12, 0, 0], -1),
        palmL=tuple(n),
        palmR=tuple(m),
        hold=1,
        flex={"biceps": lerp(0.05, 0.95, u), "forearms": 0.2},
    )


def raise_side(u):
    a = np.radians(lerp(12, 88, u))
    up = np.array([np.sin(a), -np.cos(a), 0.16])
    fo = up + [0, 0, 0.16]
    return dict(
        **both(clav=(lerp(-6, 5, u), 0), elbow=(0.05, lerp(-0.2, 0.35, u), -1), fingers=0, grip=0.97),
        armL=arms(up, fo, 1),
        armR=arms(up, fo, -1),
        palmL=(-np.cos(a), -np.sin(a), 0),
        palmR=(np.cos(a), -np.sin(a), 0),
        hold=1,
        flex={"side-delt": lerp(0.05, 0.8, u), "front-delt": lerp(0, 0.3, u), "traps": lerp(0, 0.2, u)},
    )


def squat(u):
    e = u
    return dict(
        pelvis=(0, lerp(0.2, -46, e), lerp(0, -17, e)),
        tilt=(lerp(0, 33, e), 0, 0),
        spine=(lerp(0, -4, e), 0, 0),
        neck=(lerp(0, -20, e), 0, 0),
        **both(
            foot=(18, 11, -2),
            knee=(0.42, 0, 1),
            toe=(0, 14),
            clav=(lerp(-4, 0, e), lerp(0, 10, e)),
            fingers=2,
            palm=(-1, -0.12, 0),
            elbow=(0.5, -1, -0.4),
            grip=0.16,
        ),
        armL=arms(
            in_plane(lerp(8, 82, e)) + [lerp(0.22, 0.05, e), 0, 0],
            in_plane(lerp(14, 92, e)) + [lerp(0.10, -0.06, e), 0, 0],
            1,
        ),
        armR=arms(
            in_plane(lerp(8, 82, e)) + [lerp(0.22, 0.05, e), 0, 0],
            in_plane(lerp(14, 92, e)) + [lerp(0.10, -0.06, e), 0, 0],
            -1,
        ),
        flex={"quads": lerp(0.05, 0.7, u), "glutes": lerp(0, 0.3, u)},
    )


# on the floor, face down: the ball of the foot stays put and the body is one straight line from ankle to shoulder
def tip(z, deg):
    a = np.radians(deg)
    return 3 + 8 * np.cos(a) + 13.2 * np.sin(a), z + 8 * np.sin(a) - 13.2 * np.cos(
        a
    )  # ankle height and depth when the heel lifts by deg over a ball of the foot at z


def prone(shoulder, more):
    """Body in one line with the shoulders this high off the floor."""
    y, z = tip(-92, 70)
    T = np.pi / 2 - np.arcsin((shoulder - y) / 130)
    c, s = np.cos(T), np.sin(T)
    return {
        **dict(
            pelvis=(0, y + 82.6 * c + 3 * c + 1.7 * s - 96, z + 82.6 * s + 3 * s - 1.7 * c + 2.5),
            tilt=(np.degrees(T), 0, 0),
            spine=(-3, 0, 0),
            neck=(-12, 0, 0),
            **both(foot=(9, y, z), knee=(0.1, -1, 0), toe=(70, 0)),
        ),
        **more,
    }


PU = 61.5


def pushup(u):
    return prone(
        lerp(PU, 21, u),
        dict(
            **both(
                clav=(-2, lerp(10, -12, u)),
                hand=(lerp(23.5, 24.5, u), 6, 34),
                elbow=(lerp(0.45, 0.75, u), lerp(0, 0.35, u), -1),
                fingers=(0.35, -0.20, 1),
                palm=(0, -1, -0.2),
                grip=0.04,
            ),
            flex={"chest": lerp(0.1, 0.6, u), "triceps": lerp(0.5, 0.2, u), "abs": 0.3},
        ),
    )


def plank(u):  # held, so only his breathing moves
    return prone(
        34.5,
        dict(
            spine=(lerp(-3, -4.5, u), 0, 0),
            **both(clav=(-2, 6), elbow=(0.3, 0, -1), fingers=0, palm=(-1, 0, 0), grip=1.0),
            armL=arms((0.04, -1, 0.02), (-0.22, 0.03, 1), 1),
            armR=arms((0.04, -1, 0.02), (-0.22, 0.03, 1), -1),
            flex={"abs": lerp(0.5, 0.65, u), "obliques": 0.2, "glutes": 0.2},
        ),
    )


def press(u):
    return dict(
        spine=(lerp(-4, -5, u), 0, 0),
        neck=(lerp(2, -2, u), 0, 0),
        **both(
            clav=(lerp(-2, 17, u), 0),
            hand=(
                lerp(31, 24, u) + 5 * np.sin(np.pi * u),
                lerp(151, 214.8, u),
                lerp(13, 1, u) + 4 * np.sin(np.pi * u),
            ),
            elbow=(lerp(0.6, 1, u), -1, lerp(0.35, 0.2, u)),
            fingers=(0, 1, 0),
            palm=(0, 0, 1),
            grip=0.97,
        ),
        hold=1,
        flex={"front-delt": lerp(0.2, 0.8, u), "side-delt": lerp(0.1, 0.5, u), "triceps": lerp(0, 0.5, u)},
    )


def hinge(u, deep):
    return dict(
        pelvis=(0, lerp(-1, -6.4, u), lerp(0, -23, u)),
        tilt=(lerp(2, deep, u), 0, 0),
        spine=(lerp(-5, -3, u), 0, 0),
        neck=(lerp(3, -24, u), 0, 0),
        **both(foot=(13, 11, 0), knee=(0.15, 0, 1), toe=(0, 8)),
    )


def rdl(u):
    a = (
        arms((0.05, -1, lerp(0.14, -0.12, u)), (0.03, -1, lerp(0.20, -0.08, u)), 1),
        arms((0.05, -1, lerp(0.14, -0.12, u)), (0.03, -1, lerp(0.20, -0.08, u)), -1),
    )
    return dict(
        hinge(u, 66),
        **both(clav=(-6, 2), elbow=(0.6, 0, -1), fingers=0, palm=(0, 0, -1), grip=0.97),
        armL=a[0],
        armR=a[1],
        hold=1,
        flex={"hamstrings": lerp(0.1, 0.6, u), "glutes": lerp(0.4, 0.2, u), "lower-back": 0.3},
    )


def reverse_fly(u):
    a = np.radians(lerp(6, 84, u))
    up = np.array([np.sin(a), -np.cos(a), 0.10])
    fo = up + [0, 0, 0.06]
    return dict(
        hinge(1, 68),
        **both(
            clav=(0, lerp(10, -14, u)), elbow=(lerp(1, 0.2, u), lerp(0, 1, u), -0.2), fingers=0, grip=0.97
        ),
        armL=arms(up, fo, 1),
        armR=arms(up, fo, -1),
        palmL=(-np.cos(a), -np.sin(a), 0),
        palmR=(np.cos(a), -np.sin(a), 0),
        hold=1,
        flex={"rear-delt": lerp(0.05, 0.8, u), "upper-back": lerp(0.05, 0.6, u)},
    )


def calf(u):  # balls of the feet on a step 12 cm high, heels free to drop below it
    deg = lerp(-23, 42, u)
    y, z = tip(11, deg)
    y += 12
    h = arms((0.30, -1, -0.06), (0.14, -1, 0.12), 1), arms((0.30, -1, -0.06), (0.14, -1, 0.12), -1)
    return dict(
        pelvis=(0, y - 11 + 0.5, lerp(4, 6.5, u)),
        **both(
            foot=(10, y, z),
            knee=(0.1, 0, 1),
            toe=(deg, 5),
            clav=(-3, 0),
            elbow=(0.6, 0, -1),
            fingers=0,
            palm=(-1, 0, 0),
            grip=1.0,
        ),
        armL=h[0],
        armR=h[1],
        flex={"calves": lerp(0.05, 0.95, u)},
    )


def shrug(u):
    a = arms((0.15, -1, 0), (0.09, -1, 0.06), 1), arms((0.15, -1, 0), (0.09, -1, 0.06), -1)
    return dict(
        **both(clav=(lerp(-7, 19, u), 0), elbow=(0.6, 0, -1), fingers=0, palm=(-1, 0, 0), grip=0.97),
        armL=a[0],
        armR=a[1],
        neck=(lerp(3, 6, u), 0, 0),
        hold=1,
        flex={"traps": lerp(0.05, 0.8, u), "forearms": 0.2},
    )


def hammer(u):
    a = lerp(10, 132, u)
    f = in_plane(a)
    up = (0.15, -1, lerp(-0.02, 0.08, u))
    return dict(
        spine=(-3, 0, 0),
        **both(clav=(-6, 0), elbow=(0.12, -0.1, -1), fingers=0, palm=(-1, 0, 0), grip=0.97),
        armL=arms(up, f + [0.10, 0, 0], 1),
        armR=arms(up, f + [0.10, 0, 0], -1),
        hold=1,
        flex={"biceps": lerp(0.05, 0.8, u), "forearms": lerp(0.1, 0.5, u)},
    )


def side_lunge(
    u,
):  # step out to his left, sit into that hip while the right leg stays straight, then push back
    ease = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
    p, q = ease(u / 0.5), ease((u - 0.34) / 0.66)
    a = lerp(24, 58, q)
    b = lerp(122, 112, q)
    g = lambda sg: arms(in_plane(a) + [0.16, 0, 0], in_plane(b) + [-0.50, 0, 0], sg)
    return dict(
        pelvis=(lerp(0, 29, p) + 31.5 * q, lerp(0.5, -8.5, p) - 27 * q, lerp(0, -3, p) - 15 * q),
        tilt=(lerp(2, 6, p) + 28 * q, 0, 0),
        spine=(-4, 0, 0),
        neck=(lerp(2, -20, q), 0, 0),
        footL=(lerp(13, 75, p), 11 + 9 * np.sin(np.pi * p), 0),
        footR=(-13, 11, 0),
        toeL=(0, 14),
        toeR=(0, 10),
        kneeL=(0.35, 0, 1),
        kneeR=(-0.1, 0, 1),
        **both(clav=(-2, lerp(0, 8, q)), elbow=(0.8, -1, -0.3), fingers=2, palm=(-1, 0, 0), grip=0.2),
        armL=g(1),
        armR=g(-1),
        flex={"adductors": lerp(0.05, 0.7, q), "glutes.L": lerp(0, 0.4, q), "quads.L": lerp(0, 0.4, q)},
    )


MOVES = {
    "single-arm-pushdown": (pushdown, 13),
    "lat-pulldown": (pulldown, 14),
    "dumbbell-curl": (curl, 13),
    "lateral-raise": (raise_side, 11),
    "bodyweight-squat": (squat, 12),
    "push-up": (pushup, 11),
    "plank": (plank, 2),
    "overhead-press": (press, 12),
    "romanian-deadlift": (rdl, 11),
    "reverse-fly": (reverse_fly, 11),
    "calf-raise": (calf, 9),
    "shrug": (shrug, 7),
    "hammer-curl": (hammer, 13),
    "lateral-lunge": (side_lunge, 17),
}
DOWN = dict(
    pelvis=(0, -52, -20),
    tilt=(78, 0, 0),
    spine=(6, 0, 0),
    neck=(-20, 0, 0),
    **both(
        foot=(12, 17.5, 4),
        knee=(0.5, 0, 1),
        toe=(38, 8),
        hand=(26, 6, 29),
        elbow=(0.8, 0.3, -1),
        fingers=(0.05, 0, 1),
        palm=(0, -1, 0),
        grip=0.1,
    ),
)  # hands to the floor on the way down


def between(a, b, t, planted=False):
    """Part way from pose a to pose b. The arms turn at their joints, unless the hands are planted on the floor."""
    x = blend(a, b, t)
    if not planted:
        A, B = arm_turns(a), arm_turns(b)
        for side in "LR":
            x["turns" + side] = [slerp(p, q, t) for p, q in zip(A[side], B[side])]
    return x


def enter(first, name, t):
    """From standing to the first pose. Sitting down passes through a small crouch so he does not float."""
    if name in ("push-up", "plank"):  # squat down to the floor, then walk the feet back over raised knees
        if t < 0.5:
            return between({}, DOWN, t * 2)
        x = between(DOWN, first, t * 2 - 1, planted=name == "push-up")
        x["pelvis"] = np.array(x["pelvis"]) + np.array([0, 13 if name == "plank" else 5, 0]) * np.sin(
            np.pi * (t * 2 - 1)
        )
        return x
    x = between({}, first, t)
    if name == "lat-pulldown":
        x["tilt"] = np.array(x["tilt"]) + np.array([26, 0, 0]) * np.sin(np.pi * t) ** 2
        x["pelvis"] = np.array(x["pelvis"]) + np.array([0, 0, -9]) * np.sin(np.pi * t)
    return x


def save(name_out, frames, heads, grips, clips):
    """Nearly every pose is a mix of a few dozen basic shapes, so store those instead of every pose."""
    X = np.stack(frames)
    n = len(X)
    mean = X.mean(0)
    D = (X - mean).reshape(n, -1)
    U, s, Vt = np.linalg.svd(D, full_matrices=False)
    k = min(n, 44)
    while k < n and np.abs((U[:, :k] * s[:k]) @ Vt[:k] - D).reshape(n, -1, 3).max() > 0.35:
        k += 4
    k = min(k, n)
    err = np.linalg.norm(((U[:, :k] * s[:k]) @ Vt[:k] - D).reshape(n, -1, 3), axis=2)
    print("shapes", k, "| typical error mm", (err.mean() * 10).round(2), "worst", (err.max() * 10).round(1))
    basis = Vt[:k]
    size = np.abs(basis).max(1, keepdims=True)
    write(
        name_out,
        dict(
            mean=mean.astype(np.float32),
            basis=np.round(basis / size * 32767).astype(np.int16),
            mix=(U[:, :k] * s[:k] * size.T / 32767).astype(np.float32),
            heads=np.array(heads, np.float32),
            grips=np.array(grips, np.float32),
        ),
        {"clips": clips, "shapes": k, "poses": n, "views": VIEWS},
    )


if __name__ == "__main__":
    t0 = time.time()
    S = Skin()
    args = sys.argv[1:]
    name_out = args.pop(args.index("--out") + 1) if "--out" in args else "moves"
    only = [a for a in args if a != "--out"]
    frames, heads, grips, clips = [], [], [], {}

    def add(name, specs):
        clips[name] = {"start": len(frames), "count": len(specs)}
        for sp in specs:
            V, head, info, _ = S.pose(sp)
            frames.append(V)
            heads.append(head)
            g = info.pop("grip")
            grips.append([*g["L"][0], *quat(g["L"][1][None])[0], *g["R"][0], *quat(g["R"][1][None])[0]])
            if info:
                print(name, "cannot reach", info)

    breath = dict(
        spine=(-10.6, 5, 4.2), clavL=(2.6, -5), clavR=(2.6, -5), handL=(31.4, 88.3, 3), handR=(-31.4, 88.3, 3)
    )
    add("stand", [blend({}, breath, t) for t in (0, 1)])
    even = dict(
        pelvis=(0, 0.5, 0),
        tilt=(2, 0, 0),
        spine=(-7, 0, 0),
        neck=(5, 0, 0),
        footL=(13, 11, 0),
        footR=(-13, 11, 0),
        toeL=(0, 12),
        toeR=(0, 12),
    )  # workouts are done standing square, unlike his resting stance
    for name, (g0, n) in MOVES.items():
        f = lambda u, g0=g0: {**even, **g0(u)}
        if only and name not in only:
            continue
        add(
            name + ":in",
            [enter(f(0), name, t) for t in np.linspace(0, 1, 21 if name in ("push-up", "plank") else 13)],
        )
        add(name, [f(u) for u in np.linspace(0, 1, n)])
    for name, sp in SPORTS.items():  # one held moment per sport
        if not only or "sport:" + name in only:
            add("sport:" + name, [sp, sp])
    print("poses", len(frames), "in", round(time.time() - t0, 1), "s")
    np.save(OUT / "frames.npy", np.stack(frames[:4]).astype(np.float32))
    save(name_out, frames, heads, grips, clips)
