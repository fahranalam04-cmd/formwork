"""Five lighter, less metallic sets of sounds to choose from.   python options.py [a b c d e]   writes options/<letter>/*.flac. Nothing on the page changes.
What was wrong with the present set, measured: the big plates were 50 to 77 % under 150 Hz and 97 % pure ringing notes; the room tone under everything was 87 % bass; the gym sounds were steel recordings and a hum.
So here: no pure low notes, no glass or steel that rings, no hum. Every hit is a real, dry recording that is over in a tenth of a second or so."""

import sys, pathlib, functools, json
import numpy as np

HERE = pathlib.Path(__file__).parent
src = (
    (HERE / "build.py")
    .read_text(encoding="utf-8")
    .split("\nK, M, R =")[0]
    .replace("__file__", repr(str(HERE / "build.py")))
)
which = [a for a in sys.argv[1:] if a in "abcde"] or list("abcde")
sys.argv = sys.argv[:1]
exec(src)
raw_load = functools.lru_cache(None)(load)
K, M, R, F, I, Z, X = (
    "kenney-impact/",
    "oga-metal-wood/",
    "kenney-rpg/",
    "freesound/",
    "kenney-interface/",
    "oga-rpg80/",
    "oga-sfx100v2/sfx100v2_",
)


def take(
    p, rate, keep, lo, hi, order=3
):  # one dry hit: the recording, slowed or sped up, cut short, with the rumble under `lo` and the hiss over `hi` taken off
    x = band(raw_load(p, rate).copy(), lo, hi, order)[: int(keep * SR)]
    n = len(x)
    x *= fade(n, 0.0004, 0.02)
    x[n // 3 :] *= np.cos(np.linspace(0, np.pi / 2, n - n // 3)) ** 1.5
    return x / np.abs(x).max()


def puff(s, f0, f1, seed, peak=0.12, q=0.7):  # a short push of air: no note in it at all
    u = np.linspace(0, 1, int(s * SR))
    e = np.where(
        u < peak, np.sin(u / peak * np.pi / 2) ** 2, np.cos((u - peak) / (1 - peak) * np.pi / 2) ** 2.6
    )
    x = sweep(s, lambda u: f0 + (f1 - f0) * u, seed, q) * e
    return x / np.abs(x).max()


def rush(s, f0, f1, seed, when=0.72, wide_=0.2):  # air going past, loudest at `when`
    u = np.linspace(0, 1, int(s * SR))
    x = (
        sweep(s, lambda u: f0 + (f1 - f0) * np.exp(-(((u - when) / wide_) ** 2)), seed, 0.8)
        * np.exp(-(((u - when) / wide_) ** 2))
        * np.clip((1 - u) / 0.06, 0, 1)
        * np.clip(u / 0.06, 0, 1)
    )
    return x / np.abs(x).max()


cob, thump = (
    ["cobble_a", "cobble_b", "cobble_d", "cobble_c"],
    ["stone_thump_b", "stone_thump_c", "stone_thump_a", "stone_thump_b"],
)


# ---- the five materials. hit(size, i): a plate coming home, small to very large. tap: pressing. tick: pointing
def body(f, s, seed):  # weight without a note: a narrow push of noise, not a tone, so nothing hums
    n = noise(s, f * 0.72, f * 1.5, seed, 2)[: int(s * SR)]
    n = n * np.exp(-T(s)[: len(n)] * 5.5 / s) * fade(len(n), 0.002, 0.05)
    return n / np.abs(n).max()


class Toned:  # A: the present set toned down: the same stone and glass, a third of the weight, and none of the ringing notes
    name = "Toned down"

    def hit(s, z, i):
        r = (1.16, 0.94, 0.78, 0.68)[z]
        return [
            (take(F + cob[i % 4] + ".flac", r + 0.04 * i, (0.09, 0.15, 0.24, 0.30)[z], 130, 3000), 0, 0),
            (
                take(
                    K + f"impactGlass_{('light', 'light', 'medium', 'medium')[z]}_00{i % 5}.ogg",
                    (0.80, 0.74, 0.72, 0.66)[z],
                    0.05,
                    700,
                    6500,
                ),
                (-8, -8, -7, -7)[z],
                0,
            ),
            (
                body((190, 165, 140, 125)[z], (0.08, 0.13, 0.20, 0.26)[z], 400 + 10 * z + i),
                (-14, -9, -6, -4)[z],
                0,
            ),
            (take(F + cob[(i + 1) % 4] + ".flac", r * 0.9, 0.08, 220, 2200), (-30, -13, -11, -10)[z], 0.032),
        ]

    def tap(s):
        return [
            (take(F + "glass_down.flac", 0.66, 0.16, 170, 3600), 0, 0),
            (take(F + "cobble_a.flac", 0.90, 0.12, 180, 2800), -4, 0),
            (body(150, 0.14, 440), -8, 0),
        ]

    def tick(s, i):
        return [(take(K + f"impactGlass_light_00{i % 5}.ogg", 0.84 + 0.03 * i, 0.035, 900, 6000), 0, 0)]


class Stone:  # B: dry, matte rock set on rock
    name = "Stone"

    def hit(s, z, i):
        r = (1.35, 1.08, 0.88, 0.76)[z]
        return [
            (take(F + cob[i % 4] + ".flac", r + 0.05 * i, (0.07, 0.13, 0.22, 0.30)[z], 160, 3400), 0, 0),
            (
                take(F + f"stone_on_stone_{'abc'[i % 3]}.flac", r, (0.05, 0.06, 0.08, 0.09)[z], 300, 6000),
                -3,
                0,
            ),
            (take(Z + f"stones_0{1 + i % 4}.ogg", 1.0, (0.06, 0.12, 0.22, 0.30)[z], 1400, 7000), -14, 0.012),
            (take(F + thump[i % 4] + ".flac", 1.2, 0.08, 120, 500), (-24, -14, -9, -7)[z], 0),
        ]

    def tap(s):
        return [
            (take(F + "stone_on_stone_a.flac", 0.92, 0.08, 220, 5000), 0, 0),
            (take(F + "cobble_d.flac", 1.0, 0.08, 190, 2600), -3, 0),
        ]

    def tick(s, i):
        return [(take(F + f"stone_on_stone_{'abc'[i % 3]}.flac", 1.5 + 0.05 * i, 0.022, 700, 6000), 0, 0)]


class Wood:  # C: a warm, short knock on hard wood
    name = "Wood"

    def hit(s, z, i):
        r = (1.25, 1.0, 0.86, 0.76)[z]
        return [
            (take(K + f"impactWood_light_00{i % 5}.ogg", r, (0.05, 0.07, 0.09, 0.11)[z], 170, 3200), 0, 0),
            (
                take(
                    M + f"wood_hit_0{(5, 8, 5, 8)[i % 4]}.ogg",
                    r * 1.02,
                    (0.04, 0.06, 0.08, 0.10)[z],
                    200,
                    4500,
                ),
                -5,
                0,
            ),
            (take(Z + f"item_wood_0{1 + i % 3}.ogg", 1.0, 0.05, 900, 6500), -13, 0),
            (
                take(K + f"impactPlank_medium_00{(0, 3, 0, 3)[i % 4]}.ogg", 1.1, 0.08, 140, 900),
                (-26, -15, -9, -7)[z],
                0,
            ),
        ]

    def tap(s):
        return [
            (take(M + "wood_hammer_02.ogg", 1.05, 0.07, 190, 4000), 0, 0),
            (take(K + "impactWood_light_002.ogg", 1.0, 0.06, 190, 3000), -3, 0),
        ]

    def tick(s, i):
        return [(take(M + "wood_hit_05.ogg", 1.6 + 0.06 * i, 0.025, 450, 5000), 0, 0)]


class Air:  # D: the wind he liked, made into everything: a push of air and a soft pad landing
    name = "Air"

    def hit(s, z, i):
        r = (1.3, 1.1, 0.92, 0.8)[z]
        return [
            (
                puff(
                    (0.10, 0.16, 0.24, 0.34)[z],
                    (1900, 1500, 1200, 950)[z],
                    (700, 520, 400, 330)[z],
                    900 + 10 * z + i,
                ),
                0,
                0,
            ),
            (take(K + f"footstep_carpet_00{i % 5}.ogg", r, (0.05, 0.06, 0.08, 0.10)[z], 150, 2200), 1, 0),
            (take(R + f"cloth{(2, 4, 2, 4)[i % 4]}.ogg", 1.1, (0.05, 0.08, 0.11, 0.14)[z], 500, 5000), -9, 0),
        ]

    def tap(s):
        return [
            (take(K + "footstep_carpet_003.ogg", 1.05, 0.06, 170, 2600), 0, 0),
            (puff(0.13, 1500, 600, 951), -3, 0),
        ]

    def tick(s, i):
        return [(puff(0.045, 2600 + 120 * i, 1500, 960 + i, 0.2), 0, 0)]


class Snap:  # E: small exact clicks, like a camera or a magnet closing
    name = "Snap"

    def hit(s, z, i):
        r = (1.15, 0.95, 0.80, 0.70)[z]
        return [
            (
                take(
                    I + f"switch_00{(7, 2, 6, 7)[i % 4]}.ogg",
                    r + 0.03 * i,
                    (0.03, 0.04, 0.05, 0.06)[z],
                    260,
                    6000,
                ),
                0,
                0,
            ),
            (take(I + f"click_00{(1, 5, 1, 5)[i % 4]}.ogg", r * 0.8, 0.02, 500, 8000), -2, 0),
            (
                take(R + f"bookPlace{1 + i % 3}.ogg", r * 1.15, (0.03, 0.05, 0.07, 0.09)[z], 180, 3000),
                (-9, -5, -2, 0)[z],
                0.004,
            ),
            (take(M + "misc_15.ogg", r, 0.05, 300, 5000), (-12, -8, -6, -5)[z], 0.022),
        ]

    def tap(s):
        return [
            (take(I + "switch_007.ogg", 0.95, 0.035, 260, 6500), 0, 0),
            (take(R + "bookPlace2.ogg", 1.2, 0.05, 220, 3500), -5, 0.003),
            (take(I + "click_005.ogg", 0.8, 0.02, 400, 7000), -9, 0.045),
        ]

    def tick(s, i):
        return [(take(I + f"select_00{(2, 1)[i % 2]}.ogg", 0.9 + 0.04 * i, 0.02, 700, 7000), 0, 0)]


def make(L, S):
    global OUT, HERE
    OUT = {}
    HERE = pathlib.Path(__file__).parent / "options" / L
    HERE.mkdir(parents=True, exist_ok=True)
    shift = lambda layers, g, at=0: [(x, v + g, t + at) for x, v, t in layers]
    quiet = -2.4 if L == "d" else 0  # air is all high sound, which ears hear as louder
    for i in range(4):
        save(f"lock_s_{i + 1}", mix(*S.hit(0, i)), -20 + quiet / 2, air=9000)
        save(f"lock_m_{i + 1}", mix(*S.hit(1, i)), -19 + quiet / 2, air=8500)
        save(f"lock_l_{i + 1}", mix(*S.hit(2, i)), -18 + quiet / 2, air=8000)
    for i in range(2):
        save(f"foot_{i + 1}", mix(*S.hit(3, i)), -18, air=7500)
    for i in range(5):
        save(f"chip_{i + 1}", mix(*shift(S.hit(0, i), 0)), -21, air=8000)
    for i in range(6):
        save(f"tick_{i + 1}", mix(*S.tick(i)), -32, air=8000)
    save("choose", mix(*S.tap()), -23, air=8000)
    save(
        "back",
        mix(
            *[(np.interp(np.arange(0, len(x) - 1, 0.86), np.arange(len(x)), x), g, t) for x, g, t in S.tap()]
        ),
        -27,
        air=6000,
    )
    save("switch", mix(*S.tick(0)), -30, air=7000)
    save("ring", np.zeros(4800) + 1e-9, -120)
    # the wind, without the hum or the shards that were in it: it opens as he fills in and stops dead before the head
    s = 5.1
    u = np.linspace(0, 1, int(s * SR))
    e = (0.12 + 0.88 * u**1.8) * np.clip(u / 0.12, 0, 1) * np.clip((1 - u) / 0.025, 0, 1)
    save(
        "rise",
        None,
        -31,
        stereo=[
            sweep(s, lambda u: 380 + 1500 * u**1.5, 31 + c, 0.8)
            * e
            * (1 + 0.25 * np.sin(2 * np.pi * (1.1 + 0.2 * c) * u * s))
            for c in range(2)
        ],
        air=7000,
    )
    u = np.linspace(0, 1, int(0.56 * SR))
    save(
        "breath",
        None,
        -34,
        stereo=[
            sweep(0.56, lambda u: 420 + 1700 * u**2, 50 + c) * u**2.2 * np.clip((1 - u) / 0.05, 0, 1)
            for c in range(2)
        ],
        air=8000,
    )
    for i in range(4):
        u = np.linspace(0, 1, int(0.52 * SR))
        save(
            f"fly_{i + 1}",
            sweep(0.52, lambda u: (380 + 60 * i) + (1100 + 160 * i) * u**3, 80 + i, 0.9)
            * u**3.2
            * np.clip((1 - u) / 0.03, 0, 1),
            -30,
            air=8000,
        )
    # the head: still the biggest moment, but a short soft boom instead of a long humming chord, and no steel plate on top
    t = T(1.0)
    boom = (
        np.sin(2 * np.pi * np.cumsum(74 + 40 * np.exp(-t * 16)) / SR)
        * np.exp(-t * 7.5)
        * fade(len(t), 0.004, 0.2)
    )
    tail = [
        noise(1.9, 260, 2600, 8 + c) * np.exp(-T(1.9) * 3.4) * fade(int(1.9 * SR), 0.03, 0.5)
        for c in range(2)
    ]
    core = (
        [
            (boom, -9, 0),
            (take(F + "stone_thump_b.flac", 0.95, 0.22, 90, 900), -3, 0),
            (take(K + "impactSoft_heavy_003.ogg", 1.25, 0.2, 85, 600), -9, 0),
        ]
        + shift(S.hit(3, 0), 1)
        + shift(S.hit(3, 1), -5, 0.018)
    )
    save(
        "head",
        None,
        -13 + quiet,
        stereo=[mix(*core, (tail[c], -21, 0), length=1.9) for c in range(2)],
        air=8500,
    )
    save(
        "enter",
        None,
        -20,
        stereo=[
            mix(*S.hit(2, 1), (rush(1.1, 420, 1700, 70 + c, 0.4, 0.26), -9, 0.04), length=1.2)
            for c in range(2)
        ],
        air=9000,
    )
    # the gym, with no steel in it: air for the machine arriving, its parts seating in the same material, cloth and belt for the hands and the cable, a rubber-edged stack coming down
    s = 3.0
    u = np.linspace(0, 1, int(s * SR))
    swell = np.clip((u - 0.14) / 0.3, 0, 1) ** 1.5 * np.clip((0.93 - u) / 0.25, 0, 1)
    parts = [
        q for j, at in enumerate((1.02, 1.44, 1.82, 2.18)) for q in shift(S.hit(j % 2, j), -9, at)
    ] + shift(S.hit(3, 0), -1, 2.58)
    save(
        "arrive",
        None,
        -26 + 1.5 * quiet,
        stereo=[
            mix(
                (sweep(s, lambda u: 320 + 620 * u, 101 + c)[: len(u)] * swell, -15, 0),
                *parts,
                length=s + 0.15,
            )
            for c in range(2)
        ],
        air=7000,
    )
    u = np.linspace(0, 1, int(1.3 * SR))
    save(
        "depart",
        None,
        -31,
        stereo=[
            sweep(1.3, lambda u: 700 - 380 * u, 105 + c) * (1 - u) ** 1.6 * np.clip(u / 0.12, 0, 1)
            for c in range(2)
        ],
        air=4000,
    )
    save(
        "grip",
        mix(
            (take(R + "cloth4.ogg", 0.95, 0.26, 260, 4200), 0, 0),
            (take(R + "handleSmallLeather.ogg", 1.0, 0.12, 260, 3500), -5, 0.05),
        ),
        -31,
        air=5000,
    )

    def belt(
        s, top, seed
    ):  # a coated cable: a soft rub that follows the bar, with a slight weave in it instead of steel strands
        u = np.linspace(0, 1, int(s * SR))
        v = slide(u)
        pos = 10 * u**3 - 15 * u**4 + 6 * u**5
        return (
            sweep(s, lambda u: 380 + top * slide(u), seed, 1.0)
            * v**1.2
            * (1 + 0.55 * np.sin(2 * np.pi * pos * 26 + seed))
        )

    for j in range(3):
        save(
            f"pull_{j + 1}",
            mix(
                (belt(1.25, 620, 110 + 2 * j), 0, 0),
                (take(R + "clothBelt2.ogg", 0.9, 0.3, 500, 4200), -22, 0.05),
            ),
            -31,
            air=4500,
        )
        save(f"return_{j + 1}", belt(2.1, 420, 111 + 2 * j), -35, air=3800)
    for j in range(3):
        save(
            f"down_{j + 1}",
            mix(
                *S.hit(2, j),
                (take(K + f"footstep_carpet_00{j}.ogg", 0.85, 0.1, 110, 900), -2, 0),
                *shift(S.hit(0, j + 1), -13, 0.034 + 0.006 * j),
            ),
            -26,
            air=5500,
        )
    # the room: a little air, no hum. Whole waves, so it loops with no seam
    n = 14 * SR
    f = np.fft.rfftfreq(n, 1 / SR)
    sh = np.where((f > 220) & (f < 2600), 1 / np.maximum(f, 220) ** 0.8, 0)
    b = np.array(
        [
            np.fft.irfft(sh * np.exp(1j * np.random.default_rng(k).uniform(0, 2 * np.pi, len(f))), n)
            for k in (1, 2)
        ]
    )
    b *= 0.16 / np.abs(b).max()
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
        input=b.T.astype(np.float32).tobytes(),
        check=True,
    )
    print(
        L,
        S.name,
        len(OUT) + 1,
        "sounds; most rounded",
        sorted(((v["squash"], k) for k, v in OUT.items()), reverse=True)[:3],
    )


for L in which:
    make(L, dict(a=Toned, b=Stone, c=Wood, d=Air, e=Snap)[L]())
