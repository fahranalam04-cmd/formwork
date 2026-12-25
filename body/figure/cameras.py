"""Where the camera stands for every lift. One table, so all of them can be judged side by side.

yaw: 0 looks him in the face, 90 at his left side, 180 at his back (minus: his right side). pitch: degrees looking down.
crop: how much of him must be in the picture: "whole" | "thigh" (arm and shoulder lifts, from closer) | "waist" | "legs". bar: how much of a barbell, in cm to each side.
of: another place to stand for a muscle that is hidden from the first one: dict(muscle=(yaw, pitch)) or dict(muscle=dict(yaw=, pitch=, crop=...)).
one: "L" | "R" when one arm or leg does the work, "LR" when they take turns: only that side lights up. glow: extra light on a muscle that faces the floor.

Chosen from prototypes/studio/check/angles.mjs, which tries about 35 places for each lift and measures how much of the working muscle can be seen and how far his body visibly moves.
Rules: he fills the picture; a press or raise is never seen from straight ahead, where it hides its own movement; the head never covers the muscle."""

THIGH = dict(crop="thigh")
WAIST = dict(
    crop="waist"
)  # waist: a shoulder raise from the waist up, or its small muscle is lost in the picture
CAMERAS = {
    # ---- first
    "dumbbell-curl": dict(THIGH, yaw=26, pitch=3),
    "lateral-raise": dict(WAIST, yaw=42, pitch=26),
    "overhead-press": dict(
        WAIST, yaw=30, pitch=20, bar=60, of={"side-delt": (-150, 13), "triceps": (-150, 13)}
    ),
    "bodyweight-squat": dict(yaw=-45, pitch=5, of=dict(glutes=(-142, 4))),
    "back-squat": dict(yaw=60, pitch=8, bar=78, of=dict(glutes=(-140, 5), adductors=(58, 6))),
    "romanian-deadlift": dict(yaw=-135, pitch=5, bar=78, of={"lower-back": (-148, 11), "glutes": (-140, 4)}),
    "push-up": dict(yaw=-32, pitch=3, glow=0.35, of={"triceps": (-135, 12), "front-delt": (-24, 2)}),
    "pull-up": dict(THIGH, yaw=-162, pitch=2, of=dict(biceps=(-165, 12))),
    "single-arm-pushdown": dict(THIGH, yaw=-138, pitch=4, one="R"),
    # ---- floor
    "plank": dict(yaw=-30, pitch=0, glow=1.2, of=dict(obliques=(-62, 2), glutes=(-68, 12))),
    "dumbbell-bench-press": dict(yaw=150, pitch=13),
    "incline-dumbbell-press": dict(yaw=30, pitch=11, of={"front-delt": (149, 17)}),
    "jump-squat": dict(yaw=-42, pitch=4, of=dict(glutes=(-142, 4), calves=(-145, 5))),
    "dead-bug": dict(yaw=125, pitch=32),
    "reverse-crunch": dict(yaw=125, pitch=26),
    "hanging-knee-raise": dict(yaw=25, pitch=14),
    "bird-dog": dict(yaw=150, pitch=30, of=dict(abs=(60, 1))),
    "hip-thrust": dict(yaw=62, pitch=3, bar=60, glow=0.6),
    "side-plank": dict(yaw=30, pitch=6, one="R", of=dict(glutes=(-165, 8))),
    "side-lying-leg-raise": dict(yaw=-148, pitch=6, one="L"),
    "copenhagen-plank": dict(yaw=28, pitch=1, glow=1.5, one="L"),
    "forward-lunge": dict(yaw=62, pitch=4, one="LR", of=dict(glutes=(150, 5))),
    "lateral-lunge": dict(yaw=-14, pitch=0, glow=0.6),
    "nordic-curl": dict(yaw=125, pitch=5),
    "calf-raise": dict(yaw=150, pitch=4),
    "pogo-hop": dict(yaw=-148, pitch=3, of=dict(shins=(-40, 3), quads=(-50, 3))),
    "tibialis-raise": dict(yaw=42, pitch=4),
    "heel-walk": dict(crop="legs", yaw=42, pitch=4),
    # ---- machines
    "leg-extension": dict(yaw=70, pitch=9),
    "chin-tuck": dict(crop="waist", yaw=-80, pitch=3),
    "seated-leg-curl": dict(yaw=102, pitch=2),
    "adduction-machine": dict(yaw=-14, pitch=18),
    "machine-shoulder-press": dict(THIGH, yaw=32, pitch=6, of={"side-delt": (120, 13)}),
    "seated-cable-row": dict(yaw=-145, pitch=10),
    "back-extension": dict(yaw=-98, pitch=32),
    "seated-calf-raise": dict(yaw=-126, pitch=5),
    "seated-toe-raise": dict(crop="legs", yaw=30, pitch=3),
    "band-ankle-pull": dict(crop="legs", yaw=-36, pitch=6, one="L"),
    "neck-press-front": dict(crop="waist", yaw=-40, pitch=4),
    "neck-press-back": dict(crop="waist", yaw=-38, pitch=4),
    "neck-press-side": dict(crop="waist", yaw=-14, pitch=3),
    # ---- weights
    "hammer-curl": dict(THIGH, yaw=30, pitch=3, of=dict(forearms=(38, 4))),
    "front-raise": dict(WAIST, yaw=38, pitch=20),
    "reverse-fly": dict(yaw=-135, pitch=28),
    "shrug": dict(THIGH, yaw=-150, pitch=9),
    "barbell-curl": dict(THIGH, yaw=44, pitch=4, bar=60),
    "deadlift": dict(
        yaw=-52,
        pitch=4,
        bar=78,
        of={"glutes": (-138, 4), "hamstrings": (-122, 4), "lower-back": (-146, 11), "traps": (-140, 10)},
    ),
    "barbell-row": dict(
        yaw=-122,
        pitch=12,
        bar=78,
        of={"rear-delt": (-130, 17), "traps": (-142, 14), "upper-back": (-132, 15)},
    ),
    "dead-hang": dict(THIGH, yaw=-154, pitch=5),
    "cable-lateral-raise": dict(WAIST, yaw=30, pitch=28, one="L"),
    "cable-fly": dict(THIGH, yaw=28, pitch=9),
    "straight-arm-pulldown": dict(THIGH, yaw=-134, pitch=5),
    "face-pull": dict(THIGH, yaw=-148, pitch=9),
    "overhead-cable-extension": dict(THIGH, yaw=50, pitch=8),
    "cable-woodchop": dict(yaw=-8, pitch=6),
    "pallof-press": dict(THIGH, yaw=62, pitch=4),
    "wrist-curl": dict(THIGH, yaw=54, pitch=14, one="L"),
    "reverse-wrist-curl": dict(THIGH, yaw=54, pitch=14, one="L"),
    "dumbbell-row": dict(yaw=147, pitch=15, one="L"),
    "farmer-carry": dict(yaw=36, pitch=4, of=dict(traps=(-150, 8))),
    "suitcase-carry": dict(yaw=38, pitch=4),
}
