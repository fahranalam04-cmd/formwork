"""The skeleton: where the joints are, how a pose is described, and how the skin follows.

A pose is a plain dictionary. Hands and feet are given as places to reach; elbows and knees follow from that.
Everything is in centimetres and degrees. +y up, +z forward, the figure's left is +x.
"""

import json
import numpy as np
from scipy import sparse
from mesh import *

J = {
    "pelvis": (0, 96, -2.5),
    "spine1": (0, 105, -3.5),
    "spine2": (0, 116, -4),
    "chest": (0, 127, -4.5),
    "neck": (0, 149, -5.5),
    "head": (0, 158, -1.5),
    "top": (0, 180, 1),
    "clav": (2.5, 146, -1),
    "shoulder": (19, 141.6, -4.6),
    "elbow": (48.6, 138.9, -2.8),
    "wrist": (77, 140.3, 0.9),
    "knuckles": (88.5, 140.6, 1.6),
    "index1": (88.5, 140.8, 5),
    "index2": (93, 140.2, 5.9),
    "index3": (96.3, 139.2, 6.4),
    "index4": (99.5, 138.6, 6.9),
    "middle1": (89, 141, 2.6),
    "middle2": (94, 140.6, 2.6),
    "middle3": (97.8, 139.6, 2.6),
    "middle4": (101.2, 138.8, 2.6),
    "ring1": (88.5, 140.9, 0.1),
    "ring2": (93, 140.5, -0.7),
    "ring3": (96.3, 139.6, -1.1),
    "ring4": (99.5, 139.3, -1.4),
    "pinky1": (87.8, 140.6, -2.6),
    "pinky2": (91.5, 140.2, -3.6),
    "pinky3": (94, 139.4, -4.3),
    "pinky4": (96.7, 139, -4.7),
    "thumb1": (80, 139.3, 4.4),
    "thumb2": (84.4, 138.8, 7.9),
    "thumb3": (87.5, 138.6, 9.6),
    "thumb4": (90.8, 138.5, 10.6),
    "hip": (9.6, 93, -0.8),
    "knee": (17.2, 51, 1.4),
    "ankle": (22.6, 11, -2.2),
    "ball": (24.3, 3, 11),
    "toe": (25.5, 2, 19),
}
J0 = {k: np.array(v, float) for k, v in J.items()}  # where the joints are on the original, bigger build
ARM = {"shoulder", "elbow", "wrist", "knuckles"} | {
    f"{f}{i}" for f in ("index", "middle", "ring", "pinky", "thumb") for i in (1, 2, 3, 4)
}
J = {
    k: v
    + (
        np.array([-2.5, 0, 0])
        if k in ARM
        else np.array([-1.5, 0, 0])
        if k in ("hip", "knee", "ankle", "ball", "toe")
        else 0
    )
    for k, v in J0.items()
}  # narrower shoulders and hips
FINGERS = ["index", "middle", "ring", "pinky", "thumb"]
# bone: (start joint, end joint, parent bone)
CENTRE = {
    "pelvis": ("pelvis", "spine1", None),
    "spine1": ("spine1", "spine2", "pelvis"),
    "spine2": ("spine2", "chest", "spine1"),
    "chest": ("chest", "neck", "spine2"),
    "neck": ("neck", "head", "chest"),
    "head": ("head", "top", "neck"),
}
SIDE = {
    "clav": ("clav", "shoulder", "chest"),
    "upper": ("shoulder", "elbow", "clav"),
    "fore": ("elbow", "wrist", "upper"),
    "hand": ("wrist", "knuckles", "fore"),
    **{
        f"{f}{i}": (f"{f}{i}", f"{f}{i + 1}", "hand" if i == 1 else f"{f}{i - 1}")
        for f in FINGERS
        for i in (1, 2, 3)
    },
    "thigh": ("hip", "knee", "pelvis"),
    "shank": ("knee", "ankle", "thigh"),
    "foot": ("ankle", "ball", "shank"),
    "toes": ("ball", "toe", "foot"),
}
flip = lambda p: p * np.array([-1, 1, 1])


def bones(J):
    B = {k: (J[a], J[b], p) for k, (a, b, p) in CENTRE.items()}
    for side, m in (("L", lambda p: p), ("R", flip)):
        for k, (a, b, p) in SIDE.items():
            B[f"{k}.{side}"] = (m(J[a]), m(J[b]), p if p in CENTRE else f"{p}.{side}")
    return B


BONES = bones(J)
ORDER = list(BONES)

unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)


def turn(axis, deg):
    a = unit(axis)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def euler(x=0, y=0, z=0):
    return turn((0, 1, 0), y) @ turn((1, 0, 0), x) @ turn((0, 0, 1), z)


def frame(d, f):
    """Axes of a limb bone: along it, its hinge, and the way it bends."""
    d = unit(d)
    f = unit(np.asarray(f) - d * np.dot(f, d))
    return np.stack([d, np.cross(f, d), f], 1)


def reach(a, target, l1, l2, pole):
    """Two bones from a to target; the middle joint points towards pole."""
    v = target - a
    L = np.linalg.norm(v)
    D = np.clip(L, abs(l1 - l2) + 0.5, (l1 + l2) * 0.9985)
    u = v / L
    p = unit(np.asarray(pole, float) - u * np.dot(pole, u))
    x = (l1**2 - l2**2 + D**2) / (2 * D)
    return a + u * x + p * np.sqrt(max(l1**2 - x**2, 0)), a + u * D, L - D


GRIP = np.array(
    [10.6, -2.5, 1.0]
)  # the middle of a held bar, measured from the wrist in the hand's own directions

CURL = {1: 64, 2: 88, 3: 50}  # how far each finger joint closes in a fist, in degrees
THUMB = {
    1: (0.76, -0.61, 0.20),
    2: (0.70, -0.33, -0.63),
    3: (0.30, 0.12, -0.95),
}  # which way each thumb bone points in a closed fist

STAND = dict(
    pelvis=(1.6, 0.35, 0),
    tilt=(1, -3, -2.6),
    spine=(-9, 5, 4.2),
    neck=(1, -8, -1.6),
    clavL=(1, -5),
    clavR=(1, -5),
    handL=(31, 87.5, 3),
    handR=(-31, 87.5, 3),
    elbowL=(0.75, 0, -1),
    elbowR=(-0.75, 0, -1),
    fingersL=(-0.10, -1, 0.15),
    fingersR=(0.10, -1, 0.15),
    palmL=(-1, 0, 0),
    palmR=(1, 0, 0),
    gripL=1.0,
    gripR=1.0,
    hold=0,
    footL=(12.5, 11, -2),
    footR=(-17, 11, 2),
    kneeL=(0.22, 0, 1),
    kneeR=(-0.22, 0, 1),
    toeL=(0, 8),
    toeR=(0, 24),
    flex={},
)


def solve(spec):
    """Pose dictionary -> (rotation and new start point of every bone, how much each limb bone is twisted, report)."""
    s = {**STAND, **spec}
    R, P, twist, miss = {}, {}, {}, {}
    R["pelvis"] = euler(*s["tilt"])
    P["pelvis"] = J["pelvis"] + np.array(s["pelvis"], float)
    step = euler(*(np.array(s["spine"], float) / 3))
    nod = euler(*(np.array(s["neck"], float) / 2))
    follow = lambda b, par, extra=np.eye(3): (
        R.__setitem__(b, R[par] @ extra),
        P.__setitem__(b, P[par] + R[par] @ (BONES[b][0] - BONES[par][0])),
    )
    follow("spine1", "pelvis", step)
    follow("spine2", "spine1", step)
    follow("chest", "spine2", step)
    follow("neck", "chest", nod)
    follow("head", "neck", nod)
    for side, sg in (("L", 1), ("R", -1)):
        b = lambda k: f"{k}.{side}"
        up, fwd = s["clav" + side]
        follow(b("clav"), "chest", turn((0, 0, 1), sg * up) @ turn((0, 1, 0), -sg * fwd))
        sh = P[b("clav")] + R[b("clav")] @ (BONES[b("upper")][0] - BONES[b("clav")][0])
        # the hand's own directions: along the fingers, and out of the palm
        # "fingers" may be a direction, or a number: in line with the forearm, bent back by that many degrees
        a0, e0, w0 = BONES[b("upper")][0], BONES[b("fore")][0], BONES[b("hand")][0]
        l1, l2 = np.linalg.norm(e0 - a0), np.linalg.norm(w0 - e0)
        fing = s["fingers" + side]
        free = np.ndim(fing) == 0
        arm = s.get("arm" + side)
        bend = -np.array(s["elbow" + side], float)
        rest = np.array([0, 0, 1.0])
        Hr = np.stack([[sg, 0, 0], [0, -1, 0], np.cross([sg, 0, 0], [0, -1, 0])], 1)
        d = np.array([0, -1, 0.3]) if free else np.array(fing, float)
        palm = np.array(s["palm" + side], float)
        for _ in range(12 if free else 1):
            d = unit(d)
            n = unit(palm - d * np.dot(palm, d))
            Rh = np.stack([d, n, np.cross(d, n)], 1) @ Hr.T
            if arm is not None:
                e = sh + l1 * unit(arm[0])
                w = e + l2 * unit(arm[1])
                miss[b("hand")] = 0  # upper arm and forearm given as directions
            else:
                want = np.array(s["hand" + side], float) - (
                    Rh @ (GRIP * [sg, 1, 1]) if s["hold"] in (True, 1, side) else 0
                )
                e, w, miss[b("hand")] = reach(sh, want, l1, l2, s["elbow" + side])
            if free:
                f = unit(w - e)
                m = unit(palm - f * np.dot(palm, f))
                a = np.radians(fing)
                d = 0.5 * d + 0.5 * (f * np.cos(a) - m * np.sin(a))
        s["grip_at" + side] = w + Rh @ (GRIP * [sg, 1, 1])
        s["grip_turn" + side] = Rh
        turns = s.get("turns" + side)
        if turns is not None:  # each joint turned from the one before it: no jumps, no stretching
            R[b("upper")] = R[b("clav")] @ turns[0]
            R[b("fore")] = R[b("upper")] @ turns[1]
            Rh = R[b("fore")] @ turns[2]
            e = sh + R[b("upper")] @ (e0 - a0)
            w = e + R[b("fore")] @ (w0 - e0)
            P[b("upper")], P[b("fore")] = sh, e
            miss[b("hand")] = 0
            s["grip_at" + side] = w + Rh @ (GRIP * [sg, 1, 1])
            s["grip_turn" + side] = Rh
        else:
            ud = unit(e - sh)
            g = unit(w - e)
            g = g - ud * (g @ ud)
            k = np.clip((np.linalg.norm(g) - 0.12) / 0.25, 0, 1)
            k = k * k * (3 - 2 * k)
            bp = unit(bend - ud * (bend @ ud))
            F1 = frame(ud, k * unit(g) + (1 - k) * bp)
            R[b("upper")] = F1 @ frame(e0 - a0, rest).T
            P[b("upper")] = sh
            h = F1[:, 1]
            d2 = unit(w - e)
            f2 = np.cross(d2, h)
            r0 = frame(e0 - a0, rest)
            d20 = unit(w0 - e0)
            R[b("fore")] = frame(d2, f2) @ frame(d20, np.cross(d20, r0[:, 1])).T
            P[b("fore")] = e
        R[b("hand")] = Rh
        P[b("hand")] = w

        # twist of the upper arm against the shoulder, and of the hand against the forearm, to be spread along the limb
        def spin(Ra, Rb, axis):  # angle about the bone between two orientations
            ax = unit(Rb @ axis)
            q = Ra.T @ Rb
            v0 = unit(axis)
            w1 = unit(q @ v0)
            c = np.cross(v0, w1)
            sw = (
                np.eye(3)
                if np.linalg.norm(c) < 1e-6
                else turn(c, np.degrees(np.arctan2(np.linalg.norm(c), np.dot(v0, w1))))
            )
            t = sw.T @ q
            p = unit(np.cross(v0, [0, 1, 0.1]))
            return np.degrees(np.arctan2(np.dot(np.cross(p, t @ p), v0), np.dot(p, t @ p))), ax

        twist[b("upper")] = (*spin(R[b("clav")], R[b("upper")], e0 - a0), "start")
        twist[b("fore")] = (
            spin(R[b("fore")], R[b("hand")], w0 - e0)[0],
            unit(R[b("fore")] @ (w0 - e0)),
            "end",
        )  # turns about the forearm itself, however far the wrist is bent
        g = s["grip" + side]
        for f in FINGERS:
            for i in (1, 2, 3):
                k = b(f"{f}{i}")
                par = BONES[k][2]
                along = unit(BONES[k][1] - BONES[k][0])
                if f == "thumb":  # a fist folds the thumb down and across the fingers
                    to = unit(np.array(THUMB[i]) * [sg, 1, 1])
                    c = np.cross(along, to)
                    H = turn(c, np.degrees(np.arctan2(np.linalg.norm(c), along @ to)) * g)
                    T = H if i == 1 else before.T @ H
                    before = H
                else:
                    hinge = unit(np.cross(along, [0, -1, 0]))
                    ang = CURL[i] * g * {"index": 0.94, "middle": 1, "ring": 1.02, "pinky": 1.04}[f]
                    T = turn(hinge, ang)
                R[k] = R[par] @ T
                P[k] = P[par] + R[par] @ (BONES[k][0] - BONES[par][0])
        hp = P["pelvis"] + R["pelvis"] @ (BONES[b("thigh")][0] - J["pelvis"])
        a0, e0, w0 = BONES[b("thigh")][0], BONES[b("shank")][0], BONES[b("foot")][0]
        l1, l2 = np.linalg.norm(e0 - a0), np.linalg.norm(w0 - e0)
        pole = np.array(s["knee" + side], float)
        e, w, miss[b("foot")] = reach(hp, np.array(s["foot" + side], float), l1, l2, pole)
        back = np.array([-0.18 * sg, 0, -1.0])
        ax = unit(np.cross(-unit(pole), w - hp))
        F1 = frame(e - hp, np.cross(unit(e - hp), ax))
        r0 = frame(e0 - a0, back)
        R[b("thigh")] = F1 @ r0.T
        P[b("thigh")] = hp
        h = F1[:, 1]
        d2 = unit(w - e)
        d20 = unit(w0 - e0)
        R[b("shank")] = frame(d2, np.cross(d2, h)) @ frame(d20, np.cross(d20, r0[:, 1])).T
        P[b("shank")] = e
        pitch, yaw, roll = (*s["toe" + side], 0)[:3]
        over = turn((0, 0, 1), roll)
        R[b("foot")] = over @ turn((0, 1, 0), sg * yaw) @ turn((1, 0, 0), pitch)
        P[b("foot")] = w
        k = b("toes")
        R[k] = (
            over
            @ turn((0, 1, 0), sg * yaw)
            @ turn(
                (1, 0, 0),
                min(pitch, 0)
                if pitch < 0
                else pitch * 0.15 + max(0, pitch - 60) * 0.85 * min(1, (max(pitch, 60) - 60) / 30),
            )
        )
        if s.get("sole" + side) is not None:
            R[b("foot")] = np.asarray(s["sole" + side][0])
            R[k] = R[b("foot")] @ turn(
                (1, 0, 0), s["sole" + side][1]
            )  # a kicking foot in the air: its whole turn as recorded, and how far the toes are bent
        P[k] = w + R[b("foot")] @ (BONES[k][0] - BONES[b("foot")][0])
    return (
        R,
        P,
        twist,
        {
            **{k: float(round(v, 1)) for k, v in miss.items() if v > 0.3},
            "grip": {x: (s["grip_at" + x], s["grip_turn" + x]) for x in "LR"},
        },
    )


def slerp(A, B, t):
    """Part of the way from one rotation to another, along the shortest turn."""
    D = A.T @ B
    c = np.clip((np.trace(D) - 1) / 2, -1, 1)
    ang = np.degrees(np.arccos(c))
    ax = np.array([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]])
    if np.linalg.norm(ax) < 1e-6:
        if ang < 90:
            return A
        ax = np.linalg.eigh((D + D.T) / 2)[1][:, 2]
    return A @ turn(ax, ang * t)


def arm_turns(spec):
    """The shoulder, elbow and wrist turns of a pose, for both arms."""
    R = solve(spec)[0]
    return {
        x: [
            R["clav." + x].T @ R["upper." + x],
            R["upper." + x].T @ R["fore." + x],
            R["fore." + x].T @ R["hand." + x],
        ]
        for x in "LR"
    }


def quat(R):
    """Rotation matrices (n,3,3) -> quaternions (n,4), w first."""
    m = np.asarray(R)
    q = np.empty((len(m), 4))
    t = np.stack(
        [
            1 + m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2],
            1 + m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2],
            1 - m[:, 0, 0] + m[:, 1, 1] - m[:, 2, 2],
            1 - m[:, 0, 0] - m[:, 1, 1] + m[:, 2, 2],
        ],
        1,
    )
    k = t.argmax(1)
    for i, c in enumerate(k):
        a = m[i]
        s = 2 * np.sqrt(t[i, c])
        q[i] = [
            (s / 4, (a[2, 1] - a[1, 2]) / s, (a[0, 2] - a[2, 0]) / s, (a[1, 0] - a[0, 1]) / s),
            ((a[2, 1] - a[1, 2]) / s, s / 4, (a[0, 1] + a[1, 0]) / s, (a[0, 2] + a[2, 0]) / s),
            ((a[0, 2] - a[2, 0]) / s, (a[0, 1] + a[1, 0]) / s, s / 4, (a[1, 2] + a[2, 1]) / s),
            ((a[1, 0] - a[0, 1]) / s, (a[0, 2] + a[2, 0]) / s, (a[1, 2] + a[2, 1]) / s, s / 4),
        ][c]
    return q


def qmul(a, b):
    w, x, y, z = np.moveaxis(a, -1, 0)
    W, X, Y, Z = np.moveaxis(b, -1, 0)
    return np.stack(
        [
            w * W - x * X - y * Y - z * Z,
            w * X + x * W + y * Z - z * Y,
            w * Y - x * Z + y * W + z * X,
            w * Z + x * Y - y * X + z * W,
        ],
        -1,
    )


class Skin:
    """Moves the skin: blended rigid motions that keep volume, then a smoothing pass that keeps the sculpted detail."""

    def __init__(self):
        self.V, self.F, _ = load()
        w = np.load(OUT / "weights.npz")["W"]
        self.W = w
        self.A = averaging(self.F, len(self.V)).tocsr()
        self.t = {}
        for k in ORDER:
            if k.startswith(("upper", "fore")):
                a, b, _ = BONES[k]
                self.t[k] = np.clip(((self.V - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        self.smooth_rest = self._smooth(self.V)
        self.local = np.einsum("nij,ni->nj", self._frames(self.smooth_rest), self.V - self.smooth_rest)
        m = np.load(OUT / "marked.npz")
        names = json.load(open(OUT / "names.json"))
        self.N0 = normals(self.V, self.F)
        self.bulge = {}
        # how deep inside its muscle each point is, for gentle flexing
        of = np.array([names["muscles"].index(x) for x in names["of"]] * 2)
        part = m["part"]
        F2 = m["F"]
        side = np.where(part < len(names["of"]), "L", "R")
        depth = np.minimum(m["d_muscle"], 3) / 3
        n = len(self.V)
        lab = np.full(len(depth), -1)
        sd = np.zeros(len(depth), int)
        for c in range(3):
            lab[F2[:, c]] = of[part]
            sd[F2[:, c]] = side == "R"
        for i, name in enumerate(names["muscles"]):
            for r, sname in ((0, "L"), (1, "R")):
                x = np.where((lab[:n] == i) & (sd[:n] == r), depth[:n], 0) ** 1.2
                for _ in range(6):
                    x = 0.5 * x + 0.5 * (self.A @ x)
                self.bulge[f"{name}.{sname}"] = x

    def _smooth(self, V, rounds=5):
        for _ in range(rounds):
            V = 0.4 * V + 0.6 * (self.A @ V)
        return V

    def _frames(self, V):
        N = normals(V, self.F)
        a, b, c = V[self.F[:, 0]], V[self.F[:, 1]], V[self.F[:, 2]]
        if not hasattr(self, "first"):
            self.first = np.zeros(len(V), int)
            self.first[self.F[::-1, 0]] = self.F[::-1, 1]
            self.first[self.F[::-1, 1]] = self.F[::-1, 2]
            self.first[self.F[::-1, 2]] = self.F[::-1, 0]
        T = V[self.first] - V
        T -= N * (T * N).sum(1, keepdims=True)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        return np.stack([T, N, np.cross(T, N)], 2)

    def pose(self, spec):
        R, P, twist, miss = solve(spec)
        n = len(self.V)
        real = np.zeros((n, 4))
        dual = np.zeros((n, 4))
        ref = None
        Q = dict(zip(ORDER, quat(np.stack([R[k] for k in ORDER]))))
        ref = Q["chest"]
        for i, k in enumerate(ORDER):
            w = self.W[:, i]
            on = w > 1e-4
            if not on.any():
                continue
            q = np.broadcast_to(Q[k], (on.sum(), 4))
            o, p = BONES[k][0], P[k]
            if k in twist:
                ang, ax, where = twist[k]
                f = self.t[k][on]
                ease = f * f * (3 - 2 * f)
                a = np.radians((ease - 1) * ang if where == "start" else ease * ang) / 2
                q = qmul(np.concatenate([np.cos(a)[:, None], np.sin(a)[:, None] * ax], 1), q)
            q = np.where((q @ ref)[:, None] < 0, -q, q)
            # translation that carries the bone's start point to its new place
            r = q[:, 1:]
            ro = o + 2 * np.cross(r, np.cross(r, np.broadcast_to(o, r.shape)) + q[:, :1] * o)
            tr = p - ro
            d = 0.5 * qmul(np.concatenate([np.zeros((len(tr), 1)), tr], 1), q)
            real[on] += w[on, None] * q
            dual[on] += w[on, None] * d
        L = np.linalg.norm(real, axis=1, keepdims=True)
        real /= L
        dual /= L
        dual -= real * (real * dual).sum(1, keepdims=True)
        r, w = real[:, 1:], real[:, :1]
        V = (
            self.V
            + 2 * np.cross(r, np.cross(r, self.V) + w * self.V)
            + 2 * (w * dual[:, 1:] - dual[:, :1] * r + np.cross(r, dual[:, 1:]))
        )
        S = self._smooth(V)
        V = S + np.einsum("nij,nj->ni", self._frames(S), self.local)
        flex = {**STAND["flex"], **spec.get("flex", {})}
        if flex:
            N = normals(V, self.F)
            for m, cm in flex.items():
                for key in [m] if "." in m else [m + ".L", m + ".R"]:
                    V = V + N * (self.bulge[key] * cm)[:, None]
        return (
            V,
            [*(P["head"] - R["head"] @ BONES["head"][0]), *quat(R["head"][None])[0]],
            miss,
            {k: P[k] for k in ORDER},
        )  # second: how the head moves (shift, turn), for hair and eyes
