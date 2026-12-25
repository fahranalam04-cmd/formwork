# How to add a lift

A lift is one short Python function plus its equipment. The page then plays it, lights the muscle, and shows the written steps. Nine are finished in `body/figure/lifts_first.py`. Read that file and `body/figure/lifts.py` first: they are the pattern to copy.

## The parts

| Part | File |
|---|---|
| The pose of each lift, `f(u)` with u from 0 (rep starts) to 1 (rep turns round) | `body/figure/lifts_<family>.py` (found by itself, no list to edit) |
| How a pose is solved: `pelvis`, `tilt`, `spine`, `neck`, `hand/arm/elbow/fingers/palm/grip`, `foot/knee/toe` | `body/character/skeleton.py`, `solve` |
| Older rough poses worth stealing from (made for a slightly different body, so check the reach) | `body/character/moves.py` |
| Equipment: `barbell`, `dumbbell`, `frame` (pull-up rig), `rack`, `bench`, `step`, `cable` | `prototypes/studio/gym.js` |
| Extra equipment | `gym-floor.js`, `gym-machines.js` (shared shapes and finishes in `gym-parts.js`) |
| The words: name, three steps, cue, mistake, muscles | `prototypes/explorer/content.json`, `exercises` (do not edit) |

Units are centimetres, +y up, +z the way he faces, +x his left. An ankle is written at y = 11 when the foot is flat; `drop` then puts the sole exactly on the floor. Use `drop=0` when he hangs from or sits on something at a real height.

`beats` are `(what he does, seconds, where u ends, which written step is lit, counted from 0)`. The step that is lit must be the step he is doing. The last beat is a short unnamed rest. Take about 1 to 1.3 s to lift and 1.5 to 2 s to lower. A held lift (plank, dead hang) breathes: a very small movement between u = 0 and 1, slowly.

Extra switches for `@lift`: `via` (poses he passes through to sit, kneel or lie down; `KNEEL` in `lifts_first.py` is hands and knees), `plant=True` (hands stay on the floor from the last `via` pose on), `air=True` (his feet really leave the floor), `sides=True` (u runs once from 0 to 1 per rep, left then right, and the muscle lights twice), `cues=[(seconds, "step" or "thud", 0..1)]` (feet landing). A foot is `toe=(pitch, yaw, roll)`; roll is for lying on his side. Machines and cables get their sound from `gear` by themselves; a machine with a weight stack that is not a `cable` needs `stack=True` in its gear entry.

## Commands

Run Python only as `body/.venv/Scripts/python.exe -W ignore ... </dev/null`. **Never bare `python`: it hangs.** Heavy work goes one at a time across everybody, so start every bake and every photo run with `bash "$TEMP/poly/one.sh" ...`.

```bash
cd body/figure
P=../.venv/Scripts/python.exe
$P -W ignore lifts.py quick <folder> <lift>          # stick figures from the camera, the front and his left, in 2 s. Red text = a hand or foot cannot reach
bash "$TEMP/poly/one.sh" $P -W ignore lifts.py <lift>          # onto the real figure, about 15 s
$P -W ignore lifts.py again <lift>                   # only camera, timing and equipment changed
cd ../check && ../.venv/Scripts/python.exe -W ignore sports.py <lift> ...     # must say 0 faults
cd ../../prototypes/studio && bash "$TEMP/poly/one.sh" node check/lift.mjs <lift> <out.jpg> 1280 720 r0.5 0.1 1.3 2.4     # photographs on the real page
```

Pass Windows-style paths (`C:/...`, or `$(cygpath -m ...)`) to Python and node.

## What "done" means for one lift

1. The pose is what a good coach would show. Check it against the three written steps, the cue and the mistake: he must never show the mistake.
2. `sports.py` says 0 faults: no muscle balloons or shrinks, nothing goes through him, a bar stays level, feet stay on the floor, and he rests on his seat or bench (never above it, never deep in it). If only the seat height is wrong, move the drawn seat and run `lifts.py <name> again`: no new bake.
3. You looked at the photos, at the start, the middle, the turn and the way back. Look at hands on handles, wrists, elbows, neck, knees, both feet, and whether equipment touches or crosses him.
4. The working muscle can be seen from the camera, big enough to judge. Where the camera stands is written in `body/figure/cameras.py`, one line per lift; run `node check/angles.mjs <folder> <lift>` to see which places show the muscle and the movement best, then `lifts.py again <lift>`. The whole body and all the equipment fit in the left part of the picture and never sit under the words.
5. Equipment looks like the real thing: real sizes, real joints, feet, bolts and pads. No plain boxes.
6. The way in looks human: he steps, sits or lies down without sliding, floating or passing through anything. Use `via` poses for lying and sitting.

## The look

Dark, serious, realistic, high-end. Charcoal steel, black pads, dark rubber. **Never yellow or orange. Never red: on this site red only ever means wrong form.** Blue (20 kg) and green (10 kg) plates are the only strong colours. Light weights for small muscles: no 20 kg plates on a curl.

The owner has complained before about lats that balloon, limbs stretched too far, parts pulled into odd shapes, and awkward poses. Those are the faults to hunt for.
