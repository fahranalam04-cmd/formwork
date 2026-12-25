"""Turns a recording of a real person into poses for our figure. He keeps his own bone lengths and takes the recorded person's turns, stance and timing.
clip(path) reads .amc (with its .asf) or .bvh -> Clip: where each joint is (cm, +y up) and how far each bone has turned from standing straight, facing +z, arms out to the sides."""

import re, pathlib, numpy as np
from scipy.spatial.transform import Rotation as Rot

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
ax = lambda d, a: Rot.from_rotvec(np.radians(a)[..., None] * np.eye(3)[d]).as_matrix()


class Clip:
    """P[name]: (frames, 3) joint places. G[name]: (frames, 3, 3) bone turns since standing. names: pelvis chest neck head, and with .L/.R clav shoulder elbow wrist hand hip knee ankle ball"""

    def __init__(s, P, G, fps):
        s.P, s.G, s.fps, s.n = P, G, fps, len(next(iter(P.values())))

    def cut(s, a, b):
        return Clip({k: v[a:b] for k, v in s.P.items()}, {k: v[a:b] for k, v in s.G.items()}, s.fps)

    def smooth(s, hz=12, **own):
        if s.fps <= hz * 2.2:
            return s
        from scipy.signal import butter, sosfiltfilt  # slow to load, and only recordings need it

        f = lambda x, h: sosfiltfilt(butter(2, h, fs=s.fps, output="sos"), x, axis=0, padlen=min(30, s.n - 2))
        P = {k: f(v, own.get(k.split(".")[0], hz)) for k, v in s.P.items()}
        G = {}
        for k, v in s.G.items():
            u, _, w = np.linalg.svd(f(v.reshape(s.n, 9), own.get(k.split(".")[0], hz)).reshape(-1, 3, 3))
            G[k] = u @ w
        return Clip(P, G, s.fps)

    def face(
        s, yaw, at=0
    ):  # turn the whole recording about the upright so that at frame `at` the hips look towards yaw (0 = +z, 90 = +x)
        h = unit(s.P["hip.L"][at] - s.P["hip.R"][at])
        now = np.degrees(np.arctan2(-h[2], h[0]))
        R = ax(1, np.array(yaw - now))
        return s.spin(R)

    def spin(s, R):
        return Clip({k: v @ R.T for k, v in s.P.items()}, {k: R @ v for k, v in s.G.items()}, s.fps)

    def flip(s):  # the same movement by a left-hander
        o = lambda k: k[:-1] + {"L": "R", "R": "L"}[k[-1]] if k[-2:] in (".L", ".R") else k
        M = np.diag([-1.0, 1, 1])
        return Clip(
            {o(k): v * [-1, 1, 1] for k, v in s.P.items()}, {o(k): M @ v @ M for k, v in s.G.items()}, s.fps
        )


def asf(path):
    t = pathlib.Path(path).read_text(errors="replace")
    k = float(re.search(r"length\s+([\d.]+)", t)[1])
    B = {}
    for b in re.findall(r"begin\s+(.*?)\s+end", t[t.index(":bonedata") : t.index(":hierarchy")], re.S):
        g = lambda q, n: [
            float(x) for x in re.search(rf"^\s*{q}\s+((?:[-\d.eE+]+\s*){{{n}}})", b, re.M)[1].split()[:n]
        ]
        d = re.search(r"dof\s+([^\n]+)", b)
        B[re.search(r"name\s+(\S+)", b)[1]] = dict(
            d=np.array(g("direction", 3)),
            l=g("length", 1)[0],
            a=np.array(g("axis", 3)),
            dof=d[1].split() if d else [],
        )
    H = {}
    [
        H.__setitem__(c, w[0])
        for w in (l.split() for l in t[t.index(":hierarchy") :].splitlines())
        if len(w) > 1 and w[0] != ":hierarchy"
        for c in w[1:]
    ]
    return B, H, 2.54 / k


def amc(path, skel, fps=120):
    B, H, k = asf(skel)
    F, cur = [], None
    for l in pathlib.Path(path).read_text(errors="replace").splitlines():
        w = l.split()
        if not w or w[0][0] in "#:":
            continue
        if len(w) == 1 and w[0].isdigit():
            cur = {}
            F.append(cur)
        else:
            cur[w[0]] = [float(x) for x in w[1:]]
    n = len(F)
    e = lambda a: ax(2, a[:, 2]) @ ax(1, a[:, 1]) @ ax(0, a[:, 0])
    r = np.array([f["root"] for f in F])
    G = {"root": e(r[:, 3:])}
    P = {"root": r[:, :3] * k}

    def walk(b):
        if b in G:
            return
        p = H[b]
        walk(p)
        q = B[b]
        m = np.zeros((n, 3))
        v = np.array([f.get(b, [0] * len(q["dof"])) for f in F]).reshape(n, -1)
        for i, d in enumerate(q["dof"]):
            if d in ("rx", "ry", "rz"):
                m[:, "xyz".index(d[1])] = v[:, i]
        C = e(q["a"][None])[0]
        G[b] = G[p] @ (C @ e(m) @ C.T)
        P[b] = P[p] + G[b] @ (q["d"] * q["l"] * k)

    for b in B:
        walk(b)
    S = lambda s: dict(
        zip(
            (
                f"clav.{s}",
                f"shoulder.{s}",
                f"elbow.{s}",
                f"wrist.{s}",
                f"hand.{s}",
                f"hip.{s}",
                f"knee.{s}",
                f"ankle.{s}",
                f"ball.{s}",
            ),
            (
                P["thorax"],
                *(
                    P[s.lower() + x]
                    for x in ("clavicle", "humerus", "radius", "hand", "hipjoint", "femur", "tibia", "foot")
                ),
            ),
        )
    )
    g = lambda s: {
        f"{o}.{s}": G[s.lower() + i]
        for o, i in (
            ("clav", "clavicle"),
            ("upper", "humerus"),
            ("fore", "radius"),
            ("hand", "hand"),
            ("thigh", "femur"),
            ("shank", "tibia"),
            ("foot", "foot"),
        )
    }
    return Clip(
        {
            "pelvis": P["root"],
            "chest": P["upperback"],
            "neck": P["lowerneck"],
            "head": P["head"],
            **S("L"),
            **S("R"),
        },
        {"pelvis": G["root"], "chest": G["thorax"], "head": G["head"], **g("L"), **g("R")},
        fps,
    )


def bvh(
    path, names, unit_cm=1.0, up="y"
):  # names: which of the file's joints is each of ours. A joint called "x>" means the end of the bone x
    t = pathlib.Path(path).read_text(errors="replace").replace("\r", "")
    h, m = t.split("MOTION")
    J, st, ch, last = [], [], 0, None
    for l in h.splitlines():
        w = l.split()
        if not w:
            continue
        if w[0] in ("ROOT", "JOINT", "End"):
            last = dict(
                name=w[1] if w[0] != "End" else st[-1]["name"] + ">",
                par=st[-1]["i"] if st else -1,
                i=len(J),
                ch=[],
                c0=ch,
            )
            J.append(last)
        elif w[0] == "{":
            st.append(last)
        elif w[0] == "}":
            st.pop()
        elif w[0] == "OFFSET":
            last["o"] = np.array([float(x) for x in w[1:4]])
        elif w[0] == "CHANNELS":
            last["ch"] = w[2:]
            last["c0"] = ch
            ch += int(w[1])
    L = m.strip().splitlines()
    dt = float(L[1].split()[-1])
    D = np.array([[float(x) for x in l.split()] for l in L[2:] if l.strip()])
    n = len(D)
    G, P = [], []
    for j in J:
        R = np.broadcast_to(np.eye(3), (n, 3, 3))
        o = np.broadcast_to(j["o"], (n, 3)).copy()
        for i, c in enumerate(j["ch"]):
            v = D[:, j["c0"] + i]
            if c.endswith("position"):
                o[:, "XYZ".index(c[0])] = v + (0 if j["par"] < 0 else 0)
            else:
                R = R @ ax("XYZ".index(c[0]), v)
        if j["par"] < 0:
            G.append(R)
            P.append(o)
        else:
            G.append(G[j["par"]] @ R)
            P.append(P[j["par"]] + np.einsum("nab,nb->na", G[j["par"]], o))
    at = {j["name"]: j["i"] for j in J}
    return Clip(
        {k: P[at[v]] * unit_cm for k, v in names["P"].items()},
        {k: G[at[v]] for k, v in names["G"].items()},
        1 / dt,
    )


def suit(
    path,
):  # MultiSenseBadminton: 21 joints of a motion suit, places in cm and each joint's own turn (w, x, y, z)
    z = np.load(path)
    P = z["global_position"].reshape(-1, 21, 3).astype(float)
    Q = z["quaternion"].reshape(-1, 21, 4)[..., [1, 2, 3, 0]].astype(float)
    t = z["time_s"]
    par = [-1, 0, 1, 2, 0, 4, 5, 0, 7, 8, 9, 10, 11, 9, 13, 14, 15, 9, 17, 18, 19]
    G = []
    for j in range(21):
        R = Rot.from_quat(Q[:, j]).as_matrix()
        G.append(R if par[j] < 0 else G[par[j]] @ R)
    N = {
        "pelvis": 0,
        "chest": 9,
        "neck": 10,
        "head": 12,
        "clav.R": 13,
        "shoulder.R": 14,
        "elbow.R": 15,
        "wrist.R": 16,
        "clav.L": 17,
        "shoulder.L": 18,
        "elbow.L": 19,
        "wrist.L": 20,
        "hip.R": 1,
        "knee.R": 2,
        "ankle.R": 3,
        "hip.L": 4,
        "knee.L": 5,
        "ankle.L": 6,
    }
    C = {k: P[:, j] for k, j in N.items()}
    for s, h, f, g in (("L", 20, 6, 1), ("R", 16, 3, -1)):
        C[f"hand.{s}"] = P[:, h] + G[h] @ np.array([8.0 * g, 0, 0])
        C[f"ball.{s}"] = P[:, f] + G[f] @ np.array([0, -4.0, 13.0])
    return Clip(
        C,
        {
            "pelvis": G[0],
            "chest": G[9],
            "head": G[12],
            **{
                f"{n}.{s}": G[j]
                for s, L in (("R", (13, 14, 15, 16, 1, 2, 3)), ("L", (17, 18, 19, 20, 4, 5, 6)))
                for n, j in zip(("clav", "upper", "fore", "hand", "thigh", "shank", "foot"), L)
            },
        },
        1 / np.median(np.diff(t)),
    ), t


def sticks(c, frames, path, yaws=(0, 90), size=230):  # a quick look at a recording
    from PIL import Image, ImageDraw

    o = Image.new("RGB", (size * len(frames), size * len(yaws)), "#101216")
    d_ = ImageDraw.Draw(o)
    L = (
        [("pelvis", "chest"), ("chest", "neck"), ("neck", "head")]
        + [
            (f"{a}.{s}", f"{b}.{s}")
            for s in "LR"
            for a, b in (
                ("clav", "shoulder"),
                ("shoulder", "elbow"),
                ("elbow", "wrist"),
                ("wrist", "hand"),
                ("hip", "knee"),
                ("knee", "ankle"),
                ("ankle", "ball"),
            )
        ]
        + [("hip.L", "hip.R"), ("clav.L", "clav.R")]
    )
    mid = c.P["pelvis"][frames].mean(0)
    for r, y in enumerate(yaws):
        a = np.radians(y)
        e = np.array([np.cos(a), 0, -np.sin(a)])
        for i, f in enumerate(frames):
            q = lambda k: (
                size * (i + 0.5) + (c.P[k][int(f)] - mid) @ e * size / 260,
                size * (r + 0.93) - c.P[k][int(f)][1] * size / 260,
            )
            for u, v in L:
                d_.line(
                    [q(u), q(v)],
                    fill="#ff8f8f" if u.endswith("R") else "#8fc7ff" if u.endswith("L") else "#ffffff",
                    width=3,
                )
    o.save(path)


# ---- onto our figure
import rig
from rig import sk

BO = sk.BONES
J = sk.J
HIP = (BO["thigh.L"][0] + BO["thigh.R"][0]) / 2
LEG = np.linalg.norm(BO["shank.L"][0] - BO["thigh.L"][0]) + np.linalg.norm(BO["foot.L"][0] - BO["shank.L"][0])
d = lambda R: (
    np.degrees(-np.arcsin(np.clip(R[1, 2], -1, 1))),
    np.degrees(np.arctan2(R[0, 2], R[2, 2])),
    np.degrees(np.arctan2(R[1, 0], R[1, 1])),
)  # the same three turns skeleton.euler takes
root = lambda R, k: Rot.from_rotvec(Rot.from_matrix(R).as_rotvec() / k).as_matrix()


def specs(c, frames, floor=None, grip=0.5, neck=1.0, shrug=0.30):
    """One pose dictionary (skeleton.py) for each of these moments (fractions of a frame allowed)."""
    leg = np.median(
        np.linalg.norm(c.P["knee.L"] - c.P["hip.L"], axis=1)
        + np.linalg.norm(c.P["ankle.L"] - c.P["knee.L"], axis=1)
    )
    k = LEG / leg
    low = {s: np.quantile(c.P[f"ankle.{s}"][:, 1], 0.04) if floor is None else floor for s in "LR"}
    flat = {s: c.P[f"ball.{s}"] - c.P[f"ankle.{s}"] for s in "LR"}
    on = {s: c.P[f"ankle.{s}"][:, 1] < low[s] + 2.5 for s in "LR"}
    tip = {s: np.median(np.degrees(np.arcsin(np.clip(-unit(flat[s])[:, 1], -1, 1)))[on[s]]) for s in "LR"}
    out = []
    ankle = BO["foot.L"][0][1]
    mid = np.array(getattr(c, "centre", (c.P["ankle.L"][0] + c.P["ankle.R"][0]) / 2), float) * k
    mid[1] = 0
    free = getattr(c, "free", False)
    out0 = {}
    if free:  # the natural outward turn of each foot, against the axis it hinges on
        for s in "LR":
            h = np.degrees(np.unwrap(np.arctan2(-c.G[f"foot.{s}"][:, 2, 0], c.G[f"foot.{s}"][:, 0, 0])))
            w = np.degrees(np.arctan2(flat[s][:, 0], flat[s][:, 2]))
            out0[s] = np.median(((w - h + 180) % 360 - 180)[on[s]])
    for f in frames:
        i = min(int(f), c.n - 2)
        t = f - i
        p = {a: v[i] * (1 - t) + v[i + 1] * t for a, v in c.P.items()}
        g = {a: sk.slerp(v[i], v[i + 1], t) if t > 1e-3 else v[i] for a, v in c.G.items()}
        lo = (low["L"] + low["R"]) / 2
        put = lambda v: np.array(v) * k - mid - [0, lo * k - ankle, 0]
        s = {}
        Rp, Rc, Rh = g["pelvis"], g["chest"], g["head"]
        s["tilt"] = d(Rp)
        s["spine"] = tuple(3 * np.array(d(root(Rp.T @ Rc, 3))))
        s["neck"] = tuple(2 * neck * np.array(d(root(Rc.T @ Rh, 2))))
        hips = put((p["hip.L"] + p["hip.R"]) / 2)
        s["pelvis"] = tuple(hips - Rp @ (HIP - J["pelvis"]) - J["pelvis"])
        for x, sg in (("L", 1), ("R", -1)):
            up, fo = unit(p[f"elbow.{x}"] - p[f"shoulder.{x}"]), unit(p[f"wrist.{x}"] - p[f"elbow.{x}"])
            v = Rc.T @ (p[f"shoulder.{x}"] - p[f"clav.{x}"])
            v0 = c.rest.get(x) if hasattr(c, "rest") else None
            el = np.degrees(np.arcsin(np.clip((Rc.T @ up)[1], -1, 1)))
            a = np.degrees([np.arctan2(v[1], abs(v[0])), np.arctan2(v[2], abs(v[0]))]) - (
                np.degrees([np.arctan2(v0[1], abs(v0[0])), np.arctan2(v0[2], abs(v0[0]))])
                if v0 is not None
                else 0
            )
            s["clav" + x] = (
                float(np.clip(a[0], -8, 26) + shrug * max(0, el + 5)),
                float(np.clip(a[1], -22, 26)),
            )
            hinge = np.cross(up, fo)
            s["arm" + x] = (tuple(up), tuple(fo))
            hand = g[f"hand.{x}"]
            b = (
                unit(p[f"elbow.{x}"] - (p[f"shoulder.{x}"] + p[f"wrist.{x}"]) / 2)
                if np.linalg.norm(hinge) > 0.12
                else g[f"upper.{x}"] @ np.array([0, 0, -1.0])
            )
            s["elbow" + x] = tuple(b)
            s["fingers" + x] = tuple(hand @ np.array([sg, 0, 0]))
            s["palm" + x] = tuple(hand @ np.array([0, -1, 0]))
            s["grip" + x] = grip if np.isscalar(grip) else grip[x]
            q = put(p[f"ankle.{x}"])
            q[1] = max(q[1] + (lo - low[x]) * k, ankle - 0.5)
            s["foot" + x] = tuple(q)
            fwd = unit(p[f"ball.{x}"] - p[f"ankle.{x}"])
            pitch = np.degrees(np.arcsin(np.clip(-fwd[1], -1, 1))) - tip[x]
            s["toe" + x] = (float(pitch), float(sg * np.degrees(np.arctan2(fwd[0], fwd[2]))))
            if free:
                h = np.degrees(np.arctan2(-g[f"foot.{x}"][2, 0], g[f"foot.{x}"][0, 0])) + out0[x]
                a_ = np.radians(h)
                pitch = np.degrees(np.arctan2(-fwd[1], fwd @ np.array([np.sin(a_), 0, np.cos(a_)])))
                pitch = pitch + 360 if pitch < -100 else pitch
                pitch = min(pitch - tip[x], 150)
                s["toe" + x] = (float(pitch), float(sg * h))
                q = np.array(q)
            kn = p[f"knee.{x}"] - (p[f"hip.{x}"] + p[f"ankle.{x}"]) / 2
            line = unit(p[f"ankle.{x}"] - p[f"hip.{x}"])
            kn = kn - line * (kn @ line)
            flatf = np.array([fwd[0], 0, fwd[2]]) if not free else np.array([np.sin(a_), 0, np.cos(a_)])
            w = np.clip(np.linalg.norm(kn) / (0.10 * leg), 0, 1)
            s["knee" + x] = tuple(unit(w * unit(kn) + (1 - w) * unit(flatf)))
        s["hold"] = 0
        s["flex"] = {}
        out.append(s)
    return out
