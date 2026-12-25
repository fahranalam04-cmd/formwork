"""python lifts.py <lift> ...              solves lifts onto the figure (assets/poly/medium/moves/<lift>.bin + .json)
python lifts.py quick <folder> <lift> ... the same poses as sticks, in a couple of seconds
python lifts.py again <lift> ...         only the camera, timing and equipment, without solving the figure again (his pose must not have changed)
python lifts.py list                      every lift there is

A lift is one function: u goes from 0 (where a rep starts) to 1 (where it turns round), and it gives the whole pose. Hands, feet, bars and benches are real places
in centimetres (+y up, +z the way he faces, +x his left), so a planted foot stays planted and a bar stays straight. The page plays the same few moments up and down.
The families live in lifts_*.py; each registers its lifts with @lift."""

import sys, json, pathlib, importlib, numpy as np
from sports_moves import HERO, blend, walk, full, soft, mix, unit, sk
from cameras import CAMERAS

EYES = ("yaw", "pitch", "of", "crop")
LIFTS = {}
HERE = pathlib.Path(__file__).resolve().parent
FAMILIES = sorted(p.stem for p in HERE.glob("lifts_*.py"))
SOLE = 1.55  # with an ankle written at 11, his soles would be this far off the floor; every pose is let down by it
lerp = lambda a, b, t: a + (b - a) * t


def both(**k):
    """Write the left side once; the right is its mirror image: hand=(x, y, z) becomes handL and handR."""
    o = {}
    for n, v in k.items():
        v2 = (
            (-v[0], *v[1:])
            if n in ("hand", "elbow", "fingers", "palm", "foot", "knee") and np.ndim(v)
            else tuple((-q[0], *q[1:]) for q in v)
            if n == "arm"
            else v
        )
        o[n + "L"], o[n + "R"] = v, v2
    return o


down = (
    lambda deg, out=0.0: (out, -float(np.cos(np.radians(deg))), float(np.sin(np.radians(deg))))
)  # a limb in the plane he faces: 0 hangs straight down, 90 points ahead, 180 straight up. out: how far it leans away from him


def lift(
    name,
    beats,
    see,
    gear=(),
    n=9,
    via=(),
    lead=9,
    steps=1,
    leadin=1.7,
    step=(0, 0.5, 0.34, 0.84),
    arms=(0.05, 1),
    shades=6,
    drop=SOLE,
    plant=False,
    air=False,
    sides=False,
    cues=(),
):
    """beats: (what he does, seconds, where u ends, which of the written steps is lit). see: dict(box=[x0, x1, y0, y1, z0, z1], mat=, glow=): the room he and his equipment take up. Where the camera stands is written in cameras.py.
    gear: what is there, each a dict(kind=...). In his hands: at="L" | "R" | "both" (a bar through both hands) | a function (u, J, q, grips) -> (place, 3x3 turn).
    via: poses he passes through on the way in (to sit or lie down): [(when 0..1, pose)]. plant: from the last of those on, his hands stay on the floor.
    drop=0 when he hangs from or sits on something at a real height. air: his feet really leave the floor during the rep.
    sides: u runs once from 0 to 1 per rep, left side then right side, so the muscle lights twice.
    cues: sounds in time with it, [(seconds, "step" or "thud", how loud 0..1)], for feet that land."""

    def wrap(f):
        LIFTS[name] = dict(
            f=f,
            beats=beats,
            see={**{k: v for k, v in see.items() if k not in EYES}, **CAMERAS[name]},
            gear=[dict(g) for g in gear],
            n=n,
            via=list(via),
            lead=lead,
            steps=steps,
            leadin=leadin,
            step=step,
            arms=arms,
            shades=shades,
            drop=drop,
            plant=plant,
            air=air,
            sides=sides,
            cues=[list(c) for c in cues],
        )
        return f

    return wrap


def turned(x, up=(0, 1, 0)):
    x = unit(x)
    z = unit(np.cross(x, up))
    return np.stack([x, np.cross(z, x), z], 1)  # a frame with its first direction along x


def quat(R):
    q = sk.quat(R[None])[0]
    return [float(q[1]), float(q[2]), float(q[3]), float(q[0])]


def let_down(q, d):
    for k in ("pelvis", "footL", "footR", "handL", "handR"):
        if d and q.get(k) is not None:
            q[k] = (q[k][0], q[k][1] - d, q[k][2])
    return q


def through(H, S, L):  # from standing to the first moment, by way of the poses in between
    P = [(0.0, H)] + [(t, let_down(full(q), L["drop"])) for t, q in L["via"]] + [(1.0, S)]
    out = []
    for u in np.linspace(0, 1, L["lead"] + 1)[:-1]:
        i = max(j for j in range(len(P) - 1) if u >= P[j][0] - 1e-9)
        (a, A), (b, B) = P[i], P[i + 1]
        v = (u - a) / (b - a)
        if L["plant"] and i and i == len(P) - 2:
            q = blend(A, B, v, L["step"], arms=L["arms"])
            for x in "LR":
                q.pop("turns" + x, None)
                q.pop("arm" + x, None)
                q.update(
                    {
                        k + x: tuple(mix(A[k + x], B[k + x], soft(0, 1, v)))
                        for k in ("hand", "elbow", "fingers", "palm")
                    }
                )
            out.append(q)
            continue
        out.append(
            walk(A, B, v, L["steps"])
            if L["steps"] > 1 and len(P) == 2
            else blend(A, B, v, L["step"], arms=L["arms"])
        )
    return out


def poses(name, quick):
    L = LIFTS[name]
    n = L["n"]
    U = np.linspace(0, 1, n)
    S = [let_down(full(L["f"](float(u))), L["drop"]) for u in U]
    if quick:
        sp, floor = None, 0.0
    else:
        import sportpage as sp

        floor = sp.BODY.pose(HERO)[0][:, 1].min()
    H = full(HERO)
    H["pelvis"] = tuple(np.array(H["pelvis"]) - [0, floor, 0])
    for x in "LR":
        H["foot" + x] = tuple(np.array(H["foot" + x], float) - [0, floor, 0])
        H["hand" + x] = tuple(np.array(H["hand" + x]) - [0, floor, 0])
    return sp, through(H, S[0], L) + S, U, L


def clock(L):
    """Every sixtieth of a second: how far through the rep he is, what that part is called and which written step it belongs to."""
    u = 0.0
    W, B, S = [], [], []
    for what, sec, to, line in L["beats"]:
        t = len(W) / 60
        n = max(1, round(sec * 60))
        W += [u + (to - u) * soft(0, 1, (i + 1) / n) for i in range(n)]
        if what:
            B.append([round(t, 3), what])
        S.append([round(t, 3), line])
        u = to
    return W, B, S


def held(name, A, L):
    """Where each thing in his hands is in every moment: [x, y, z, turn as x y z w]."""
    out = [[] for _ in L["gear"]]
    for i, q in enumerate(A):
        R, J, _, m = sk.solve(q)
        g = m["grip"]
        u = max(0.0, (i - L["lead"]) / (L["n"] - 1))
        for k, G in enumerate(L["gear"]):
            a = G.get("at")
            if a in ("L", "R"):
                p, T = g[a][0], g[a][1]
            elif a == "both":
                p, T = (g["L"][0] + g["R"][0]) / 2, turned(g["L"][0] - g["R"][0])
            elif callable(a):
                p, T = a(
                    (i - L["lead"]) / L["lead"] if i < L["lead"] and G.get("from") == 0 else u, J, q, g
                )  # from=0: it moves while he gets ready too, u running from -1 to 0
            else:
                continue
            out[k].append(np.round([*p, *quat(np.asarray(T))], 4).tolist())
    return [
        {**{a: b for a, b in G.items() if a != "at"}, **({"path": o} if o else {})}
        for G, o in zip(L["gear"], out)
    ]


PARTS = {
    "whole": ("head", "hand", "fore", "upper", "pelvis", "thigh", "shank", "foot", "toes"),
    "thigh": ("head", "hand", "fore", "upper", "pelvis", "knee"),
    "waist": ("head", "hand", "fore", "upper", "pelvis"),
    "legs": ("pelvis", "thigh", "shank", "foot", "toes"),
}
ROUND = dict(
    head=13, hand=8, fore=7, upper=9, pelvis=15, thigh=11, shank=8, foot=6, toes=9, knee=9
)  # how far his body reaches round each joint


def framed(A, L, G, see):
    """What the camera must keep in the picture: [x, y, z, how far round it], over the whole rep. crop: "whole" | "thigh" (an arm or shoulder lift is seen from closer) | "waist" | "legs". bar: how much of a barbell to each side. also: other places."""
    P, crop = [], see.get("crop", "whole")
    n = L["lead"]
    T = sorted(
        {n, n + (len(A) - 1 - n) // 4, (n + len(A) - 1) // 2, n + 3 * (len(A) - 1 - n) // 4, len(A) - 1}
    )
    for i in T:
        J = sk.solve(A[i])[1]
        for k in PARTS[crop]:
            for j in [k] if k in J else [f"{k}.L", f"{k}.R"]:
                p = J[j] if k != "knee" else J["thigh" + j[4:]] * 0.45 + J["shank" + j[4:]] * 0.55
                P.append([*p, ROUND[k]])
                if k == "head":
                    u = unit(J["head"] - J["neck"])
                    P[-1] = [*(p + u * 14), 14]
        for g in G:
            if g["kind"] not in ("barbell", "dumbbell") or "path" not in g:
                continue
            q = g["path"][i]
            w = 11 if g["kind"] == "dumbbell" else 22
            x, y, z, s = q[3:]
            a = np.array([1 - 2 * (y * y + z * z), 2 * (x * y + z * s), 2 * (x * z - y * s)])  # along the bar
            P += (
                [[*q[:3], w]]
                if g["kind"] == "dumbbell"
                else [[*(np.array(q[:3]) + a * m * see.get("bar", 92)), w] for m in (-1, 1)]
            )
    return np.round(P + [list(p) for p in see.get("also", ())], 1).tolist()


def seen(A, L, G):
    S = dict(L["see"])
    V = {"ready": framed(A, L, G, S)}
    of = {}
    for m, o in S.get("of", {}).items():
        o = (
            dict(o)
            if isinstance(o, dict)
            else dict(zip(("yaw", "pitch"), o if isinstance(o, (list, tuple)) else [o]))
        )
        of[m] = [o.get("yaw", S["yaw"]), o.get("pitch", S["pitch"])]
        if set(o) - {"yaw", "pitch"}:
            V[m] = framed(A, L, G, {**S, **o})
    return {**S, "of": of, "fit": V}


def make(name, again=False):
    sp, A, U, L = poses(name, False)
    W, B, S = clock(L)
    hips = [np.round(sk.solve(q)[1]["pelvis"], 1).tolist() for q in A]
    far = {}
    for q in A[L["lead"] :]:
        for k, v in sk.solve(q)[3].items():
            if k != "grip" and v > 0.6:
                far[k] = max(far.get(k, 0), round(float(v), 1))
    if far:
        print(f"  {name}: cannot quite reach", far)
    G = held(name, A, L)
    E = dict(
        gym=True,
        ready=L["lead"],
        finish=len(A) - 1,
        warp=np.round(np.array(W) * (L["n"] - 1), 3).tolist(),
        hips=hips,
        beats=B,
        lines=S,
        loop=True,
        stepin=L["leadin"],
        see=seen(A, L, G),
        gear=G,
        **({"mat": L["see"]["mat"]} if "mat" in L["see"] else {}),
        **({"air": True} if L["air"] else {}),
        **({"sides": True} if L["sides"] else {}),
        **({"cues": L["cues"]} if L["cues"] else {}),
    )
    if again:
        f = sp.OUT / f"{name}.json"
        d = json.load(open(f))
        assert d["keys"] == len(A), "the poses changed: solve it again"
        d.update(E)
        json.dump(d, open(f, "w"))
        return print(name, "updated")
    X = sp.surface(A)
    X[0] = np.fromfile(sp.FIG / "stand_hero.v.bin", np.float32).reshape(-1, 3).astype(float)
    return sp.make(
        name, X, E, shades=L["shades"], **({"same": (L["lead"], len(A) - 1)} if W[-1] > 0.999 else {})
    )  # a rep that ends where it began (u = 1 is u = 0 again) must also have its plates where they began


def quick(name, folder, z=190):
    from PIL import Image, ImageDraw

    _, A, U, L = poses(name, True)
    G = held(name, A, L)
    pick = np.unique(
        np.r_[
            0, L["lead"] // 3, 2 * L["lead"] // 3, np.linspace(L["lead"], len(A) - 1, 6).round().astype(int)
        ]
    )
    o = Image.new("RGB", (z * len(pick), z * 3), "#101216")
    D = ImageDraw.Draw(o)
    yaw = L["see"]["yaw"]
    bones = [("pelvis", "chest"), ("chest", "neck"), ("neck", "head")] + [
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
        R, J, _, m = sk.solve(A[k])
        bad = {a: round(float(v), 1) for a, v in m.items() if a != "grip" and v > 0.6}
        for r, y in enumerate((yaw, 0, 90)):  # as the camera sees him, from the front, from his left
            e = np.array([np.cos(np.radians(y)), 0, -np.sin(np.radians(y))])
            c = lambda p: (z * (i + 0.5) + np.asarray(p) @ e * z / 260, z * (r + 0.9) - p[1] * z / 260)
            D.line([z * i + 4, z * (r + 0.9), z * (i + 1) - 4, z * (r + 0.9)], fill="#333")
            for g in L["gear"]:
                if g["kind"] == "bench":
                    a = np.radians(g.get("tilt", 0))
                    s = np.array(g["seat"], float)
                    D.line([c(s), c(s + np.array([0, np.sin(a), -np.cos(a)]) * 80)], fill="#777", width=4)
                if "bar" in g and g["kind"] == "frame":
                    D.line([c([-60, *g["bar"]]), c([60, *g["bar"]])], fill="#ddd", width=3)
            for a, b in bones:
                D.line(
                    [c(J[a]), c(J[b])],
                    fill="#ff8f8f" if a[-2:] == ".R" else "#8fc7ff" if a[-2:] == ".L" else "#fff",
                    width=3,
                )
            for g in G:
                if "path" not in g:
                    continue
                p = np.array(g["path"][k])
                x_, y_, z_, w_ = p[3:]
                ax = (
                    np.array([1 - 2 * (y_ * y_ + z_ * z_), 2 * (x_ * y_ + z_ * w_), 2 * (x_ * z_ - y_ * w_)])
                    if g["kind"] in ("barbell", "bar", "rope")
                    else np.array(
                        [2 * (x_ * z_ + y_ * w_), 2 * (y_ * z_ - x_ * w_), 1 - 2 * (x_ * x_ + y_ * y_)]
                    )
                )
                h = {"barbell": 100, "bar": 45}.get(g["kind"], 14)
                D.line([c(p[:3] - ax * h), c(p[:3] + ax * h)], fill="#ffe08a", width=3)
            if r == 0:
                D.text((z * i + 3, 3), f"{k}" + (f" {bad}" if bad else ""), fill="#f99" if bad else "#aaa")
    o.save(f"{folder}/l_{name}.jpg", quality=92)
    print(name, "sketched")


def everything():
    for f in FAMILIES:
        importlib.import_module(f)
    return LIFTS


def listed():  # tells the page which lifts can be played
    d = HERE.parent / "assets/poly/medium/moves"
    have = [n for n in LIFTS if (d / f"{n}.json").exists()]
    (HERE.parent.parent / "prototypes/studio/lifts.js").write_text(
        "// written by body/figure/lifts.py: every lift he can perform\nexport const GYM = new Set("
        + json.dumps(have)
        + ");\n",
        encoding="utf8",
        newline="\n",
    )


if __name__ == "__main__":
    sys.modules["lifts"] = sys.modules["__main__"]
    a = sys.argv[1:]
    everything()
    if a[:1] == ["list"]:
        print(*LIFTS)
    elif a[:1] == ["again"]:
        [make(n, True) for n in (a[1:] or LIFTS)]
    elif a[:1] == ["quick"]:
        [quick(n, a[1]) for n in (a[2:] or LIFTS)]
    else:
        [make(n) for n in (a or LIFTS)]
        listed()
