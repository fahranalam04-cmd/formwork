"""Run inside Blender: wraps the whole figure in one skin, then works out how strongly each bone pulls each point of it.
blender --background --factory-startup --python weigh.py -- <folder with figure.npz and bones.json>"""

import json, sys, pathlib, bpy, numpy as np

out = pathlib.Path(sys.argv[sys.argv.index("--") + 1])
d = np.load(out / "figure.npz")
bones = json.load(open(out / "bones.json"))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
to = lambda p: (p[0] / 100, -p[2] / 100, p[1] / 100)
me = bpy.data.meshes.new("body")
me.from_pydata([to(p) for p in d["V"].tolist()], [], d["F"].tolist())
me.update()
body = bpy.data.objects.new("body", me)
bpy.context.scene.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
m = body.modifiers.new("wrap", "REMESH")
m.mode = "VOXEL"
m.voxel_size = 0.0045
bpy.ops.object.modifier_apply(modifier="wrap")
# keep the outside only
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.separate(type="LOOSE")
bpy.ops.object.mode_set(mode="OBJECT")
parts = sorted([o for o in bpy.data.objects if o.type == "MESH"], key=lambda o: -len(o.data.vertices))
print("WRAP pieces", len(parts), [len(o.data.vertices) for o in parts[:4]])
body = parts[0]
for o in parts[1:]:
    bpy.data.objects.remove(o)
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
dm = body.modifiers.new("less", "DECIMATE")
dm.ratio = min(1, 90000 / max(len(body.data.polygons) * 2, 1))
bpy.ops.object.modifier_apply(modifier="less")
me = body.data
arm = bpy.data.objects.new("rig", bpy.data.armatures.new("rig"))
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (a, b, parent) in bones.items():
    e = arm.data.edit_bones.new(name)
    e.head, e.tail = to(a), to(b)
for name, (a, b, parent) in bones.items():
    if parent:
        arm.data.edit_bones[name].parent = arm.data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
body.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
names = list(bones)
W = np.zeros((len(me.vertices), len(names)), np.float32)
index = {g.index: names.index(g.name) for g in body.vertex_groups if g.name in names}
for v in me.vertices:
    for g in v.groups:
        if g.group in index:
            W[v.index, index[g.group]] = g.weight
P = np.array([(v.co.x * 100, v.co.z * 100, -v.co.y * 100) for v in me.vertices], np.float32)
np.savez_compressed(out / "wrap.npz", W=W, P=P)
print(
    "WEIGHTS points",
    len(P),
    "with none:",
    int((W.sum(1) < 1e-3).sum()),
    "bones used:",
    int((W.sum(0) > 0).sum()),
    "of",
    len(names),
)
