# reads the muscle figure (87 separate pieces) into one table: which piece, where it is, how big
import json, struct, sys, numpy as np


def load(path="../assets/candidates/c14/model.glb"):
    d = open(path, "rb").read()
    n = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20 : 20 + n].decode("utf-8", "replace"))
    B = d[28 + n :]

    def acc(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        t = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        w = np.dtype(t).itemsize * c
        s = v.get("byteStride") or w
        return np.lib.stride_tricks.as_strided(
            np.frombuffer(B, t, count=(s * (a["count"] - 1) + w) // np.dtype(t).itemsize, offset=o),
            (a["count"], c),
            (s, np.dtype(t).itemsize),
        ).copy()

    parts = []

    def walk(i, M):
        o = j["nodes"][i]
        m = np.eye(4)
        if "matrix" in o:
            m = np.array(o["matrix"]).reshape(4, 4).T
        else:
            if "scale" in o:
                m = np.diag(list(o["scale"]) + [1.0])
            if "rotation" in o:
                x, y, z, w = o["rotation"]
                R = np.eye(4)
                R[:3, :3] = [
                    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
                ]
                m = R @ m
            if "translation" in o:
                T = np.eye(4)
                T[:3, 3] = o["translation"]
                m = T @ m
        M = M @ m
        if "mesh" in o:
            for p in j["meshes"][o["mesh"]]["primitives"]:
                v = acc(p["attributes"]["POSITION"]).astype(float)
                parts.append(
                    (
                        v @ M[:3, :3].T + M[:3, 3],
                        acc(p["indices"]).reshape(-1, 3).astype(int)
                        if "indices" in p
                        else np.arange(len(v)).reshape(-1, 3),
                    )
                )
        for c in o.get("children", []):
            walk(c, M)

    for r in j["scenes"][j.get("scene", 0)]["nodes"]:
        walk(r, np.eye(4))
    A = np.concatenate([v for v, _ in parts])
    lo, hi = A.min(0), A.max(0)
    k = 180 / (hi[1] - lo[1])
    c = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    return [((v - c) * k, f) for v, f in parts]


if __name__ == "__main__":
    for i, (v, f) in enumerate(load()):
        c = v.mean(0)
        s = np.ptp(v, 0)
        print(
            f"{i:2d} v{len(v):6d} f{len(f):6d}  mid {c[0]:6.1f}{c[1]:7.1f}{c[2]:6.1f}  size {s[0]:5.1f}{s[1]:6.1f}{s[2]:6.1f}"
        )
