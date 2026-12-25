# Formwork

[![web](https://github.com/fahranalam04-cmd/formwork/actions/workflows/web.yml/badge.svg)](https://github.com/fahranalam04-cmd/formwork/actions/workflows/web.yml)

A 3D figure you can explore in the browser. Point at a muscle to see its name, press it for the lifts that train it, or
pick a sport and watch him play.

**[Open the site](https://fahranalam04-cmd.github.io/formwork/)** (1 MB for the first view, 3 MB with sound)

![A cable fly, a jump shot and a kick, each played by the figure](docs/show/formwork.webp)

20 muscles, 62 lifts and 13 sports, with sound. It works with a mouse, a finger or only a keyboard, has a calm version
for people who switch animations off, and falls back to plain words where there is no 3D.

## How AI was used

I directed this project: what it is, how it looks and sounds, what was wrong with each version and when it was good
enough. AI agents wrote the code. [docs/design-decisions.md](docs/design-decisions.md) has the choices that shaped it and
what each one fixed.

It took five days, from 21 to 25 December 2026. I put it into Git on the fourth evening, so the history begins with a
finished page and shows only the polishing after it.

## How it is made

**The page** (`web/`) is TypeScript and [three.js](https://threejs.org), packed by [Vite](https://vite.dev). There is no
framework and no server: the result is a folder of files. [web/README.md](web/README.md) says where everything is. The first
version, in plain JavaScript, is in [prototypes/](prototypes/README.md).

**The figure and his movements** (`body/`) are made by Python and Blender before the page ever runs.

```mermaid
flowchart LR
  A[Muscle model] --> B[Cut into plates<br/>Python, Blender]
  C[Recordings of real people] --> D[Poses for 13 sports]
  E[Written steps of 62 lifts] --> F[Poses for the lifts]
  B --> D
  B --> F
  D --> G[Packed data]
  F --> G
  G --> H[Web worker unpacks]
  H --> I[Graphics card blends<br/>4 poses per picture]
  I --> J[What you see]
  G --> K[Moments of contact] --> L[Web Audio: what you hear]
```

## Three hard problems

**Plates that fold.** He is built from flat, hard plates, and flat plates cannot stretch. When an arm crosses the chest,
something has to give. In the first cable fly the chest folded up like paper. Now a solver moves the plates in small
steps until none of them is stretched, torn or folded, and that first broken fly is kept as a test the check must fail.

**What is under the pointer?** Asking the 3D library which triangle the pointer hits means testing thousands of them in
their current pose. Instead he is drawn a second time, small and out of sight, with a number in place of a colour for
every muscle. The page reads the few pixels round the pointer.

**Leaving in the middle of a jump.** Someone can leave a sport at any moment, with him in the air or hanging on a
wall. Blending from there to standing bends his limbs in ways no body can. So the light falls, he changes in the dark,
and the light comes back on him standing.

## Running it

You need Node.js 22.18 or newer.

```bash
cd web
npm install
npm run dev
```

## How it is tested

- **The sums:** `npm test` in `web/`: how the camera slows down, the timing of a movement, addresses.
- **A visit:** `npm run test:browser` in `web/`: [Playwright](https://playwright.dev) opens the finished site in Chrome,
  plays a lift and goes back, cuts the connection, takes the 3D away, and looks on seven screen sizes whether every button
  can be reached.
- **The page:** scripts open a real Chrome, press the buttons and measure: does every lift start and end cleanly, does
  any word sit on another, does the camera jump, is every sound on its moment (`prototypes/studio/check/`).
- **The body:** does a foot sink into the floor, does a muscle fold or swell, does the racket pass through him
  (`body/check/`).

Every mistake found by looking became one of these checks. The first two kinds also run on GitHub for every change.
The other two run on my computer (`node check.mjs`), because they need a graphics card and the raw recordings, which are
not in this repository.

## Honest limits

- The sports are recordings of real people, fitted to this figure. The lifts are not: they were posed to match written
  steps and then measured. No coach has checked them.
- The football tackle is staged from four separate recordings, the volleyball spike from two.

## Credits

The muscle model, the recordings, the typeface and the sounds come from other people. They are listed on the page under
"About", and in [CREDITS.md](CREDITS.md) with their licences. The muscle model is
[Écorché practice](https://sketchfab.com/3d-models/ecorche-practice-downloadable-37bac276e9a04014aabd96eb7e95e79a) by
martinjario (CC BY 4.0).

## Licence

The code is under the [MIT licence](LICENSE). That does not cover the figure, the movements, the sounds and the typeface:
those keep the licences in [CREDITS.md](CREDITS.md). The tennis and volleyball movements stay under CC BY-SA 3.0.
