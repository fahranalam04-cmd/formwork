"""python sports.py [sport ...]   makes the sounds of the sports into sport/<sport>/. Each sport has its place (place.mp3, a long recording that joins up with itself) and its own real sounds, at their natural length.
Why: up to 22 December every sport was built from the same short stone knocks, so they all sounded alike. Here nothing is shared between two sports unless the thing itself is the same.
MOMENTS says where each piece comes from: the recording, the second it starts at and how long it is. The piece is kept in raw/sport/ so the sounds can be made again; the whole recordings are not kept (raw/SOURCES.md has their pages). Which moment of a movement plays which sound: SCORE in ../sound.js."""

import sys, pathlib, subprocess, json, os, numpy as np
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d, gaussian_filter1d

HERE = pathlib.Path(__file__).parent
RAW = HERE / "raw/sport"
WHOLE = pathlib.Path(os.environ.get("WHOLE", RAW))
SR = 48000
want = sys.argv[1:]
dB = lambda v: 10 ** (v / 20)
LOG = {}


def read(p, a=0, s=None, ch=1):
    x = np.frombuffer(
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                *(["-ss", str(a)] if a else []),
                "-i",
                str(p),
                *(["-t", str(s)] if s else []),
                "-ac",
                str(ch),
                "-ar",
                str(SR),
                "-f",
                "f32le",
                "-",
            ],
            capture_output=True,
            stdin=subprocess.DEVNULL,
        ).stdout,
        np.float32,
    ).astype(float)
    if not len(x):
        raise SystemExit(f"nothing to read in {p} at {a}")
    return x


def write(p, x, *how):
    p.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-y",
            "-v",
            "error",
            "-f",
            "f32le",
            "-ar",
            str(SR),
            "-ac",
            "1",
            "-i",
            "-",
            *how,
            str(p),
        ],
        input=np.asarray(x, np.float32).tobytes(),
        check=True,
    )


def band(x, lo=None, hi=None, order=2):
    if lo:
        x = sosfilt(butter(order, lo, "hp", fs=SR, output="sos"), x)
    if hi:
        x = sosfilt(butter(order, hi, "lp", fs=SR, output="sos"), x)
    return x


def loud(x, w=0.05):
    y = band(x, 45, None, 1)
    y = y + 0.6 * band(y, 1800, None, 1)
    n = int(w * SR)
    return 10 * np.log10(uniform_filter1d(y**2, n, mode="constant").max() + 1e-12)


def piece(name):  # the recorded moment itself, from raw/sport; cut out of the whole recording the first time
    f = RAW / f"{name}.flac"
    src, a, s = MOMENTS[name]
    tag = json.dumps([src, a, s])
    have = json.loads((RAW / "pieces.json").read_text()) if (RAW / "pieces.json").exists() else {}
    if not f.exists() or have.get(name) != tag:
        g = [p for d in ("", "ia", "got") for p in (WHOLE / d).glob(f"*{src}*")]
        if len(g) < 1:
            raise SystemExit(f"{name}: the whole recording {src} is not here (set WHOLE)")
        write(f, np.clip(read(sorted(g)[0], a, s), -1, 1), "-sample_fmt", "s16", "-compression_level", "8")
        have[name] = tag
        (RAW / "pieces.json").write_text(json.dumps(have, indent=1))
    return read(f)


def blow(
    name, keep, lo=80, hi=12000, rate=1, late=0.25, calm=1.0, pre=0.0015
):  # something struck: from the instant it starts, natural length. late: where in `keep` it begins to be let go
    x = clean(band(piece(name), lo, hi) if name in MOMENTS else band(read(HERE / "raw" / name), lo, hi), 0.3)
    p = int(np.abs(x[: int(0.4 * SR)]).argmax())
    th = np.abs(x[p]) * 0.10
    i = p
    while i > 0 and np.abs(x[max(0, i - 96) : i + 1]).max() > th:
        i -= 24
    return shape(x[max(0, i - int(pre * SR)) :], keep, rate, late, calm, 0.001)


def voice(name, keep, lo=110, hi=11000, rate=1, late=0.6, calm=1.0, rise=0.012):
    return shape(
        clean(band(piece(name), lo, hi)), keep, rate, late, calm, rise
    )  # breath, shouts, crowds: as recorded, from the start of the piece


def shape(x, keep, rate, late, calm, rise):
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = x[: int(keep * SR)].copy()
    n = len(x)
    r = max(2, int(rise * SR))
    x[:r] *= np.linspace(0, 1, r) ** 1.2
    h = min(n - 1, int(n * late))
    x[h:] *= np.cos(np.linspace(0, np.pi / 2, n - h)) ** (1.4 * calm)
    return x / np.abs(x).max()


def clean(
    x, floor=0.10, w=1024
):  # the hiss of the recording under the sound, taken down: what is there in the quietest tenth of it is not part of it. A blow itself is left as it was
    from scipy.signal import stft, istft
    from scipy.ndimage import gaussian_filter

    if len(x) < 6 * w:
        x = np.r_[x, np.zeros(6 * w - len(x))]
    _, _, Z = stft(x, SR, nperseg=w, noverlap=w * 3 // 4)
    M = np.abs(Z) ** 2
    live = M.sum(0) > 1e-9 * M.sum(0).max()
    N = np.quantile(M[:, live], 0.10, axis=1, keepdims=True) * 2.5
    g = np.clip(1 - N / (M + 1e-20), 0, 1) ** 0.5
    g = floor + (1 - floor) * gaussian_filter(g, (1.0, 0.8))
    _, y = istft(Z * g, SR, nperseg=w, noverlap=w * 3 // 4)
    return y[: len(x)]


def breathy(
    x, w=1024, seed=5
):  # air with no note in it: the same rise and fall and the same colour, but no line stands out, so it cannot whistle
    from scipy.signal import stft, istft
    from scipy.ndimage import gaussian_filter1d as gf

    _, _, Z = stft(x, SR, nperseg=w, noverlap=w * 3 // 4)
    M = np.exp(gf(np.log(np.abs(Z) + 1e-7), 9, axis=0))
    q = np.random.default_rng(seed).uniform(0, 2 * np.pi, M.shape)
    _, y = istft(M * np.exp(1j * q), SR, nperseg=w, noverlap=w * 3 // 4)
    return y[: len(x)]


def over(*L):
    n = max(int(at * SR) + len(x) for x, _, at in L)
    o = np.zeros(n)
    for x, g, at in L:
        i = int(at * SR)
        o[i : i + len(x)] += x * dB(g)
    return o


def even(
    x, ratio=0.5, w=0.012
):  # a hand on the level: the loudest instants come down, what follows them comes up a little
    n = int(w * SR)
    e = np.sqrt(np.maximum(gaussian_filter1d(x**2, n / 5), 0) + 1e-9)
    return x * (e / e.max() + 0.02) ** (ratio - 1) * 1.0


def centre(x):
    P = np.abs(np.fft.rfft(x)) ** 2
    return (P * np.fft.rfftfreq(len(x), 1 / SR)).sum() / P.sum()


def ear(
    x,
):  # the same for the blow alone, weighed the way an ear does: two hits can match over their whole length and still strike differently
    i = int(uniform_filter1d(x**2, 960).argmax())
    y = x[max(0, i - 1440) : i + 3360]
    f = np.fft.rfftfreq(len(y), 1 / SR)
    q = f**2 + 1e-9
    w = (12194**2 * q**2 / ((q + 20.6**2) * np.sqrt((q + 107.7**2) * (q + 737.9**2)) * (q + 12194**2))) ** 2
    P = np.abs(np.fft.rfft(y)) ** 2 * w
    return (P * f).sum() / P.sum()


def spread(X):
    a, b = ([g(x) for x in X] for g in (centre, ear))
    return max(np.log2(max(a) / min(a)), np.log2(max(b) / min(b)) - 0.15)


def lasts(x):
    e = np.sqrt(np.maximum(uniform_filter1d(x**2, 480, mode="constant"), 0))
    return (np.flatnonzero(e > e.max() * dB(-30)).max() - np.flatnonzero(e > e.max() * 0.1).min()) / SR


def alike(
    X, apart=0.45, longer=1.35, cut=True
):  # the takes of one sound come from different recordings, and one in three could sound like another object (a third cleat three octaves brighter than the other two). Each is brought towards the middle one, in tone and in length, only as far as it must be
    F = 8192
    f = np.fft.rfftfreq(F, 1 / SR)
    mid = np.geomspace(60, 14000, 48)

    def tone(x):
        P = np.abs(np.fft.rfft(x, F)) ** 2
        return np.array([10 * np.log10(P[(f > c / 1.19) & (f < c * 1.19)].mean() + 1e-12) for c in mid])

    def shaped(x, G):  # a filter with nothing before the blow (minimum phase)
        g = np.interp(np.log(np.maximum(f, 1)), np.log(mid), gaussian_filter1d(G, 1.2, mode="nearest"))
        c = np.fft.irfft(g * np.log(10) / 20)
        c[1 : F // 2] *= 2
        c[F // 2 + 1 :] = 0
        h = np.fft.irfft(np.exp(np.fft.rfft(c)))[:2048]
        return np.convolve(x, h)[: len(x)]

    X = list(X)
    C = [ear(x) for x in X]
    if spread(X) > apart:
        T = [tone(x) for x in X]
        T = [t - t.max() for t in T]
        first = X
        aim = T[int(np.argsort(C)[len(C) // 2])] if len(X) > 2 else np.mean(T, axis=0)
        for k in (0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.2, 1.4):
            best = [shaped(x, np.clip((aim - t) * k, -24, 12)) for x, t in zip(first, T)]
            if spread(best) < spread(X):
                X = best
            if spread(X) <= apart:
                break
    L = [lasts(x) for x in X]
    most = min(L) * longer if len(X) == 2 else max(sorted(L)[len(L) // 2], min(L)) * longer**0.5
    for i, (x, l) in enumerate(zip(X, L)):
        if cut and l > most + 0.02:
            t = np.arange(len(x)) / SR
            a = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.3).min() / SR
            X[i] = x * dB(np.minimum(0, -30 * (1 / most - 1 / l) * (t - a)))
    return X


TAKEN = {}


def put(sport, name, x, level):
    if not want or sport in want:
        TAKEN.setdefault((sport, name.rsplit("_", 1)[0]), []).append((name, x, level))


def settle():  # at the end, when all takes of a sound are there. A golf ball may drop straight in or run round the cup first, so those two keep their length
    for (sport, n), L in TAKEN.items():
        for (name, _, level), x in zip(
            L, alike([x for _, x, _ in L], cut=n != "cup") if len(L) > 1 else [L[0][1]]
        ):
            keep(sport, name, x, level)


def keep(sport, name, x, level):
    x = x * dB(level - loud(x))
    pk = np.abs(x).max()
    if pk > 0.5:
        x = np.sign(x) * np.where(np.abs(x) > 0.5, 0.5 + 0.4 * np.tanh((np.abs(x) - 0.5) / 0.4), np.abs(x))
    x[-240:] *= np.linspace(1, 0, 240)
    x[0] = 0
    LOG.setdefault(sport, {})[name] = dict(
        s=round(len(x) / SR, 2),
        peak=round(float(np.abs(x).max()), 2),
        pushed=round(float(max(1, pk / 0.9)), 2),
    )
    write(HERE / f"sport/{sport}/{name}.flac", x, "-sample_fmt", "s16", "-compression_level", "8")


def place(
    sport, parts, seconds=12, lo=160, hi=8000, level=-30, join=1.6, steady=0.75, flat=0.6
):  # parts: (piece, dB). Evened out so that nothing in it jumps, then folded over its own start, with half a second to spare at both ends
    if want and sport not in want:
        return
    o = np.zeros(int((seconds + join) * SR))
    for name, g in parts:
        x = band(piece(name), lo, hi, 2)
        w = int(0.8 * SR)
        e = np.sqrt(np.maximum(uniform_filter1d(x**2, w, mode="nearest"), 0) + 1e-10)
        x = x / e**steady
        q = np.sqrt(np.maximum(gaussian_filter1d(x**2, 0.008 * SR), 0) + 1e-12)
        x = x * (np.maximum(q / np.sqrt((x**2).mean()), 1)) ** -flat
        x = x / np.sqrt((x**2).mean())
        j = int(join * SR)
        while len(x) < len(o):
            k = np.linspace(0, np.pi / 2, j)
            x = np.r_[x[:-j], x[-j:] * np.cos(k) + x[:j] * np.sin(k), x[j:]]
        o += x[: len(o)] * dB(g)
    j = int(join * SR)
    k = np.linspace(0, np.pi / 2, j)
    n = int(seconds * SR)
    y = o[:n].copy()
    y[:j] = y[:j] * np.sin(k) + o[n : n + j] * np.cos(k)
    y *= dB(level) / np.sqrt((y**2).mean())
    top = (5 if flat > 0.5 else 9) * dB(level)
    y = top * np.tanh(y / top)
    s = SR // 2
    y = np.r_[y[-s:], y, y[:s]]
    LOG.setdefault(sport, {})["place"] = dict(s=seconds, peak=round(float(np.abs(y).max()), 2))
    write(HERE / f"sport/{sport}/place.mp3", y, "-ar", "32000", "-b:a", "72k")


MOMENTS = {}
exec((HERE / "sports_parts.py").read_text(encoding="utf-8"))
settle()
f = HERE / "sport/sounds.json"
old = json.loads(f.read_text()) if f.exists() else {}
old.update(LOG)
f.parent.mkdir(exist_ok=True)
f.write_text(json.dumps(old, indent=1))
print({k: len(v) for k, v in LOG.items()})
