# Design decisions

The project log has more than a hundred decisions. These are the ones that shaped the result. For each: what the choice
was, what I picked, and what it cost or fixed.

## What it is

**A front-end piece, not a form checker.** The first plan also had a camera that judges your lifts. Gathering enough
labelled video for that was too much for one person. I dropped it on the fourth day and put the time into finishing the part
that worked.

**One figure, no pages.** The usual way is a page for each exercise. Here the same man stays on screen the whole time and the
camera moves to him, so you never lose track of which muscle you were looking at.

## How he looks

**Flat plates instead of skin.** Several realistic bodies came first. Each looked slightly wrong, and slightly
wrong looks creepy. Flat facets make every muscle a clear shape with a clean border.

**Dark until you point.** He has no colours of his own. The muscle you point at is the only bright thing on the page, so
there is never a question about what is meant. In a sport the working muscle is clean white and everything else is darker.

**Real recordings for sports, written steps for lifts.** Movements made by hand looked stiff for a serve or a jump shot, so
the sports come from recordings of real people. A lift is slow and exact, and there is no free recording for most of the 62,
so each one is a short function with the hands fixed to a real-size bar, handle or floor.

## How it moves

**The camera slides and never cuts.** Every move has a start, a middle and a stop. Change your mind halfway and it carries on
from the speed it had.

**The light falls when you leave a sport.** Blending from the middle of a jump to standing bent his limbs in ways no body can.
Now the light goes down, he changes in the dark, and it comes back on him standing.

## How it sounds

**Stone, not metal.** The first set was full of rumble and ringing. I compared versions side by side and picked one per action:
stone ticks for pointing, a concrete block for the plates, a double knock for going back.

**No voices.** Shouts and grunts sounded silly next to a silent stone figure. A check now measures the American football tackles for
anything that holds one note the way a voice does.

**The place is quieter than the blow.** Every sport has a slight background, 20 to 23 dB below its loudest hit.

## How it is built

**TypeScript without a framework.** Almost the whole screen is one 3D scene, so there is little for a framework to manage. The
page began as plain JavaScript to find the look quickly and moved to strict TypeScript once I knew what it had to be.

**Every mistake becomes a check.** I saw his back swell up in the lat pulldown after two AI reviews had passed it. Now a
script measures it, and every mistake found by looking since then has got a script that would have caught it.

![The chest in a cable fly, before and after](directions/chest-fly-before-after.jpg)

*The chest in a cable fly. Left: it folds in like paper. Right: the solver moves the plates in small steps until none folds.*
