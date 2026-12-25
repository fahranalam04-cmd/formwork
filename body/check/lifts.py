"""What must be true of every lift, on top of what sports.py checks: python sports.py dumbbell-curl back-squat ...
Weights stay out of his body, a bar stays level, planted feet and hands stay put, and he really stands, hangs or lies on something."""

import json, pathlib, numpy as np

turn = lambda q: np.array(
    [
        [1 - 2 * (q[1] ** 2 + q[2] ** 2), 2 * (q[0] * q[1] - q[2] * q[3]), 2 * (q[0] * q[2] + q[1] * q[3])],
        [2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] ** 2 + q[2] ** 2), 2 * (q[1] * q[2] - q[0] * q[3])],
        [2 * (q[0] * q[2] - q[1] * q[3]), 2 * (q[1] * q[2] + q[0] * q[3]), 1 - 2 * (q[0] ** 2 + q[1] ** 2)],
    ]
)


def seen(
    x, yaw, pitch, z, s, rng, n=45
):  # square centimetres of this muscle the camera can see, with the rest of him in the way
    a, p = np.radians(yaw), np.radians(pitch)
    c = np.array([np.sin(a) * np.cos(p), np.sin(p), np.cos(a) * np.cos(p)])
    A, e, f = x[s.TRI[:, 0]], x[s.TRI[:, 1]] - x[s.TRI[:, 0]], x[s.TRI[:, 2]] - x[s.TRI[:, 0]]
    h = np.cross(c, f)
    k = (e * h).sum(1)
    ok = np.abs(k) > 1e-9
    A, e, f, h, k = A[ok], e[ok], f[ok], h[ok], k[ok]
    T = s.TR[s.Z == s.N.index(z)]
    face = np.cross(x[T[:, 1]] - x[T[:, 0]], x[T[:, 2]] - x[T[:, 0]]) / 2 @ c
    F = np.where(face > 0.02)[0]
    free = 0
    if not len(F):
        return 0.0
    for t in rng.choice(F, n, p=face[F] / face[F].sum()):
        w = x[T[t]].mean(0) + c * 0.8 - A
        u = (w * h).sum(1) / k
        g = np.cross(w, e)
        v = (g @ c) / k
        far = (f * g).sum(1) / k
        free += not ((u >= 0) & (v >= 0) & (u + v <= 1) & (far > 0)).any()
    return face[F].sum() * free / n


UNDER = {
    ("plank", "abs"): 0.1
}  # {(lift, muscle): smallest part}   for a muscle nobody could film better: his stomach faces the floor, so 19% is the most any camera can see, and that one stands right in front of his head and makes a spider of him


def shown(
    name, X, d, s
):  # opened from a muscle this lift trains, that muscle can be seen: at least a fifth of the most one could ever see of it
    main = json.load(
        open(
            pathlib.Path(__file__).resolve().parents[2] / "prototypes/explorer/content.json", encoding="utf8"
        )
    )["muscles"]
    main = [m for m in main if name in main[m]["exercises"][:6]]
    bad = []
    rng = np.random.default_rng(1)
    see = d["see"]
    for z in main:
        if z not in s.N:
            continue
        yaw, pitch = (list(np.atleast_1d(see.get("of", {}).get(z, see["yaw"]))) + [see["pitch"]])[:2]
        most = max(seen(s.S0, a, 5, z, s, rng) for a in (0, 90, 180))
        got = (
            np.mean(
                [
                    seen(X[i], yaw, pitch, z, s, rng)
                    for i in np.unique(np.linspace(d["ready"], len(X) - 1, 4).round().astype(int))
                ]
            )
            / most
        )
        if got < UNDER.get((name, z), 0.2):
            bad.append(f"opened from {z}, only {got:.0%} of it can be seen (camera {yaw:g}/{pitch:g})")
    return bad


def check(X, d):
    bad = []
    a, rep = d["ready"], range(d["ready"], len(X))
    paths = [(g, np.array(g["path"])) for g in d["gear"] if "path" in g]
    hands = [p[:, :3] for g, p in paths if g["kind"] in ("dumbbell", "handle", "cable")]
    for g, p in paths:
        for i in rep:
            x = X[i]
            R = turn(p[i, 3:])
            q = (x - p[i, :3]) @ R  # seen from the weight itself
            if g["kind"] == "barbell":
                tilt = np.degrees(np.arcsin(np.clip(R[1, 0], -1, 1)))
                if abs(tilt) > 2:
                    bad.append(f"the bar tips {tilt:.0f} degrees at moment {i}")
                    break
                r = np.hypot(q[:, 1], q[:, 2])
                far = np.abs(q[:, 0])
                k = (r < 0.4) & (far < 62) & (far < g.get("free", 14))
                disc = (r < 22) & (far > 68.5) & (far < 82)
                if k.sum() > 2:
                    bad.append(f"the bar goes through his body at moment {i}")
                    break
                if disc.any():
                    bad.append(f"a plate goes through him at moment {i}")
                    break
                if p[i, 1] < 22:
                    bad.append(f"the plates are {22.5 - p[i, 1]:.0f} cm under the floor at moment {i}")
                    break
            if g["kind"] == "dumbbell":
                r = np.hypot(q[:, 0], q[:, 1])
                z = np.abs(q[:, 2])
                inside = (r < 4.6) & (z > 7) & (z < 12.5)
                n = int(inside.sum())
                if n > 6:
                    bad.append(f"a dumbbell goes into him at moment {i} ({n} points)")
                    break
                if (p[i, :3] - np.abs(R[:, 2]) * 13)[1] < 0:
                    bad.append(f"a dumbbell is under the floor at moment {i}")
                    break
    for g in d["gear"]:
        if g["kind"] == "bench":  # he lies on the pad, not in it
            s = np.array(g["seat"], float)
            t = np.radians(g.get("tilt", 0))
            n = np.array([0, np.cos(t), np.sin(t)])
            w = np.array([0, np.sin(t), -np.cos(t)])
            for i in rep:
                v = X[i] - s
                h, l = v @ n, v @ w
                on = (np.abs(v[:, 0]) < 13) & (l > 2) & (l < g.get("back", 84) - 2) & (h > -9)
                deep = -h[on].min() if on.any() else 0
                if deep > 3.3:
                    bad.append(f"he sinks {deep:.1f} cm into the bench at moment {i}")
                    break
                if not on.any():
                    bad.append(f"he is not on the bench at moment {i}")
                    break
                if h[on].min() > 0.6:
                    bad.append(f"he hovers {h[on].min():.1f} cm above the bench at moment {i}")
                    break
        if (
            g["kind"] == "flatbench"
        ):  # no part of him sinks into it, on the way in or in the rep, and in the rep he rests on it
            c = np.array(g["place"], float)
            hx, hz = (
                (g["wide"] / 2, g["long"] / 2) if g.get("along") == "z" else (g["long"] / 2, g["wide"] / 2)
            )
            gap = []
            for i in range(len(X)):
                v = X[i] - c
                on = (np.abs(v[:, 0]) < hx - 1) & (np.abs(v[:, 2]) < hz - 1) & (v[:, 1] > -9)
                h = v[on, 1].min() if on.any() else 99
                if h < -3.3:
                    bad.append(f"he sinks {-h:.1f} cm into the bench at moment {i}")
                    break
                if i in rep:
                    gap.append(h)
            if gap and max(gap) > 0.6:
                bad.append(
                    f"he hovers {max(gap):.1f} cm above the bench at moment {rep[0] + int(np.argmax(gap))}"
                )
        if g["kind"] in ("machine", "seat") and not isinstance(
            g.get("height", g.get("seat")), (list, type(None))
        ):  # he sits on the seat: not above it, not deep in it
            top = g.get("height", g.get("seat"))
            hips = np.array(d["hips"])
            gap = []
            for i in rep:
                x = X[i]
                h = hips[min(i, len(hips) - 1)]
                gap.append(x[(np.abs(x[:, 0]) < 13) & (np.abs(x[:, 2] - h[2]) < 9), 1].min() - top)
            if max(gap) > 0.6:
                bad.append(f"he hovers {max(gap):.1f} cm above the seat at moment {a + int(np.argmax(gap))}")
            if min(gap) < -3.2:
                bad.append(f"he sinks {-min(gap):.1f} cm into the seat at moment {a + int(np.argmin(gap))}")
    if not any(
        g["kind"] in ("frame", "bench", "seat", "machine", "pad", "step", "calfblock") for g in d["gear"]
    ) and not d.get("air"):
        low = X[a:, :, 1].min(1)
        if low.max() > 1.6:
            bad.append(f"he floats {low.max():.1f} cm off the floor at moment {a + int(low.argmax())}")
    for g in d["gear"]:
        if g["kind"] in ("step", "calfblock") and not d.get(
            "air"
        ):  # what he stands on is under his soles, not near them
            top = g["size"][1]
            low = X[a:, :, 1].min(1)
            if (low - top).max() > 1.6:
                bad.append(
                    f"he floats {(low - top).max():.1f} cm above what he stands on at moment {a + int((low - top).argmax())}"
                )
    step = max(np.quantile(np.linalg.norm(X[i + 1] - X[i], axis=1), 0.999) for i in list(rep)[:-1])
    if step > 24:
        bad.append(f"moments are {step:.0f} cm apart: give this lift more of them (n)")
    return bad
