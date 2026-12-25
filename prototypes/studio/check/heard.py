"""python check/heard.py <folder with intro.wav, lift.wav, browse.wav> [way|use]   what the sound review found, as rules. "laptop" and "phone" cut the bass those speakers cannot play.
python check/heard.py - files [dark]   only the files of the workouts and sports, no page needed: none may rumble, ring, hum, be thin or vanish on a phone. With dark it measures the older set, which must fail."""

import sys, json, pathlib, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

T = sys.argv[1]
bad = 0
HEAD = 5.86


def test(ok, what):
    global bad
    bad += not ok
    print("ok " if ok else "BAD", what)


def load(n):
    sr, x = wavfile.read(f"{T}/{n}.wav")
    return sr, x.astype(float) / 32768


def level(x, sr, w, cut=45):
    y = sosfilt(butter(2 if cut < 60 else 4, cut, "hp", fs=sr, output="sos"), x, axis=0)
    e = (y**2).sum(1)
    k = int(w * sr)
    c = np.r_[0, np.cumsum(e)]
    return 10 * np.log10((c[k:] - c[:-k]) / k + 1e-12)


part = sys.argv[2] if len(sys.argv) > 2 else ""
at = lambda L, a, b: L[int(a * sr) : int(b * sr)]
if part == "files":
    # most rumble under 80 Hz (%), most still sounding 0.1 s and 0.3 s after the blow (dB, everything over 250 Hz), least energy from 80 to 250 Hz (%), most lost without bass (dB). A net, a cup and water go on for longer than a blow does; a swing is air, kept low by the page, and only has to be short
    RULE = {
        "": (10, -14, -60, 10, 9),
        "net": (10, -5, -60, 20, 9),
        "cup": (10, -5, -60, 8, 9),
        "splash": (10, -8, -60, 15, 9),
        "swing": (10, -8, -60, 0, 9),
        "land_shuttle": (10, -14, -60, 0, 9),
        "step": (12, -14, -60, 10, 9),
    }
    WORK = "plates bar bell rig tread jump mat seat lever band wall still".split()
    SPORT = "shuttle racket club boot release bat palm punch pads fall turf step sole canvas kick splash volley court bounce net swish cup hold toe land_grass land_shuttle swing".split()
    D = pathlib.Path(__file__).parent.parent / "sound"
    old = len(sys.argv) > 3 and sys.argv[3]
    import re

    def rms(x, w=2400):
        c = np.r_[0, np.cumsum(x**2)]
        w = min(w, len(x))
        return 10 * np.log10(max(1e-12, (c[w:] - c[:-w]).max() / w))

    f = lambda x, c, t, o=4: sosfilt(butter(o, c, t, fs=48000, output="sos"), x)
    for n in SPORT if old else WORK:
        F = [q for q in sorted((D / (old or ".")).glob(n + "*.flac")) if re.fullmatch(n + r"(_\d+)?", q.stem)]
        rum, r1, r3, deep, small = RULE.get(n, RULE[""])
        V = []
        say = []
        for q in F:
            x = np.frombuffer(
                subprocess.run(
                    ["ffmpeg", "-v", "error", "-i", str(q), "-ac", "1", "-ar", "48000", "-f", "f32le", "-"],
                    capture_output=True,
                ).stdout,
                np.float32,
            ).astype(float)
            w = 480
            e = np.sqrt([(x[i : i + w] ** 2).mean() for i in range(0, max(1, len(x) - w), w // 2)])
            b = int(e.argmax())
            hang = 20 * np.log10(e[min(len(e) - 1, b + 20)] / e[b] + 1e-6)
            t = x[int((x**2).argmax()) + 1920 :]
            one = 0
            if len(t) > 1500:
                Q = np.abs(np.fft.rfft(t * np.hanning(len(t)), 1 << 18)) ** 2
                k = np.arange(len(Q)) * 48000 / (1 << 18)
                Q[k < 60] = 0
                all_ = Q.sum() + 1e-20
                one = 0
                half = max(9, 1.6 * 48000 / len(t))
            if len(t) > 1500:
                for _ in range(6):
                    m = np.abs(k - k[Q.argmax()]) < half
                    one += 100 * Q[m].sum() / all_
                    Q[m] = 0
            x = np.r_[x, np.zeros(24000)]
            E = (x**2).sum() + 1e-20
            lo = 100 * (f(x, 80, "lowpass") ** 2).sum() / E
            d = 100 * (f(x, 250, "lowpass") ** 2).sum() / E - lo
            u = f(x, 250, "highpass")
            p_ = int(np.abs(u).argmax())
            L = rms(u)
            V.append(
                (
                    lo,
                    rms(u[p_ + 4800 : p_ + 9600]) - L,
                    rms(u[p_ + 14400 : p_ + 19200]) - L,
                    d,
                    rms(f(x, 45, "highpass", 1)) - rms(f(x, 350, "highpass")),
                    one if hang > -18 else 0,
                )
            )
        if V:
            V = np.array(V)
            lo, a, c, d, ph, hum = (
                V[:, 0].max(),
                V[:, 1].max(),
                V[:, 2].max(),
                V[:, 3].min(),
                V[:, 4].max(),
                V[:, 5].max(),
            )
            say = [
                t
                for bad_, t in (
                    (lo > rum, f"rumbles ({lo:.0f}% under 80 Hz)"),
                    (a > r1, f"rings ({a:.0f} dB after 0.1 s)"),
                    (c > r3, f"rings on ({c:.0f} dB after 0.3 s)"),
                    (d < deep, f"is thin ({d:.0f}% body)"),
                    (ph > small, f"goes missing on a phone ({ph:.0f} dB lost)"),
                    (hum > 82, f"hums one note ({hum:.0f}%)"),
                )
                if bad_
            ]
        test(
            len(F) and not say,
            f"{n}: "
            + (
                "; ".join(say)
                if say
                else f"{len(F)} takes, rumble {lo:.0f}%, body {d:.0f}%, {a:.0f} dB after 0.1 s, {ph:.0f} dB lost on a phone"
                if F
                else "there is no such sound"
            ),
        )
    if not old:  # the sports as they are now: real recordings, so voices, crowds, whistles, water and nets may go on as long as they do in life. None may rumble, hum or vanish on a phone; the place under them has to stay level and join up with itself
        NOTE = {"boxing/bell"}
        LONG = "jab roar goal clap call hut whistle bell stroke air in out hah shout grunt breath squeak chain net snap crash fall spike floor cross kick bat smash cup".split()
        say = []
        many = 0
        low = 0
        thin = 0

        def sound(q):
            return np.frombuffer(
                subprocess.run(
                    ["ffmpeg", "-v", "error", "-i", str(q), "-ac", "1", "-ar", "48000", "-f", "f32le", "-"],
                    capture_output=True,
                ).stdout,
                np.float32,
            ).astype(float)

        homes = sorted(p for p in (D / "sport").iterdir() if p.is_dir())
        for q in sorted((D / "sport").glob("*/*.flac")):
            x = sound(q)
            many += 1
            n = f"{q.parent.name}/" + re.sub(r"_\d+$", "", q.stem)
            w = 480
            e = np.sqrt([(x[i : i + w] ** 2).mean() for i in range(0, max(1, len(x) - w), w // 2)])
            b = int(e.argmax())
            hang = 20 * np.log10(e[min(len(e) - 1, b + 20)] / e[b] + 1e-6)
            t = x[int((x**2).argmax()) + 1920 :]
            one = 0
            if len(t) > 1500:
                Q = np.abs(np.fft.rfft(t * np.hanning(len(t)), 1 << 18)) ** 2
                k = np.arange(len(Q)) * 48000 / (1 << 18)
                Q[k < 60] = 0
                whole = Q.sum() + 1e-20
                for _ in range(6):
                    m = np.abs(k - k[Q.argmax()]) < max(9, 1.6 * 48000 / len(t))
                    one += 100 * Q[m].sum() / whole
                    Q[m] = 0
            x = np.r_[x, np.zeros(24000)]
            lo = 100 * (f(x, 80, "lowpass") ** 2).sum() / ((x**2).sum() + 1e-20)
            u = f(x, 250, "highpass")
            p = int(np.abs(u).argmax())
            a = rms(u[p + 4800 : p + 9600]) - rms(u)
            ph = rms(f(x, 45, "highpass", 1)) - rms(f(x, 350, "highpass"))
            low = max(low, lo)
            thin = max(thin, ph)
            say += [
                f"{q.parent.name}/{q.stem} {why}"
                for no, why in (
                    (lo > 12, f"rumbles ({lo:.0f}% under 80 Hz)"),
                    (ph > 10, f"goes missing on a phone ({ph:.0f} dB lost)"),
                    (one > 82 and hang > -18 and n not in NOTE, f"hums one note ({one:.0f}%)"),
                    (n.split("/")[1] not in LONG and a > -6, f"rings ({a:.0f} dB after 0.1 s)"),
                )
                if no
            ]
        test(
            many > 100 and not say,
            f"the {many} sounds of the sports: "
            + (
                "; ".join(say)
                or f"none rumbles (at most {low:.0f}% under 80 Hz), hums, rings or goes missing on a phone (at most {thin:.0f} dB lost)"
            ),
        )
        far = []
        worst = 0
        for h in homes:
            x = sound(h / "place.mp3")
            s = 24000
            y = x[s:-s]
            L = np.array([rms(y[i : i + 48000], 48000) for i in range(0, len(y) - 48000, 12000)])
            jump = abs(rms(y[-24000:], 24000) - rms(y[:24000], 24000))
            worst = max(worst, L.max() - L.min())
            if (
                L.max() - L.min() > 7
                or jump > 6
                or 100 * (f(y, 80, "lowpass") ** 2).sum() / (y**2).sum() > 10
            ):
                far.append(f"{h.name} (moves {L.max() - L.min():.0f} dB, {jump:.0f} dB at the join)")
        # his word on 23 December: too much background, too many voices, and a kick that whistled. So, as each sport is really played: the place far behind the blow, crowds and breaths well behind it, nobody shouting, and no breath or swing that holds a note. Later that day: "there's kind of like nothing". So the place has a floor too, on headphones and on a phone, and a blow has to strike and be over: the first tackle was 0.7 s of level crackle
        J = json.loads(
            subprocess.run(
                [
                    "node",
                    "--input-type=module",
                    "-e",
                    f"globalThis.location = {{ search: '' }}; const m = await import({json.dumps((D.parent / 'sound.js').as_uri())}); console.log(JSON.stringify([m.SCORE, m.UNDER, m.BEHIND]))",
                ],
                capture_output=True,
                text=True,
                stdin=subprocess.DEVNULL,
            ).stdout
        )
        G, UNDER, BEHIND = J
        from scipy.signal import stft, lfilter

        near = []
        gap = []
        loudest = {}
        lost = []
        dull = []
        hits = []
        ear = lambda x, w: rms(
            lfilter(
                [1, -2, 1],
                [1, -1.99004745483398, 0.99007225036621],
                lfilter(
                    [1.53512485958697, -2.69169618940638, 1.19839281085285],
                    [1, -1.69065929318241, 0.73248077421585],
                    x,
                ),
            ),
            int(w * 48000),
        )

        def note(
            x,
        ):  # the share of the energy in its strongest narrow line, in the middle one of its loud instants
            k_, _, Z = stft(x, 48000, nperseg=2048, noverlap=1536)
            M = np.abs(Z)[(k_ > 350) & (k_ < 6000)] ** 2
            e = M.sum(0) + 1e-14
            s = np.array([M[max(0, i - 2) : i + 3, j].sum() / e[j] for j, i in enumerate(M.argmax(0))])
            return float(np.median(s[e > 0.05 * e.max()]))

        def throat(
            x,
        ):  # how many milliseconds hold one note where a man's voice lies. (The first check for voices only read the names of the files, and a tackle that hummed at 150 to 320 Hz for 0.2 s was heard as a grunt)
            n = 1920
            h = 480
            e = np.array(
                [np.sqrt((x[i : i + n] ** 2).mean() + 1e-14) for i in range(0, max(1, len(x) - 2 * n), h)]
            )
            held = 0
            for j, i in enumerate(range(0, max(1, len(x) - 2 * n), h)):
                if e[j] > e.max() * 10**-1.2:
                    X = np.abs(np.fft.rfft(x[i : i + 2 * n] * np.hanning(len(x[i : i + 2 * n])), 4 * n)) ** 2
                    X[:5] = 0
                    a = np.fft.irfft(X)
                    held += 10 * int(a[114:685].max() > 0.5 * a[0])
            return held

        throats = {
            f"{q.parent.name}/{q.stem}": throat(sound(q))
            for q in sorted((D / "sport/gridiron").glob("*.flac"))
            if not q.stem.startswith("roar")
        }
        test(
            throats and max(throats.values()) <= 30,
            "football has no throat in it: "
            + (
                "; ".join(f"{k} holds a note for {v} ms" for k, v in throats.items() if v > 30)
                or f"no blow, step or fall holds a note for more than {max(throats.values())} ms"
            ),
        )
        for id_, s in G.items():
            L = {}
            for q in [*[z for v in s["on"].values() for z in v], *[z[1:] for z in s.get("at", [])]]:
                g = (q[1] if len(q) > 1 and q[1] is not None else 0) + UNDER
                L[q[0]] = max(
                    L.get(q[0], -99),
                    max(
                        ear(sound(D / f"sport/{id_}/{q[0]}_{i + 1}.flac"), 0.1)
                        for i in range(s["takes"][q[0]])
                    )
                    + g,
                )
            top = max(L.values())
            loudest[id_] = top
            b = ear(sound(D / f"sport/{id_}/place.mp3"), 0.4) + s["place"] + BEHIND
            gap.append(top - b)
            near += [f"{id_}: the place is only {top - b:.0f} dB behind the blow"] * int(top - b < 17)
            far_ = lambda x: ear(f(x, 350, "highpass"), 0.4)
            small_ = max(
                ear(f(sound(D / f"sport/{id_}/{n}_1.flac"), 350, "highpass"), 0.1)
                + v
                - ear(sound(D / f"sport/{id_}/{n}_1.flac"), 0.1)
                for n, v in L.items()
            ) - (far_(sound(D / f"sport/{id_}/place.mp3")) + s["place"] + BEHIND)
            lost += [
                f"{id_}: the place is lost, {top - b:.0f} dB behind the blow, {small_:.0f} on a phone"
            ] * int(top - b > 25 or small_ > 27)
            for n in (
                "crash",
                "jab",
                "cross",
                "kick",
                "bat",
                "drive",
                "spike",
                "smash",
                "serve",
                "boot",
                "stroke",
            ):
                for i in range(s["takes"].get(n, 0)):
                    x = sound(D / f"sport/{id_}/{n}_{i + 1}.flac")
                    x = np.r_[x, np.zeros(24000)]
                    e = np.sqrt(np.convolve(x**2, np.ones(960) / 960, "same"))
                    k = int(e.argmax())
                    drop = 20 * np.log10(e[k] / (e[k + 9600 : k + 14400].max() + 1e-6))
                    hits.append(drop)
                    dull += [
                        f"{id_}/{n}_{i + 1} does not strike: only {drop:.0f} dB quieter 0.2 s later"
                    ] * int(drop < 7)
            for n, v in L.items():
                soft_ = n in ("roar", "goal", "clap", "breath", "air", "in", "out")
                near += [f"{id_}/{n} is only {top - v:.0f} dB behind the blow"] * int(
                    soft_ and top - v < (6 if id_ in ("running", "climbing") else 9)
                )
                near += [f"{id_}/{n}: a voice"] * (n in ("call", "hut", "shout", "hah", "grunt", "whistle"))
            near += [
                f"{id_}/{n}_{i + 1} whistles ({100 * w:.0f}% in one note)"
                for n in s["takes"]
                if n in ("breath", "air", "leg", "in", "out", "hah")
                for i in range(s["takes"][n])
                for w in [note(sound(D / f"sport/{id_}/{n}_{i + 1}.flac"))]
                if w > 0.42
            ]
        test(
            not near,
            "what stands in front: "
            + (
                "; ".join(near)
                or f"in every sport the blow; the place is {min(gap):.0f} to {max(gap):.0f} dB behind it, no voices, nothing whistles"
            ),
        )
        print(
            "    the loudest of each:",
            {k: round(v, 1) for k, v in sorted(loudest.items(), key=lambda z: -z[1])},
        )
        test(
            not lost,
            "the place can still be heard: "
            + ("; ".join(lost) or "in every sport, on headphones and on a phone"),
        )
        test(
            not dull,
            "blows strike: "
            + (
                "; ".join(dull)
                or f"all {len(hits)} are at least {min(hits):.0f} dB quieter 0.2 s after they land"
            ),
        )
        test(
            min(loudest.values()) > -27,
            f"no sport is too quiet: the weakest blow is {min(loudest.values()):.0f}",
        )
        # the takes of one sound must be the same thing heard again: from different recordings, one in three could sound like another object (sports.py, alike)
        ones = pathlib.Path(__import__("os").environ.get("ONES", D / "sport"))
        odd = []
        wide = 0
        mid_ = lambda x: (lambda P: (P * np.fft.rfftfreq(len(x), 1 / 48000)).sum() / P.sum())(
            np.abs(np.fft.rfft(x)) ** 2
        )

        def lasts(x):
            e = np.sqrt(np.convolve(x**2, np.ones(480) / 480, "same"))
            return (
                np.flatnonzero(e > e.max() * 10**-1.5).max() - np.flatnonzero(e > e.max() * 0.1).min()
            ) / 48000

        for id_, s in G.items():
            for n, many in s["takes"].items():
                F = [sound(q) for i in range(many) if (q := ones / id_ / f"{n}_{i + 1}.flac").exists()]
                if len(F) < 2:
                    continue
                c = [mid_(x) for x in F]
                l = [lasts(x) for x in F]
                o = np.log2(max(c) / min(c))
                wide = max(wide, o)
                odd += [f"{id_}/{n}: {o:.1f} octaves apart"] * int(o > 0.7) + [
                    f"{id_}/{n}: {min(l):.2f} to {max(l):.2f} s long"
                ] * int(n != "cup" and max(l) - min(l) > 0.18 and max(l) > 1.5 * min(l))
        test(
            not odd,
            "the takes of one sound belong together: "
            + ("; ".join(odd) or f"at most {wide:.2f} octaves apart in all sports"),
        )
        test(
            len(homes) == 13 and not far,
            f"{len(homes)} places under the sports: "
            + ("; ".join(far) or f"each stays level (within {worst:.0f} dB) and joins up with itself"),
        )
    print("all good" if not bad else f"{bad} BAD")
    sys.exit(bad > 0)
if part != "use":
    sr, x = load("intro")
    for n, cut in (("headphones", 45), ("a laptop", 180), ("a phone", 350)):
        L = level(x, sr, 0.4, cut)
        h, b = at(L, HEAD - 0.02, HEAD + 0.1).max(), at(L, 1, 4.75).max()
        test(h > b + 1, f"on {n} the head lock is {h - b:.1f} dB above anything before it")
    L = level(x, sr, 0.02, 45)
    q = at(L, 5.1, HEAD - 0.02) < at(L, HEAD, HEAD + 0.2).max() - 36
    best = run = 0
    for v in q:
        run = run + 1 if v else 0
        best = max(best, run)
    test(best / sr > 0.2, f"{best / sr * 1000:.0f} ms of real quiet before the head")
    L = level(x, sr, 0.5, 100)
    a, b, c = (at(L, *t).max() for t in ((1.6, 2.2), (2.6, 3.2), (4.0, 4.6)))
    test(c > a + 2 and c > b - 1, f"the way in keeps building: {a:.1f}, {b:.1f}, {c:.1f} dB")
    L = level(x, sr, 0.1, 350)
    test(at(L, 0, 0.1).max() > -42, f"a phone still answers the press ({at(L, 0, 0.1).max():.0f} dB)")
if part != "way":
    sr, x = load("lift")
    L = level(x, sr, 0.05, 350)
    ev = json.load(open(f"{T}/lift.json"))
    when = lambda n: [t / 1000 for k, t in ev if k.startswith(n)]
    go = when("pull")[0]
    D = [at(L, t - 0.03, t + 0.2).max() for t in when("down")[:2]]
    d, p = min(D), at(L, go + 0.1, go + 1.2).max()
    test(d > p + 1, f"on a phone the stack coming down is {d - p:.1f} dB above the pull")
    y = sosfilt(
        butter(4, [800, 3600], "bp", fs=sr, output="sos"),
        x.mean(1)[int((go + 0.23) * sr) : int((go + 1.03) * sr)],
    )
    e = np.sqrt(np.convolve(y**2, np.ones(int(0.004 * sr)) / int(0.004 * sr), "same"))
    s = np.convolve(e, np.ones(int(0.09 * sr)) / int(0.09 * sr), "same")
    v = (e / s)[4000:-4000].std()
    test(v > 0.35, f"the cable has strands in it, not just air ({v:.2f}; plain noise is about .12)")
    sr, x = load("browse")
    L = level(x, sr, 0.4, 45)
    hit = [t / 1000 for k, t in json.load(open(f"{T}/browse.json")) if k == "choose"][0]
    press = at(L, max(0, hit - 0.4), hit + 0.3).max()
    i, j = int(max(0, hit - 0.45) * sr), int((hit + 0.3) * sr)
    rest = np.r_[L[:i], L[j:]].max()
    test(
        rest < -32 and rest + 4 < press < -22,
        f"a press stands out at {press:.0f} dB, everything else in ordinary use stays at {rest:.0f} dB or under",
    )
    # no humming note: one that is nearly all there is after the blow (its six strongest narrow notes, from 40 ms on) and that also hangs on (still within 18 dB of the blow a tenth of a second later). A short low thump is the first without the second, and he picked one. The press and the plates he turned down were both: 96 to 100%, and 9 to 15 dB down
    S = pathlib.Path(__file__).parent.parent / "sound" / (sys.argv[3] if len(sys.argv) > 3 else "")

    def note(p):
        x = np.frombuffer(
            subprocess.run(
                ["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", "48000", "-f", "f32le", "-"],
                capture_output=True,
            ).stdout,
            np.float32,
        ).astype(float)
        n = 1 << 18
        w = 240
        e = np.convolve(x**2, np.ones(w) / w, "same")
        t = x[int(e.argmax()) + 1920 :]
        if len(t) < 1500:
            return 0, -99
        Q = np.abs(np.fft.rfft(t * np.hanning(len(t)), n)) ** 2
        k = np.arange(len(Q)) * 48000 / n
        Q[k < 60] = 0
        whole, got, half = Q.sum() + 1e-20, 0, max(9, 1.6 * 48000 / len(t))
        if 10 * np.log10((t**2).max() / (x**2).max() + 1e-12) < -30:
            return 0, -99
        for _ in range(6):
            m = np.abs(k - k[Q.argmax()]) < half
            got += Q[m].sum()
            Q[m] = 0
        w = 480
        r = np.sqrt([(x[i : i + w] ** 2).mean() for i in range(0, len(x) - w, w // 2)])
        k = int(r.argmax())
        return 100 * got / whole, 20 * np.log10(r[min(len(r) - 1, k + 20)] / r[k] + 1e-6)

    N = {
        n: note(S / f"{n}.flac")
        for n in ("choose", "back", "lock_l_1", "lock_l_2", "lock_l_3", "lock_l_4", "foot_1", "foot_2")
    }
    hum = [f"{n} {a:.0f}%, {b:.0f} dB" for n, (a, b) in N.items() if a > 82 and b > -18]
    top = max(N, key=lambda n: N[n][1])
    test(
        not hum,
        f"nothing hums one note: {'; '.join(hum) or f'{top} hangs on longest, {N[top][1]:.0f} dB down after a tenth of a second'} (the set he turned down: 9 to 15 dB down, 96 to 100% one note)",
    )
print("all good" if not bad else f"{bad} BAD")
sys.exit(bad > 0)
