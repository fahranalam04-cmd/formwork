"""python workouts.py [name ...]   makes the sounds of the workouts, straight onto the site: what he lifts, stands on and lies on, and the sport sounds that rang, hummed, rumbled or were thin.
Order when everything is made again: build.py, then picks.py, then this one. It never writes a sound he picked or asked to have left alone (picks.json, head, breath, wave): it stops instead.
The sport sounds that were here before are kept whole in dark/ and play with ?sound=dark. Everything is cut from the recordings in raw/ (raw/SOURCES.md), with the same tools as the sounds he picked."""

import sys, pathlib, json, re

HERE0 = pathlib.Path(__file__).parent
want = sys.argv[1:]
sys.argv = sys.argv[:1]
exec(
    (HERE0 / "options2.py")
    .read_text(encoding="utf-8")
    .split("\n# ---- the plates.")[0]
    .split('"""', 2)[2]
    .replace("asked = sys.argv[1:] or", "asked =")
)
HERE = HERE0
LOCKED = {"head", "breath", "wave"} | {
    n for names in json.loads((HERE / "picks.json").read_text()).values() for n in names
}
OUT = json.loads((HERE / "sounds.json").read_text())
MADE = []
_save = save


def put(
    name, parts, level, air=6000, lo=80
):  # one finished sound: nothing under `lo`, and his chosen sounds are out of reach
    base = re.sub(r"_\d+$", "", name)
    if base in LOCKED:
        raise SystemExit(f"{base} is locked: he picked it, or asked for it to be left alone")
    if want and base not in want:
        return
    if (HERE / f"{name}.flac").exists() and not (HERE / "dark" / f"{name}.flac").exists() and base in SPORT:
        raise SystemExit(f"{name}: the old one is not in dark/, so it is not replaced")
    x = band(mix(*parts), lo, None, 4)
    _save(name, x, level, air=air)
    MADE.append(name)


SPORT = {
    "racket",
    "court",
    "bounce",
    "volley",
    "punch",
    "fall",
    "turf",
    "net",
    "swish",
    "cup",
    "hold",
    "pads",
    "shuttle",
    "club",
    "splash",
    "kick",
}


def real(
    p, rate, keep, lo, hi, low=0, dry=0, order=3, at=None
):  # any recording, from the blow on: cut short, its rumble and hiss off, and its upper part stopped early if `dry`
    x = band(raw_load(p, rate).copy() if at is None else load(p, skip=False)[int(at * SR) :], lo, hi, order)
    if at is not None and rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = x[: int(keep * SR)]
    if low:
        x = x + band(x, 85, 260, 2) * (dB(low) - 1)
    if dry:
        b_ = band(x, None, 330, 2)
        x = b_ + (x - b_) * np.exp(-np.arange(len(x)) / SR * dry)
    n = len(x)
    x = x * fade(n, 0.0008, 0.02)
    h = n // 3
    x[h:] *= np.cos(np.linspace(0, np.pi / 2, n - h)) ** 1.6
    return x / np.abs(x).max()


def knock(n, rate, keep, lo, hi, **k):
    return strike(n, rate, keep, lo, hi, **k)


soft_ = lambda i, rate, keep, lo=85, hi=700: real(K + f"impactSoft_medium_00{i}.ogg", rate, keep, lo, hi)
heavy_ = lambda i, rate, keep, lo=80, hi=600: real(K + f"impactSoft_heavy_00{i}.ogg", rate, keep, lo, hi)

# ================ the gym
# loaded plates put down on the platform: rubber and iron on wood over concrete. The heaviest thing in the gym
for i in range(3):
    put(
        f"plates_{i + 1}",
        [
            (
                knock(
                    ("block_a", "block_b", "block_a")[i],
                    0.84 + 0.05 * i,
                    0.30,
                    82,
                    2600,
                    low=4,
                    hold=0.35,
                    order=4,
                ),
                0,
                0,
            ),
            (
                knock(
                    ("gymplates_a", "gymplates_b", "gymplates_a")[i], 0.60 + 0.03 * i, 0.16, 150, 1500, dry=40
                ),
                -9,
                0.004,
            ),
            (knock(thump[i], 0.98, 0.20, 90, 420), -2, 0),
            (knock(cob[i], 0.66, 0.10, 180, 3200), -5, 0.031),
        ],
        -18.5,
        4800,
        90,
    )
# a loaded bar taking up its own play: the plates shift on the sleeve by a hair. Short, dull iron, no ring
for i in range(3):
    put(
        f"bar_{i + 1}",
        [
            (knock(("dumb_a", "dumb_b", "dumb_a")[i], 0.92 + 0.06 * i, 0.11, 130, 2600, dry=46), 0, 0),
            (knock(("block_b", "block_a", "block_b")[i], 1.25, 0.12, 110, 1900, low=2, order=4), -1, 0),
            (knock(f"stone_on_stone_{'bca'[i]}", 1.0, 0.04, 500, 4500), -10, 0.022),
        ],
        -24,
        4200,
    )
# a dumbbell settling at the end of an arm: smaller, rubber-headed, one soft knock
for i in range(3):
    put(
        f"bell_{i + 1}",
        [
            (knock(("dumb_b", "dumb_a", "dumb_b")[i], 1.30 + 0.06 * i, 0.075, 190, 3000, dry=60), -2, 0),
            (knock(cob[(i + 1) % 4], 1.12, 0.09, 150, 2800), 0, 0),
            (knock(f"stone_on_stone_{'cab'[i]}", 0.95, 0.04, 420, 4200), -3, 0),
            (knock(thump[i], 1.3, 0.09, 120, 520), -7, 0),
        ],
        -26,
        4200,
        100,
    )
# his weight on a steel rig that is bolted to concrete: hands closing on it, or the bar taking him again
for i in range(3):
    put(
        f"rig_{i + 1}",
        [
            (knock(("door_a", "slab_a", "door_a")[i], 1.12 + 0.05 * i, 0.15, 105, 1900, low=2, dry=40), 0, 0),
            (real(R + "handleSmallLeather2.ogg", 0.95 + 0.04 * i, 0.10, 260, 2800), -9, 0),
            (knock(thump[i], 1.05, 0.15, 90, 400), -4, 0),
        ],
        -25,
        3600,
    )
# a rubber shoe on a hard gym floor
for i in range(4):
    put(
        f"tread_{i + 1}",
        [
            (
                knock(
                    ("sneaker_wood_a", "sneaker_wood_b", "jog_a", "jog_c")[i],
                    0.92 + 0.03 * i,
                    0.09,
                    130,
                    3800,
                ),
                0,
                0,
            ),
            (knock(cob[i], 0.92 + 0.04 * i, 0.08, 120, 2000), -3, 0),
            (soft_(i, 1.0, 0.09, 110), -6, 0),
        ],
        -27,
        4000,
        105,
    )
# both feet landing from a jump: the same shoes with all of him on top
for i in range(3):
    put(
        f"jump_{i + 1}",
        [
            (knock(("sneaker_wood_b", "sneaker_wood_a", "jog_b")[i], 0.84, 0.11, 110, 4200), -2, 0),
            (
                knock(("block_b", "block_a", "block_b")[i], 1.02 + 0.05 * i, 0.19, 90, 1900, low=3, order=4),
                0,
                0,
            ),
            (knock(thump[i], 0.98, 0.20, 82, 420), 0, 0),
            (knock("sneaker_wood_a", 1.0, 0.06, 260, 3800), -6, 0.019),
        ],
        -21,
        4800,
        92,
    )
# a hand, a knee, a back put down on a rubber mat
for i in range(4):
    put(
        f"mat_{i + 1}",
        [
            (soft_(i, 0.92, 0.13, 85, 900), 0, 0),
            (real(K + f"footstep_carpet_00{i}.ogg", 1.05, 0.09, 170, 2800), 0, 0),
            (knock(thump[i], 1.2, 0.12, 110, 620), -4, 0),
        ],
        -26,
        3000,
        115,
    )
# his body coming down on a firm pad
for i in range(3):
    put(
        f"seat_{i + 1}",
        [
            (knock(f"bag_{'abc'[i]}", 0.90, 0.16, 85, 1500), 0, 0),
            (soft_(i + 1, 0.85, 0.16, 85, 700), -2, 0),
            (real(R + "dropLeather.ogg", 0.90 + 0.05 * i, 0.10, 220, 3000), -3, 0.008),
        ],
        -26,
        3200,
        112,
    )
# a padded lever taking the load, or being stopped by it
for i in range(3):
    put(
        f"lever_{i + 1}",
        [
            (
                knock(("block_a", "block_b", "block_a")[i], 1.15 + 0.06 * i, 0.14, 105, 1700, low=2, order=4),
                0,
                0,
            ),
            (knock(("dumb_a", "dumb_b", "dumb_b")[i], 0.85, 0.08, 160, 1700, dry=55), -6, 0),
            (soft_(i, 0.95, 0.12, 110, 800), -7, 0),
        ],
        -26,
        3600,
        105,
    )
# a rubber band taking up its stretch: a short dry rub that stops short
for i in range(2):
    put(
        f"band_{i + 1}",
        [
            (real(R + ("clothBelt.ogg", "clothBelt2.ogg")[i], 0.72, 0.16, 200, 2400), 0, 0),
            (real(R + ("beltHandle1.ogg", "beltHandle2.ogg")[i], 0.72, 0.11, 150, 1500), -1, 0.02),
            (soft_(i, 1.1, 0.08, 110, 700), -4, 0.03),
        ],
        -28,
        3000,
    )
# his back coming to rest against a concrete wall
for i in range(2):
    put(
        f"wall_{i + 1}",
        [
            (soft_(i + 2, 0.82, 0.17, 85, 800), 0, 0),
            (knock(thump[i], 0.95, 0.18, 85, 420), -2, 0),
            (knock(cob[i], 0.92, 0.09, 180, 2600), 0, 0),
            (real(R + f"cloth{2 + 2 * i}.ogg", 0.9, 0.12, 300, 3000), -9, 0),
        ],
        -25,
        3400,
        108,
    )
# nothing touches, he only stops: the smallest stone there is, set down
for i in range(3):
    put(
        f"still_{i + 1}",
        [
            (knock(f"stone_on_stone_{'abc'[i]}", 0.62 + 0.03 * i, 0.075, 130, 2600, low=2), 0, 0),
            (knock(thump[i], 1.2, 0.08, 100, 480), -7, 0),
        ],
        -30,
        3200,
    )

# ================ the sports
# the tennis racket: the short hard `pock` of a strung face. The strings' own note is cut away; what is left is the blow and the ball
for i, n in enumerate("abc"):
    put(
        f"racket_{i + 1}",
        [
            (knock(f"racket_{n}", 1.0, 0.10, 170, 5200, dry=26), 0, 0),
            (knock(f"racket_{n}", 0.84, 0.13, 95, 1300, low=2), -1, 0),
            (knock("cobble_b", 1.0 + 0.04 * i, 0.08, 150, 3600, low=2), -3, 0),
            (knock(thump[i], 1.25, 0.09, 110, 520), -4, 0),
            (knock(f"stone_on_stone_{n}", 1.0, 0.030, 900, 6500), -1, 0),
        ],
        -17,
        7000,
    )
# a tennis ball on a hard court: hollow, dry and quick, with the grit of the court under it
for i, n in enumerate(("tennis_floor_a", "tennis_drop_a", "tennis_floor_b")):
    put(
        f"court_{i + 1}",
        [
            (knock(n, 1.0, 0.085, 130, 5000), 0, 0),
            (knock("tennis_drop_a", 1.06 - 0.04 * i, 0.07, 380, 2600), -2, 0),
            (knock(cob[i], 1.10, 0.08, 120, 2600, low=2), -3, 0),
            (knock(thump[i], 1.3, 0.08, 120, 520), (-3, 2, 2)[i], 0),
            (knock(f"stone_on_stone_{'cab'[i]}", 1.2, 0.022, 1200, 6500), -5, 0),
        ],
        -21,
        6200,
    )
# a shuttle: a small tight snap. Cork on strings, with a little wood under it so it is not just a click
for i in range(3):
    put(
        f"shuttle_{i + 1}",
        [
            (
                knock(
                    ("shuttle_a", "shuttle_b", "shuttle_a")[i], (0.94, 0.92, 1.0)[i], 0.09, 200, 5200, dry=30
                ),
                0,
                0,
            ),
            (knock("cobble_b", 1.45 + 0.06 * i, 0.06, 170, 2600), -3, 0),
            (knock(thump[i], 1.5, 0.06, 130, 600), -6, 0),
        ],
        -20,
        6200,
    )
# a golf ball off the face of a club: one hard, dense click, the steel's note taken out
for i, n in enumerate("abc"):
    put(
        f"club_{i + 1}",
        [
            (knock(f"golf_{n}", 0.90, 0.07, 260, 5600, dry=34), 0, 0),
            (knock("concrete_a", 1.15 + 0.05 * i, 0.06, 240, 4800), -5, 0),
            (knock(cob[i], 0.92, 0.09, 110, 1500, low=4), 0, 0),
            (knock(thump[i], 1.2, 0.09, 110, 520), -2, 0),
            (knock(f"stone_on_stone_{n}", 1.15, 0.025, 1100, 7000), -1, 0),
        ],
        -18.5,
        7000,
    )
# a basketball on wood: one round, short bounce. No boom after it
for i, n in enumerate("abc"):
    put(
        f"bounce_{i + 1}",
        [
            (knock(f"basket_wood_{n}", 1.08, 0.15, 115, 3600), -4, 0),
            (knock(f"basket_hard_{n}", 1.0, 0.11, 150, 5200), 0, 0),
            (knock(cob[i], 0.95, 0.08, 240, 3400), -4, 0),
        ],
        -19,
        5600,
    )
# a volleyball on a hall floor
for i, n in enumerate("abc"):
    put(
        f"volley_{i + 1}",
        [
            (knock(f"basket_hard_{n}", 0.88, 0.12, 110, 3800), 0, 0),
            (knock(f"gym_floor_{n}", 1.05, 0.13, 90, 2600, dry=18), -2, 0),
            (knock(cob[i], 1.0, 0.07, 160, 2200), -7, 0),
        ],
        -20,
        4800,
    )
# a glove into a heavy bag: dense and short. No chain
for i, n in enumerate("abc"):
    put(
        f"punch_{i + 1}",
        [
            (knock(f"bag_{n}", 1.04, 0.17, 85, 4200, low=1), 0, 0),
            (knock(f"bag_{'bca'[i]}", 1.2, 0.08, 260, 4600), -4, 0),
            (knock("block_b", 1.2, 0.10, 110, 1500, order=4), -5, 0),
        ],
        -18,
        5200,
    )
# two men in pads: a hard dry crack with the weight of a body in it
for i, n in enumerate("bca"):
    put(
        f"pads_{i + 1}",
        [
            (
                real(
                    f"usc-tapes/football_hits_{'baa'[i]}.flac",
                    1,
                    0.075,
                    200,
                    5200,
                    dry=24,
                    at=(0.128, 0.170, 0.295)[i],
                ),
                -1,
                0,
            ),
            (
                real(
                    f"usc-tapes/leather_wood_{n}.flac",
                    0.92,
                    0.13,
                    110,
                    3600,
                    dry=20,
                    at=(0.122, 0.163, 0.152)[i],
                ),
                0,
                0.001,
            ),
            (knock(("block_a", "block_b", "block_a")[i], 1.05, 0.14, 90, 1700, low=2, order=4), -2, 0),
        ],
        -17.5,
        5600,
    )
# a body going down on grass
for i, n in enumerate("ba"):
    put(
        f"fall_{i + 1}",
        [
            (
                real(f"usc-tapes/muffled_fall_{n}.flac", 1.08, 0.13, 95, 2000, dry=20, at=(0.205, 0.185)[i]),
                0,
                0,
            ),
            (real("designers-choice/bodyfall_grass.flac", 1, 0.22, 160, 4600, at=0.170), -4, 0),
            (knock(thump[i], 1.05, 0.16, 90, 460), 0, 0.002),
            (knock("dirt_a", 0.85, 0.10, 110, 1800), -2, 0),
        ],
        -20,
        4600,
        88,
    )
# cleats going into turf
for i, a in enumerate((0.035, 2.215, 6.640)):
    put(
        f"turf_{i + 1}",
        [
            (real("designers-choice/footsteps_grass.flac", 1, 0.09, 300, 5000, at=a), -4, 0),
            (real(K + f"footstep_grass_00{i}.ogg", 1.0, 0.10, 130, 3200), -1, 0),
            (knock("dirt_a", 0.92 + 0.05 * i, 0.10, 100, 1100), 0, 0.002),
        ],
        -25,
        4600,
    )
# the cords of a net: snapping tight, then falling still. Rope, not wind
cord = lambda rate, at_, keep, lo, hi: real("fsd50k/381410.wav", rate, keep, lo, hi, at=at_)
for i, r_ in enumerate((1.0, 0.93)):
    put(
        f"swish_{i + 1}",
        [
            (cord(r_ * 0.86, 5.452, 0.09, 260, 4200), 0, 0),
            (cord(r_ * 0.8, 0.236, 0.16, 320, 3600), -5, 0.012),
            (soft_(i, 1.15, 0.09, 130, 900), -3, 0.004),
            (cord(r_, 5.455, 0.06, 500, 5000), -8, 0.085),
        ],
        -24,
        5000,
    )
for i, r_ in enumerate((0.62, 0.56)):
    put(
        f"net_{i + 1}",
        [
            (soft_(i, 0.92, 0.17, 90, 900), 0, 0),
            (cord(r_, 5.452, 0.13, 200, 3600), -2, 0.012),
            (knock(thump[i], 1.0, 0.15, 90, 420), -3, 0),
            (cord(r_, 0.236, 0.20, 260, 2600), -9, 0.035),
            (cord(r_, 5.455, 0.10, 260, 3000), -9, 0.20),
        ],
        -21,
        4600,
        100,
    )
# the ball dropping into the cup: two small dry knocks, the second as it settles
cup_ = lambda rate, keep, hi: real(
    "designers-choice/plastic_cup_drop.flac", rate, keep, 200, hi, dry=30, at=0.060
)
put(
    "cup",
    [
        (cup_(0.80, 0.07, 3600), -2, 0),
        (knock("cobble_b", 1.15, 0.07, 130, 2600, low=4), 2, 0),
        (cup_(0.72, 0.06, 2800), -8, 0.105),
        (knock("cobble_a", 1.35, 0.06, 160, 2200), -6, 0.105),
        (knock("cobble_d", 1.4, 0.05, 180, 2000), -13, 0.175),
    ],
    -27,
    4200,
)
# a chalked hand slapped onto a hold: skin on rock, then the fingers settling
for i, (a, b_) in enumerate(((0.634, 2.735), (1.132, 4.245), (1.652, 3.262), (5.192, 4.700))):
    put(
        f"hold_{i + 1}",
        [
            (real("fsd50k/430599.wav", 1, 0.09, 180, 4200, at=a), -2, 0),
            (knock(cob[i], 0.92 + 0.04 * i, 0.10, 110, 2000, low=3), 3, 0),
            (knock(thump[i], 1.15, 0.11, 100, 520), 1, 0),
            (real("fsd50k/430599.wav", 1, 0.07, 600, 5000, at=b_), -15, 0.07),
        ],
        -25,
        4600,
    )
# the edge of a rubber shoe set on a foothold
# a hand and arm going into the water: a slap with weight, and the water closing quickly
for i, (n, a, under) in enumerate((("166967", 0.120, "a"), ("166969", 0.019, "b"), ("166976", 0.078, "a"))):
    put(
        f"splash_{i + 1}",
        [
            (real(f"fsd50k/{n}.wav", 0.88, 0.20, 200, 4600, dry=5, at=a), 0, 0),
            (knock("soccer_a", 0.82, 0.13, 90, 800), -2, 0.004),
            (real(f"usc-tapes/pool_{under}.flac", 0.85, 0.24, 160, 2400, dry=5, at=0.02 * i), -7, 0.015),
        ],
        -22,
        4800,
    )
for i, (n, a) in enumerate((("a", 0.045), ("b", 0.030))):
    put(
        f"kick_{i + 1}",
        [
            (real(f"usc-tapes/pool_{n}.flac", 0.82, 0.17, 170, 2600, dry=7, at=a), 0, 0),
            (knock("soccer_b", 0.85, 0.11, 90, 700), -2, 0.006),
        ],
        -28,
        3400,
    )
(HERE / "sounds.json").write_text(json.dumps(OUT, indent=1))
print(len(MADE), "sounds made:", " ".join(sorted({re.sub(r"_\d+$", "", n) for n in MADE})))
