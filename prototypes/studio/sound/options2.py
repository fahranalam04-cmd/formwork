"""The second round: deeper, stronger stone.   python options2.py [plates press back rep]   writes options/<row>-<number>/*.flac. Nothing on the page changes.
He kept the head landing as it is, and B's stone tick for pointing. He wants pressing, going back and the plates deeper than B, in several kinds, and something else for a rep. Deep here is 80 to 250 Hz, where stone has its weight. Under 75 Hz is taken off and nothing rings, because rumble and ringing were what he called too much bass and metallic."""

import sys, pathlib

HERE0 = pathlib.Path(__file__).parent
asked = sys.argv[1:] or ["plates", "press", "back", "rep"]
sys.argv = sys.argv[:1]
exec((HERE0 / "options.py").read_text(encoding="utf-8").split("\ndef make(L, S):")[0].split('"""', 2)[2])
from scipy.signal import iirnotch, lfilter


@functools.lru_cache(None)
def plain(
    n, rate
):  # the recording with its own singing notes taken out: the six loudest narrow notes left after 40 ms, each cut to a sixth
    x = raw_load(F + n + ".flac", rate, False).copy()
    if not n.startswith(("slab", "gym", "kettle", "concrete", "cobble", "block")):
        return x
    for _ in range(6):
        i = int(np.argmax(np.abs(x))) + int(0.04 * SR)
        t = x[i : i + int(0.35 * SR)]
        if len(t) < 2000:
            break
        X = np.abs(np.fft.rfft(t * np.hanning(len(t)), 1 << 16))
        f = np.fft.rfftfreq(1 << 16, 1 / SR)
        X[(f < 95) | (f > 5000)] = 0
        c = f[X.argmax()]
        b_, a_ = iirnotch(c, 3.2, SR)
        x = x - 0.84 * (x - lfilter(b_, a_, x))
    return x


def strike(
    n, rate=1.0, keep=0.3, lo=75, hi=5000, low=0, hold=0.35, order=3, dry=0
):  # a real blow, starting exactly at the blow. low: how many dB of its own weight (85 to 260 Hz) to add back
    x = band(plain(n, rate).copy(), lo, hi, order)
    w = int(0.002 * SR)
    e = np.sqrt(np.convolve(x**2, np.ones(w) / w, "same"))
    e2 = np.convolve(np.abs(x), np.ones(480) / 480, "same")
    i = int(np.argmax(e > 0.30 * e.max()))
    x = x[max(0, i - 60) :][: int(keep * SR)]
    if low:
        x = x + band(x, 85, 260, 2) * (dB(low) - 1)
    if n.startswith(("slab", "gym", "kettle")):
        dry = dry or 34
    if dry:
        b_ = band(x, None, 330, 2)
        x = (
            b_ + (x - b_) * np.exp(-np.arange(len(x)) / SR * dry)
        )  # a slab sings a little after the blow: its upper part is stopped early, so nothing sounds like metal
    n_ = len(x)
    h = int(n_ * hold)
    x *= fade(n_, 0.0008, 0.03)
    x[h:] *= np.cos(np.linspace(0, np.pi / 2, n_ - h)) ** 1.6
    return x / np.abs(x).max()


def body(f, s, seed):
    n = noise(s, f * 0.72, f * 1.5, seed, 2)[: int(s * SR)]
    n = n * np.exp(-T(s)[: len(n)] * 5.5 / s) * fade(len(n), 0.002, 0.05)
    return n / np.abs(n).max()  # weight without a note


def rub(n, rate, keep, lo, hi, rise=0.5):  # a piece of stone being dragged, swelling and stopping
    x = band(raw_load(F + n + ".flac", rate, False).copy(), lo, hi)[int(0.1 * SR) :][: int(keep * SR)]
    u = np.linspace(0, 1, len(x))
    x = x * np.clip(u / rise, 0, 1) ** 1.5 * np.clip((1 - u) / 0.12, 0, 1)
    return x / np.abs(x).max()


def seat(layers):
    return mix(*layers)


Z4 = lambda *v: v  # small, medium, large, very large
cob4, dr = ["cobble_a", "cobble_b", "cobble_d", "cobble_c"], ["drop_d", "drop_c", "drop_a", "drop_b"]


# ---- the plates. hit(size, take) for each kind. The small ones come in crowds, so they carry less weight
def p1(z, i):
    r = Z4(1.0, 0.74, 0.60, 0.52)[z]
    return [
        (
            strike(
                cob4[i % 4], r + 0.03 * i, Z4(0.09, 0.16, 0.26, 0.34)[z], Z4(150, 105, 80, 75)[z], 3000, 4
            ),
            0,
            0,
        ),
        (strike(f"stone_on_stone_{'abc'[i % 3]}", r * 1.1, Z4(0.05, 0.07, 0.10, 0.12)[z], 220, 5000), -5, 0),
        (strike(thump[i % 4], 1.0, Z4(0.08, 0.13, 0.20, 0.26)[z], 85, 420), Z4(-14, -7, -3, -2)[z], 0),
    ]


def p2(z, i):
    r = Z4(1.45, 1.12, 0.92, 0.80)[z]
    return [
        (
            strike(
                ("slab_a", "slab_b", "slab_a", "door_a")[i % 4] if z > 1 else ("slab_a", "door_a")[i % 2],
                r + 0.04 * i,
                Z4(0.10, 0.19, 0.32, 0.42)[z],
                Z4(150, 100, 80, 75)[z],
                4200,
                2,
            ),
            0,
            0,
        ),
        (strike(cob4[(i + 1) % 4], r * 0.8, Z4(0.06, 0.09, 0.12, 0.14)[z], 160, 3000), -7, 0),
        (strike(thump[i % 4], 0.95, Z4(0.08, 0.13, 0.20, 0.26)[z], 85, 380), Z4(-12, -4, -3, -2)[z], 0),
        (
            body(Z4(180, 140, 120, 110)[z], Z4(0.07, 0.12, 0.20, 0.26)[z], 500 + 10 * z + i),
            Z4(-16, -9, -7, -6)[z],
            0,
        ),
    ]


def p3(z, i):
    r = Z4(1.7, 1.3, 1.08, 0.95)[z]
    return [
        (
            strike(dr[i % 4], r + 0.02 * i, Z4(0.10, 0.18, 0.30, 0.40)[z], Z4(150, 100, 82, 75)[z], 5000, 5),
            0,
            0,
        ),
        (strike(thump[(i + 1) % 4], 0.95, Z4(0.07, 0.12, 0.20, 0.26)[z], 85, 380), Z4(-13, -6, -2, -1)[z], 0),
        (strike(("rock_a", "rock_b")[i % 2], 1.1, Z4(0.06, 0.12, 0.22, 0.30)[z], 700, 5500), -14, 0.012),
    ]


def p4(z, i):
    r = Z4(1.2, 0.95, 0.80, 0.70)[z]
    return [
        (strike("concrete_a", r + 0.03 * i, Z4(0.06, 0.09, 0.12, 0.14)[z], 200, 6500), 0, 0),
        (strike(f"stone_on_stone_{'cab'[i % 3]}", r * 0.9, 0.05, 700, 7500), -3, 0),
        (strike(thump[i % 4], 0.9, Z4(0.09, 0.17, 0.28, 0.36)[z], 80, 330), Z4(-10, -2, 1, 2)[z], 0.004),
        (
            body(Z4(170, 135, 115, 105)[z], Z4(0.07, 0.13, 0.22, 0.28)[z], 520 + 10 * z + i),
            Z4(-14, -6, -3, -2)[z],
            0.004,
        ),
    ]


LEAD5 = Z4(
    0.03, 0.06, 0.09, 0.11
)  # the slide comes before the landing, so the page must start it this much early


def p5(z, i):
    r = Z4(1.3, 1.0, 0.85, 0.75)[z]
    s = LEAD5[z]
    return [
        (rub(("drag_a", "drag_b")[i % 2], r, s + 0.015, 140, 4200, 0.7), -9, 0),
        (
            strike(
                ("slab_a", "door_a")[i % 2],
                r + 0.03 * i,
                Z4(0.09, 0.16, 0.26, 0.34)[z],
                Z4(150, 100, 80, 75)[z],
                3600,
                4,
            ),
            0,
            s,
        ),
        (strike(thump[i % 4], 1.0, Z4(0.07, 0.12, 0.20, 0.26)[z], 85, 400), Z4(-13, -6, -3, -2)[z], s),
    ]


def p6(z, i):
    r = Z4(1.7, 1.3, 1.05, 0.92)[z]
    return [
        (
            strike(
                ("block_a", "block_b")[i % 2],
                r + 0.03 * i,
                Z4(0.09, 0.15, 0.26, 0.32)[z],
                Z4(160, 125, 108, 100)[z],
                3200,
                3,
                0.4,
                4,
            ),
            0,
            0,
        ),
        (strike("kettle_a", r * 0.8, Z4(0.05, 0.08, 0.11, 0.13)[z], 160, 2200), -5, 0),
    ]


PLATES = [p1, p2, p3, p4, p5, p6]
# ---- pressing a muscle: one strong blow, over in a quarter of a second
own_head = lambda keep, lo, hi: (
    lambda x: x[: int(keep * SR)] * np.cos(np.linspace(0, np.pi / 2, int(keep * SR))) ** 1.4
)(
    band(
        np.frombuffer(
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    str(HERE0 / "head.flac"),
                    "-ac",
                    "1",
                    "-ar",
                    str(SR),
                    "-f",
                    "f32le",
                    "-",
                ],
                capture_output=True,
            ).stdout,
            np.float32,
        ).astype(float),
        lo,
        hi,
        3,
    )
)
unit = lambda x: x / np.abs(x).max()
PRESS = [
    lambda: [
        (strike("cobble_d", 0.68, 0.24, 85, 3200, 1), 0, 0),
        (strike("stone_on_stone_a", 0.78, 0.09, 220, 5000), -2, 0),
        (strike("stone_thump_b", 1.05, 0.20, 85, 420), -7, 0),
    ],
    lambda: [
        (strike("slab_a", 0.86, 0.34, 78, 4000, 3), 0, 0),
        (strike("cobble_b", 0.70, 0.14, 140, 2600), -5, 0),
        (body(118, 0.22, 600), -4, 0),
    ],
    lambda: [
        (strike("drop_d", 1.0, 0.32, 78, 5000, 5), 0, 0),
        (strike("stone_thump_c", 0.95, 0.24, 82, 380), -1, 0),
        (strike("rock_b", 1.0, 0.18, 800, 5000), -15, 0.015),
    ],
    lambda: [
        (strike("concrete_a", 0.82, 0.12, 180, 6500), 0, 0),
        (strike("stone_on_stone_c", 0.8, 0.05, 800, 7500), -3, 0),
        (strike("stone_thump_b", 0.88, 0.28, 82, 320), -3, 0.003),
        (body(116, 0.22, 601), -6, 0.003),
    ],
    lambda: [
        (strike("slab_b", 0.95, 0.16, 85, 3600, 3), -3, 0),
        (strike("stone_thump_a", 1.05, 0.14, 85, 420), -6, 0),
        (strike("slab_a", 0.78, 0.30, 78, 3000, 4), 0, 0.085),
        (strike("stone_thump_b", 0.92, 0.24, 80, 360), -2, 0.085),
    ],
    lambda: [
        (unit(own_head(0.38, 90, 700)), -3, 0),
        (strike("cobble_a", 0.72, 0.14, 150, 3200), 0, 0),
        (strike("stone_on_stone_b", 0.8, 0.06, 400, 5500), -7, 0),
    ],
]
# ---- going back: the same stone, softer and a little lower, so it answers the press
BACK = [
    lambda: [
        (strike("cobble_a", 0.60, 0.19, 85, 2300, 1), 0, 0),
        (strike("stone_on_stone_b", 0.66, 0.08, 200, 3600), -4, 0),
        (strike("stone_thump_c", 1.0, 0.16, 85, 360), -8, 0),
    ],
    lambda: [(strike("slab_b", 0.78, 0.26, 78, 2400, 3), 0, 0), (body(108, 0.18, 610), -5, 0)],
    lambda: [
        (strike("drop_c", 0.92, 0.26, 78, 2600, 4), 0, 0),
        (strike("stone_thump_a", 0.92, 0.20, 80, 340), -2, 0),
    ],
    lambda: [
        (rub("drag_a", 0.85, 0.16, 110, 2600, 0.75), -4, 0),
        (strike("slab_a", 0.74, 0.22, 78, 2200, 3), 0, 0.15),
        (strike("stone_thump_b", 0.95, 0.18, 82, 360), -4, 0.15),
    ],
    lambda: [
        (strike("cobble_b", 0.66, 0.13, 95, 2400, 3), -1, 0),
        (strike("cobble_d", 0.52, 0.20, 78, 1900, 5), 0, 0.095),
        (strike("stone_thump_c", 0.92, 0.16, 82, 340), -4, 0.095),
    ],
]


# ---- one rep: hands on, the pull, the way back up, the weight landing
def moving(
    n, s, lo, hi, seed, rate=1.0, weave=0
):  # a dragged thing, as loud as the bar is fast. n None: a rope's own rub
    u = np.linspace(0, 1, int(s * SR))
    v = slide(u)
    x = (
        np.concatenate([raw_load(F + n + ".flac", rate, False)[int(0.15 * SR) : -int(0.15 * SR)]] * 8)
        if n
        else noise(s, lo, hi, seed)
    )
    k = int(0.05 * SR)
    if n:  # laid end to end with soft joins, so no seam is heard
        p = raw_load(F + n + ".flac", rate, False)[int(0.12 * SR) : -int(0.12 * SR)].copy()
        w = np.linspace(0, 1, k) ** 0.5
        p[:k] *= w
        p[-k:] *= w[::-1]
        x = np.zeros(int(s * SR) + len(p))
        at = 0
        while at < int(s * SR):
            m = min(len(p), len(x) - at)
            x[at : at + m] += p[:m]
            at += len(p) - k
    x = band(x[: len(u)], lo, hi) * v**1.2
    pos = 10 * u**3 - 15 * u**4 + 6 * u**5
    x = x * (1 + weave * np.sin(2 * np.pi * pos * 22 + seed))
    return x / np.abs(x).max()


cloth = lambda g=0: [
    (take(R + "cloth4.ogg", 0.95, 0.26, 260, 4200), g, 0),
    (take(R + "handleSmallLeather.ogg", 1.0, 0.12, 260, 3500), g - 5, 0.05),
]
hush = lambda s: np.zeros(int(s * SR)) + 1e-7
REP = {  # grip, pull(j), back(j), landing(j), and how loud the pull and the way back are
    1: (
        cloth(),
        lambda j: moving("drag_a", 1.25, 110, 1500, 700 + j, 0.8 + 0.05 * j),
        lambda j: moving("drag_b", 2.1, 110, 1100, 710 + j, 0.7 + 0.05 * j),
        lambda j: p2(3, j),
        -30,
        -34,
    ),
    2: (
        cloth(),
        lambda j: moving(None, 1.25, 300, 1500, 720 + j, 1, 0.7),
        lambda j: moving(None, 2.1, 260, 1100, 730 + j, 1, 0.7),
        lambda j: [
            (strike(("dumb_a", "dumb_b", "dumb_a")[j], 0.9 + 0.05 * j, 0.26, 88, 1800, 2), 0, 0),
            (strike("block_b", 1.1, 0.20, 110, 1200, 0, 0.35, 4), -4, 0),
            (strike("dumb_b", 1.1, 0.10, 100, 1600), -12, 0.11),
        ],
        -34,
        -38,
    ),
    3: (cloth(), lambda j: hush(0.4), lambda j: hush(0.4), lambda j: p3(3, j), -90, -90),
    4: (
        [
            (take(R + "handleSmallLeather2.ogg", 0.8, 0.25, 220, 3600), 0, 0),
            (take(R + "cloth2.ogg", 0.9, 0.3, 220, 3000), -4, 0.03),
        ],
        lambda j: moving("scrape_a", 1.25, 160, 1400, 740 + j, 0.55 + 0.04 * j, 0.5),
        lambda j: moving("scrape_a", 2.1, 150, 1000, 750 + j, 0.48 + 0.04 * j, 0.5),
        lambda j: p6(3, j),
        -31,
        -35,
    ),
    5: (
        cloth(),
        lambda j: moving(None, 1.25, 260, 1200, 760 + j, 1, 0.4),
        lambda j: moving(None, 2.1, 240, 900, 770 + j, 1, 0.4),
        lambda j: [
            (
                strike(
                    ("gymplates_a", "gymplates_b", "gymplates_a")[j],
                    0.62 + 0.03 * j,
                    0.26,
                    120,
                    850,
                    3,
                    0.35,
                    3,
                    38,
                ),
                -4,
                0,
            ),
            (strike("block_a", 1.05, 0.24, 105, 700, 2, 0.35, 4), 0, 0),
        ],
        -36,
        -40,
    ),
}

# ---- the third round. He wants the press to be the pointing sound itself, only deeper. So it is the same recording (stone set on stone), slowed: once is an octave down, twice is two
tock = lambda oct_, keep, lo=80, hi=6000, n="a", low=0: strike(
    f"stone_on_stone_{n}", 1.5 * 0.5**oct_, keep, lo, hi, low
)
TOCK = [
    lambda: [(tock(1, 0.10, 170, 5000), 0, 0), (tock(1, 0.08, 170, 4000, "b"), -7, 0.003)],
    lambda: [(tock(1.6, 0.16, 105, 4200, "a", 2), 0, 0), (tock(1, 0.06, 300, 5500, "b"), -7, 0)],
    lambda: [(tock(2.1, 0.22, 85, 3600, "a", 3), 0, 0), (tock(1.1, 0.07, 260, 5000, "b"), -6, 0)],
    lambda: [
        (tock(2.1, 0.24, 85, 3200, "a", 4), 0, 0),
        (tock(1.2, 0.08, 240, 5000, "c"), -4, 0),
        (strike("stone_thump_b", 1.0, 0.22, 85, 380), -4, 0.002),
    ],
    lambda: [
        (tock(0, 0.03, 700, 7000), -2, 0),
        (tock(2.4, 0.26, 80, 2600, "a", 4), 0, 0.004),
        (strike("stone_thump_c", 0.95, 0.26, 80, 340), -3, 0.004),
    ],
]


def folder(n):
    global OUT, HERE
    OUT = {}
    HERE = HERE0 / "options" / n
    HERE.mkdir(parents=True, exist_ok=True)


if "plates" in asked:
    for k, hit in enumerate(PLATES, 1):
        folder(f"plates-{k}")
        for i in range(4):
            save(f"lock_s_{i + 1}", mix(*hit(0, i)), -20, air=7000)
            save(f"lock_m_{i + 1}", mix(*hit(1, i)), -18, air=6500)
            save(f"lock_l_{i + 1}", mix(*hit(2, i)), -16, air=6000)
        for i in range(2):
            save(f"foot_{i + 1}", mix(*hit(3, i)), -15.5, air=5500)
        for i in range(5):
            save(f"chip_{i + 1}", mix(*hit(0, i)), -21, air=6500)
        save("ring", np.zeros(4800) + 1e-9, -120)
        s = 3.0
        u = np.linspace(0, 1, int(s * SR))
        swell = np.clip((u - 0.14) / 0.3, 0, 1) ** 1.5 * np.clip((0.93 - u) / 0.25, 0, 1)
        lead = LEAD5 if hit is p5 else (0,) * 4
        parts = [
            (x, g - (9 if j < 4 else 1), at + t - lead[z])
            for j, (at, z) in enumerate(((1.02, 0), (1.44, 1), (1.82, 0), (2.18, 1), (2.58, 3)))
            for x, g, t in hit(z, j)
        ]
        save(
            "arrive",
            None,
            -25,
            stereo=[
                mix(
                    (sweep(s, lambda u: 260 + 420 * u, 101 + c)[: len(u)] * swell, -19, 0),
                    *parts,
                    length=s + 0.2,
                )
                for c in range(2)
            ],
            air=5500,
        )
        save("enter", mix(*hit(2, 1), length=0.9), -18, air=6000)
if "press" in asked:
    for k, f in enumerate(PRESS, 1):
        folder(f"press-{k}")
        save("choose", mix(*f()), -17.5, air=6500)
if "tock" in asked:
    for k, f in enumerate(TOCK, 1):
        folder(f"tock-{k}")
        save("choose", mix(*f()), -17.5, air=7000)
if "back" in asked:
    for k, f in enumerate(BACK, 1):
        folder(f"back-{k}")
        save("back", mix(*f()), -22, air=4500)
if "rep" in asked:
    for k, (g, pull, ret, land, lp, lr) in REP.items():
        folder(f"rep-{k}")
        save("grip", mix(*g), -30, air=5000)
        for j in range(3):
            save(f"pull_{j + 1}", pull(j), lp, air=3500)
            save(f"return_{j + 1}", ret(j), lr, air=3000)
            save(f"down_{j + 1}", mix(*land(j)), -22, air=4500)
