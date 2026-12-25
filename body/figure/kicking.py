"""The martial arts combination: five recordings of one fighter, always in the same stance, joined into one round against a hanging bag.
Every recording is turned and shifted so that its blow lands on the same spot. From one to the next his whole body goes over gradually while both play on, and each foot changes place only while it is off the floor."""

import numpy as np
import mocap as mc
from mocap import sk, unit, d

FPS = 120
# name, recording, mirrored or not, foot that strikes, its furthest moment, turn (degrees about the bag), nearer to the bag (cm; or sideways and nearer), how much of the blow is the ball of the foot rather than the heel. The right leg does all but the second, because then the front of the thigh is on the camera's side
CLIPS = [
    ("Guard", "Male2_E8_Bounce", 0, None, 0, 0, 0, 0),
    ("Front kick", "Male2_G2_FrontKick", 0, "R", 89, 0, 4, 0.62),
    ("Roundhouse kick", "Male2_G14_RoundhouseBodyLeft", 0, "L", 88, 0, 2, 0.50),
    ("Side kick", "Male2_G3_SidekickLeadingRight", 0, "R", 86, 0, 8, 0.35),
    ("Spinning back kick", "Male2_G4_SpinningBackKick", 1, "R", 144, 14, 9, 0.30),
    ("Guard", "Male2_G3_SidekickLeadingRight", 0, "R", 86, 0, (-24, 17), None),
]  # the last one is only how he comes down out of a kick
AHEAD = 62.0  # the whole of it is this far forward of where the blows would otherwise land, so that he begins near the middle of the page
START, END = 108, 222  # first frame of the first recording, last frame of the last one
# from each recording to the next: frame of the old one and of the new one where it begins, how many frames it takes, when each foot goes over (left from, to, right from, to, as parts of it) how much higher than recorded it is carried, how far round the other leg it swings, and how much his hips sink on the way
JOINS = [
    (186, 16, 28, (0.40, 1.0, 0, 0.62), (2, 2)),
    (112, -10, 42, (0.42, 1.0, 0, 0.5), (3, 0)),
    (116, -4, 46, (0, 0.72, 0.68, 1.0), (0, 4), (0, 0), 4),
    (118, 14, 50, (0.5, 0.95, 0.08, 0.78), (3, 0), (0, -26)),
    (156, 112, 34, (0.1, 0.9, 0, 0.9), (0, 0)),
]
soft = lambda a, b, u: (lambda t: t * t * t * (t * (t * 6 - 15) + 10))(min(1.0, max(0.0, (u - a) / (b - a))))
mix = lambda a, b, t: tuple(np.array(a, float) * (1 - t) + np.array(b, float) * t)
near = lambda a, b: a + (b - a + 180) % 360 - 180


def toes(p):
    return (
        p if p < 0 else p * 0.15 + max(0, p - 60) * 0.85 * min(1, (max(p, 60) - 60) / 30)
    ) - p  # how far the toes bend while the ball of the foot is down (as in skeleton.py)


def flat(t):
    return sk.turn((0, 1, 0), t[1]) @ sk.turn((1, 0, 0), t[0])


def soles(q):
    return {
        x: q.get("sole" + x) or (flat((q["toe" + x][0], q["toe" + x][1] * sg)), toes(q["toe" + x][0]))
        for x, sg in (("L", 1), ("R", -1))
    }


def over(
    A, B, u, step, lift, round_=(0, 0), sink=0
):  # part of the way from one recording to the next, both of them moving
    c = {}
    w = soft(0, 1, u)
    ha, hb = sk.euler(*A["tilt"]), sk.euler(*B["tilt"])
    hips = sk.slerp(ha, hb, w)
    c["tilt"] = d(hips)
    FA, FB = [soles(q) for q in (A, B)]
    [c.__setitem__(k, mix(A[k], B[k], w)) for k in ("spine", "neck", "pelvis")]
    ta, tb = sk.arm_turns(A), sk.arm_turns(B)
    c["pelvis"] = tuple(np.array(c["pelvis"]) - [0, sink * np.sin(np.pi * w), 0])
    for i, x in enumerate("LR"):
        g = soft(step[2 * i], step[2 * i + 1], u)
        f = mix(A["foot" + x], B["foot" + x], g)
        far = np.linalg.norm(np.array(A["foot" + x]) - B["foot" + x])
        hop = np.sin(np.pi * g) * min(1, far / 8)
        c["foot" + x] = (f[0] + round_[i] * np.sin(np.pi * g), f[1] + lift[i] * hop, f[2])
        ya, yb = A["toe" + x][1], B["toe" + x][1]
        c["toe" + x] = (
            A["toe" + x][0] * (1 - g) + B["toe" + x][0] * g + 2 * lift[i] * hop,
            ya + (near(ya, yb) - ya) * g,
        )
        c["knee" + x] = tuple(
            hips @ unit(np.array(mix(ha.T @ np.array(A["knee" + x]), hb.T @ np.array(B["knee" + x]), g)))
        )  # a knee turns with the hips
        c["sole" + x] = (
            sk.slerp(FA[x][0], FB[x][0], g) @ sk.turn((1, 0, 0), 2 * lift[i] * hop),
            FA[x][1] * (1 - g) + FB[x][1] * g,
        )
        c["clav" + x] = mix(A["clav" + x], B["clav" + x], w)
        c["turns" + x] = [sk.slerp(p, q, w) for p, q in zip(ta[x], tb[x])]
        c["grip" + x] = 0.85
    c["hold"] = 0
    c["flex"] = {}
    return c


class Round:
    def __init__(s, accad, full):
        s.full = full
        s.clips = []
        s.own = []
        s.begin = [
            0
        ]  # begin: the moment of the round at which each recording takes its first frame of a join
        for i, (_, name, turned, foot, h, turn, deep, ball) in enumerate(CLIPS):
            c = accad(name).flip() if turned else accad(name)
            c.free = True
            if foot:
                q = c.P["ankle." + foot][h] - c.P["pelvis"][h]
                c = c.spin(mc.ax(1, np.array(turn - np.degrees(np.arctan2(q[0], q[2])))))
                c.centre = c.P["ankle." + foot][h] * [1, 0, 1] - (
                    np.array([deep[0], 0, deep[1]]) if np.ndim(deep) else [0, 0, deep]
                )
            s.clips.append(c)
            s.own.append({})
            for x, sg in (
                ("L", 1),
                ("R", -1),
            ):  # how his foot is turned as recorded, against how ours is when it stands
                S = [
                    i
                    for i in range(0, c.n - 2, 4)
                    if c.P["ankle." + x][i, 1] < np.quantile(c.P["ankle." + x][:, 1], 0.3) + 1
                ]
                W = mc.specs(c, S, grip=0.85)
                m = sum(
                    c.G["foot." + x][i].T @ flat((w["toe" + x][0], w["toe" + x][1] * sg))
                    for i, w in zip(S, W)
                )
                u, _, v = np.linalg.svd(m)
                s.own[-1][x] = u @ np.diag([1, 1, np.linalg.det(u @ v)]) @ v
        c, n = s.clips[0], s.clips[1]
        a, b = JOINS[0][0] + JOINS[0][2] // 2, JOINS[0][1] + JOINS[0][2] // 2
        o = lambda k, f: (k.P["ankle.L"][f] + k.P["ankle.R"][f]) / 2
        c.centre = (o(c, a) - o(n, b)) * [1, 0, 1] + n.centre  # he bounces where the first kick begins
        s.off = [START]  # moment of the round + off = frame of that recording
        for a, b, n, *_ in JOINS:
            g = a - s.off[-1]
            s.begin.append(g)
            s.off.append(b - g)
        s.n = END - s.off[-1] + 1
        s.blows = [
            (CLIPS[i][4] - s.off[i], CLIPS[i][3], CLIPS[i][0], CLIPS[i][7])
            for i in range(1, len(CLIPS))
            if CLIPS[i][7] is not None
        ]
        s.hits = [b[0] for b in s.blows]

    def poses(s, at):  # his pose at each of these moments
        at = np.asarray(at, float)
        Q = []
        for c, off in zip(s.clips, s.off):
            f = np.clip(at + off, 0, c.n - 1.01)
            Q.append(dict(c=c, f=f))
        need = [np.zeros(len(at), bool) for _ in s.clips]
        what = []
        for k, g in enumerate(at):
            i = max(j for j, b in enumerate(s.begin) if g >= b)
            u = (g - s.begin[i]) / JOINS[i - 1][2] if i else 1.0
            need[i][k] = True
            what.append((i, u))
            if u < 1:
                need[i - 1][k] = True
        P = [dict() for _ in s.clips]
        for j, q in enumerate(Q):
            w = np.flatnonzero(need[j])
            if len(w):
                S = mc.specs(q["c"], q["f"][w], grip=0.85)
                [
                    s.fists(p, soft(30, 78, abs(f - CLIPS[j][4])) if CLIPS[j][3] else 1.0)
                    for p, f in zip(S, q["f"][w])
                ]
                s.feet(j, q, w, S)
                [
                    p.__setitem__(k, tuple(np.array(p[k]) + [0, 0, AHEAD]))
                    for p in S
                    for k in ("pelvis", "footL", "footR")
                ]
                P[j] = {int(k): s.full(p) for k, p in zip(w, S)}
        return [
            P[i][k] if u >= 1 else s.full(over(P[i - 1][k], P[i][k], u, *JOINS[i - 1][3:]))
            for k, (i, u) in enumerate(what)
        ]

    def feet(
        s, j, q, w, S
    ):  # heading and pitch are enough for a foot on the floor; one in the air may also lie on its side
        for p, f in zip(S, q["f"][w]):
            for x, sg in (("L", 1), ("R", -1)):
                i = int(f)
                G = q["c"].G["foot." + x]
                a = soft(12, 19, p["foot" + x][1])
                t = p["toe" + x]
                p["sole" + x] = (
                    sk.slerp(flat((t[0], t[1] * sg)), sk.slerp(G[i], G[i + 1], f - i) @ s.own[j][x], a),
                    toes(t[0]) * (1 - a),
                )

    @staticmethod
    def fists(
        q, up
    ):  # closed, the wrist straight behind them. Away from a blow (up) they are held higher than he held them: his front hand hung 30 cm under his shoulder
        for x, sg in (("L", 1), ("R", -1)):
            q["arm" + x] = tuple(
                tuple(unit(np.array(v) + [0, up * k, 0])) for v, k in zip(q["arm" + x], (0.20, 0.50))
            )
            fo = unit(np.array(q["arm" + x][1]))
            p = np.array([-sg * 0.9, -0.4, 0.0])
            q["fingers" + x], q["palm" + x] = tuple(fo), tuple(unit(p - fo * (p @ fo)))

    def ball(s, g):
        return float(np.interp(g, s.hits, [b[3] for b in s.blows]))


def reach(R, J, x, b):
    return J["foot." + x] * (1 - b) + J["toes." + x] * b + unit(J["foot." + x] - J["shank." + x]) * 1.5


class Spots:  # what sports_moves.pack needs of a recording: where every joint is, 120 times a second
    def __init__(s, J):
        N = {"wrist": "hand", "ankle": "foot", "knee": "shank", "elbow": "fore"}
        s.P = {f"{a}.{x}": np.array([j[f"{b}.{x}"] for j in J]) for a, b in N.items() for x in "LR"}
        s.P["pelvis"] = np.array([j["pelvis"] for j in J])
        s.fps, s.n = FPS, len(J)


def arrive(r, S, bag, far):  # when each blow first touches the bag
    out = []
    for g, x, *_ in r.blows:
        T = [reach(*S[i], x, r.ball(i)) for i in range(g - 30, g + 1)]
        near_ = [np.hypot(t[0] - bag[0], t[2] - bag[1]) - far for t in T]
        i = len(T) - 1
        while i and near_[i - 1] <= 0:
            i -= 1
        out.append(g - 30 + i)
    return out


def lands(S, now):  # when a foot comes down, on the page's own clock; two that land together are one
    out = []
    for x in "LR":
        low = np.array([min(J["foot." + x][1] - 7.6, J["toes." + x][1] - 2.0) for _, J in S])
        low = low - np.quantile(low, 0.05)
        top = 0
        for i in range(1, len(low)):
            top = max(top, low[i])
            if low[i] < 1.0 and top > 3.0:
                out.append(i)
                top = 0
    out = sorted(out)
    return [g for i, g in enumerate(out) if i == 0 or now[g] - now[out[i - 1]] > 0.11]
