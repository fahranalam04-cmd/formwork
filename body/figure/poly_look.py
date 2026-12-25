"""blender -b -P poly_look.py -- <out folder> <muscle or none> <size[:pose]> ...   pictures of the faceted figure in the site's light"""

import bpy, sys, json, pathlib, numpy as np
from mathutils import Vector

FIG = pathlib.Path(__file__).resolve().parents[1] / "assets/figure"
K = json.load(open(FIG / "kinds.json"))
a = sys.argv[sys.argv.index("--") + 1 :]
OUT, LIT, JOBS = a[0], a[1], a[2:]


def whole(size, pose=None):  # -> points, facets, muscle of each facet (-1: head, hands, feet)
    if pose:
        z = np.load(FIG / f"polypose_{size}_{pose}.npz", allow_pickle=True)
        return z["V"].astype(float), z["F"], z["kind"]
    z = np.load(FIG / f"poly_{size}_all.npz", allow_pickle=True)
    return z["V"].astype(float), z["F"], z["kind"]


bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
M = bpy.data.materials.new("m")
M.use_nodes = True
N = M.node_tree
b = N.nodes["Principled BSDF"]
b.inputs["Roughness"].default_value = 0.42
at = N.nodes.new("ShaderNodeAttribute")
at.attribute_name = "tone"
N.links.new(at.outputs["Color"], b.inputs["Base Color"])


def add(name, V, F, kind):
    m = bpy.data.meshes.new(name)
    m.from_pydata(
        np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).__truediv__(100).tolist(),
        [],
        [list(map(int, q)) for q in F],
    )
    m.update()
    r = np.random.default_rng(3)
    n = len(F) // 2
    v = r.uniform(0.93, 1.08, len(F))
    tone = np.random.default_rng(11).uniform(0.80, 1.25, len(K) + 2)
    v = v * tone[np.asarray(kind, int)]
    lit = np.isin(kind, [K.index(q) for q in LIT.split("+") if q in K])
    c = np.where(
        lit[:, None],
        np.array([0.74, 0.76, 0.78]) * np.clip(v, 0.90, 1.06)[:, None],
        np.array([0.050, 0.055, 0.064]) * v[:, None],
    )
    c[np.asarray(kind) == -2] = 0.004
    g = np.load(FIG / f"poly_{name.split(':')[0]}_all.npz", allow_pickle=True)["group"] % 20
    c[(g >= 10) & (np.asarray(kind) >= 0) & ~lit] *= 0.45
    c = np.c_[c, np.ones(len(c))]
    q = m.attributes.new("tone", "FLOAT_COLOR", "FACE")
    q.data.foreach_set("color", c.astype(np.float32).ravel())
    m.materials.append(M)
    o = bpy.data.objects.new(name, m)
    S.collection.objects.link(o)
    w = o.modifiers.new("b", "BEVEL")
    w.width = 0.0011
    w.segments = 1
    w.limit_method = "ANGLE"
    w.angle_limit = 0.12
    return o


w = bpy.data.worlds.new("w")
S.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.007, 0.009, 0.013, 1)


def lamp(p, t, s, e, c=(1, 1, 1)):
    l = bpy.data.lights.new("l", "AREA")
    l.size = s
    l.energy = e
    l.color = c
    o = bpy.data.objects.new("l", l)
    o.location = p
    o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    return o


cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
S.collection.objects.link(cam)
S.camera = cam
cam.data.lens = 85
S.render.engine = "BLENDER_EEVEE"
S.render.resolution_x, S.render.resolution_y = 640, 1080
S.view_settings.view_transform = "AgX"
O = {j: add(j, *whole(*j.split(":"))) for j in JOBS}
for j, o in O.items():
    for q in O.values():
        q.hide_render = q is not o
    for view, s in (("front", 1), ("back", -1)):
        if ":" in j and view == "front":
            continue
        L = [
            lamp((-1.7 * s, -2.1 * s, 2.8), (0, 0, 1.2), 0.8, 175),
            lamp((1.7 * s, 1.5 * s, 2.0), (0, 0, 1.2), 0.6, 105, (0.80, 0.88, 1)),
            lamp((-1.8 * s, 1.4 * s, 1.5), (0, 0, 1.0), 0.6, 70, (0.80, 0.88, 1)),
        ]
        cam.location = (1.05 * s, -4.75 * s, 1.25)
        cam.rotation_euler = (
            (Vector((0, 0, 0.96 if ":" not in j else 1.32)) - cam.location)
            .to_track_quat("-Z", "Y")
            .to_euler()
        )
        S.render.filepath = f"{OUT}/{j.replace(':', '_')}_{view}.png"
        bpy.ops.render.render(write_still=True)
        [bpy.data.objects.remove(l) for l in L]
