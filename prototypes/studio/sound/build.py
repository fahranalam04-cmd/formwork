"""Makes every sound on the page from CC0 recordings (raw/) and synthesis, and writes them next to this file as FLAC.   python build.py
One room, one metal, one key: D and A only, so anything can sound over anything else. Each impact is a bright latch, a metal body, a low thump and a short ring."""

import subprocess, sys, json, pathlib, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly

HERE = pathlib.Path(__file__).parent
RAW = HERE / "raw"
SR = 48000
rng = np.random.default_rng(4)
OUT = {}
ONLY = tuple(sys.argv[1:])  # names (or their starts) to make; nothing else is rewritten
if ONLY:
    OUT = json.loads((HERE / "sounds.json").read_text())


def load(p, rate=1.0, skip=True, keep=None):
    x = np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(RAW / p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
            capture_output=True,
        ).stdout,
        np.float32,
    ).astype(float)
    if skip:
        x = x[
            max(0, int(np.argmax(np.abs(x) > 0.08 * np.abs(x).max())) - 24) :
        ]  # nothing before the hit: half a millisecond at most
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    if keep:
        n = int(keep * SR)
        x = x[:n] * fade(min(n, len(x)), 0, 0.3)
    return x / np.abs(x).max()


T = lambda s: np.arange(int(s * SR)) / SR


def fade(n, a=0.001, r=0.02):
    e = np.ones(n)
    i, o = max(1, int(a * SR)), max(1, min(n, int(r * SR if r > 0.29 or True else 0)))
    e[:i] *= np.linspace(0, 1, i)
    e[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return e


def band(x, lo=None, hi=None, order=2):
    if lo:
        x = sosfilt(butter(order, lo, "hp", fs=SR, output="sos"), x)
    if hi:
        x = sosfilt(butter(order, hi, "lp", fs=SR, output="sos"), x)
    return x


dB = lambda v: 10 ** (v / 20)


def mix(*L, length=None):  # (sound, level in dB, seconds in)
    n = max(int(at * SR) + len(x) for x, _, at in L)
    n = int(length * SR) if length else n
    o = np.zeros(n)
    for x, g, at in L:
        i = int(at * SR)
        m = min(len(x), n - i)
        o[i : i + m] += x[:m] * dB(g)
    return o


def sub(a, b, s, sharp=5):
    t = T(s)
    f = b + (a - b) * np.exp(-t * 18)
    p = 2 * np.pi * np.cumsum(f) / SR
    return (
        (
            np.sin(p)
            + 0.55 * np.sin(2 * p) * np.exp(-t * 6)
            + 0.38 * np.sin(3 * p + 0.4) * np.exp(-t * 10)
            + 0.20 * np.sin(4 * p) * np.exp(-t * 14)
        )
        * np.exp(-t * sharp / s)
        * fade(len(t), 0.002, 0.04)
    )  # overtones, so a laptop speaker that cannot play the note still carries the weight


RATIO = np.array([1, 1.59, 2.14, 2.30, 2.65, 2.92, 3.50, 4.06, 4.60, 5.15])  # how a flat steel plate rings


def plate(f0, s, damp=1.0, seed=0):
    r = np.random.default_rng(seed)
    t = T(s)
    return sum(
        np.sin(2 * np.pi * f0 * q * (1 + r.uniform(-0.012, 0.012)) * t + r.uniform(0, 6.28))
        * np.exp(-t * (6 + 5 * q * damp) / s)
        * 0.8**i
        for i, q in enumerate(RATIO)
    ) * fade(len(t), 0.0006, 0.03)


def tone(f, s, parts=((1, 1), (2, 0.35), (3, 0.12)), attack=0.008):
    t = T(s)
    return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (3.2 + 1.6 * k) / s) for k, a in parts) * fade(
        len(t), attack, 0.08
    )


def noise(s, lo, hi, seed=1, order=2):
    r = np.random.default_rng(seed)
    return band(r.standard_normal(int(s * SR) + 4000), lo, hi, order)[4000:]


def sweep(s, f, seed=1, q=1.1):  # noise through a band that moves: f(0..1) gives its middle
    x = noise(s, 60, 9000, seed)
    n = len(x)
    u = np.linspace(0, 1, n)
    F = np.clip(f(u), 40, 9000)
    lo = hi = bp = 0.0
    o = np.empty(n)
    g = np.tan(np.pi * F / SR)
    k = 1 / q
    a = 1 / (1 + g * (g + k))
    s1 = s2 = 0.0
    for i in range(n):
        v3 = x[i] - s2
        v1 = a[i] * s1 + g[i] * a[i] * v3
        v2 = s2 + g[i] * a[i] * s1 + g[i] * g[i] * a[i] * v3
        s1 = 2 * v1 - s1
        s2 = 2 * v2 - s2
        o[i] = v1
    return o


slide = lambda u: (
    30 * u**2 * (1 - u) ** 2 / 1.875
)  # how fast the camera and the lift are moving: the same curve the page uses


def loud(x):  # loudest 50 ms, weighted roughly the way ears are
    y = band(np.atleast_2d(x).mean(0) if np.ndim(x) > 1 else x, 45, None, 1)
    y = y + 0.6 * band(y, 1800, None, 1)
    w = int(0.05 * SR)
    e = np.convolve(y**2, np.ones(w) / w, "same")
    return 10 * np.log10(e.max() + 1e-12)


STONE = set(
    "bat boot bounce canvas club court cup fall hold kick land_grass land_shuttle net pads palm punch racket release shuttle sole splash step swing swish toe turf volley".split()
)  # the sports as they were on 22 December: kept in stone/ for ?sound=stone. The sports as they are now are made by sports.py


def save(name, x, level=-18, stereo=None, air=11000):
    if name.rstrip("0123456789").rstrip("_") in STONE:
        name = "stone/" + name
    if ONLY and not name.startswith(ONLY):
        return
    x = np.atleast_2d(np.array(stereo if stereo is not None else x))
    x = np.array([band(c, 34, air, 2) for c in x])
    x *= dB(level - loud(x))
    pk = np.abs(x).max()
    if pk > 0.5:
        x = np.sign(x) * np.where(
            np.abs(x) > 0.5, 0.5 + 0.39 * np.tanh((np.abs(x) - 0.5) / 0.39), np.abs(x)
        )  # round the very top instead of cutting it
    x[:, -240:] *= np.linspace(1, 0, 240)
    x[:, 0] = 0
    OUT[name] = dict(
        s=round(x.shape[1] / SR, 3),
        ch=x.shape[0],
        peak=round(float(np.abs(x).max()), 3),
        squash=round(float(max(1, pk / 0.89)), 2),
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "f32le",
            "-ar",
            str(SR),
            "-ac",
            str(x.shape[0]),
            "-i",
            "-",
            "-sample_fmt",
            "s16",
            "-compression_level",
            "8",
            str(HERE / f"{name}.flac"),
        ],
        input=x.T.astype(np.float32).tobytes(),
        check=True,
    )


wide = lambda x, y, m: [x * m + y * (1 - m), x * m - y * (1 - m)]

K, M, R = "kenney-impact/", "oga-metal-wood/", "kenney-rpg/"
latch = [
    load(R + "metalLatch.ogg", 0.82, keep=0.09),
    load("oga-rpg80/lock_02.ogg", 0.80, keep=0.08),
    load("oga-rpg80/lock_01.ogg", 0.74, keep=0.08),
    load(M + "metal_hit_04.ogg", 0.70, keep=0.09),
]
# ---- crystal. Every plate that comes home is a cut facet: a real glass tap, then the clear note that piece of crystal would ring at.   (the metal version he had before is kept in metal/)
CUT = np.array([1, 2.32, 4.25, 6.63, 9.38, 12.5])  # how a struck piece of glass rings


def glass(f0, s, bright=0.55, seed=0, soft=0.0008, beat=0.0016):
    r = np.random.default_rng(seed)
    t = T(s)
    o = np.zeros(len(t))
    for i, q in enumerate(CUT):
        f = f0 * q * (1 + (r.uniform(-0.006, 0.006) if i else 0))
        if f < 13500:
            o += (
                bright**i
                * np.exp(-t * (4.6 * q**0.72) / s)
                * (
                    np.sin(2 * np.pi * f * t + r.uniform(0, 6.28))
                    + 0.6 * np.sin(2 * np.pi * f * (1 + beat * r.uniform(0.6, 1.4)) * t + r.uniform(0, 6.28))
                )
            )
    return o / 1.6 * fade(len(t), soft, 0.06)


def dust(
    s, many, pitch, seed, long=0.22, soft=0.0012
):  # a cloud of tiny shards, left and right: many(u) of them a second, at pitch(u)
    r = np.random.default_rng(seed)
    o = np.zeros((2, int(s * SR) + int(0.6 * SR)))
    t = 0.0
    while t < s:
        u = t / s
        t += r.exponential(1 / max(0.5, many(u)))
        f = pitch(u) * r.choice([0.749, 1, 1, 1.122, 1.498, 2])
        g = glass(f, long * r.uniform(0.6, 1.4), 0.34, int(r.integers(1e9)), soft)
        i = int(min(t, s) * SR)
        m = min(len(g), o.shape[1] - i)
        p = r.uniform(0.12, 0.88)
        a = r.uniform(0.25, 1) ** 1.6
        o[0, i : i + m] += g[:m] * a * np.cos(p * np.pi / 2)
        o[1, i : i + m] += g[:m] * a * np.sin(p * np.pi / 2)
    return o


G = lambda kind, i, rate, keep, lo, hi: band(
    load(K + f"impactGlass_{kind}_00{i}.ogg", rate, keep=keep), lo, hi
)


# a slab: a thick block of stone or crystal coming to rest. The same body as the head (its weight at 55 to 160 Hz, its warmth at 160 to 400), only smaller, and gone sooner. No falling pitch and no long pure note: those are what make a drum
def slab(f0, s, seed=0, warm=0.62, low=1.0):
    r = np.random.default_rng(seed)
    t = T(s)
    P = (
        (1, low, 1),
        (1.5, 0.42 * low, 1.25),
        (2, warm, 1.35),
        (2.99, warm * 0.62, 1.9),
        (4.02, warm * 0.34, 2.6),
        (5.43, warm * 0.16, 3.6),
    )
    return (
        sum(
            a
            * (
                np.sin(2 * np.pi * f0 * q * t)
                + 0.5 * np.sin(2 * np.pi * f0 * q * (1.006 + r.uniform(0, 0.006)) * t + r.uniform(0, 1))
            )
            * np.exp(-t * 5.2 * d / s)
            for q, a, d in P
        )
        / 1.5
        * fade(len(t), 0.0025, 0.05)
    )


F = "freesound/"
rock = lambda n, rate, keep, lo, hi: band(
    load(F + n + ".flac", rate, keep=keep), lo, hi
)  # real stone: blows on a stone floor, and two big cobblestones meeting


def cut(
    n, at, s, lo=None, hi=None, rate=1.0, tail=0.75, soft=0.0006
):  # one moment of a freesound recording, from `at` seconds
    x = band(load(F + n + ".flac", skip=False), lo, hi)[int(at * SR) : int((at + s * rate) * SR)]
    x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x) * 1.0
    x *= fade(len(x), soft, tail * s)
    return x / np.abs(x).max()


edge = lambda f, s, seed: glass(f, s, 0.42, seed, 0.0006)  # the short clear note of a cut edge
THUMP, COB = (
    ["stone_thump_b", "stone_thump_c", "stone_thump_a", "stone_thump_b"],
    ["cobble_a", "cobble_b", "cobble_d", "cobble_c"],
)
for i in range(4):
    # small: mostly the warm middle, a little weight. They come in crowds, so they must not carry the bass
    save(
        f"lock_s_{i + 1}",
        mix(
            (slab(146.83, 0.20, 600 + i, 0.8, 0.8), -4, 0),
            (rock(COB[i], 1.12 + 0.05 * i, 0.13, 170, 3000), 0, 0),
            (G("light", i, 0.74 + 0.03 * i, 0.08, 900, 7000), -7, 0),
            (edge(1174.7, 0.16, 604 + i), -16, 0.001),
            (G("light", (i + 1) % 4, 0.70, 0.05, 700, 5000), -15, 0.024),
        ),
        air=8000,
    )
    save(
        f"lock_m_{i + 1}",
        mix(
            (slab(110, 0.36, 610 + i, 0.75, 0.85), -7, 0),
            (rock(THUMP[i], 1.10 + 0.03 * i, 0.22, 60, 700), -7, 0),
            (rock(COB[i], 0.92 + 0.04 * i, 0.20, 150, 2800), 1, 0),
            (G("medium", i, 0.72 + 0.03 * i, 0.12, 600, 6500), -7, 0),
            (edge(880, 0.24, 614 + i), -16, 0.001),
            (rock(COB[(i + 1) % 4], 0.85, 0.08, 200, 2200), -10, 0.030),
        ),
        air=7500,
    )
    save(
        f"lock_l_{i + 1}",
        mix(
            (slab(73.42, 0.60, 620 + i, 0.85), -6, 0),
            (rock(THUMP[i], 0.90 + 0.03 * i, 0.34, 45, 700), -5, 0),
            (rock(COB[i], 0.76 + 0.03 * i, 0.30, 110, 2600), 2, 0),
            (G("heavy", i, 0.66 + 0.02 * i, 0.16, 500, 6000), -6, 0),
            (edge(587.33, 0.34, 624 + i), -15, 0.001),
            (rock(COB[(i + 1) % 4], 0.70, 0.10, 150, 2000), -9, 0.036),
        ),
        air=7000,
    )
for i in range(2):
    save(
        f"foot_{i + 1}",
        mix(
            (slab(73.42, 0.80, 630 + i, 0.85), -5, 0),
            (slab(55, 0.5, 632 + i, 0.3), -13, 0),
            (rock(THUMP[i], 0.78 + 0.04 * i, 0.40, 38, 700), -4, 0),
            (rock(COB[1 - i], 0.66, 0.34, 100, 2400), 2, 0),
            (G("heavy", 4 - i, 0.60, 0.18, 400, 5500), -6, 0),
            (edge(440, 0.45, 634 + i), -15, 0.001),
            (rock(COB[i], 0.62, 0.12, 130, 1800), -9, 0.040),
        ),
        air=6500,
    )
# the rest of a group seating behind its first plate: small stones, no bass
for i in range(5):
    save(
        f"chip_{i + 1}",
        mix(
            (
                rock(
                    ["cobble_a", "cobble_b", "cobble_c", "cobble_d", "stone_on_stone_a"][i],
                    1.25,
                    0.05,
                    260,
                    3200,
                ),
                0,
                0,
            ),
            (slab(220, 0.09, 640 + i, 0.6, 0.5), -6, 0),
            (G("light", i, 0.85, 0.035, 1000, 6000), -14, 0),
        ),
        air=6500,
    )
save(
    "ring",
    mix(
        (glass(293.66, 2.6, 0.30, 70, 0.012, 0.0011), 0, 0),
        (glass(440, 2.2, 0.22, 71, 0.02, 0.0013), -9, 0.02),
    ),
    air=6500,
)
# the head: everything at once, then a long open fifth that dies away
t = T(3.4)
chord = (
    sum(
        a * np.sin(2 * np.pi * f * (1 + d) * t + p)
        for f, a in ((36.71, 0.45), (73.42, 0.9), (110, 0.7), (146.83, 0.62), (220, 0.34), (293.66, 0.15))
        for d, p in ((0, 0), (0.0016, 1.3))
    )
    * np.exp(-t * 1.35)
    * fade(len(t), 0.02, 0.5)
)
side = (
    sum(
        a * np.sin(2 * np.pi * f * (1 + d) * t + p)
        for f, a, d, p in (
            (73.42, 0.5, 0.003, 2),
            (110, 0.6, -0.0025, 0.7),
            (146.83, 0.5, 0.003, 4),
            (220, 0.3, -0.002, 1),
            (293.66, 0.12, 0.002, 3),
        )
    )
    * np.exp(-t * 1.5)
    * fade(len(t), 0.06, 0.5)
)
air = noise(3.4, 160, 1500, 8) * np.exp(-t * 2.4) * fade(len(t), 0.05, 0.6)
mid = mix(
    (band(load(K + "impactPlate_heavy_001.ogg", 0.80), 300, 2600), 9, 0.002),
    (band(load(K + "impactPlate_heavy_002.ogg", 0.92, keep=0.45), 380, 3000), 6, 0.004),
    (band(latch[0], 800, 7000), -5, 0),
    (band(latch[2], 800, 6000), -12, 0.011),
    (band(load(K + "impactPlate_heavy_001.ogg", 0.62), 32, 3200), 0, 0),
    (band(load(M + "metal_slam_01.ogg", 0.66), 60, 3600), 4, 0.003),
    (load(K + "impactSoft_heavy_003.ogg", 0.70), -2, 0),
    (plate(98, 1.1, 0.9, 77), -13, 0),
    (sub(76, 36, 0.75, 4.6), -4, 0),
    (chord, -13, 0),
    (air, -27, 0),
    length=3.4,
)
save(
    "head",
    None,
    -12,
    stereo=wide(
        mid,
        side * dB(-8) + noise(3.4, 300, 1800, 9) * np.exp(-t * 2.6) * fade(len(t), 0.05, 0.6) * dB(-24),
        0.72,
    ),
    air=8500,
)
# light running out across the floor
u = np.linspace(0, 1, int(1.7 * SR))
save(
    "wave",
    None,
    -30,
    stereo=[
        sweep(1.7, lambda u: 1500 * (1 - u) ** 1.6 + 210, s) * (1 - np.exp(-u * 26)) * (1 - u) ** 1.7
        for s in (12, 13)
    ],
    air=5000,
)
# under the build: shards turning in the air, more and higher as he fills in, over a quiet held D. It stops dead when the neck is in
n = int(5.1 * SR)
u = np.linspace(0, 1, n)
tt = np.arange(n) / SR
saw = lambda f, p: sum(np.sin(2 * np.pi * f * k * tt + p * k) / k for k in range(1, 15))
r = [
    sum(saw(f, p) * a for f, p, a in q)
    for q in (
        ((36.71, 0, 0.8), (73.6, 1, 0.6), (110.2, 2, 0.4)),
        ((36.71, 0.2, 0.8), (73.2, 2, 0.6), (109.8, 0.5, 0.4)),
    )
]


def open_up(x):  # brighter towards the end
    a, b, c = band(x, None, 95, 2), band(x, None, 240, 2), band(x, None, 640, 2)
    w = u**1.1 * 2
    x = band(x, 62, None, 2)
    a, b, c = band(a, 62, None, 2), band(b, 62, None, 2), band(c, 62, None, 2)
    return a * np.clip(1 - w, 0, 1) + b * (1 - np.abs(w - 1)).clip(0, 1) + c * np.clip(w - 1, 0, 1)


E = (0.10 + 0.90 * u**2.0) * np.clip(u / 0.10, 0, 1) * np.clip((1 - u) / 0.022, 0, 1)
cloud = (
    dust(5.1, lambda v: 7 + 34 * v**1.4, lambda v: 1174.7 * 2 ** (v * 1.0), 31)[:, :n]
    * (0.30 + 0.70 * u**1.3)
    * np.clip((1 - u) / 0.03, 0, 1)
)
cloud /= np.abs(cloud).max()
low = [open_up(q) * E for q in r]
top = max(np.abs(x).max() for x in low)
save("rise", None, -29, stereo=[low[c] / top * 0.5 + cloud[c] * 0.8 for c in range(2)], air=9000)
# the breath in before the head lands. It is over just before the hit, so the hit comes out of silence
n = int(0.56 * SR)
u = np.linspace(0, 1, n)
back_ = [
    sum(glass(f, 1.1, 0.4, 50 + c * 7 + k) for k, f in enumerate((587.33, 880, 1318.5)))[:n][::-1]
    for c in range(2)
]
save(
    "breath",
    None,
    -34,
    stereo=[
        (q / np.abs(q).max() + 0.35 * sweep(0.56, lambda u: 260 + 1500 * u**2, 50 + c))
        * u**2.2
        * np.clip((1 - u) / 0.05, 0, 1)
        for c, q in enumerate(back_)
    ],
    air=8000,
)  # struck crystal, played backwards
# the press: one clear facet, then all his shards wake and lift, from the middle outwards
n = int(1.5 * SR)
u = np.linspace(0, 1, n)
wake = dust(0.95, lambda v: 10 + 46 * np.sin(np.pi * v) ** 2, lambda v: 880 * 2 ** (1.3 * v), 77, 0.30)[:, :n]
wake /= np.abs(wake).max()
swell = [
    (lambda q: q / np.abs(q).max())(
        sum(glass(f, 1.6, 0.34, 80 + 5 * c + k) for k, f in enumerate((293.66, 440, 659.26)))[
            : int(0.8 * SR)
        ][::-1]
    )
    for c in range(2)
]
press = mix(
    (slab(73.42, 0.60, 650, 0.85), -7, 0),
    (rock("stone_thump_b", 0.92, 0.32, 45, 700), -6, 0),
    (rock("cobble_b", 0.78, 0.26, 130, 2600), 1, 0),
    (G("medium", 1, 0.80, 0.18, 400, 6500), -4, 0),
    (glass(587.33, 1.0, 0.50, 90), -13, 0.001),
    (glass(880, 1.0, 0.42, 91), -14, 0.045),
    (glass(1318.5, 0.8, 0.4, 92), -19, 0.095),
    length=1.5,
)
save(
    "enter",
    None,
    -18,
    stereo=[
        mix(
            (press, 0, 0),
            (wake[c], -9, 0.10),
            (swell[c] * np.linspace(0, 1, len(swell[c])) ** 1.5, -15, 0.12),
            length=1.5,
        )
        for c in range(2)
    ],
    air=10000,
)
for i in range(4):
    s = 0.52
    u = np.linspace(0, 1, int(s * SR))
    g = dust(s, lambda v: 12 + 40 * v, lambda v: 1174.7 * 2**v, 180 + i, 0.10).mean(0)[: len(u)]
    save(
        f"fly_{i + 1}",
        (sweep(s, lambda u: (260 + 60 * i) + (900 + 160 * i) * u**3, 80 + i, 0.9) + 1.1 * g / np.abs(g).max())
        * u**3.2
        * np.clip((1 - u) / 0.03, 0, 1),
        -30,
        air=9000,
    )
# pointing: a fingertip on cut glass. The page tunes it, so running over his body plays a quiet scale from his feet to his head
for i in range(6):
    save(
        f"tick_{i + 1}",
        mix(
            (glass(587.33, 0.24, 0.46, 300 + i, 0.0014), -5, 0),
            (glass(1174.7, 0.12, 0.4, 310 + i, 0.001), -13, 0.004),
            (G("light", i % 5, 0.78 + 0.03 * i, 0.07, 900, 7000), -1, 0),
            (band(load("kenney-interface/glass_00%d.ogg" % (i + 1), 0.72, keep=0.05), 900, 6500), -15, 0),
        ),
        -30,
        air=7500,
    )
for i in range(3):
    s = 1.05
    u = np.linspace(0, 1, int(s * SR))
    save(
        f"glide_{i + 1}",
        None,
        -34,
        stereo=[
            sweep(s, lambda u: 170 + (330 + 50 * i) * slide(u), 90 + 2 * i + c, 0.8) * slide(u)
            for c in range(2)
        ],
        air=1200,
    )
# pressing: a dense block of glass set down on stone. One contact, a warm body, and the block settling a moment later. Going back is the same block, lighter
heavy_glass = lambda rate, keep, lo, hi: band(load(F + "glass_down.flac", rate, keep=keep), lo, hi)
save(
    "choose",
    mix(
        (slab(110, 0.36, 660, 0.80, 1), -3, 0),
        (rock("stone_thump_c", 1.02, 0.24, 55, 600), -3, 0),
        (heavy_glass(0.56, 0.26, 150, 3600), 1, 0),
        (rock("cobble_a", 0.84, 0.12, 200, 2800), -5, 0),
        (G("medium", 2, 0.74, 0.08, 800, 6500), -5, 0),
        (edge(880, 0.34, 662), -13, 0.001),
        (heavy_glass(0.48, 0.10, 160, 2000), -11, 0.038),
    ),
    -21,
    air=7500,
)
save(
    "back",
    mix(
        (slab(146.83, 0.28, 670, 0.70, 0.85), -7, 0),
        (rock("stone_thump_a", 1.30, 0.16, 70, 520), -9, 0),
        (heavy_glass(0.66, 0.20, 180, 3200), 0, 0),
        (G("light", 1, 0.70, 0.07, 800, 5000), -12, 0),
        (edge(587.33, 0.30, 672), -17, 0.001),
        (heavy_glass(0.60, 0.08, 180, 2000), -10, 0.046),
    ),
    -25,
    air=6500,
)
# the machine coming in: a low motor-like swell, five parts seating, and the last one heavier
s = 3.0
u = np.linspace(0, 1, int(s * SR))
swell = np.clip((u - 0.14) / 0.3, 0, 1) ** 1.5 * np.clip((0.93 - u) / 0.25, 0, 1)
hum = (
    sum(
        np.sin(2 * np.pi * f * np.arange(len(u)) / SR + p) * a
        for f, p, a in ((73.42, 1, 0.8), (110, 2, 0.6), (146.83, 0.4, 0.5), (220, 0.9, 0.22))
    )
    * swell
)
parts = [
    (band(load(f, r_, keep=0.2), 160, 3600), g, at)
    for f, r_, g, at in (
        ("oga-mechanical-sounds/lightclunk1.wav", 0.74, -15, 1.02),
        (K + "impactMetal_medium_002.ogg", 0.80, -14, 1.44),
        ("oga-metal-impact-sounds/thud3.wav", 0.72, -14, 1.82),
        (K + "impactMetal_medium_000.ogg", 0.72, -12, 2.18),
    )
]
save(
    "arrive",
    None,
    -25,
    stereo=wide(
        mix(
            (hum, -24, 0),
            (sweep(s, lambda u: 190 + 420 * u, 101)[: len(u)] * swell, -13, 0),
            *parts,
            (band(load(K + "impactPlate_heavy_000.ogg", 0.78, keep=0.4), 45, 3000), -6, 2.58),
            (band(load(K + "impactPlate_heavy_000.ogg", 1, keep=0.3), 300, 2400), -1, 2.581),
            (sub(76, 40, 0.28), -7, 2.58),
            length=s + 0.15,
        ),
        mix((sweep(s, lambda u: 210 + 440 * u, 102)[: len(u)] * swell, -14, 0), length=s + 0.15),
        0.74,
    ),
    air=5500,
)
u = np.linspace(0, 1, int(1.3 * SR))
save(
    "depart",
    None,
    -30,
    stereo=[
        sweep(1.3, lambda u: 520 - 330 * u, 105 + c) * (1 - u) ** 1.6 * np.clip(u / 0.12, 0, 1)
        for c in range(2)
    ],
    air=2200,
)  # the machine going away again
save(
    "grip",
    mix(
        (band(load(R + "cloth3.ogg", 0.9), 140, 3200), -2, 0),
        (band(load(K + "impactMetal_light_002.ogg", 0.62, keep=0.12), 300, 3400), -13, 0.13),
    ),
    -30,
    air=4500,
)


def cable(
    s, bright, seed
):  # a coated cable over a pulley: noise and tiny strand ticks, both exactly as fast as the bar is moving
    u = np.linspace(0, 1, int(s * SR))
    v = slide(u)
    pos = 10 * u**3 - 15 * u**4 + 6 * u**5
    x = sweep(s, lambda u: 240 + bright * slide(u), seed, 1.4) * v**1.1
    y = band(np.random.default_rng(seed).standard_normal(len(u)), 70, 170) * v * 1.2
    k = np.flatnonzero(np.diff(np.floor(pos * 14 + (seed % 7) / 7)))
    z = np.zeros(len(u))
    for i, j in enumerate(k):
        c = plate(520 + 45 * ((i + seed) % 3), 0.026, 2, i + seed) * v[j] ** 1.5 * rng.uniform(0.6, 1)
        m = min(len(c), len(z) - j)
        z[j : j + m] += c[:m]
    w = load("oga-winch/winch - Marker #7.wav", 1.83 / s * 0.86)
    w = np.pad(w, (0, max(0, len(u) - len(w))))[: len(u)]
    w = band(w, 220, 1500) * v
    w /= np.abs(w).max()
    x, z = x / np.abs(x).max(), z / np.abs(z).max()
    return mix((x, -15, 0), (y / np.abs(y).max(), -13, 0), (z, -1, 0), (w, -4, 0), length=s)


for j in range(3):
    save(
        f"pull_{j + 1}",
        mix(
            (cable(1.25, 520, 110 + 2 * j), -3, 0),
            (band(load(K + "impactPlate_medium_001.ogg", 0.74, keep=0.2), 120, 2400), -11, 0.05),
            (band(load("oga-metal-impact-sounds/clink1_0.wav", 0.62, keep=0.1), 300, 2600), -21, 0.075),
        ),
        -28,
        air=3800,
    )
for j in range(3):
    save(f"return_{j + 1}", cable(2.1, 330, 111 + 2 * j), -32, air=2800)
for i in range(3):
    save(
        f"down_{i + 1}",
        mix(
            (
                band(
                    load(K + f"impactPlate_heavy_00{[2, 0, 4][i]}.ogg", 0.74 + 0.02 * i, keep=0.34), 50, 2300
                ),
                0,
                0,
            ),
            (
                band(load(K + f"impactPlate_heavy_00{[2, 0, 4][i]}.ogg", 1, keep=0.3), 300, 2400),
                [5, 5, 3][i],
                0.001,
            ),
            (load(K + f"impactSoft_heavy_00{i + 1}.ogg", 0.86), -5, 0),
            (
                band(load("oga-metal-impact-sounds/clink1_0.wav", 0.58 + 0.04 * i, keep=0.12), 250, 2400),
                -17,
                0.034 + 0.006 * i,
            ),
            (band(load(K + "impactMetal_light_001.ogg", 0.6, keep=0.1), 300, 2200), -23, 0.078),
        ),
        -25,
        air=3800,
    )
# ---- sports: the air a racket or a club pushes aside, and the moment it meets the ball
for i in range(3):
    s = 0.62
    u = np.linspace(0, 1, int(s * SR))
    e = np.exp(-(((u - 0.68) / 0.15) ** 2)) * np.clip((1 - u) / 0.12, 0, 1)
    save(
        f"swing_{i + 1}",
        None,
        -25,
        stereo=[
            (
                sweep(
                    s,
                    lambda u: 210 + (1050 + 130 * i) * np.exp(-(((u - 0.68) / 0.13) ** 2)),
                    400 + 5 * i + c,
                    1.5,
                )
                + 0.35 * noise(s, 1800, 5200, 420 + i + 7 * c)[: len(u)] * np.exp(-(((u - 0.68) / 0.07) ** 2))
            )
            * e
            * (1.0 if c == 0 else 0.92)
            for c in range(2)
        ],
        air=6500,
    )
# a shuttle on strings: two real hits, small and dry, with a little of the frame under them
for i, (n, at, k) in enumerate((("a", 0.0525, 1.0), ("b", 0.0495, 0.80), ("a", 0.0525, 0.93))):
    save(
        f"shuttle_{i + 1}",
        mix(
            (cut(f"shuttle_{n}", at, 0.15, 180, 7000, k), 0, 0),
            (cut("shuttle_a", 0.0525, 0.10, 300, 2500, 0.84), -5 if n == "b" else -30, 0),
            (slab(233, 0.09, 700 + i, 0.5, 0.8), -11, 0),
        ),
        -19,
        air=7500,
    )
# a ball on a racket: three real serves; the low "pock" of the head of the racket, then its strings ringing on for a twentieth of a second
for i, (n, at) in enumerate((("a", 0.0555), ("b", 0.0535), ("c", 0.0505))):
    save(
        f"racket_{i + 1}",
        mix(
            (cut(f"racket_{n}", at, 0.11, 120, 6500, 0.96), 0, 0),
            (cut("racket_ring", 0.0615, 0.17, 380, 3000, 0.88 + 0.03 * i), -8, 0.001),
            (cut(f"tennis_floor_{'aba'[i]}", (0.0585, 0.0605, 0.0585)[i], 0.09, 70, 420, 0.92), -3, 0),
            (slab(138, 0.11, 710 + i, 0.5), -7, 0),
        ),
        -17,
        air=6500,
    )
# a club on a golf ball: two real drives and one from close by, with some weight under the click
for i, (n, at, hi) in enumerate((("b", 0.0625, 7000), ("c", 0.0555, 6500), ("b", 0.0625, 6000))):
    save(
        f"club_{i + 1}",
        mix(
            (cut(f"golf_{n}", at, 0.13, 250, hi, (1, 0.95, 0.90)[i]), 0, 0),
            (cut("golf_a", 0.0525, 0.05, 500, 6500, 0.85), -7, 0),
            (cut("soccer_c", 0.0505, 0.07, 70, 500, 1.35), -5, 0),
            (band(load(K + "impactPlank_medium_002.ogg", 0.9, keep=0.06), 200, 1800), -9, 0),
        ),
        -17,
        air=7500,
    )
# a boot through a football: three real kicks, with the slap of the leather kept so that a small speaker has it too
for i, (n, at) in enumerate((("a", 0.0535), ("b", 0.0525), ("c", 0.0505))):
    save(
        f"boot_{i + 1}",
        mix(
            (cut(f"soccer_{n}", at, 0.20, 45, 6000, 0.96), 0, 0),
            (cut(f"soccer_{n}", at, 0.12, 320, 5000, 0.96), 2, 0),
            (slab(98, 0.14, 720 + i, 0.6), -10, 0),
        ),
        -17,
        air=6000,
    )
# a running shoe on a track: a real one, with the weight of the runner under it
for i, (n, at) in enumerate((("a", 0.049), ("b", 0.047), ("c", 0.039))):
    save(
        f"step_{i + 1}",
        mix(
            (cut(f"jog_{n}", at, 0.11, 130, 3600), 0, 0),
            (cut("dirt_a", 0.050, 0.10, 80, 1200, 0.92 + 0.05 * i), 1, 0),
            (slab(82 + 5 * i, 0.10, 730 + i, 0.4), -8, 0),
        ),
        -24,
        air=4000,
    )


# ---- sports, the places: a net, a hoop, a floor, a green, a wall, two men in pads. Real recordings, listed in raw/SOURCES.md; bit() cuts one moment out of one, from `at` seconds
def bit(p, at, s, lo=None, hi=None, rate=1.0, tail=0.6, soft=0.0008):
    x = band(load(p, skip=False), lo, hi)
    x = x[int(at * SR) : int((at + s * rate) * SR)]
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = x * fade(len(x), soft, tail * s)
    return x / np.abs(x).max()


U, DC, FS = "usc-tapes/", "designers-choice/", "fsd50k/"
# a nylon basketball net, twice: the ball opening it, and the cords snapping back
cords = lambda rate, lo=420: (
    bit(FS + "381410.wav", 0.222, 0.27 / rate, lo, 9000, rate, 0.55, 0.012),
    bit(FS + "381410.wav", 5.452, 0.085 / rate, lo, 10000, rate, 0.5, 0.003),
)
for i, r in enumerate((1.0, 0.93)):
    a, b = cords(r)
    save(
        f"swish_{i + 1}",
        mix(
            (cut(f"swish_net_{'ab'[i]}", (0.050, 0.040)[i], 0.34, 220, 6500, 0.86, 0.6, 0.008), 0, 0),
            (band(a, None, 6000), -5, 0),
            (band(b, None, 6000), -3, 0.055 + 0.02 * i),
        ),
        -23,
        air=7000,
    )
# the ball leaving his fingers: a fingertip's brush of leather, almost nothing
for i, (n, at) in enumerate((("b", 0.049), ("c", 0.055))):
    save(
        f"release_{i + 1}",
        mix(
            (cut(f"basket_hard_{n}", at, 0.05, 160, 1500, 1.25, 0.8, 0.004), 0, 0.012),
            (bit(FS + "430599.wav", (2.735, 4.245)[i], 0.07, 400, 3000, 1, 0.7, 0.012), -6, 0),
        ),
        -33,
        air=3000,
    )
# the same net slowed until its cords are as thick as a goal's, pulled out by the ball and falling back
for i, r in enumerate((0.62, 0.56)):
    a, b = cords(r, 260)
    save(
        f"net_{i + 1}",
        mix(
            (band(load(K + f"impactSoft_medium_00{i}.ogg", 0.82, keep=0.20), 60, 900), -1, 0),
            (b, -4, 0.018),
            (a, -5, 0.035),
            (bit(R + "clothBelt.ogg", 0.02, 0.34, 300, 4200, 0.9, 0.7, 0.03), -15, 0.06),
            (band(a, 700), -11, 0.23),
            (b, -17, 0.30),
        ),
        -21,
        air=6500,
    )
for i, (n, at) in enumerate((("a", 0.170), ("b", 0.191), ("c", 0.178))):
    save(
        f"bounce_{i + 1}",
        mix(
            (cut(f"basket_wood_{n}", (0.0545, 0.0575, 0.0595)[i], 0.30, 60, 3500), -2, 0),
            (cut(f"basket_hard_{n}", (0.0535, 0.0495, 0.0555)[i], 0.16, 90, 6000), -2, 0),
            (bit(U + f"basketball_{n}.flac", at, 0.30, 120, 6500, 1, 0.85), -1, 0),
        ),
        -19,
        air=6500,
    )
# a tennis ball on a hard court: real ones on a sports hall floor. The felt gives it a soft, dry thud and it is over at once
for i, (n, at) in enumerate(
    (("tennis_floor_a", 0.0585), ("tennis_drop_a", 0.0565), ("tennis_floor_b", 0.0605))
):
    save(
        f"court_{i + 1}",
        mix(
            (cut(n, at, 0.085, 85, 4000, 0.95), 0, 0),
            (cut("tennis_drop_a", 0.0565, 0.08, 380, 2200, 0.92 - 0.04 * i), -7, 0),
            (cut("tennis_floor_b", 0.0605, 0.10, 90, 700, 0.85), -10, 0),
            (slab(150, 0.06, 740 + i, 0.8), -16, 0),
        ),
        -22,
        air=5000,
    )
# a ball coming down on turf: a dull thud and a brush of grass
save(
    "land_grass",
    mix(
        (cut("dirt_a", 0.050, 0.13, 80, 1600, 0.9), 0, 0),
        (cut("soccer_c", 0.0505, 0.10, 70, 900, 1.1), -3, 0),
        (bit(DC + "footsteps_grass.flac", 2.23, 0.13, 500, 5000, 1, 0.8), -4, 0.003),
    ),
    -24,
    air=4500,
)
save(
    "land_shuttle",
    mix(
        (band(load(K + "impactGeneric_light_001.ogg", 1.25, keep=0.035), 500, 5200), 0, 0),
        (bit(FS + "381410.wav", 5.455, 0.05, 1500, 9000, 1.2, 0.8, 0.004), -11, 0.006),
        (band(load(K + "impactGeneric_light_003.ogg", 1.4, keep=0.03), 700, 5200), -12, 0.062),
    ),
    -35,
    air=7000,
)
save("cup", bit(DC + "plastic_cup_drop.flac", 0.060, 0.95, 230, 5200, 0.92, 0.45), -29, air=4500)
# a bare hand slapped onto a wall, then the fingers settling: six different moments of one recording
for i, (a, b) in enumerate(((0.634, 2.735), (1.132, 4.245), (1.652, 3.262), (5.192, 4.700))):
    save(
        f"hold_{i + 1}",
        mix(
            (bit(FS + "430599.wav", a, 0.13, 150, 3800, 1, 0.8), 0, 0),
            (band(load(K + f"impactSoft_medium_00{i}.ogg", 1.15, keep=0.11), 100, 1100), -2, 0.001),
            (slab(165, 0.10, 750 + i, 0.8), -9, 0),
            (bit(FS + "430599.wav", b, 0.12, 500, 7000, 1, 0.7, 0.006), -14, 0.075),
        ),
        -24,
        air=4500,
    )
for i, (n, at) in enumerate((("32635", 0.044), ("32646", 0.055))):
    save(f"toe_{i + 1}", bit(FS + n + ".wav", at, 0.12, 130, 4200, 1, 0.8, 0.002), -33, air=4000)
# two men in pads: the crack is a real football field, the weight a real blow on leather and wood
for i, (n, at, s, l, la) in enumerate(
    (("b", 0.128, 0.085, "b", 0.122), ("a", 0.170, 0.090, "c", 0.163), ("a", 0.295, 0.060, "a", 0.152))
):
    save(
        f"pads_{i + 1}",
        mix(
            (bit(U + f"football_hits_{n}.flac", at, s, 150, 7000, 1, 0.6), 0, 0),
            (bit(U + f"leather_wood_{l}.flac", la, 0.20, 60, 6000, 0.92, 0.8), 0, 0.001),
            (band(load(K + f"impactSoft_heavy_00{i}.ogg", 1.0, keep=0.14), 55, 700), -5, 0),
        ),
        -17,
        air=6500,
    )
for i, (n, at) in enumerate((("b", 0.205), ("a", 0.185))):
    save(
        f"fall_{i + 1}",
        mix(
            (bit(U + f"muffled_fall_{n}.flac", at, 0.22, 50, 2200, 1, 0.8), 0, 0),
            (bit(DC + "bodyfall_grass.flac", 0.170, 0.42, 90, 7500, 1 - 0.06 * i, 0.75), -3, 0),
            (band(load(K + f"impactSoft_heavy_00{3 + i}.ogg", 0.85, keep=0.18), 45, 500), -4, 0.002),
        ),
        -20,
        air=5500,
    )
for i, at in enumerate((0.035, 2.215, 6.640)):
    save(
        f"turf_{i + 1}",
        mix(
            (bit(DC + "footsteps_grass.flac", at, 0.15, 350, 7000, 1, 0.75, 0.004), -5, 0),
            (band(load(K + f"footstep_grass_00{i}.ogg", 1.0, keep=0.13), 90, 3500), -3, 0),
            (band(load(K + f"impactSoft_medium_00{i + 1}.ogg", 1.0, keep=0.10), 60, 700), -2, 0.004),
        ),
        -25,
        air=5500,
    )
# ---- baseball, volleyball, boxing, swimming.   python build.py bat palm punch splash volley sole canvas kick
S = "freesound/"
# a wooden bat on a ball: three real hits, each given the same short knock of wood
for i, (n, at, s, k) in enumerate((("a", 0.032, 0.20, 0), ("b", 0.039, 0.22, 1), ("c", 0.041, 0.12, 3))):
    save(
        f"bat_{i + 1}",
        mix(
            (bit(S + f"bat_{n}.flac", at, s, 260, 11000, 1, 0.8), 0, 0),
            (band(load(K + f"impactPlank_medium_00{k}.ogg", 1.0, keep=0.12), 130, 2500), -4, 0),
            (cut("soccer_c", 0.0505, 0.09, 70, 420, 1.3), -7, 0),
        ),
        -17,
        air=7500,
    )
# an open hand on a volleyball: the spike, and the skin of a hard slap on top of it
for i, (n, at, slap) in enumerate((("a", 0.052, 0.634), ("b", 0.056, 1.132), ("c", 0.037, 1.652))):
    save(
        f"palm_{i + 1}",
        mix(
            (bit(S + f"spike_{n}.flac", at, 0.15, 260, 8000, 1, 0.8), -3, 0),
            (bit(FS + "430599.wav", slap, 0.06, 900, 9000, 1, 0.8), (1, 1, -5)[i], 0),
            (cut(f"soccer_{'abc'[i]}", (0.0535, 0.0525, 0.0505)[i], 0.12, 80, 2500, 1.2), (-5, -5, -1)[i], 0),
        ),
        -17,
        air=7000,
    )
# the ball on a sports hall floor: lower and duller than the basketball, no ring
for i, (n, at) in enumerate((("a", 0.029), ("b", 0.029), ("c", 0.030))):
    save(
        f"volley_{i + 1}",
        mix(
            (bit(S + f"gym_floor_{n}.flac", at, 0.24, 45, 3200, 1, 0.85), 0, 0),
            (bit(FS + "13957.wav", 0, 0.16, 45, 700, 0.8 + 0.02 * i, 0.8), -9, 0),
            (cut(f"basket_hard_{'abc'[i]}", (0.0535, 0.0495, 0.0555)[i], 0.12, 110, 4000, 0.9), -3, 0),
        ),
        -20,
        air=5000,
    )
# a glove into a heavy bag, and its chain answering very quietly
for i, (n, at, link) in enumerate((("a", 0.0525, 0.040), ("b", 0.0505, 0.170), ("c", 0.0515, 0.270))):
    save(
        f"punch_{i + 1}",
        mix(
            (cut(f"bag_{n}", at, 0.22, 48, 6000), 0, 0),
            (bit(U + f"punch_bag_{n}.flac", (0.027, 0.030, 0.026)[i] + 0.004, 0.12, 90, 4500, 1, 0.6), -8, 0),
            (bit(U + "chain_rattle.flac", link, 0.20, 1500, 7000, 1, 0.6, 0.02), -29, 0.03),
        ),
        -18,
        air=6500,
    )
# a hand and arm going into water, over the moving pool around it
for i, (n, at, under) in enumerate((("166967", 0.120, "a"), ("166969", 0.019, "b"), ("166976", 0.078, "a"))):
    save(
        f"splash_{i + 1}",
        mix(
            (bit(FS + n + ".wav", at, 0.45, 220, 9000, 1, 0.6, 0.002), 0, 0),
            (bit(U + f"pool_{under}.flac", 0.02 * i, 0.40, 140, 3500, 1, 0.7, 0.04), -6, 0.015),
            (cut("soccer_a", 0.0535, 0.16, 60, 700, 0.72, 0.8, 0.008), -6, 0.004),
        ),
        -21,
        air=6500,
    )
# the kick: just the water, small
for i, (n, at) in enumerate((("a", 0.045), ("b", 0.030))):
    save(
        f"kick_{i + 1}",
        mix(
            (bit(U + f"pool_{n}.flac", at, 0.28, 180, 4000, 0.9, 0.75, 0.02), 0, 0),
            (cut("soccer_b", 0.0525, 0.14, 60, 500, 0.75, 0.8, 0.012), -7, 0.01),
        ),
        -27,
        air=4000,
    )
# a rubber sole on a wooden floor, and a soft boot on canvas
for i, (n, at) in enumerate((("a", 0.073), ("b", 0.029))):
    save(f"sole_{i + 1}", bit(S + f"sneaker_wood_{n}.flac", at, 0.14, 90, 5500, 1, 0.8, 0.002), -31, air=5000)
    save(
        f"canvas_{i + 1}",
        mix(
            (band(load(K + f"footstep_carpet_00{i}.ogg", 1.0, keep=0.12), 70, 2000), 0, 0),
            (bit(S + f"sneaker_wood_{n}.flac", at, 0.10, 80, 900, 1, 0.8, 0.003), -6, 0.004),
        ),
        -31,
        air=2600,
    )
save(
    "switch",
    mix((band(load("kenney-interface/toggle_001.ogg", 0.72), 250, 3600), 0, 0), (sub(130, 90, 0.06), -10, 0)),
    -28,
    air=4500,
)


# the room, in a loop with no seam: built out of whole waves, so the end is the beginning
def loop(s, seed, shape):
    n = int(s * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    r = np.random.default_rng(seed)
    return np.fft.irfft(shape(f) * np.exp(1j * r.uniform(0, 2 * np.pi, len(f))) * n**0.5, n)


sh = lambda f: np.where((f > 28) & (f < 1400), 1 / np.maximum(f, 40) ** 1.05, 0)
L, Rr = loop(14, 1, sh), loop(14, 2, sh)
C = loop(14, 3, sh)
tt = np.arange(14 * SR) / SR
d = sum(
    a * np.sin(2 * np.pi * round(f * 14) / 14 * tt) * (1 + 0.35 * np.sin(2 * np.pi * k / 14 * tt))
    for f, a, k in ((73.42, 1, 1), (110, 0.5, 2), (146.83, 0.22, 3))
)
g = C.std()
bed = np.array([C + 0.7 * L, C + 0.7 * Rr]) + d / d.std() * g * 0.55
x = bed / np.abs(bed).max() * 0.4
if not ONLY:
    OUT["bed"] = dict(s=14, ch=2, peak=0.4, squash=1)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "f32le",
            "-ar",
            str(SR),
            "-ac",
            "2",
            "-i",
            "-",
            "-sample_fmt",
            "s16",
            "-compression_level",
            "8",
            str(HERE / "bed.flac"),
        ],
        input=x.T.astype(np.float32).tobytes(),
        check=True,
    )
# the shape of the room itself: concrete and rubber, just over a second, darker as it fades
s = 1.5
t = T(s)
room = []
for c in range(2):
    w = [
        noise(s, lo, hi, 200 + 10 * c + i) * np.exp(-t * k) * a
        for i, (lo, hi, k, a) in enumerate(
            ((60, 260, 5.0, 1.0), (260, 900, 5.6, 0.8), (900, 2600, 8.0, 0.42), (2600, 6000, 13, 0.16))
        )
    ]
    x = sum(w) * np.clip((t - 0.009) / 0.012, 0, 1)
    for j, (ms, a) in enumerate(((11.3, 0.9), (17.9, -0.7), (23.7, 0.55), (31.1, 0.45), (41.3, -0.3))):
        x[int((ms + c * (1.3 + j * 0.4)) * SR / 1000)] += a * 3
    room.append(band(x, 70, 6000) * fade(len(x), 0.0002, 0.2))
room = np.array(room)
room /= np.sqrt((room**2).sum(1).mean())
room *= 0.9 / max(1, np.abs(room).max())
ONLY or subprocess.run(
    [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "f32le",
        "-ar",
        str(SR),
        "-ac",
        "2",
        "-i",
        "-",
        "-sample_fmt",
        "s16",
        str(HERE / "room.flac"),
    ],
    input=room.T.astype(np.float32).tobytes(),
    check=True,
)
(HERE / "sounds.json").write_text(json.dumps(OUT, indent=1))
big = sum(p.stat().st_size for p in HERE.glob("*.flac"))
print(
    len(OUT),
    "sounds,",
    round(big / 1e6, 2),
    "MB; most rounded:",
    sorted(((v["squash"], k) for k, v in OUT.items()), reverse=True)[:6],
)
print(
    "now run picks.py (it puts the sounds he chose back on top of these), then workouts.py (the lifts and the remade sports)"
)
