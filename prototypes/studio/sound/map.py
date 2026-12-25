"""python sound/map.py   writes docs/sound-map.md: what is heard in every workout, and at which moment. The moments are read from the cues themselves (contacts.py), so the page and this list cannot disagree. Run it again after contacts.py."""

import json, pathlib
from contacts import M, read, gym, flat

ROOT = pathlib.Path(__file__).parents[3]
SAY = dict(
    plates="the loaded plates meet the platform",
    bar="the plates shift on the bar",
    bell="the dumbbell settles in his hand",
    rig="the pull-up bar takes his weight",
    step="his foot comes down",
    jump="he lands",
    mat="his body meets the mat",
    seat="the seat or bench takes his weight",
    lever="the machine's arm knocks at its end",
    band="the band goes tight",
    wall="his back meets the wall",
    still="a very soft low tap: the hold is reached",
    pull="the cable runs as the weights go up",
    down="the weights land on the stack",
    grip="his hands close",
)
SAY["return"] = "the cable runs back as the weights come down"
OWN = {
    ("push-up", "mat"): "his hands press into the mat",
    ("back-extension", "seat"): "the pad takes his weight",
    ("hip-thrust", "seat"): "his back meets the bench",
    ("nordic-curl", "mat"): "his hands catch him on the mat",
    ("copenhagen-plank", "seat"): "his leg rests on the bench",
    ("dumbbell-row", "seat"): "his knee takes the bench",
    ("bird-dog", "mat"): "hand and knee come back to the mat",
    ("reverse-crunch", "mat"): "his hips come back to the mat",
    ("side-lying-leg-raise", "mat"): "his leg comes back down",
    ("calf-raise", "step"): "his heels rise and sink on the block",
    ("bodyweight-squat", "step"): "his weight settles through his feet",
    ("jump-squat", "step"): "his feet push off",
    ("seated-toe-raise", "step"): "his toes lift, then tap down",
    ("tibialis-raise", "step"): "his toes lift, then tap down",
    ("hanging-knee-raise", "rig"): "the bar knocks once under him, dry and short",
    ("dead-hang", "rig"): "the bar gives a little under him",
    ("band-ankle-pull", "band"): "the band goes tight, then slack",
}
FAMILY = [
    (
        "Barbell",
        "the heavier the lift, the lower and louder",
        "deadlift back-squat romanian-deadlift barbell-row hip-thrust overhead-press barbell-curl",
    ),
    (
        "Dumbbells",
        "smaller and shorter than a bar; light ones are quiet and higher",
        "farmer-carry suitcase-carry shrug dumbbell-row dumbbell-bench-press incline-dumbbell-press hammer-curl dumbbell-curl lateral-raise front-raise reverse-fly wrist-curl reverse-wrist-curl",
    ),
    (
        "Cables",
        "the cable, up and back, then the stack; light stacks are quieter and a little higher",
        "lat-pulldown seated-cable-row cable-woodchop straight-arm-pulldown cable-fly face-pull overhead-cable-extension pallof-press single-arm-pushdown cable-lateral-raise",
    ),
    (
        "Machines",
        "a cable and stack, plus the machine's own arm; the calf machine carries plates, so it has no cable",
        "machine-shoulder-press leg-extension seated-leg-curl adduction-machine seated-calf-raise",
    ),
]
FAMILY += [
    ("Pull-up bar", "short, dry wood and iron under load", "pull-up dead-hang hanging-knee-raise"),
    (
        "Feet, steps and jumps",
        "soles on concrete; a landing is deeper than a step",
        "bodyweight-squat forward-lunge lateral-lunge jump-squat pogo-hop heel-walk calf-raise seated-toe-raise tibialis-raise band-ankle-pull",
    ),
    (
        "Floor and mat",
        "soft, low and close",
        "push-up plank side-plank copenhagen-plank nordic-curl back-extension bird-dog dead-bug reverse-crunch side-lying-leg-raise",
    ),
    ("Neck", "almost nothing, very soft", "chin-tuck neck-press-front neck-press-back neck-press-side"),
]
SPORT = {
    "badminton": "a sports hall; shoes squeaking as he turns; the sharp crack of the shuttle off the strings; two landing steps; the shuttle's small tap on the floor",
    "basketball": "an indoor court; the ball in his hands; a shoe squeaking as he gathers and as he lands; the net as the ball drops through; the ball bouncing on the wooden floor",
    "football": "a small ground with people round it; the boot through the ball; the ball in the net and the crowd, low, behind it; the ball rolling on the grass",
    "tennis": "a quiet outdoor court; a short breath as he swings; the serve; the ball on the hard court, each bounce softer",
    "running": "a quiet open field; each foot as it lands; breathing in and out, in time with the stride",
    "climbing": "a large hall; a chalky hand on every hold; his breath after it; a small scrape for each toe",
    "gridiron": "a stadium, far off; cleats; pads and helmets meeting, and a short breath out; bodies hitting the ground; the crowd, low, as he breaks free",
    "baseball": "a ballpark; the front foot in the dirt; the bat coming through the air and its crack; the crowd, low, after it",
    "volleyball": "a sports hall; shoes squeaking on the run-up; the slap of the spike; his landing; the ball slammed into the floor",
    "boxing": "a boxing gym; the ring bell, once; a sharp breath with every punch; the glove on the heavy bag, the cross heavier than the jab; the chain rattling after it; shoes on the floor",
    "swimming": "water moving, quietly; each hand going in and pulling back; one breath as his face comes out",
    "golf": "an open course, birds far off; the club coming through the air; one clean crack off the face; the ball rattling into the cup and a little polite applause",
    "martial-arts": "a training hall; bare feet; a short breath out and the foot on the bag for each kick, the last one hardest",
}
name = lambda n: n.replace("-", " ").capitalize()


def when(d, t):  # which part of the movement that is, in the page's own words
    B = d["beats"]
    L = (len(d["warp"]) - 1) / 60
    i = max(j for j, b in enumerate(B) if b[0] <= t + 0.02)
    a, e = B[i][0], B[i + 1][0] if i + 1 < len(B) else L
    u = (t - a) / (e - a)
    return f'{"start" if u < 0.2 else "end" if u > 0.65 else "middle"} of "{B[i][1]}", {t:.1f} s'


def line(n):
    if n == "lat-pulldown":
        return "| Lat pulldown | the seat and machine come in; his hands close on the bar | the cable runs as the bar comes down; it runs back as the bar goes up; the weights land on the stack at the top | the machine goes; if he lets go with the bar down, the stack lands once more |"
    d = read(M / f"{n}.json")
    C = flat(d["cues"])
    say = lambda w: OWN.get((n, w), SAY[w])
    K = d["gear"]
    big = any(o["kind"] not in ("dumbbell", "mat", "step") for o in K)
    way = list(
        dict.fromkeys(
            SAY["step"]
            if c[1] == "step"
            else SAY[c[1]]
            if (n, c[1]) not in OWN or c[1] in ("mat", "rig", "band")
            else say(c[1])
            for c in sorted((c for c in C if c[0] < 0 and len(c) < 4), key=lambda c: c[0])
        )
    )
    way = [w.replace("foot comes", "feet come") if w == SAY["step"] else w for w in way]
    if (
        any(o["kind"] in ("cable", "barbell", "dumbbell") or o.get("stack") for o in K)
        and "his hands close" not in way
    ):
        way.append("his hands close")
    rep = {}
    for c in C:
        if c[0] >= 0 and len(c) < 4:
            rep.setdefault(say(c[1]), []).append(c[0])
    many = lambda w, T: (
        f"{w} ({when(d, T[0])}{'; ' + when(d, T[1]) if len(T) == 2 else f'; {len(T)} times' if len(T) > 2 else ''})"
    )
    out = (["the equipment goes"] if big else []) + list(
        dict.fromkeys(
            {
                "step": "his feet step away",
                "bar": "the bar is let go",
                "bell": "the dumbbells are let go",
                "plates": "the plates touch down",
                "down": "the weights land on the stack",
            }.get(c[1], SAY[c[1]])
            for c in C
            if len(c) > 3
        )
    )
    return f"| {name(n)} | {'; '.join((['the equipment comes in'] if big else []) + way)} | {'; '.join(many(w, T) for w, T in rep.items())} | {'; '.join(out)} |"


if __name__ == "__main__":
    listed = [n for f in FAMILY for n in f[2].split()]
    assert sorted(n for n in listed if n != "lat-pulldown") == gym() and len(set(listed)) == len(listed), set(
        gym()
    ) ^ set(listed)
    T = [
        "# What each workout sounds like",
        "",
        f"{len(listed) - 1} lifts, the lat pulldown and {len(SPORT)} sports. Every sound belongs to something seen. Times are seconds into one round, read from the movement itself. Rounds get quieter: two decibels each time, down to eight. Made by `prototypes/studio/sound/map.py`; do not edit by hand.",
        "",
    ]
    for f, how, L in FAMILY:
        T += [
            f"## {f}",
            "",
            how[0].upper() + how[1:] + ".",
            "",
            "| Lift | Getting ready | Each round | Leaving |",
            "|---|---|---|---|",
            *map(line, L.split()),
            "",
        ]
    T += [
        "## Sports",
        "",
        "Each sport has its own recordings and its own place under them. The ball's landings come from where the ball really goes. The table that decides it is `SCORE` in `prototypes/studio/sound.js`.",
        "",
        "| Sport | What is heard, in order |",
        "|---|---|",
        *(f"| {name(n)} | {s} |" for n, s in SPORT.items()),
        "",
    ]
    (ROOT / "docs/sound-map.md").write_text("\n".join(T), encoding="utf-8")
    print(len(listed), "lifts and", len(SPORT), "sports written")
