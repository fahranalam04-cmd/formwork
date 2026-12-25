"""Tennis recordings (OptiTrack .bvh, metres or cm, 100 frames a second) into our own joint names."""

import mocap as mc
from sports_moves import RAW

N = {"pelvis": "Hips", "chest": "Chest", "neck": "Neck", "head": "Head"}
G = {"pelvis": "Hips", "chest": "Chest", "head": "Head"}
for s, w in (("L", "Left"), ("R", "Right")):
    N.update(
        {
            f"clav.{s}": w + "Collar",
            f"shoulder.{s}": w + "Shoulder",
            f"elbow.{s}": w + "Elbow",
            f"wrist.{s}": w + "Wrist",
            f"hand.{s}": w + "Wrist>",
            f"hip.{s}": w + "Hip",
            f"knee.{s}": w + "Knee",
            f"ankle.{s}": w + "Ankle",
            f"ball.{s}": w + "Ankle>",
        }
    )
    G.update(
        {
            f"clav.{s}": w + "Collar",
            f"upper.{s}": w + "Shoulder",
            f"fore.{s}": w + "Elbow",
            f"hand.{s}": w + "Wrist",
            f"thigh.{s}": w + "Hip",
            f"shank.{s}": w + "Knee",
            f"foot.{s}": w + "Ankle",
        }
    )


def load(name):
    return mc.bvh(RAW / f"tennis-mocap/{name}.bvh", dict(P=N, G=G))
