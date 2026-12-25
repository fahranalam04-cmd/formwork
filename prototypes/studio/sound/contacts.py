"""python contacts.py [lift ...]        works out when things touch in every gym lift, and writes those moments down as its cues
python contacts.py check [lift ...]  only compares: fails if a cue is more than 40 ms from the moment it belongs to (run this one again after any pose or timing change)
python contacts.py list              what is heard in each lift, and when

Nothing here is a guess. The skin of the figure is read exactly as the page shows it (the baked moments, the same curve between them, the same clock), and a foot has
landed when its lowest point is within half a centimetre of where it comes to rest. The cues go to two places: the lift's own file in moves/ (which the page reads), and
body/figure/lifts_cues.py, so that `lifts.py again` and a new bake keep them.
A cue is [seconds, [what, how strong 0..1]] or [seconds, [what, how strong, "out"]]: always a time and one thing, as in the sports. Below 0 it belongs to the way in: that long before the rep starts. "out" is the same way, walked backwards when he leaves."""

import sys, json, pathlib, os, time, numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
M = ROOT / "body/assets/poly/medium/moves"
KEEP = ROOT / "body/figure/lifts_cues.py"
V = int(np.fromfile(M / "expand.bin", np.uint32, 3)[2])
S = np.load(M / "stand.npy")
x, y, z = S.T
FPS = 120


def ids(q):
    return np.where(q)[0]


def read(f):  # a lift can be in the middle of being written by its own tool: look again a moment later
    for _ in range(20):
        try:
            return json.loads(pathlib.Path(f).read_text())
        except ValueError:
            time.sleep(0.25)
    raise ValueError(f"{f} is not whole")


PART = {}  # where to look on his skin, found on him standing
for s, k in (("L", 1), ("R", -1)):
    PART.update(
        {
            "foot" + s: ids((y < 7) & (x * k > 0)),
            "heel" + s: ids((y < 7) & (x * k > 0) & (z < -4)),
            "toes" + s: ids((y < 5) & (x * k > 0) & (z > 11)),
            "knee" + s: ids((y > 43) & (y < 53) & (x * k > 0) & (abs(x) < 25)),
            "hand" + s: ids((abs(x) > 17) & (x * k > 0) & (y > 66) & (y < 84)),
            "elbow" + s: ids((abs(x) > 17) & (x * k > 0) & (y > 100) & (y < 112)),
        }
    )
PART.update(
    hips=ids((y > 84) & (y < 96) & (z < -4) & (abs(x) < 14)),
    back=ids((y > 125) & (y < 150) & (z < -6) & (abs(x) < 18)),
)


def curve(a, b, c, d, t):
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)


def at(X, k):
    i = int(np.clip(np.floor(k), 0, len(X) - 2))
    g = lambda j: X[np.clip(j, 0, len(X) - 1)]
    return curve(g(i - 1), g(i), g(i + 1), g(i + 2), k - i)


jerk = lambda t: t**3 * (t * (t * 6 - 15) + 10)


class Move:
    def __init__(self, name):
        self.name = name
        self.X = np.fromfile(M / f"{name}.bin", np.int16).reshape(-1, V, 3) / 64.0
        self.d = d = read(M / f"{name}.json")
        W = np.array(d["warp"])
        self.ready = a = d["ready"]
        self.T = d.get("stepin") or 1.25
        self.rep = (len(W) - 1) / 60
        t = np.arange(0, self.rep, 1 / FPS)
        self.t = t
        self.kr = a + np.interp(t * 60, np.arange(len(W)), W)
        r = np.arange(0, 1 + 1e-9, 1 / FPS / self.T)
        self.tin = (r - 1) * self.T
        self.ki = jerk(r) * a
        self.memo = {}

    def low(self, part, way):  # how high the lowest point of this part is, all the way through
        key = (part, way)
        if key not in self.memo:
            P = self.X[:, PART[part]]
            self.memo[key] = np.array([at(P, k)[:, 1].min() for k in (self.ki if way else self.kr)])
        return self.memo[key]

    def lands(
        self, part, way, drop=1.2, under=None, back=False
    ):  # [(when, how far it came down, where it rests)]
        h, t = self.low(part, way), self.tin if way else self.t
        if back:
            h, t = h[::-1], t[::-1]
        out, top = [], h[0]
        n = round(0.16 * FPS)
        for i in range(
            1, len(h)
        ):  # it has come down by more than `drop` since it last lay still, and goes no lower in the next moment
            rest = h[i : i + n].min()
            top = max(top, h[i])
            if top - rest > drop and h[i] <= rest + 0.45 and h[i : i + n // 2].max() - rest < 1.5:
                if under is None or rest < under:
                    out.append((round(float(t[i]), 3), float(top - rest), float(rest)))
                top = h[i]
        return out

    def struck(
        self, part, t
    ):  # a fast foot is heard when it stops falling (40 cm a second), not when its last centimetre has settled under his weight up to .3 s later
        h = self.low(part, False)
        i = j = int(round(t * FPS))
        rest = h[i]
        while j > max(i - round(0.35 * FPS), 0) and h[j] < rest + 3:
            j -= 1
        fast = [k for k in range(j, i) if (h[k] - h[k + 1]) * FPS > 40]
        return round(float(self.t[fast[-1] + 1]), 3) if fast else t

    def feet(
        self, side, way, drop=1.2, under=None, back=False
    ):  # the whole foot, or only its heel when his toes never left the floor
        A = self.lands("foot" + side, way, drop, under, back)
        return A + [
            q
            for q in self.lands("heel" + side, way, drop + 0.4, under, back)
            if all(abs(q[0] - o[0]) > 0.16 for o in A)
        ]

    def leaves(self, part):
        h = self.low(part, False)
        up = h > 2.2
        return [
            round(float(self.t[i]), 3) for i in range(1, len(h)) if up[i] and not up[i - 1]
        ]  # it comes off the floor

    def there(self, part, near=1.2):  # on the way in: it has reached the place it keeps
        P = self.X[:, PART[part]]
        end = at(P, self.ki[-1]).mean(0)
        far = np.array([np.linalg.norm(at(P, k).mean(0) - end) for k in self.ki])
        return round(float(self.tin[np.where(far > near)[0][-1] + 1]), 3) if (far > near).any() else None

    def takes(self, key):
        return round(float(self.tin[np.argmax(self.ki >= key - 1e-6)]), 3)

    def mover(
        self,
    ):  # whatever travels furthest in a rep: what he holds, or else the point of his skin that does
        if "mover" not in self.memo:
            G = [
                np.array(g["path"], float)[:, :3]
                for g in self.d.get("gear", [])
                if g["kind"] in ("dumbbell", "barbell", "cable") and "path" in g
            ]
            if not G:
                A = self.X[self.ready :]
                far = np.linalg.norm(A - A[0], axis=2).max(0)
                G = [self.X[:, int(far.argmax())]]
            self.memo["mover"] = np.array([at(G[0], k) for k in self.kr])
        return self.memo["mover"]

    def stops(
        self,
    ):  # when that comes to a stop at the turn of a rep, and when it is back where the rep began
        P = self.mover()
        u = (self.kr - self.ready) / max(1, self.d["keys"] - 1 - self.ready)
        a, b = P[0], P[int(u.argmax())]
        near = min(0.8, 0.05 * np.linalg.norm(a - b))
        A, B = np.linalg.norm(P - a, axis=1), np.linalg.norm(P - b, axis=1)
        i = int(np.argmax(B < near))
        j = i + int(np.argmax(A[i:] < near))
        return round(float(self.t[i]), 3), round(float(self.t[j]), 3)

    def turns_back(self):
        W = np.array(self.d["warp"])
        return round(
            float(np.where(W > W.max() - 0.01)[0][-1]) / 60, 3
        )  # the last moment he is still at the far end

    def bar(self, near=0.5):  # when the plates leave the floor, and when they touch it again
        g = next(g for g in self.d["gear"] if g["kind"] == "barbell")
        h = np.array([at(np.array(g["path"]), k)[1] for k in self.kr])
        lo = h.min()
        up = h > lo + near
        i = int(np.argmax(up))
        j = i + int(np.argmax(~up[i:]))
        return round(float(self.t[i]), 3), round(float(self.t[j]), 3)

    def stack(
        self, near=0.5
    ):  # when the weights of a machine are down again: from the stack itself, or from how much cable is out
        g = next((g for g in self.d["gear"] if g["kind"] == "stack"), None)
        if g:
            h = np.array([at(np.array(g["path"]), k)[1] for k in self.kr])
        else:
            g = next(g for g in self.d["gear"] if g["kind"] == "cable")
            a = np.radians(g.get("turn", 0))
            q = np.array([g.get("x", 0) + 46.4 * np.sin(a), g["pulley"], g.get("z", 0) + 46.4 * np.cos(a)])
            E = [np.array(o["path"], float)[:, :3] for o in self.d["gear"] if o["kind"] == "grip"] or [
                np.array(g["path"], float)[:, :3]
            ]
            h = np.array([np.linalg.norm(np.mean([at(e, k) for e in E], 0) - q) for k in self.kr])
        lo = h[0]
        up = h > lo + near
        i = int(np.argmax(up))
        j = i + int(np.argmax(~up[i:]))
        return round(float(self.t[i]), 3), round(float(self.t[j]), 3)


# what each lift is, and what is heard at its two turns: turn (where the rep turns round), back (where it began). A number is how strong
BARS = {
    "deadlift": None,
    "back-squat": (0.45, 0.8),
    "romanian-deadlift": (0.45, 0.75),
    "barbell-row": (0.5, 0.75),
    "overhead-press": (0.6, 0.7),
    "barbell-curl": (0.4, 0.7),
    "hip-thrust": (0.65, 0.5),
}
BELLS = {
    "dumbbell-curl": (0.4, 0.75),
    "hammer-curl": (0.4, 0.75),
    "lateral-raise": (0.35, 0.7),
    "front-raise": (0.35, 0.7),
    "reverse-fly": (0.35, 0.7),
    "shrug": (0.55, 0.8),
    "dumbbell-bench-press": (0.5, 0.8),
    "incline-dumbbell-press": (0.5, 0.8),
    "dumbbell-row": (0.55, 0.8),
    "wrist-curl": (0.4, 0.7),
    "reverse-wrist-curl": (0.4, 0.7),
}
CABLES = [
    "cable-fly",
    "cable-lateral-raise",
    "cable-woodchop",
    "face-pull",
    "overhead-cable-extension",
    "single-arm-pushdown",
    "straight-arm-pulldown",
    "pallof-press",
]
STACKS = [
    "adduction-machine",
    "leg-extension",
    "machine-shoulder-press",
    "seated-cable-row",
    "seated-leg-curl",
]
SEATED = [
    "adduction-machine",
    "leg-extension",
    "machine-shoulder-press",
    "seated-cable-row",
    "seated-leg-curl",
    "seated-calf-raise",
    "band-ankle-pull",
    "chin-tuck",
    "seated-toe-raise",
    "neck-press-front",
    "neck-press-back",
    "neck-press-side",
    "wrist-curl",
    "reverse-wrist-curl",
    "dumbbell-bench-press",
    "incline-dumbbell-press",
]
FLOOR = [
    "bird-dog",
    "copenhagen-plank",
    "dead-bug",
    "hip-thrust",
    "nordic-curl",
    "plank",
    "push-up",
    "reverse-crunch",
    "side-lying-leg-raise",
    "side-plank",
]
TURNS = {
    "bodyweight-squat": ("still", 0.6, 0.5),
    "calf-raise": ("still", 0.4, None),
    "back-extension": ("seat", 0.4, 0.55),
    "push-up": ("mat", 0.45, 0.35),
    "pull-up": ("rig", 0.45, 0.9),
    "hanging-knee-raise": ("rig", 0.4, 0.7),
    "dead-hang": ("rig", 0.35, None),
    "chin-tuck": ("still", 0.6, 0.35),
    "neck-press-front": ("still", 0.6, 0.3),
    "neck-press-back": ("still", 0.6, 0.3),
    "copenhagen-plank": ("still", 0.8, 0.5),
    "plank": ("still", 0.6, None),
    "side-plank": ("still", 0.6, None),
    "seated-calf-raise": ("lever", 0.5, 0.9),
    "seated-toe-raise": ("still", 0.4, None),
    "tibialis-raise": ("still", 0.4, None),
    "band-ankle-pull": ("band", 0.8, 0.5),
    "side-lying-leg-raise": ("still", 0.5, None),
    "reverse-crunch": ("still", 0.5, None),
}


def cues(name):
    m = Move(name)
    d = m.d
    C = []
    put = lambda t, what, level, *more: t is not None and C.append([t, what, round(float(level), 2), *more])
    soft = lambda drop: min(0.6, 0.24 + 0.03 * drop)
    walks = bool(d["see"].get("walk"))
    block = name == "calf-raise"
    for x_ in "LR":  # every foot that comes down, on the way in, in the rep and on the way out
        for t, drop, rest in m.feet(x_, True, under=22 if block else 9):
            put(t, "step", soft(drop))
        for t, drop, rest in m.feet(x_, True, under=9, back=True):
            put(t, "step", soft(drop) * 0.8, "out")
        if name in ("jump-squat", "pogo-hop"):
            [
                put(t, "jump", 1 if name == "jump-squat" else 0.55)
                for t, drop, rest in m.lands("foot" + x_, False, 5, 9)
            ]
        elif walks or name in ("forward-lunge", "lateral-lunge", "heel-walk"):
            [
                put(
                    t,
                    "step",
                    0.85 if walks else 0.6 if name == "heel-walk" else 0.9 if t % (m.rep / 2) < 1.2 else 0.55,
                )
                for t, drop, rest in m.lands("foot" + x_, False, 2.5, 9)
            ]
        elif name in ("seated-toe-raise", "tibialis-raise"):
            [put(t, "step", 0.5) for t, drop, rest in m.lands("toes" + x_, False, 2, 9)]
        elif block:
            [put(t, "step", 0.5) for t, drop, rest in m.lands("foot" + x_, False, 3)[-1:]]
        if name in FLOOR:
            for p, l in (("hand", 0.5), ("knee", 0.7), ("elbow", 0.5)):
                [put(t, "mat", l) for t, drop, rest in m.lands(p + x_, True, 6, 7.5)]
        if name == "bird-dog":
            [
                put(t, "mat", l)
                for p, l in (("hand", 0.45), ("knee", 0.7))
                for t, drop, rest in m.lands(p + x_, False, 6, 7.5)
            ]
        if name == "nordic-curl":
            [put(t, "mat", 1) for t, drop, rest in m.lands("hand" + x_, False, 6, 3)]
    if name in SEATED:
        put(
            next((t for t, drop, rest in reversed(m.lands("hips", True, 6, 58))), None) or m.there("hips"),
            "seat",
            1,
        )
    if name in FLOOR:
        [put(t, "mat", 0.8) for t, drop, rest in m.lands("hips", True, 20, 17)[-1:]]
        [put(t, "mat", 0.6) for t, drop, rest in m.lands("back", True, 12, 8)[-1:]]
    if name == "hip-thrust":
        put(m.there("back"), "seat", 0.6)
    if name == "copenhagen-plank":
        put(m.there("footL"), "seat", 0.5)
    if name == "back-extension":
        put(m.there("hips"), "seat", 1)
        put(m.there("footR"), "step", 0.5)
    if name == "dumbbell-row":
        put(m.there("kneeR"), "seat", 0.6)
        put(m.there("handR"), "seat", 0.35)
    if name == "tibialis-raise":
        put(m.there("back"), "wall", 1)
    if name in ("pull-up", "hanging-knee-raise", "dead-hang"):
        put(m.there("handL"), "rig", 1)
    if name.startswith("neck-press"):
        put(m.there("handL"), "still", 0.4)
    if name == "jump-squat":
        put(m.leaves("footL")[0], "step", 0.45)
    if name == "reverse-crunch":
        [put(t, "mat", 0.55) for t, drop, rest in m.lands("hips", False, 5, 12)]
    if name == "side-lying-leg-raise":
        [put(t, "mat", 0.5) for t, drop, rest in m.lands("footL", False, 8)]
    # the weights
    wait = min((g["wait"] for g in d["gear"] if g["kind"] == "dumbbell" and "wait" in g), default=None)
    if wait:
        put(m.takes(wait), "grip", 1)
        put(m.takes(wait), "bell", 0.7)
        put(m.takes(wait), "bell", 1, "out")  # picked up off the floor, and put back on it
    elif name in BELLS:
        put(0.0, "bell", 0.5, "out")
    if name in BARS:
        put(m.takes(m.ready * 0.97), "bar", 0.7)
        put(m.takes(m.ready * 0.97), "bar", 0.5, "out")  # his hands close on it, and open again
    if name == "deadlift":
        a, b = m.bar()
        put(a, "bar", 0.7)
        put(b, "plates", 1)
        put(m.stops()[0], "bar", 0.35)
        put(0.0, "plates", 0.8, "out")
    pair = BARS.get(name) or BELLS.get(name)
    if pair:
        a, b = m.stops()
        put(a, "bar" if name in BARS else "bell", pair[0])
        put(b, "bar" if name in BARS else "bell", pair[1])
    if name in STACKS:
        a, b = m.stack()
        put(0.0, "pull", 1)
        put(m.stops()[0], "lever", 0.5)
        put(m.turns_back(), "return", 1)
        put(b, "down", 1)
    if name in CABLES:
        if name == "pallof-press":
            a, b = m.stops()
            put(m.takes(6), "pull", 0.8)
            put(a, "still", 0.7)
            put(b, "still", 0.5)
            put(
                m.takes(6), "down", 0.6, "out"
            )  # he holds the weights off the stack all the time: they leave it as he takes the handle, and only come down when he goes
        else:
            put(0.0, "pull", 1)
            put(m.turns_back(), "return", 1)
            put(m.stack()[1], "down", 1)
    if name in TURNS:
        what, l1, l2 = TURNS[name]
        a, b = m.stops()
        put(a, what, l1)
        l2 and put(b, what, l2)
    if name == "neck-press-side":
        u = (m.kr - m.ready) / (d["keys"] - 1 - m.ready)
        [
            put(round(float(m.t[np.argmax(u >= v - 0.003)]), 3), "still", l)
            for v, l in ((0.15, 0.6), (0.65, 0.6))
        ]
    if name == "dead-bug":
        u = (m.kr - m.ready) / (d["keys"] - 1 - m.ready)
        [
            put(round(float(m.t[np.argmax(u >= v - 0.004)]), 3), "still", l)
            for v, l in ((0.25, 0.7), (0.5, 0.4), (0.75, 0.7), (1, 0.4))
        ]
    if name == "bird-dog":
        u = (m.kr - m.ready) / (d["keys"] - 1 - m.ready)
        [put(round(float(m.t[np.argmax(u >= v - 0.004)]), 3), "still", 0.5) for v in (0.25, 0.75)]
    if name == "nordic-curl":
        put(m.stops()[1], "still", 0.5)
    # two feet, or two hands, that land together are one sound
    C.sort(key=lambda c: (len(c) > 3, c[1], c[0]))
    out = []
    for c in C:
        o = out[-1] if out else None
        if o and o[1] == c[1] and len(o) == len(c) and c[0] - o[0] < 0.13:
            o[2] = max(o[2], c[2])
        else:
            out.append(list(c))
    return sorted(out, key=lambda c: (len(c) > 3, c[0]))


# ---- the sports. Their cues come with the recording (body/figure/sports_moves.py). Here every footfall is put on the moment the foot is really down, the ones that were missing are added, and every blow is compared with what it hits
FEET = (
    "badminton",
    "tennis",
    "football",
    "volleyball",
    "boxing",
    "martial-arts",
)  # every landing worth hearing is written down again; the others keep theirs, moved by a few hundredths at most


def landings(m, drop=4.0):  # [when]: a foot coming down from `drop` cm or more, or its heel from twice that
    out = []
    for x_ in "LR":
        F = [(m.struck("foot" + x_, q[0]), *q[1:]) for q in m.lands("foot" + x_, False, 1.5, 14)]
        H = [q for q in m.lands("heel" + x_, False, 2 * drop, 14)]
        out += [q[0] for q in F if q[1] >= drop]
        for h in H:
            f = [q[0] for q in F if 0 <= h[0] - q[0] < 0.4]
            out.append(f[-1] if f else h[0])
    keep_ = []
    for t in sorted(t for t in out if t < m.rep - 0.06):
        if not keep_ or t - keep_[-1] > 0.09:
            keep_.append(t)
    return keep_


def contacts(m):  # when anything is really struck or taken hold of: {what: [when]}
    d = m.d
    C = {"step": landings(m, 1.5)}
    ball = (d.get("ball") or {}).get("at")
    if ball is not None:
        C["hit"] = C["release"] = [ball]
    if "bag" in d:
        C["hit"] = [
            float(m.t[i])
            for o in d["touch"].values()
            for h in [
                np.array([np.hypot(*(at(np.array(o["at"]), q)[[0, 2]] - d["bag"])) for q in m.kr])
                - 18
                - o["r"]
                < 1
            ]
            for i in range(1, len(h))
            if h[i] and not h[i - 1]
        ]
    if "enter" in d:
        C["hit"] = [
            float(m.t[i])
            for n, o in d["touch"].items()
            if n[0] == "h"
            for y in [np.array([at(np.array(o["at"]), q)[1] for q in m.kr]) - 99]
            for i in range(1, len(y))
            if y[i - 1] > 0 >= y[i]
        ]  # in the pool: each hand as it meets the water, 99 cm up
    if "wall" in d:  # he and the wall both move: a hand is on its hold when it stops moving against the wall
        w = d["wall"]
        l = np.radians(w["lean"])
        up = np.array([0, np.cos(l), -np.sin(l)]) * w["rise"]
        C["hold"], C["toe"] = (
            [g[0] for g in w["grabs"]],
            [],
        )  # a hand: the chalk that flies off the hold, which is what is seen (the hand itself creeps the last few cm over the next tenth of a second)
        for what, parts in (("toe", ("footL", "footR")),):
            for part in parts:
                P = m.X[:, PART[part]].mean(1)
                q = np.array([at(P, k) for k in m.kr]) + up * (m.t / m.rep)[:, None]
                q = np.concatenate([q, q[1:49] + up])
                v = np.linalg.norm(np.diff(q, axis=0), axis=1) * FPS
                fast = False
                for i in range(len(v)):
                    if v[i] > 60:
                        fast = True
                    elif fast and v[i : i + 12].max() < 20:
                        j, end, fast = i, q[min(i + 12, len(q) - 1)], False
                        while j and np.linalg.norm(q[j - 1] - end) < 2:
                            j -= 1
                        C[what].append(j / FPS % m.rep)
    return C


def sport(name):
    m = Move(name)
    have = [list(c) for c in m.d.get("cues", [])]
    L = landings(m, 1.5)
    if name in FEET:
        return sorted(
            [c for c in have if c[1] != "step"] + [[t, "step"] for t in landings(m)], key=lambda c: c[0]
        )
    for c in have:
        if c[1] == "toe":
            t = min(contacts(m)["toe"], key=lambda t: abs(t - c[0]))
            c[0] = round(t, 3) if 0.04 < abs(t - c[0]) < 0.4 else c[0]
        if c[1] == "step" and L and name != "swimming":
            t = min(L, key=lambda t: abs(t - c[0]))
            c[0] = t if 0.035 < abs(t - c[0]) < 0.17 else c[0]
    return have


pair_ = lambda C: [[c[0], c[1:]] for c in C]
flat = lambda C: [[c[0], *c[1]] for c in C]  # as it is written down, and as it is used here


def keep(all_):  # the copy the lift files read: made here, never by hand
    KEEP.write_text(
        '"""When things touch in each lift, for the sound. Made by prototypes/studio/sound/contacts.py from the baked movement: do not edit by hand.\nAfter a new bake of a lift run that script again. This file only carries the moments over, so that lifts.py writes them into the lift."""\nimport lifts_first, lifts_floor, lifts_machines, lifts_weights\nfrom lifts import LIFTS\nCUES = {\n'
        + "".join(f"    {n!r}: {json.dumps(c)},\n" for n, c in sorted(all_.items()))
        + '}\nfor name, c in CUES.items():\n    if name in LIFTS: LIFTS[name]["cues"] = c\n',
        encoding="utf8",
        newline="\n",
    )


def kept():
    g = {}
    src = KEEP.read_text(encoding="utf8")
    exec(src[src.index("CUES = {") : src.index("\nfor name")], g)
    return g["CUES"]


def gym():
    return sorted(p.stem for p in M.glob("*.json") if read(p).get("gym"))


def sports():
    return sorted(p.stem for p in M.glob("*.json") if "cues" in read(p) and not read(p).get("gym"))


def show(c):
    return f"{c[0]:+.2f} {c[1]} {c[2]:g}" + (" (leaving)" if len(c) > 3 else "")


if __name__ == "__main__":
    if sys.argv[1:] == [
        "parts"
    ]:  # for check/sound.mjs: the page numbers the points of his skin in its own way, written in expand.bin
        E = np.fromfile(M / "expand.bin", np.uint32)
        page = E[4 : 4 + E[0]]
        first = {int(c): j for j, c in reversed(list(enumerate(page)))}
        print(
            json.dumps(
                [
                    [first[int(i)] for i in PART[p + s] if int(i) in first]
                    for p in ("foot", "heel", "toes")
                    for s in "LR"
                ]
            )
        )
        sys.exit()
    a = sys.argv[1:]
    mode = a.pop(0) if a and a[0] in ("check", "list") else ""
    names = a or gym() + sports()
    bad = 0
    S_ = set(sports())
    if mode == "list":
        [
            print(
                f"{n:26}",
                "; ".join(
                    map(
                        show,
                        flat(read(M / f"{n}.json").get("cues", []))
                        if n not in S_
                        else [[*c, 1] for c in read(M / f"{n}.json")["cues"]],
                    )
                ),
            )
            for n in names
        ]
        sys.exit()
    if not mode:
        old = kept() if KEEP.exists() else {}
    for n in names:
        if n in S_:
            if mode == "check":  # a swing is no contact, and nothing in the pool can be measured under water
                m = Move(n)
                C = contacts(m)
                off = [
                    (c, min((abs(c[0] - t) for t in C.get(c[1], [])), default=9))
                    for c in m.d["cues"]
                    if c[1] in ("step", "hit", "release", "hold", "toe")
                    and not (n == "swimming" and c[1] == "step")
                ]
                far = [f"{c[1]} at {c[0]} s" for c, w in off if w > 0.04]
                bad += bool(far) or not off
                far and print("BAD", n, "is not on its contact:", "; ".join(far))
                continue
            f = M / f"{n}.json"
            d = read(f)
            was, d["cues"] = d["cues"], sport(n)
            if was != d["cues"]:
                tmp = f.with_suffix(".tmp")
                tmp.write_text(json.dumps(d))
                os.replace(tmp, f)
                print(f"{n:26}", was, "->", d["cues"])
            continue
        new = cues(n)
        f = M / f"{n}.json"
        if mode == "check":  # every cue the page will play, against the skin as it is baked now
            have = flat(read(f).get("cues", []))
            far = [
                min((abs(c[0] - q[0]) for q in new if q[1] == c[1] and len(q) == len(c)), default=9)
                for c in have
            ]
            gone = [
                q
                for q in new
                if min((abs(c[0] - q[0]) for c in have if q[1] == c[1] and len(q) == len(c)), default=9)
                > 0.04
            ]
            w = max(far, default=9)
            ok = have and w <= 0.04 and not gone and flat(kept().get(n, [])) == have
            bad += not ok
            ok or print(
                "BAD",
                n,
                f"a cue is {w * 1000:.0f} ms from its contact"
                if have and w < 9
                else "a cue belongs to nothing"
                if have
                else "has no cues",
                *(["nothing is heard at " + ", ".join(map(show, gone))] if gone else []),
            )
            continue
        d = read(f)
        d["cues"] = pair_(new)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(d))
        os.replace(tmp, f)
        old[n] = pair_(new)
        print(f"{n:26}", "; ".join(map(show, new)))
    if mode:
        print(
            "BAD" if bad else "ok ",
            f"{len(names) - bad} of {len(names)} lifts and sports: every cue within 40 ms of its contact in the baked movement",
        )
        sys.exit(bad > 0)
    keep(old)
