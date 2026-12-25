"""python clear.py   American football: once a tackler is knocked aside (scenes.js, `aside`), no part of him passes through the runner. Bodies are measured as round limbs."""

import sys, re, pathlib, numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "body/figure"))
import gridiron as g, json

far, k, t0 = map(
    float,
    re.search(
        r"aside = u > [\d.]+ \? ([\d.]+) \* \(1 - Math\.exp\(-([\d.]+) \* \(u - ([\d.]+)\)\)\)",
        (ROOT / "prototypes/studio/scenes.js").read_text(encoding="utf8"),
    ).groups(),
)
far = 0 if "still" in sys.argv else far
src = (ROOT / "body/figure/sports_moves.py").read_text(encoding="utf8")
HITS = (
    eval(re.search(r"HITS = (\[.*?\n    \])", src.split("def do_gridiron")[1], re.S)[1], {"KICK": None})
    if "HITS = [" in src
    else None
)
c = g.carrier()
bad = 0
for h, phi, (x, z), _ in HITS:
    U = np.arange(0.05, 0.62, 0.05)
    G = []
    for u in U:
        f = h + u * g.FPS
        G.append(
            g.gap(
                g.capsules(g.runner(c, [f])[0]),
                g.capsules(
                    g.defender(u), 180 + phi, np.array([x - far * (1 - np.exp(-k * max(0, u - t0))), 0, z])
                ),
            )[0]
        )
    G = np.array(G)
    ok = G[U < 0.16].min() > -7 and G[U > 0.19].min() > 5
    bad += not ok
    print(
        "ok " if ok else "BAD",
        f"tackler hit at frame {h}: {G[U < 0.16].min():.0f} cm at the hit (pressed together), at least {G[U > 0.19].min():.0f} cm clear after it",
    )
print("all good" if not bad else f"{bad} BAD")
sys.exit(bad > 0)
