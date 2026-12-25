"""python picks.py   puts the sounds he picked (picks.json: folder in options/ -> sounds) on the site. Run it after build.py, which makes everything else.
The set the site had before is kept whole in dark/ and still plays with ?sound=dark. The head, its breath and its wave are not in the list on purpose: he wants those left alone."""

import json, re, shutil, pathlib

HERE = pathlib.Path(__file__).parent
PICKS = json.loads((HERE / "picks.json").read_text())
D = HERE / "dark"
if not D.exists():
    D.mkdir()
    [shutil.copy2(p, D / p.name) for p in HERE.glob("*.flac")]
n = 0
for folder, names in PICKS.items():
    for name in names:
        F = [p for p in (HERE / "options" / folder).glob("*.flac") if re.sub(r"_\d+$", "", p.stem) == name]
        assert F, (folder, name)
        assert name not in ("head", "breath", "wave")
        for p in F:
            assert (HERE / p.name).exists(), p.name
            shutil.copy2(p, HERE / p.name)
            n += 1
print(n, "sounds put on the site;", len(list(D.glob("*.flac"))), "kept in dark/")
